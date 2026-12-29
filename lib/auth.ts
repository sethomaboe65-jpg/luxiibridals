import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { isConfigured } from '@/lib/env';
import { userClient } from '@/lib/supabase/server';

/** The signed-in person, with the token's signature checked. */
export const currentUser = cache(async () => {
  if (!isConfigured) return null;
  const db = await userClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims?.sub) return null;
  return { id: data.claims.sub, email: typeof data.claims.email === 'string' ? data.claims.email : '', db };
});

/**
 * Every admin page, action and download calls this first. The role is read from
 * the database each time, so removing an admin takes effect at once. The
 * returned client still acts as that person, so the access rules check again.
 */
export const requireAdmin = cache(async () => {
  if (!isConfigured) redirect('/login');
  const user = await currentUser();
  if (!user) redirect('/login?next=/admin');
  const { data, error } = await user.db.rpc('is_admin');
  if (error || data !== true) notFound();
  return user;
});
