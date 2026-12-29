import Link from 'next/link';
import { Badge, PageHead } from '@/components/admin';
import { adminDb, check } from '@/lib/admin';
import { emailReady } from '@/lib/email';
import { dateTime, money } from '@/lib/format';
import { paystackReady } from '@/lib/paystack';
import { parseSettings, policyNames, type PolicyKey } from '@/lib/settings';
import { serviceClient } from '@/lib/supabase/service';

export default async function Overview() {
  const db = await adminDb();
  // Free any unpaid holds first so the numbers below are current.
  await serviceClient().rpc('expire_stale_reservations');
  const head = { count: 'exact', head: true } as const;
  const [fresh, awaiting, paid, enquiries, stock, attention, activity, recent, settings, active, zones] = await Promise.all([
    db.from('orders').select('id', head).eq('status', 'pending'),
    db.from('orders').select('id', head).in('payment_status', ['unpaid', 'pending', 'failed']).eq('payment_open', true).neq('status', 'cancelled'),
    db.from('orders').select('id', head).eq('payment_status', 'paid').not('status', 'in', '(completed,cancelled)'),
    db.from('custom_enquiries').select('id', head).in('status', ['new', 'reviewing']),
    db.from('stock_levels').select('available, low_stock_threshold, low_stock_reviewed_at').eq('track_inventory', true).eq('status', 'active'),
    db.from('orders').select('id, order_number, attention').not('attention', 'is', null).order('updated_at', { ascending: false }).limit(10),
    db.from('order_events').select('id, message, created_at, order:orders(id, order_number)').order('created_at', { ascending: false }).limit(10),
    db.from('orders').select('id, order_number, customer_name, status, payment_status, total, needs_pricing, created_at').order('created_at', { ascending: false }).limit(6),
    db.from('store_settings').select('key, value'),
    db.from('products').select('id, images:product_images(id)').eq('status', 'active'),
    db.from('delivery_zones').select('id', head).eq('active', true),
  ]);
  const low = check(stock).filter((s) => s.available <= s.low_stock_threshold && !s.low_stock_reviewed_at).length;
  const s = parseSettings(check(settings));
  const missing = (Object.keys(policyNames) as PolicyKey[]).filter((k) => !s.policies[k]);
  const products = check(active);
  const todo = [
    products.length === 0 && ['Publish your first product', '/admin/products'],
    products.some((p) => p.images.length === 0) && ['Add photos to every published product', '/admin/products'],
    missing.length > 0 && [`Write your ${missing.map((k) => policyNames[k].toLowerCase()).join(', ')} ${missing.length === 1 ? 'page' : 'pages'}`, '/admin/content'],
    !zones.count && ['Add delivery options and fees', '/admin/settings'],
    !paystackReady() && ['Connect Paystack to take online payments (see the README)', ''],
    !emailReady() && ['Connect email to send confirmations (see the README)', ''],
    emailReady() && !s.notifications.order_email && ['Choose where new order emails go', '/admin/settings'],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <PageHead title="Overview" />
      {check(attention).length > 0 && <section className="notice notice-bad mb-6"><h2>Needs your attention</h2><ul className="mt-2 grid gap-1">{check(attention).map((o) => <li key={o.id}><Link className="link font-semibold" href={`/admin/orders/${o.id}`}>{o.order_number}</Link>: {o.attention}</li>)}</ul></section>}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {([['New orders', fresh.count, '/admin/orders?status=pending'], ['Awaiting payment', awaiting.count, '/admin/orders?payment=awaiting'], ['Paid, to fulfil', paid.count, '/admin/orders?payment=paid'], ['Open enquiries', enquiries.count, '/admin/enquiries'], ['Low or out of stock', low, '/admin/inventory?level=low']] as const).map(([label, n, href]) => (
          <div key={label} className="panel relative hover:border-plum"><dt><Link href={href} className="after:absolute after:inset-0">{label}</Link></dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{n ?? 0}</dd></div>
        ))}
      </dl>
      {todo.length > 0 && <section className="panel mt-6"><h2>Before you open</h2><ul className="mt-3 grid list-disc gap-1.5 pl-5">{todo.map(([label, href]) => <li key={label}>{href ? <Link className="link" href={href}>{label}</Link> : label}</li>)}</ul></section>}
      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section><h2 className="mb-3">Latest orders</h2>
          {check(recent).length === 0 ? <div className="panel text-quiet">Orders will show here as they come in.</div> :
            <div className="table-scroll"><table className="table"><thead><tr><th>Order</th><th>Customer</th><th>Progress</th><th>Payment</th><th className="num">Total</th></tr></thead><tbody>
              {check(recent).map((o) => <tr key={o.id}><td className="whitespace-nowrap"><Link className="link" href={`/admin/orders/${o.id}`}>{o.order_number}</Link></td><td>{o.customer_name}</td><td><Badge>{o.status}</Badge></td><td><Badge>{o.payment_status}</Badge></td><td className="num">{o.needs_pricing ? 'To price' : money(o.total)}</td></tr>)}
            </tbody></table></div>}
        </section>
        <section><h2 className="mb-3">Recent activity</h2>
          <ul className="panel grid gap-3">{check(activity).length === 0 && <li className="text-quiet">Nothing yet.</li>}{check(activity).map((a) => { const o = a.order as unknown as { id: string; order_number: string }; return <li key={a.id}><Link className="link" href={`/admin/orders/${o.id}`}>{o.order_number}</Link> {a.message}<span className="block text-sm text-quiet">{dateTime(a.created_at)}</span></li>; })}</ul>
        </section>
      </div>
    </>
  );
}
