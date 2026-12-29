import { after, NextResponse, type NextRequest } from 'next/server';
import { revalidateTag } from 'next/cache';
import { emailOrder } from '@/lib/email';
import { isConfigured, siteUrl } from '@/lib/env';
import { confirmPayment, OUR_REFERENCE } from '@/lib/payments';
import { STORE_TAG } from '@/lib/supabase/public';
import { serviceClient } from '@/lib/supabase/service';

/** Arriving here proves nothing, so the payment is checked with Paystack first. */
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get('reference') ?? '';
  if (!isConfigured || !OUR_REFERENCE.test(reference)) return NextResponse.redirect(`${siteUrl}/contact`);
  const db = serviceClient();
  // Only references we issued are looked up, so this cannot be used to query Paystack.
  const { data: attempt } = await db.from('payment_attempts').select('order:orders(public_token)').eq('reference', reference).maybeSingle();
  if (!attempt) return NextResponse.redirect(`${siteUrl}/contact`);
  const token = (attempt.order as unknown as { public_token: string }).public_token;
  let note = 'checking';
  try {
    const s = await confirmPayment(db, reference);
    if (s.result === 'paid') {
      revalidateTag(STORE_TAG, 'max');
      after(() => emailOrder(s.order_id!, 'paid'));
    }
    note = s.result === 'failed' ? 'failed' : s.result === 'not_complete' ? 'incomplete' : 'done';
  } catch (e) {
    console.error('[luxii] payment check failed:', (e as Error).message);
  }
  return NextResponse.redirect(`${siteUrl}/order/${token}?payment=${note}`);
}
