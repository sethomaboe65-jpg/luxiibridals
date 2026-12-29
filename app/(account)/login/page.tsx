import type { Metadata } from 'next';
import Link from 'next/link';
import { signIn } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Field } from '@/components/Field';
import { safeNext } from '@/lib/validation';

export const metadata: Metadata = { title: 'Sign in' };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string }> }) {
  const { next, expired } = await searchParams;
  return (
    <div className="max-w-md"><h1>Sign in</h1>
      {expired && <p className="notice notice-bad mt-6">That link has expired or was already used. Ask for a new one below.</p>}
      <ActionForm action={signIn} submit="Sign in" className="mt-7 grid gap-5">
        <input type="hidden" name="next" value={safeNext(next, '')} />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="mt-7"><Link className="link" href="/forgot-password">Forgot your password?</Link></p>
      <p className="mt-2">New here? <Link className="link" href="/signup">Create an account</Link> to see your orders in one place. You can also order without one.</p>
    </div>
  );
}
