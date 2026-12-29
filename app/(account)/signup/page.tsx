import type { Metadata } from 'next';
import Link from 'next/link';
import { signUp } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Field } from '@/components/Field';

export const metadata: Metadata = { title: 'Create an account' };
export default function SignUp() {
  return (
    <div className="max-w-md"><h1>Create an account</h1>
      <ActionForm action={signUp} submit="Create account" className="mt-7 grid gap-5">
        <Field label="Full name" name="name" autoComplete="name" required maxLength={120} />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
      </ActionForm>
      <p className="mt-7">Already have one? <Link className="link" href="/login">Sign in</Link></p>
    </div>
  );
}
