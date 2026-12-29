import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { siteUrl } from '@/lib/env';
import { errorCode, friendly } from '@/lib/errors';
import { initializePayment, verifyPayment, type Verified } from '@/lib/paystack';

export type Settled = { result: string; order_id?: string; token?: string; order_number?: string };
/** Every reference start_payment() makes looks like this. */
export const OUR_REFERENCE = /^LB[a-f0-9]{32}$/;
type Rpc = Pick<SupabaseClient, 'rpc'>;

/** Starts one payment try and returns the Paystack page to send the customer to. */
export async function beginPayment(db: Rpc, token: string, email?: string): Promise<{ url?: string; error?: string; code?: string | null }> {
  const { data, error } = await db.rpc('start_payment', { p_token: token, p_email: email || null });
  if (error) return { error: friendly(error), code: errorCode(error) };
  try {
    const url = await initializePayment({
      reference: data.reference, amountPesewas: Number(data.amount_pesewas), email: data.email, currency: data.currency,
      callbackUrl: `${siteUrl}/checkout/return`, orderNumber: data.order_number,
    });
    return { url };
  } catch (e) {
    console.error('[luxii] could not start payment:', (e as Error).message);
    return { error: 'The payment page could not be opened. Your order is saved, so you can try again from here.', code: 'PROVIDER' };
  }
}

/** The only route to "paid" for online orders: ask Paystack, then let the database compare. */
export async function confirmPayment(db: Rpc, reference: string, verify: (r: string) => Promise<Verified> = verifyPayment): Promise<Settled> {
  const v = await verify(reference);
  const { data, error } = await db.rpc('settle_payment', {
    p_reference: reference, p_status: v.status, p_amount_pesewas: v.amount, p_currency: v.currency, p_provider_id: v.id, p_channel: v.channel,
  });
  if (error) throw new Error(error.message);
  return data as Settled;
}

/** Handles one signed webhook. Throws if it should be delivered again. */
export async function handleWebhook(db: Rpc, rawBody: string, verify: (r: string) => Promise<Verified> = verifyPayment): Promise<Settled> {
  const event = JSON.parse(rawBody) as { event?: string; data?: Record<string, unknown> };
  const type = String(event.event ?? '');
  const d = event.data ?? {};
  if (type !== 'charge.success' && type !== 'refund.processed') return { result: 'ignored' };

  const reference = String(type === 'charge.success' ? d.reference ?? '' : d.transaction_reference ?? '');
  // The Paystack account may also take payments that have nothing to do with this shop.
  if (!OUR_REFERENCE.test(reference)) return { result: 'ignored' };
  const key = `${type}:${d.id ?? createHash('sha256').update(rawBody).digest('hex')}`;
  // Only what is needed to trace the event. Customer details are left out.
  const summary = { id: d.id ?? null, status: d.status ?? null, amount: d.amount ?? null, currency: d.currency ?? null };
  const begun = await db.rpc('begin_payment_event', { p_key: key, p_type: type, p_reference: reference, p_summary: summary });
  if (begun.error) throw new Error(begun.error.message);
  if (!begun.data) return { result: 'already_handled' };

  let settled: Settled;
  if (type === 'charge.success') {
    settled = await confirmPayment(db, reference, verify);
    if (settled.result === 'not_complete') throw new Error('Paystack has not finished this payment yet.');
  } else {
    const { data, error } = await db.rpc('settle_refund', { p_reference: reference, p_amount_pesewas: Math.round(Number(d.amount) || 0) });
    if (error) throw new Error(error.message);
    settled = { result: String(data) };
  }
  const done = await db.rpc('finish_payment_event', { p_key: key, p_result: settled.result });
  if (done.error) throw new Error(done.error.message);
  return settled;
}
