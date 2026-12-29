import type { Metadata } from 'next';
import Link from 'next/link';
import { adjustStock, reviewAlert } from './actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, Empty, PageHead, Tabs } from '@/components/admin';
import { Field, Select } from '@/components/Field';
import { adminDb, check, one, type Search } from '@/lib/admin';
import { stockLevel, type StockRow } from '@/lib/stock';

export const metadata: Metadata = { title: 'Inventory' };
const inventoryTabs: [string, string][] = [['/admin/inventory', 'Stock'], ['/admin/inventory/history', 'History'], ['/admin/inventory/reports', 'Reports']];

export default async function Inventory({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const all = check(await db.from('stock_levels').select('*').eq('track_inventory', true).order('product_name').order('variant_name')) as StockRow[];
  const q = one(s.q).trim().toLowerCase(), category = one(s.category), level = one(s.level), product = one(s.product);
  const live = all.filter((r) => r.status !== 'archived');
  const rows = all.filter((r) =>
    (level === 'archived' ? r.status === 'archived' : r.status !== 'archived' || r.on_hand > 0) &&
    (!product || r.product_id === product) && (!category || r.category_name === category) &&
    (!q || `${r.product_name} ${r.variant_name ?? ''} ${r.sku ?? ''}`.toLowerCase().includes(q)) &&
    (level === 'low' ? r.status === 'active' && stockLevel(r) !== 'In stock' : level === 'out' ? r.available <= 0 : level === 'in' ? r.available > 0 : true));
  const sum = (f: (r: StockRow) => number) => live.reduce((n, r) => n + f(r), 0);
  const totals: [string, number][] = [['On hand', sum((r) => r.on_hand)], ['Reserved', sum((r) => r.reserved)], ['Available', sum((r) => r.available)], ['Low stock', live.filter((r) => r.status === 'active' && stockLevel(r) === 'Low stock').length], ['Out of stock', live.filter((r) => r.status === 'active' && stockLevel(r) === 'Out of stock').length]];
  const key = (r: StockRow) => `${r.product_id}:${r.variant_id ?? ''}`;
  const name = (r: StockRow) => `${r.product_name}${r.variant_name ? `, ${r.variant_name}` : ''}`;
  const picked = product ? all.filter((r) => r.product_id === product) : [];

  return (
    <>
      <PageHead title="Inventory"><a className="btn btn-ghost" href="/admin/inventory/export?report=stock">Download stock (CSV)</a></PageHead>
      <Tabs items={inventoryTabs} current="/admin/inventory" />
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">{totals.map(([k, n]) => <div key={k} className="panel !p-4"><dt className="text-quiet">{k}</dt><dd className="text-2xl font-semibold tabular-nums">{n}</dd></div>)}</dl>

      <details className="panel mb-6" open={Boolean(product) || undefined}><summary className="font-semibold text-plum">Change stock</summary>
        {all.length === 0 ? <p className="mt-3 text-quiet">Add a product with &quot;Count stock&quot; ticked first.</p> :
          <ActionForm action={adjustStock} submit="Save stock change" className="mt-4 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Select label="Product or option" name="item" defaultValue={picked.length === 1 ? key(picked[0]) : ''} required><option value="">Choose one</option>{(picked.length ? picked : all).map((r) => <option key={key(r)} value={key(r)}>{name(r)} ({r.on_hand} on hand)</option>)}</Select>
              <Select label="What happened" name="type"><option value="stock_received">Stock received or made</option><option value="opening_balance">Opening count</option><option value="customer_return">Customer return</option><option value="damaged">Damaged</option><option value="stocktake_correction">Stocktake: I counted this many</option><option value="manual_increase">Add for another reason</option><option value="manual_decrease">Remove for another reason</option></Select>
              <Field label="Quantity" name="quantity" type="number" min={0} required hint="For a stocktake, the number on the shelf." />
              <Field className="lg:col-span-2" label="Reason" name="reason" required minLength={3} maxLength={300} />
              <Field label="Reference (optional)" name="reference" maxLength={120} hint="An invoice or order number." />
            </div>
          </ActionForm>}
      </details>

      <form className="mb-5 flex flex-wrap items-end gap-3">
        <div className="field"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={one(s.q)} placeholder="Name, option or code" /></div>
        <div className="field"><label htmlFor="category">Category</label><select id="category" name="category" className="input" defaultValue={category}><option value="">All</option>{[...new Set(all.map((r) => r.category_name).filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="field"><label htmlFor="level">Level</label><select id="level" name="level" className="input" defaultValue={level}><option value="">All</option><option value="in">In stock</option><option value="low">Low or out</option><option value="out">Out of stock</option><option value="archived">Archived</option></select></div>
        <button className="btn btn-ghost">Filter</button>{(q || category || level || product) && <Link className="link self-center" href="/admin/inventory">Clear</Link>}
      </form>
      {rows.length === 0 ? <Empty>Nothing matches these filters.</Empty> : (
        <div className="table-scroll"><table className="table"><thead><tr><th>Product</th><th>Code</th><th className="num">On hand</th><th className="num">Reserved</th><th className="num">Available</th><th className="num">Low at</th><th>Level</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
          {rows.map((r) => { const l = stockLevel(r), alert = l !== 'In stock' && r.status === 'active'; return <tr key={key(r)}><td><Link className="link font-semibold" href={`/admin/products/${r.product_id}`}>{r.product_name}</Link>{r.variant_name && <span className="block">{r.variant_name}</span>}{r.status !== 'active' && <span className="block text-sm text-quiet">{r.status === 'draft' ? 'Draft' : 'Not sold'}</span>}</td><td>{r.sku ?? ''}</td><td className="num">{r.on_hand}</td><td className="num">{r.reserved}</td><td className="num font-semibold">{r.available}</td><td className="num">{r.low_stock_threshold}</td><td>{r.status === 'active' || l === 'In stock' ? <Badge>{l}</Badge> : <span className="text-quiet">Not on sale</span>}{alert && r.low_stock_reviewed_at && <span className="block text-sm text-quiet">Reviewed</span>}</td><td className="whitespace-nowrap"><Link className="link" href={`/admin/inventory/history?product=${r.product_id}`}>History</Link>{alert && !r.low_stock_reviewed_at && <ActionForm inline action={reviewAlert.bind(null, r.product_id, r.variant_id)} submit="Mark reviewed" tone="link" />}</td></tr>; })}
        </tbody></table></div>
      )}
    </>
  );
}
