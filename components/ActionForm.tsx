'use client';
import { useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { shrinkForm } from '@/components/compress';
import type { ActionState } from '@/lib/errors';

/**
 * Sends a form to a server action, shows the result beside the button, and
 * keeps what was typed if something needs fixing.
 */
export function ActionForm({ action, submit, children, className, confirm, clear = false, tone = 'btn', inline = false }: {
  action: (state: ActionState, form: FormData) => Promise<ActionState | void>;
  submit: string; children?: ReactNode; className?: string; confirm?: string; clear?: boolean; tone?: string; inline?: boolean;
}) {
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <form className={className} onSubmit={(e) => {
      e.preventDefault();
      if (confirm && !window.confirm(confirm)) return;
      const el = e.currentTarget;
      const form = new FormData(el, (e.nativeEvent as SubmitEvent).submitter);
      start(async () => {
        try {
          const r = (await action({}, await shrinkForm(form))) ?? {};
          setState(r);
          if (r.redirect) router.push(r.redirect);
          if (r.ok && clear) el.reset();
        } catch (err) {
          // Next.js signals redirects by throwing; those must pass through.
          if (err && typeof err === 'object' && 'digest' in err) throw err;
          setState({ error: err instanceof Error ? err.message : 'That did not work. Try again.' });
        }
      });
    }}>
      {children}
      <div className={inline ? 'flex flex-wrap items-center gap-2' : 'flex flex-wrap items-center gap-4'}>
        <button className={tone} disabled={busy}>{busy ? 'Saving…' : submit}</button>
        <span role="status" className={state.error ? 'error' : 'text-[.95rem] font-medium text-[#1d5138]'}>{state.error ?? state.ok}</span>
      </div>
    </form>
  );
}
