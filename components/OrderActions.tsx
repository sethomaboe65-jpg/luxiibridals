'use client';
import { useState } from 'react';
import Link from 'next/link';
import { acceptQuote, payOrder } from '@/app/(shop)/order/[token]/actions';
import { Check, Field } from '@/components/Field';
import type { ActionState } from '@/lib/errors';

function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => Promise<ActionState>) {
    setBusy(true); setError('');
    try {
      const r = await action();
      if (r.redirect) { window.location.assign(r.redirect); return; }
      if (r.error) setError(r.error);
    } catch { setError('We could not reach the shop. Check your connection and try again.'); }
    setBusy(false);
  }
  return { busy, error, run };
}

export function PayNow({ token, total, needsEmail }: { token: string; total: string; needsEmail: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <form className="grid justify-items-start gap-4" onSubmit={(e) => { e.preventDefault(); const email = String(new FormData(e.currentTarget).get('email') ?? ''); run(() => payOrder(token, email)); }}>
      {needsEmail && <Field className="w-full max-w-md" label="Email for your receipt" name="email" type="email" autoComplete="email" required />}
      <button className="btn" disabled={busy}>{busy ? 'Opening Paystack…' : `Pay ${total}`}</button>
      <p className="text-quiet">You pay on Paystack&apos;s secure page with Mobile Money, card or any other way it offers you.</p>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}

export function AcceptQuote({ token }: { token: string }) {
  const { busy, error, run } = useAction();
  return (
    <form className="notice grid justify-items-start gap-4" onSubmit={(e) => { e.preventDefault(); run(() => acceptQuote(token)); }}>
      <p>Check the details and the total. Accept the quote to continue to payment, or message us to change something.</p>
      <Check name="accept" required label={<>I accept this quote and the <Link className="link" href="/policies/terms" target="_blank">terms of sale</Link>.</>} />
      <button className="btn" disabled={busy}>{busy ? 'One moment…' : 'Accept quote'}</button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
