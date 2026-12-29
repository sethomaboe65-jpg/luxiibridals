import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signOut } from '../actions';
import { currentUser } from '@/lib/auth';
import { date, money, sentence } from '@/lib/format';

export const metadata: Metadata = { title: 'Your orders' };
export default async function Account() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/account');
  // An admin can read every order, so the filter is stated here as well as in the access rules.
  const { data: orders, error } = await user.db.from('orders').select('id, order_number, public_token, status, payment_status, total, needs_pricing, created_at').eq('customer_id', user.id).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (
    <div><div className="flex flex-wrap items-end justify-between gap-4"><h1>Your orders</h1><form action={signOut}><button className="btn btn-ghost">Sign out</button></form></div>
      <p className="mt-3 text-quiet">Signed in as {user.email}</p>
      {orders.length === 0 ? <div className="mt-9"><p className="lead">Orders you place while signed in will show here.</p><Link href="/shop" className="btn mt-6">Browse the shop</Link></div> : (
        <ul className="mt-9 border-t border-line">{orders.map((o) => (
          <li key={o.id}><Link href={`/order/${o.public_token}`} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-4 hover:text-plum"><span><strong>{o.order_number}</strong><span className="block text-quiet">{date(o.created_at)}</span></span><span className="text-right">{o.needs_pricing ? 'Price to be confirmed' : money(o.total)}<span className="block text-quiet">{sentence(o.status)}, {o.payment_status === 'paid' ? 'paid' : o.payment_status === 'refunded' ? 'refunded' : 'not paid'}</span></span></Link></li>
        ))}</ul>
      )}
    </div>
  );
}
