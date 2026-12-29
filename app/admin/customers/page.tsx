import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PAGE, PageHead, pageOf, Pager } from '@/components/admin';
import { adminDb, check, searchTerm, type Search } from '@/lib/admin';
import { date, money } from '@/lib/format';

export const metadata: Metadata = { title: 'Customers' };
export default async function Customers({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const q = searchTerm(s.q), page = pageOf(s.page);
  let query = db.from('customer_directory').select('*', { count: 'exact' }).order('last_seen', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (q) {
    const digits = q.replace(/\D/g, '').slice(-9);
    query = query.or([`customer_name.ilike."%${q}%"`, `email.ilike."%${q}%"`, ...(digits.length > 3 ? [`phone_key.ilike."%${digits}%"`] : [])].join(','));
  }
  const result = await query;
  const rows = check(result);
  return (
    <>
      <PageHead title="Customers" /><p className="mb-5 text-quiet">Everyone who has ordered or sent an enquiry, matched by phone number. Use these details only to help with their orders.</p>
      <form className="mb-5 flex gap-2"><input className="input max-w-xs" type="search" name="q" defaultValue={q} aria-label="Search customers" placeholder="Name, phone or email" /><button className="btn btn-ghost">Search</button></form>
      {rows.length === 0 ? <Empty>No customers match.</Empty> : <div className="table-scroll"><table className="table"><thead><tr><th>Name</th><th>Contact</th><th className="num">Orders</th><th className="num">Enquiries</th><th className="num">Paid</th><th>Last seen</th></tr></thead><tbody>
        {rows.map((c) => <tr key={c.phone_key}><td><Link className="link font-semibold" href={`/admin/customers/${c.phone_key}`}>{c.customer_name}</Link></td><td>{c.phone}{c.email && <span className="block text-sm text-quiet">{c.email}</span>}</td><td className="num">{c.orders}</td><td className="num">{c.enquiries}</td><td className="num">{money(c.paid_ghs)}</td><td className="whitespace-nowrap">{date(c.last_seen)}</td></tr>)}
      </tbody></table></div>}
      <Pager path="/admin/customers" params={{ q }} page={page} count={result.count ?? 0} />
    </>
  );
}
