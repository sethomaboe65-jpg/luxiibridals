import { after } from 'next/server';
import { revalidateTag } from 'next/cache';
import { emailOrder } from '@/lib/email';
import { isConfigured } from '@/lib/env';
import { handleWebhook } from '@/lib/payments';
import { paystackReady, validSignature } from '@/lib/paystack';
import { STORE_TAG } from '@/lib/supabase/public';
import { serviceClient } from '@/lib/supabase/service';

export async function POST(request: Request) {
  if (!isConfigured || !paystackReady()) return new Response('Not set up', { status: 503 });
  const raw = await request.text();
  if (!validSignature(raw, request.headers)) return new Response('Bad signature', { status: 401 });
  try {
    const s = await handleWebhook(serviceClient(), raw);
    if (['paid', 'refunded'].includes(s.result)) revalidateTag(STORE_TAG, 'max');
    if (s.result === 'paid' && s.order_id) after(() => emailOrder(s.order_id!, 'paid'));
    return Response.json({ received: true });
  } catch (e) {
    // A 500 makes Paystack deliver the event again later.
    console.error('[luxii] webhook failed:', (e as Error).message);
    return new Response('Try again', { status: 500 });
  }
}
