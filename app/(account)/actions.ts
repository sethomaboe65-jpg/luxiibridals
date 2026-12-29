'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isConfigured, siteUrl } from '@/lib/env';
import type { ActionState } from '@/lib/errors';
import { allowed, TOO_MANY } from '@/lib/rate-limit';
import { userClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/validation';

const email = z.email();
const text = (f: FormData, k: string) => String(f.get(k) ?? '');
const notOpen = { error: 'Accounts open once the database is connected. See the README.' };

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isConfigured) return notOpen;
  const address = text(form, 'email').trim();
  if (!email.safeParse(address).success || !text(form, 'password')) return { error: 'Enter your email and password.' };
  // Limited both by visitor and by account, so neither can be guessed at speed.
  if (!(await allowed('login', 10, 900)) || !(await allowed('login-account', 10, 900, address))) return { error: TOO_MANY };
  const db = await userClient();
  const { error } = await db.auth.signInWithPassword({ email: address, password: text(form, 'password') });
  if (error) {
    return { error: error.code === 'email_not_confirmed' ? 'Confirm your email first. We sent you a link when you signed up.' : 'That email and password do not match.' };
  }
  const { data: admin } = await db.rpc('is_admin');
  redirect(safeNext(form.get('next'), admin === true ? '/admin' : '/account'));
}

export async function signUp(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isConfigured) return notOpen;
  const name = text(form, 'name').trim().slice(0, 120);
  const address = text(form, 'email').trim();
  if (!name || !email.safeParse(address).success) return { error: 'Enter your name and a full email address.' };
  if (text(form, 'password').length < 10) return { error: 'Use at least 10 characters for your password.' };
  if (!(await allowed('signup', 5, 3600))) return { error: TOO_MANY };
  const db = await userClient();
  const { data, error } = await db.auth.signUp({ email: address, password: text(form, 'password'), options: { data: { full_name: name }, emailRedirectTo: `${siteUrl}/auth/confirm?next=/account` } });
  if (error) return { error: error.code === 'weak_password' ? 'Choose a stronger password.' : 'We could not create the account. Check the details and try again.' };
  if (data.session) redirect('/account');
  return { ok: 'Check your email for a link to finish. If you already have an account, sign in instead.' };
}

export async function forgotPassword(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isConfigured) return notOpen;
  const address = text(form, 'email').trim();
  if (!email.safeParse(address).success) return { error: 'Enter a full email address.' };
  if (!(await allowed('reset', 5, 3600))) return { error: TOO_MANY };
  const db = await userClient();
  const { error } = await db.auth.resetPasswordForEmail(address, { redirectTo: `${siteUrl}/auth/confirm?next=/reset-password` });
  if (error) console.error('[luxii] reset email:', error.message);
  return { ok: 'If that email has an account, a reset link is on its way.' };
}

export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isConfigured) return notOpen;
  if (text(form, 'password').length < 10) return { error: 'Use at least 10 characters for your password.' };
  const db = await userClient();
  const { error } = await db.auth.updateUser({ password: text(form, 'password') });
  if (error) return { error: error.code === 'same_password' ? 'Choose a password you have not used here before.' : 'That did not work. Ask for a new reset link and try again.' };
  redirect('/account');
}

export async function signOut() {
  if (isConfigured) await (await userClient()).auth.signOut();
  redirect('/');
}
