'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isConfigured } from '@/lib/env';
import { friendly, type ActionState } from '@/lib/errors';
import { beginPayment } from '@/lib/payments';
import { paystackReady } from '@/lib/paystack';
import { allowed, TOO_MANY } from '@/lib/rate-limit';
import { serviceClient } from '@/lib/supabase/service';

const uuid = z.uuid();

export async function payOrder(token: string, email: string): Promise<ActionState> {
  if (!isConfigured || !paystackReady() || !uuid.safeParse(token).success) return { error: 'Online payment is not available. Message us on WhatsApp.' };
  if (email && !z.email().safeParse(email).success) return { error: 'Enter a full email address.' };
  if (!(await allowed('pay', 12, 600))) return { error: TOO_MANY };
  const r = await beginPayment(serviceClient(), token, email);
  if (r.error) revalidatePath(`/order/${token}`);
  return r.url ? { redirect: r.url } : { error: r.error };
}

export async function acceptQuote(token: string): Promise<ActionState> {
  if (!isConfigured || !uuid.safeParse(token).success) return { error: 'This quote is no longer open.' };
  if (!(await allowed('quote', 12, 600))) return { error: TOO_MANY };
  const { error } = await serviceClient().rpc('accept_quote', { p_token: token });
  if (error) return { error: friendly(error) };
  revalidatePath(`/order/${token}`);
  return { ok: 'Quote accepted.' };
}
