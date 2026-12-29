import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addEnquiryNote, changeEnquiryStatus, createQuote } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { Area, Field, Select } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';
import { date, dateTime, money, sentence } from '@/lib/format';
import { whatsappLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Enquiry' };
export default async function Enquiry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await adminDb();
  const e = check(await db.from('custom_enquiries').select('*, notes:enquiry_notes(*), quotes:orders(id, order_number, total, status, payment_status, quote_accepted_at)').eq('id', id).maybeSingle());
  if (!e) notFound();
  // Links to the private pictures work for ten minutes.
  const { data: images } = e.inspiration_paths.length ? await db.storage.from('enquiries').createSignedUrls(e.inspiration_paths, 600) : { data: [] };
  const facts: [string, string | null][] = [['Occasion', e.occasion], ['Event date', e.event_date && date(e.event_date)], ['Colours or outfit', e.colours], ['Quantity', e.quantity && String(e.quantity)], ['Budget', e.budget]];
  return (
    <>
      <PageHead back={['/admin/enquiries', 'All enquiries']} title={e.enquiry_number}><Badge>{e.status}</Badge></PageHead>
      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid min-w-0 gap-6">
          <section className="panel"><h2>Request</h2><p className="mt-3 whitespace-pre-line">{e.description}</p>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2 [&_dt]:text-sm [&_dt]:text-quiet">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {/* eslint-disable @next/next/no-img-element -- private, short-lived links must not go through the public image cache */}
            {images && images.length > 0 && <ul className="mt-5 flex flex-wrap gap-3">{images.map((i, n) => i.signedUrl && <li key={i.path}><a href={i.signedUrl} target="_blank" rel="noreferrer"><img src={i.signedUrl} alt={`Customer's inspiration picture ${n + 1}`} className="h-52 w-40 rounded-md object-cover" /></a></li>)}</ul>}
          </section>
          <section className="panel"><h2>Quotes</h2>
            <ul className="mt-3 grid gap-2">{e.quotes.map((q: { id: string; order_number: string; total: number; payment_status: string; quote_accepted_at: string | null }) => <li key={q.id}><Link className="link font-semibold" href={`/admin/orders/${q.id}`}>{q.order_number}</Link>, {money(q.total)}, {q.payment_status === 'paid' ? 'paid' : q.quote_accepted_at ? 'accepted' : 'waiting for the customer'}</li>)}</ul>
            <details className="mt-4" open={e.quotes.length === 0}><summary className="font-semibold text-plum">Make a quote</summary>
              <ActionForm action={createQuote.bind(null, id)} submit="Make quote" className="mt-4 grid gap-4">
                <Field label="What you will make" name="title" required maxLength={200} placeholder="e.g. Champagne lace hand fan" />
                <div className="grid gap-4 sm:grid-cols-3"><Field label="Quantity" name="quantity" type="number" min={1} defaultValue={e.quantity ?? 1} required /><Field label="Price each, GH₵" name="unit_price" inputMode="decimal" required /><Field label="Delivery fee, GH₵" name="delivery_fee" inputMode="decimal" defaultValue="0" /></div>
                <Area label="Details for the customer (optional)" name="note" maxLength={2000} hint="Colours, finish, when it will be ready. The customer sees this." />
              </ActionForm></details>
          </section>
          <section className="panel"><h2>Notes for staff</h2><ul className="my-4 grid gap-4">{[...e.notes].reverse().map((n: { id: string; body: string; created_at: string }) => <li key={n.id}><p className="whitespace-pre-line">{n.body}</p><span className="text-sm text-quiet">{dateTime(n.created_at)}</span></li>)}</ul><ActionForm action={addEnquiryNote.bind(null, id)} submit="Add note" clear className="grid gap-4"><Area label="Note" name="body" required maxLength={3000} /></ActionForm></section>
        </div>
        <div className="grid min-w-0 gap-6">
          <section className="panel"><h2 className="mb-4">Status</h2><ActionForm action={changeEnquiryStatus.bind(null, id)} submit="Save status" className="grid gap-4"><Select key={e.status} label="Status" name="status" defaultValue={e.status}>{['new', 'reviewing', 'quoted', 'accepted', 'declined', 'completed'].map((s) => <option key={s} value={s}>{sentence(s)}</option>)}</Select></ActionForm></section>
          <section className="panel"><h2 className="mb-3">Customer</h2><p>{e.customer_name}</p><p>{e.phone}</p>{e.email && <p className="break-all"><a className="link" href={`mailto:${e.email}`}>{e.email}</a></p>}<a className="btn mt-5" href={whatsappLink(e.phone, `Hello ${e.customer_name}, this is Luxii Bridals about your custom design enquiry ${e.enquiry_number}.`)} target="_blank" rel="noreferrer">Message on WhatsApp</a><p className="mt-4 text-sm text-quiet">Sent {dateTime(e.created_at)}</p></section>
        </div>
      </div>
    </>
  );
}
