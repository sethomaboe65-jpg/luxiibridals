import 'server-only';
import { siteUrl } from '@/lib/env';
import { money } from '@/lib/format';
import { parseSettings } from '@/lib/settings';
import { serviceClient } from '@/lib/supabase/service';

export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Returns true only when the provider accepted the message. */
async function send(to: string, subject: string, text: string) {
  if (!emailReady() || !to) return false;
  try {
    const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
    });
    if (!res.ok) console.error('[luxii] email refused:', res.status);
    return res.ok;
  } catch (e) {
    console.error('[luxii] email failed:', (e as Error).message);
    return false;
  }
}

async function ownerAddress() {
  const { data } = await serviceClient().from('store_settings').select('key, value').eq('key', 'notifications');
  return parseSettings(data ?? []).notifications.order_email;
}

export async function emailOrder(orderId: string, moment: 'placed' | 'paid') {
  if (!emailReady()) return;
  const db = serviceClient();
  const { data: o } = await db.from('orders').select('*, items:order_items(product_name, variant_name, quantity, line_total)').eq('id', orderId).single();
  if (!o) return;
  const lines = o.items.map((i: { product_name: string; variant_name: string | null; quantity: number; line_total: number | null }) =>
    `${i.quantity} x ${i.product_name}${i.variant_name ? ` (${i.variant_name})` : ''}: ${i.line_total === null ? 'price to be confirmed' : money(i.line_total)}`);
  const total = o.needs_pricing ? 'Total: to be confirmed' : `Total: ${money(o.total)}`;

  const owner = await ownerAddress();
  await send(owner, `${moment === 'paid' ? 'Paid' : 'New'} order ${o.order_number}`,
    [`${o.customer_name}, ${o.phone}`, '', ...lines, total, '', `${siteUrl}/admin/orders/${o.id}`].join('\n'));

  if (moment === 'paid' && o.email && !o.confirmation_emailed_at) {
    const sent = await send(o.email, `Your Luxii Bridals order ${o.order_number}`,
      [`Hello ${o.customer_name},`, '', 'Thank you. We have received your payment.', '', ...lines,
        ...(Number(o.delivery_fee) ? [`Delivery: ${money(o.delivery_fee)}`] : []), total, '',
        `See your order: ${siteUrl}/order/${o.public_token}`, '', 'Luxii Bridals'].join('\n'));
    if (sent) {
      await db.from('orders').update({ confirmation_emailed_at: new Date().toISOString() }).eq('id', o.id);
      await db.rpc('log_order', { p_order: o.id, p_kind: 'email', p_message: 'Payment confirmation emailed to the customer.' });
    }
  }
}

export async function emailEnquiry(number: string, name: string) {
  if (!emailReady()) return;
  await send(await ownerAddress(), `New custom enquiry ${number}`, `${name} sent a custom design enquiry.\n\n${siteUrl}/admin/enquiries`);
}
