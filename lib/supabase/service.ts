import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseUrl } from '@/lib/env';

/**
 * Bypasses the database's access rules. Only for server code that has already
 * checked its input: checkout, payment results, enquiries, rate limits.
 */
export function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set.');
  return createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
