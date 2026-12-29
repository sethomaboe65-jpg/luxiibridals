import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AcceptQuote, PayNow } from '@/components/OrderActions';
import { getSettings } from '@/lib/catalogue';
import { isConfigured } from '@/lib/env';
import { date, money } from '@/lib/format';
import { paystackReady } from '@/lib/paystack';
import { serviceClient } from '@/lib/supabase/service';
import { orderMessage, whatsappLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false }, referrer: 'no-referrer' };

const progress: Record<string, string> = {
  pending: 'Received', confirmed: 'Confirmed', processing: 'Being made', ready: 'Ready', shipped: 'On its way', completed: 'Completed', cancelled: 'Cancelled',
};
type Item = { id: string; product_name: string; variant_name: string | null; quantity: number; unit_price: number | null; line_total: number | null; note: string | null };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ payment?: string }> }) {
  const { token } = await params;
  const { payment } = await searchParams;
  if (!isConfigured || !/^[0-9a-f-]{36}$/.test(token)) notFound();
  // The long random link is the key to this page. Only the columns shown are read.
  const { data: o, error } = await serviceClient().from('orders')
    .select(`order_number, source, customer_name, phone, delivery_address, region, delivery_zone_name, customer_notes, subtotal, delivery_fee,
      tax_label, tax_amount, total, needs_pricing, payment_open, quote_accepted_at, status, payment_status, email, created_at, confirmation_emailed_at,
      items:order_items(id, product_name, variant_name, quantity, unit_price, line_total, note)`)
    .eq('public_token', token).maybeSingle();
  if (error) throw new Error(error.message);
  if (!o) notFound();
  const { contact } = await getSettings();
  const items = o.items as Item[];
  const paid = o.payment_status === 'paid';
  const cancelled = o.status === 'cancelled';
  const isQuote = o.source === 'quote';
  const unaccepted = isQuote && !o.quote_accepted_at && !cancelled && !paid;
  const payable = o.payment_open && !o.needs_pricing && !paid && !cancelled && !unaccepted && o.payment_status !== 'refunded' && Number(o.total) > 0;

  const message = o.source === 'whatsapp' && !payable
    ? orderMessage({
        orderNumber: o.order_number, name: o.customer_name, phone: o.phone, address: [o.delivery_address, o.region].filter(Boolean).join(', '),
        delivery: o.delivery_zone_name, deliveryFee: Number(o.delivery_fee), total: Number(o.total), notes: o.customer_notes,
        lines: items.map((i) => ({ name: i.product_name, variant: i.variant_name, quantity: i.quantity, price: i.unit_price === null ? null : Number(i.unit_price), note: i.note })),
      })
    : `Hello Luxii Bridals, I have a question about ${isQuote ? 'quote' : 'order'} ${o.order_number}.`;
  const send = o.source === 'whatsapp' && o.status === 'pending' && !payable && !paid;

  const heading = cancelled ? (o.payment_status === 'refunded' ? 'This order was refunded' : 'This order was cancelled')
    : paid ? 'Thank you. Your payment is in' : send ? 'One last step: send us your list'
    : unaccepted ? 'Your quote from Luxii Bridals' : payable ? 'Your order is waiting for payment' : 'We have your order';

  return (
    <div className="wrap section !pt-12">
      <h1>{heading}</h1>
      <p className="lead mt-4">{isQuote ? 'Quote' : 'Order'} <strong className="text-ink">{o.order_number}</strong>, {date(o.created_at)}. Keep this page&apos;s link to come back to it.</p>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-7">
          {!paid && payment === 'failed' && <p className="notice notice-bad" role="alert">That payment did not go through, and we have not marked this order as paid. You can try again.</p>}
          {!paid && payment === 'incomplete' && <p className="notice" role="status">The payment was not finished. If you approved a Mobile Money prompt, wait a minute and refresh this page.</p>}
          {!paid && payment === 'checking' && <p className="notice" role="status">We are still confirming your payment with Paystack. Refresh this page in a minute. Please do not pay twice.</p>}
          {!paid && payment === 'retry' && <p className="notice notice-bad" role="alert">The payment page could not be opened. Your order is saved, so you can try again here.</p>}
          {paid && <p className="notice notice-good">{o.confirmation_emailed_at ? `We emailed a confirmation to ${o.email}.` : 'We will be in touch about your order.'}</p>}
          {send && <div className="notice"><p>Your order is saved as {o.order_number}, but we see it sooner when you send it. This is an enquiry until we confirm availability, the price and how to pay.</p><a className="btn mt-4" href={whatsappLink(contact.whatsapp, message)} target="_blank" rel="noreferrer">Send on WhatsApp</a></div>}
          {unaccepted && <AcceptQuote token={token} />}
          {payable && (paystackReady() ? <PayNow token={token} total={money(o.total)} needsEmail={!o.email} /> : <p className="notice">Message us on WhatsApp to arrange payment.</p>)}

          <section><h2 className="text-3xl">{unaccepted ? 'What the quote covers' : 'What you ordered'}</h2>
            <ul className="mt-4 border-t border-line">{items.map((i) => (
              <li key={i.id} className="flex justify-between gap-6 border-b border-line py-4"><span><strong>{i.quantity} × {i.product_name}</strong>{i.variant_name && <span className="block">{i.variant_name}</span>}{i.note && <span className="block text-quiet">Note: {i.note}</span>}</span><span className="whitespace-nowrap tabular-nums">{i.line_total === null ? 'To be priced' : money(i.line_total)}</span></li>
            ))}</ul>
          </section>
          {isQuote && o.customer_notes && <section><h2 className="text-3xl">Details</h2><p className="prose-text mt-3">{o.customer_notes}</p></section>}
        </div>

        <aside className="rounded-lg bg-blush p-6">
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 [&_dd]:text-right [&_dd]:tabular-nums">
            <dt>Progress</dt><dd>{progress[o.status]}</dd>
            <dt>Payment</dt><dd>{paid ? 'Paid' : o.payment_status === 'refunded' ? 'Refunded' : o.payment_status === 'pending' ? 'Not confirmed yet' : 'Not paid'}</dd>
            {!o.needs_pricing && <><dt className="mt-3 border-t border-[#ecc3d0] pt-3">Subtotal</dt><dd className="mt-3 border-t border-[#ecc3d0] pt-3">{money(o.subtotal)}</dd></>}
            {Number(o.tax_amount) > 0 && <><dt>{o.tax_label || 'Tax'}</dt><dd>{money(o.tax_amount)}</dd></>}
            {Number(o.delivery_fee) > 0 && <><dt>Delivery</dt><dd>{money(o.delivery_fee)}</dd></>}
            <dt className="text-lg font-semibold">Total</dt><dd className="text-lg font-semibold">{o.needs_pricing ? 'To be confirmed' : money(o.total)}</dd>
          </dl>
          {!send && <a className="btn btn-ghost mt-6 w-full" href={whatsappLink(contact.whatsapp, message)} target="_blank" rel="noreferrer">Ask about this order</a>}
          <Link href="/shop" className="link mt-5 inline-block">Back to the shop</Link>
        </aside>
      </div>
    </div>
  );
}
