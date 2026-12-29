import 'server-only';
import { createHmac } from 'node:crypto';
import { headers } from 'next/headers';
import { serviceClient } from '@/lib/supabase/service';

/** Counts tries per visitor in the database. Addresses are stored only as a keyed hash. */
export async function allowed(action: string, limit: number, windowSeconds: number, extra?: string) {
  const h = await headers();
  // Vercel sets x-real-ip itself. On another host, make sure the proxy does too.
  const who = extra ?? h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const key = createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').update(`${action}:${who.toLowerCase()}`).digest('hex');
  const { data, error } = await serviceClient().rpc('rate_limit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) console.error('[luxii] rate limit check failed:', error.message);
  return error ? false : Boolean(data);
}
export const TOO_MANY = 'Too many tries in a short time. Wait a few minutes and try again.';
