import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { resetPassword } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Field } from '@/components/Field';
import { currentUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Choose a new password' };
export default async function Reset() {
  if (!(await currentUser())) redirect('/forgot-password');
  return (
    <div className="max-w-md"><h1>Choose a new password</h1>
      <ActionForm action={resetPassword} submit="Save password" className="mt-7 grid gap-5"><Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." /></ActionForm>
    </div>
  );
}
