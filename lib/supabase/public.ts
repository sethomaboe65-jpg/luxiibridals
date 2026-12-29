import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseKey, supabaseUrl } from '@/lib/env';

export const STORE_TAG = 'store';

/** Reads the shop exactly as an anonymous visitor would, cached for a minute. */
export function publicClient() {
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, next: { revalidate: 60, tags: [STORE_TAG] } }) },
  });
}
