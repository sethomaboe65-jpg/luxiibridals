import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PAGE, PageHead, pageOf, Pager, Tabs } from '@/components/admin';
import { adminDb, check, one, type Search } from '@/lib/admin';
import { dateTime } from '@/lib/format';
import { movementNames } from '@/lib/stock';

export const metadata: Metadata = { title: 'Stock history' };
export default async function History({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const product = /^[0-9a-f-]{36}$/.test(one(s.product)) ? one(s.product) : '', type = one(s.type) in movementNames ? one(s.type) : '', page = pageOf(s.page);
  let query = db.from('inventory_movements').select('*, product:products(name), variant:product_variants(name), order:orders(id, order_number)', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (product) query = query.eq('product_id', product);
  if (type) query = query.eq('movement_type', type);
  const [result, staffRows] = await Promise.all([query, db.from('profiles').select('id, full_name').eq('role', 'admin')]);
  const rows = check(result);
  const staff = new Map(check(staffRows).map((p) => [p.id, p.full_name || 'Staff']));
  return (
    <>
      <PageHead title="Stock history"><a className="btn btn-ghost" href="/admin/inventory/export?report=movements">Download history (CSV)</a></PageHead>
      <Tabs current="/admin/inventory/history" items={[['/admin/inventory', 'Stock'], ['/admin/inventory/history', 'History'], ['/admin/inventory/reports', 'Reports']]} />
      <form className="mb-5 flex flex-wrap items-end gap-3">{product && <input type="hidden" name="product" value={product} />}<div className="field"><label htmlFor="type">What happened</label><select id="type" name="type" className="input" defaultValue={type}><option value="">Everything</option>{Object.entries(movementNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div><button className="btn btn-ghost">Filter</button>{(product || type) && <Link className="link self-center" href="/admin/inventory/history">Clear</Link>}</form>
      <p className="mb-4 text-quiet">Entries cannot be edited or deleted. To fix a mistake, record another change.</p>
      {rows.length === 0 ? <Empty>No stock changes here yet.</Empty> : <div className="table-scroll"><table className="table"><thead><tr><th>Date</th><th>Product</th><th>What happened</th><th className="num">Change</th><th className="num">Before</th><th className="num">After</th><th>Reason</th><th>By</th></tr></thead><tbody>
        {rows.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{dateTime(m.created_at)}</td><td>{m.product.name}{m.variant && <span className="block text-sm">{m.variant.name}</span>}</td><td>{movementNames[m.movement_type]}<span className="block text-sm text-quiet">{m.bucket === 'reserved' ? 'Reserved count' : 'On hand count'}</span></td><td className="num font-semibold">{m.quantity_delta > 0 ? '+' : '−'}{Math.abs(m.quantity_delta)}</td><td className="num">{m.quantity_before}</td><td className="num">{m.quantity_after}</td><td>{m.reason}{m.order ? <Link className="link block" href={`/admin/orders/${m.order.id}`}>{m.order.order_number}</Link> : m.reference && <span className="block text-sm text-quiet">{m.reference}</span>}</td><td>{m.actor ? staff.get(m.actor) ?? 'Customer' : 'Website'}</td></tr>)}
      </tbody></table></div>}
      <Pager path="/admin/inventory/history" params={{ product, type }} page={page} count={result.count ?? 0} />
    </>
  );
}
