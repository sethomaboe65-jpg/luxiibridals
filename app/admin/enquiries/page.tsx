import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Empty, PAGE, PageHead, pageOf, Pager, Tabs } from '@/components/admin';
import { adminDb, check, one, type Search } from '@/lib/admin';
import { date, dateTime, sentence } from '@/lib/format';

export const metadata: Metadata = { title: 'Custom enquiries' };
const statuses = ['new', 'reviewing', 'quoted', 'accepted', 'declined', 'completed'];
export default async function Enquiries({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const status = statuses.includes(one(s.status)) ? one(s.status) : '', page = pageOf(s.page);
  let query = db.from('custom_enquiries').select('id, enquiry_number, customer_name, phone, occasion, event_date, description, status, created_at', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq('status', status);
  const result = await query;
  const rows = check(result);
  return (
    <>
      <PageHead title="Custom enquiries" />
      <Tabs current={status ? `/admin/enquiries?status=${status}` : '/admin/enquiries'} items={[['/admin/enquiries', 'All'], ...statuses.map((x) => [`/admin/enquiries?status=${x}`, sentence(x)] as [string, string])]} />
      {rows.length === 0 ? <Empty>Enquiries sent from the custom design page show here.</Empty> : (
        <div className="table-scroll"><table className="table"><thead><tr><th>Enquiry</th><th>Customer</th><th>Request</th><th>Event</th><th>Status</th></tr></thead><tbody>
          {rows.map((e) => <tr key={e.id}><td className="whitespace-nowrap"><Link className="link font-semibold" href={`/admin/enquiries/${e.id}`}>{e.enquiry_number}</Link><span className="block text-sm text-quiet">{dateTime(e.created_at)}</span></td><td>{e.customer_name}<span className="block text-sm text-quiet">{e.phone}</span></td><td className="min-w-60"><span className="line-clamp-2">{e.description}</span></td><td className="whitespace-nowrap">{e.event_date ? date(e.event_date) : 'Not given'}</td><td><Badge>{e.status}</Badge></td></tr>)}
        </tbody></table></div>
      )}
      <Pager path="/admin/enquiries" params={{ status }} page={page} count={result.count ?? 0} />
    </>
  );
}
