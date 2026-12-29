import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

// https://paystack.com/docs/payments/accept-payments/
const api = () => process.env.PAYSTACK_API_URL || 'https://api.paystack.co';
export const paystackReady = () => Boolean(process.env.PAYSTACK_SECRET_KEY);

async function call(path: string, init: RequestInit = {}) {
  const res = await fetch(`${api()}${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
    headers: { authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'content-type': 'application/json' },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.status) throw new Error(`Paystack ${path.split('/').slice(0, 3).join('/')} answered ${res.status}: ${body?.message ?? 'no message'}`);
  return body.data;
}

export async function initializePayment(p: { reference: string; amountPesewas: number; email: string; currency: string; callbackUrl: string; orderNumber: string }) {
  const data = await call('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      reference: p.reference,
      amount: String(p.amountPesewas),
      email: p.email,
      currency: p.currency,
      callback_url: p.callbackUrl,
      metadata: JSON.stringify({ order_number: p.orderNumber }),
      // No "channels" list: Paystack then offers whatever is switched on for the
      // merchant account, including Mobile Money.
    }),
  });
  const url = new URL(data.authorization_url);
  if (url.protocol !== 'https:' && !process.env.PAYSTACK_API_URL) throw new Error('Unexpected Paystack address.');
  return url.toString();
}

export type Verified = { reference: string; status: string; amount: number; currency: string; id: string; channel: string | null };
export async function verifyPayment(reference: string): Promise<Verified> {
  const d = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (d.reference !== reference) throw new Error('Paystack returned a different reference.');
  return { reference, status: String(d.status), amount: Number(d.amount), currency: String(d.currency), id: String(d.id), channel: d.channel ?? null };
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const hmac = (key: string, body: string) => createHmac('sha512', key).update(body).digest('hex');

/**
 * https://paystack.com/docs/payments/webhooks/
 * With PAYSTACK_WEBHOOK_SECRET (whsec_...) set, only the timestamped
 * Paystack-Signature header is accepted. Without it, the older
 * x-paystack-signature header is checked against the secret key.
 */
export function validSignature(rawBody: string, headers: Headers, now = Date.now()) {
  const signing = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (signing) {
    const parts = (headers.get('paystack-signature') ?? '').split(',').map((s) => s.trim());
    const t = parts.find((p) => p.startsWith('t='))?.slice(2) ?? '';
    if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
    const expected = hmac(signing, `${t}.${rawBody}`);
    return parts.filter((p) => p.startsWith('v1=')).some((p) => same(p.slice(p.lastIndexOf(':') + 1).replace(/^v1=/, ''), expected));
  }
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const given = headers.get('x-paystack-signature');
  return Boolean(secret && given && same(given, hmac(secret, rawBody)));
}
