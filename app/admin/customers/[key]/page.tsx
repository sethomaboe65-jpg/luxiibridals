import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, PageHead } from '@/components/admin';
import { adminDb, check } from '@/lib/admin';
import { date, money } from '@/lib/format';
import { whatsappLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Customer' };
export default async function Customer({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!/^\d{1,9}$/.test(key)) notFound();
  const db = await adminDb();
  const c = check(await db.from('customer_directory').select('*').eq('phone_key', key).maybeSingle());
  if (!c) notFound();
  // Phone numbers are typed with different spacing, so match digits in any layout.
  const pattern = `%${key.split('').join('%')}`;
  const same = (r: { phone: string }) => r.phone.replace(/\D/g, '').slice(-9) === key;
  const [orders, enquiries] = await Promise.all([
    db.from('orders').select('id, order_number, phone, status, payment_status, total, needs_pricing, created_at').like('phone', pattern).order('created_at', { ascending: false }),
    db.from('custom_enquiries').select('id, enquiry_number, phone, status, description, created_at').like('phone', pattern).order('created_at', { ascending: false }),
  ]);
  const o = check(orders).filter(same), e = check(enquiries).filter(same);
  return (
    <>
      <PageHead back={['/admin/customers', 'All customers']} title={c.customer_name}><a className="btn" href={whatsappLink(c.phone)} target="_blank" rel="noreferrer">Message on WhatsApp</a></PageHead>
      <p className="mb-6">{c.phone}{c.email && <>, <a className="link" href={`mailto:${c.email}`}>{c.email}</a></>}</p>
      {o.length > 0 && <section className="mb-7"><h2 className="mb-3">Orders</h2><div className="table-scroll"><table className="table"><tbody>{o.map((x) => <tr key={x.id}><td><Link className="link" href={`/admin/orders/${x.id}`}>{x.order_number}</Link></td><td>{date(x.created_at)}</td><td><Badge>{x.status}</Badge></td><td><Badge>{x.payment_status}</Badge></td><td className="num">{x.needs_pricing ? 'To price' : money(x.total)}</td></tr>)}</tbody></table></div></section>}
      {e.length > 0 && <section><h2 className="mb-3">Enquiries</h2><div className="table-scroll"><table className="table"><tbody>{e.map((x) => <tr key={x.id}><td className="whitespace-nowrap"><Link className="link" href={`/admin/enquiries/${x.id}`}>{x.enquiry_number}</Link></td><td className="whitespace-nowrap">{date(x.created_at)}</td><td><span className="line-clamp-2">{x.description}</span></td><td><Badge>{x.status}</Badge></td></tr>)}</tbody></table></div></section>}
    </>
  );
}
