import type { Metadata } from 'next';
import { forgotPassword } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Field } from '@/components/Field';

export const metadata: Metadata = { title: 'Reset your password' };
export default function Forgot() {
  return (
    <div className="max-w-md"><h1>Reset your password</h1><p className="lead mt-4">We will email you a link to choose a new one.</p>
      <ActionForm action={forgotPassword} submit="Send reset link" className="mt-7 grid gap-5"><Field label="Email" name="email" type="email" autoComplete="email" required /></ActionForm>
    </div>
  );
}
