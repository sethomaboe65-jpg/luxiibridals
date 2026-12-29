'use server';
import { after } from 'next/server';
import { updateTag } from 'next/cache';
import { currentUser } from '@/lib/auth';
import { isConfigured } from '@/lib/env';
import { emailOrder } from '@/lib/email';
import { errorCode, friendly } from '@/lib/errors';
import { beginPayment } from '@/lib/payments';
import { paystackReady } from '@/lib/paystack';
import { allowed, TOO_MANY } from '@/lib/rate-limit';
import { serviceClient } from '@/lib/supabase/service';
import { STORE_TAG } from '@/lib/supabase/public';
import { checkoutSchema, fieldErrors, type CheckoutInput, type FieldErrors } from '@/lib/validation';

/**
 * The browser sends which pieces and how many. It never sends a price that is
 * used: create_order() looks every price up and works the total out itself.
 */
export async function placeOrder(input: CheckoutInput): Promise<{ url?: string; errors?: FieldErrors }> {
  if (!isConfigured) return { errors: { form: 'The shop is not open yet.' } };
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  if (parsed.data.method === 'online' && !paystackReady()) return { errors: { form: 'Online payment is not available. Choose WhatsApp instead.' } };
  if (!(await allowed('checkout', 12, 600))) return { errors: { form: TOO_MANY } };

  const db = serviceClient();
  const user = await currentUser();
  const { data, error } = await db.rpc('create_order', { p: { ...parsed.data, customer_id: user?.id ?? null } });
  if (error) {
    const code = errorCode(error);
    updateTag(STORE_TAG);
    return { errors: { [code === 'DELIVERY_REQUIRED' ? 'delivery_zone_id' : 'form']: friendly(error) } };
  }
  updateTag(STORE_TAG);
  after(() => emailOrder(data.id, 'placed'));

  const orderPage = `/order/${data.token}`;
  if (parsed.data.method === 'whatsapp') return { url: orderPage };
  const payment = await beginPayment(db, data.token);
  return { url: payment.url ?? `${orderPage}?payment=retry` };
}
