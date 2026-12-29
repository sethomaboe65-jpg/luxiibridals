import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addOrderNote, changeStatus, clearAttention, recordPayment, recordRefund, savePrices } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { CopyLink } from '@/components/CopyLink';
import { Area, Check, Field, Select } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';
import { siteUrl } from '@/lib/env';
import { date, dateTime, money, sentence } from '@/lib/format';
import { whatsappLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Order' };
type Item = { id: string; product_name: string; variant_name: string | null; sku: string | null; quantity: number; unit_price: number | null; line_total: number | null; note: string | null };
type Attempt = { id: string; provider: string; reference: string; amount_ghs: number; status: string; channel: string | null; note: string | null; created_at: string };
type Note = { id: string; kind: string; body: string; author: string; created_at: string };
type Event = { id: string; message: string; actor: string | null; created_at: string };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await adminDb();
  const o = check(await db.from('orders').select('*, items:order_items(*), attempts:payment_attempts(*), notes:order_notes(*), events:order_events(*), enquiry:custom_enquiries(id, enquiry_number)').eq('id', id).maybeSingle());
  if (!o) notFound();
  const staff = new Map(check(await db.from('profiles').select('id, full_name').eq('role', 'admin')).map((p) => [p.id, p.full_name || 'Staff']));
  const items = o.items as Item[];
  const by = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);
  const link = `${siteUrl}/order/${o.public_token}`;
  const locked = ['paid', 'refunded'].includes(o.payment_status) || o.status === 'cancelled';
  const next = o.status === 'shipped' ? ['shipped', 'completed', 'cancelled'] : ['pending', 'confirmed', 'processing', 'ready', 'shipped', 'completed', 'cancelled'];
  const message = o.payment_open && !locked
    ? `Hello ${o.customer_name}, your Luxii Bridals ${o.source === 'quote' ? 'quote' : 'order'} ${o.order_number} is ready. The total is ${money(o.total)}. See the details and pay here: ${link}`
    : `Hello ${o.customer_name}, this is Luxii Bridals about your order ${o.order_number}: ${link}`;

  return (
    <>
      <PageHead back={['/admin/orders', 'All orders']} title={o.order_number}><Badge>{o.status}</Badge><Badge>{o.payment_status}</Badge></PageHead>
      {o.attention && <div className="notice notice-bad mb-6 flex flex-wrap items-center justify-between gap-3"><p>{o.attention}</p><ActionForm action={clearAttention.bind(null, id)} submit="Mark as dealt with" tone="link" /></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid min-w-0 gap-6">
          <section className="panel"><h2 className="mb-4">Pieces and price</h2>
            {locked ? (
              <ul>{items.map((i) => <li key={i.id} className="flex justify-between gap-4 border-b border-line py-3"><ItemName i={i} /><span className="tabular-nums">{i.line_total === null ? 'Not priced' : money(i.line_total)}</span></li>)}</ul>
            ) : (
              <ActionForm action={savePrices.bind(null, id)} submit="Save prices" className="grid gap-4">
                {items.map((i) => <div key={i.id} className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4"><ItemName i={i} /><div className="field w-40"><label htmlFor={i.id}>Price each, GH₵</label><input id={i.id} name={`price-${i.id}`} className="input" inputMode="decimal" required defaultValue={i.unit_price ?? ''} /></div></div>)}
                <Field className="w-40" label="Delivery fee, GH₵" name="delivery_fee" inputMode="decimal" defaultValue={o.delivery_fee} />
                <Check name="open_payment" defaultChecked={o.payment_open} label="Let the customer pay online" hint="The order link then shows a payment button." />
              </ActionForm>
            )}
            <dl className="mt-5 ml-auto grid w-60 grid-cols-[1fr_auto] gap-y-1 [&_dd]:text-right [&_dd]:tabular-nums"><dt>Subtotal</dt><dd>{money(o.subtotal)}</dd><dt>Delivery</dt><dd>{money(o.delivery_fee)}</dd>{Number(o.tax_amount) > 0 && <><dt>{o.tax_label || 'Tax'}</dt><dd>{money(o.tax_amount)}</dd></>}<dt className="font-semibold">Total</dt><dd className="font-semibold">{o.needs_pricing ? 'Not priced yet' : money(o.total)}</dd></dl>
          </section>

          <section className="panel"><h2 className="mb-4">Payment</h2>
            {(o.attempts as Attempt[]).length > 0 && <div className="table-scroll mb-5"><table className="table"><thead><tr><th>Date</th><th>How</th><th>Result</th><th className="num">Amount</th></tr></thead><tbody>{(o.attempts as Attempt[]).sort(by).map((a) => <tr key={a.id}><td className="whitespace-nowrap">{dateTime(a.created_at)}</td><td>{a.provider === 'manual' ? 'Recorded by hand' : `Paystack${a.channel ? `, ${sentence(a.channel).toLowerCase()}` : ''}`}<span className="block text-sm break-all text-quiet">{a.note ?? a.reference}</span></td><td><Badge>{a.status === 'success' ? 'paid' : a.status}</Badge></td><td className="num">{money(a.amount_ghs)}</td></tr>)}</tbody></table></div>}
            {!locked && !o.needs_pricing && <details><summary className="font-semibold text-plum">Record a payment made outside the website</summary><ActionForm action={recordPayment.bind(null, id)} submit={`Record ${money(o.total)} as paid`} confirm={`Mark ${o.order_number} as paid? Check the money has arrived first.`} className="mt-4 grid gap-4"><Field label="How it was paid" name="note" required minLength={3} hint="For example the MoMo transaction ID, or who took the cash." /></ActionForm></details>}
            {o.payment_status === 'paid' && <details><summary className="font-semibold text-plum">Record a full refund</summary><ActionForm action={recordRefund.bind(null, id)} submit="Record refund" confirm="Record this order as fully refunded? This does not send any money." className="mt-4 grid gap-4"><p>Send the money back first, in Paystack or by hand. Refunds made in Paystack are normally recorded here by themselves.</p><Field label="How it was refunded" name="note" required minLength={3} /></ActionForm></details>}
            {o.needs_pricing && <p className="text-quiet">Price every piece to open payment.</p>}
          </section>

          <section className="panel"><h2 className="mb-4">Notes for staff</h2>
            <ul className="mb-5 grid gap-4">{(o.notes as Note[]).sort(by).map((n) => <li key={n.id}>{n.kind === 'materials' && <strong className="block">Materials</strong>}<p className="whitespace-pre-line">{n.body}</p><span className="text-sm text-quiet">{staff.get(n.author) ?? 'Staff'}, {dateTime(n.created_at)}</span></li>)}</ul>
            <ActionForm action={addOrderNote.bind(null, id)} submit="Add note" clear className="grid gap-4"><Area label="Note" name="body" required maxLength={3000} /><Select label="About" name="kind"><option value="internal">This order</option><option value="materials">Materials needed (does not change stock)</option></Select></ActionForm>
          </section>
        </div>

        <div className="grid min-w-0 gap-6">
          <section className="panel"><h2 className="mb-4">Progress</h2>
            {o.status === 'completed' ? <p className="text-quiet">This order is complete.</p> :
              <ActionForm action={changeStatus.bind(null, id)} submit="Save status" className="grid gap-4"><Select key={o.status} label="Status" name="status" defaultValue={o.status}>{next.map((s) => <option key={s} value={s}>{sentence(s)}</option>)}</Select><Field label="Note (optional)" name="note" maxLength={500} /></ActionForm>}
            <p className="mt-4 text-quiet">Stock: {{ none: 'nothing held yet', reserved: 'held for this order', deducted: 'taken off the shelf count', released: 'released' }[o.stock_state as string]}{o.reserved_until && `, until ${dateTime(o.reserved_until)}`}</p>
          </section>
          <section className="panel"><h2 className="mb-4">Customer</h2>
            <dl className="grid gap-3 [&_dt]:text-sm [&_dt]:text-quiet"><div><dt>Name</dt><dd>{o.customer_name}</dd></div><div><dt>Phone</dt><dd>{o.phone}</dd></div>{o.email && <div><dt>Email</dt><dd className="break-all"><a className="link" href={`mailto:${o.email}`}>{o.email}</a></dd></div>}{(o.delivery_address || o.delivery_zone_name) && <div><dt>Delivery</dt><dd>{[o.delivery_address, o.region].filter(Boolean).join(', ')}{o.delivery_zone_name && <span className="block">{o.delivery_zone_name}</span>}</dd></div>}{o.customer_notes && <div><dt>Notes</dt><dd className="whitespace-pre-line">{o.customer_notes}</dd></div>}{o.enquiry && <div><dt>From enquiry</dt><dd><Link className="link" href={`/admin/enquiries/${o.enquiry.id}`}>{o.enquiry.enquiry_number}</Link></dd></div>}{o.source === 'quote' && <div><dt>Quote</dt><dd>{o.quote_accepted_at ? `Accepted ${date(o.quote_accepted_at)}` : 'Not accepted yet'}</dd></div>}</dl>
            <div className="mt-5 flex flex-wrap gap-2"><a className="btn" href={whatsappLink(o.phone, message)} target="_blank" rel="noreferrer">Message on WhatsApp</a><CopyLink url={link} label="Copy order link" /></div>
          </section>
          <section className="panel"><h2 className="mb-4">History</h2><ul className="grid gap-3">{(o.events as Event[]).sort(by).map((e) => <li key={e.id}>{e.message}<span className="block text-sm text-quiet">{dateTime(e.created_at)}{e.actor && staff.has(e.actor) && `, ${staff.get(e.actor)}`}</span></li>)}</ul></section>
        </div>
      </div>
    </>
  );
}
const ItemName = ({ i }: { i: Item }) => <span className="min-w-0"><strong>{i.quantity} × {i.product_name}</strong>{i.variant_name && <span className="block">{i.variant_name}</span>}{i.sku && <span className="block text-sm text-quiet">{i.sku}</span>}{i.note && <span className="block text-quiet">Note: {i.note}</span>}</span>;
