import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Empty, PAGE, PageHead, pageOf, Pager, Tabs } from '@/components/admin';
import { adminDb, check, one, searchTerm, type Search } from '@/lib/admin';
import { dateTime, money, sentence } from '@/lib/format';

export const metadata: Metadata = { title: 'Orders' };
const statuses = ['pending', 'confirmed', 'processing', 'ready', 'shipped', 'completed', 'cancelled'];
export default async function Orders({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const q = searchTerm(s.q), status = statuses.includes(one(s.status)) ? one(s.status) : '', payment = ['awaiting', 'paid', 'refunded'].includes(one(s.payment)) ? one(s.payment) : '', page = pageOf(s.page);
  let query = db.from('orders').select('id, order_number, source, customer_name, phone, status, payment_status, total, needs_pricing, attention, created_at', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq('status', status);
  if (payment === 'awaiting') query = query.in('payment_status', ['unpaid', 'pending', 'failed']).eq('payment_open', true).neq('status', 'cancelled');
  if (payment === 'paid') query = query.eq('payment_status', 'paid').not('status', 'in', '(completed,cancelled)');
  if (payment === 'refunded') query = query.eq('payment_status', 'refunded');
  if (q) query = query.or(['order_number', 'customer_name', 'phone', 'email'].map((c) => `${c}.ilike."%${q}%"`).join(','));
  const result = await query;
  const rows = check(result);
  return (
    <>
      <PageHead title="Orders" />
      <Tabs current={status ? `/admin/orders?status=${status}` : payment ? `/admin/orders?payment=${payment}` : '/admin/orders'} items={[['/admin/orders', 'All'], ['/admin/orders?payment=awaiting', 'Awaiting payment'], ['/admin/orders?payment=paid', 'Paid, to fulfil'], ...statuses.map((x) => [`/admin/orders?status=${x}`, sentence(x)] as [string, string]), ['/admin/orders?payment=refunded', 'Refunded']]} />
      <form className="mb-5 flex gap-2"><input className="input max-w-xs" type="search" name="q" defaultValue={q} aria-label="Search orders" placeholder="Number, name, phone or email" /><button className="btn btn-ghost">Search</button></form>
      {rows.length === 0 ? <Empty>No orders here.</Empty> : (
        <div className="table-scroll"><table className="table"><thead><tr><th>Order</th><th>Customer</th><th>From</th><th>Progress</th><th>Payment</th><th className="num">Total</th></tr></thead><tbody>
          {rows.map((o) => <tr key={o.id}><td className="whitespace-nowrap"><Link className="link font-semibold" href={`/admin/orders/${o.id}`}>{o.order_number}</Link><span className="block text-sm text-quiet">{dateTime(o.created_at)}</span>{o.attention && <span className="badge badge-bad mt-1">Needs attention</span>}</td><td>{o.customer_name}<span className="block text-sm text-quiet">{o.phone}</span></td><td>{{ online: 'Website', whatsapp: 'WhatsApp', quote: 'Custom quote' }[o.source as string]}</td><td><Badge>{o.status}</Badge></td><td><Badge>{o.payment_status}</Badge></td><td className="num">{o.needs_pricing ? 'To price' : money(o.total)}</td></tr>)}
        </tbody></table></div>
      )}
      <Pager path="/admin/orders" params={{ q, status, payment }} page={page} count={result.count ?? 0} />
    </>
  );
}
