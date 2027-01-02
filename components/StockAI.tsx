'use client';
import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { askStock, refreshBrief } from '@/app/admin/inventory/actions';
import type { ActionState } from '@/lib/errors';

const lost: ActionState = { error: 'That did not work. Check your connection and try again.' };

/** Writes a new summary on request, or by itself when the last one is a day old. */
export function BriefRefresh({ stale }: { stale: boolean }) {
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  const router = useRouter(), asked = useRef(false);
  const run = (auto: boolean) => start(async () => { const r = await refreshBrief(auto).catch(() => lost); setState(r); if (r.ok) router.refresh(); });
  useEffect(() => { if (stale && !asked.current) { asked.current = true; run(true); } });
  return (
    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
      <button type="button" className="link inline-flex min-h-10 items-center gap-2 font-semibold" disabled={busy} onClick={() => run(false)}><RefreshCw size={16} aria-hidden className={busy ? 'animate-spin' : ''} />{busy ? 'Reading your stock…' : 'Write a new summary'}</button>
      <span role="status" className={state.error ? 'error' : 'text-quiet'}>{state.error ?? state.ok}</span>
    </span>
  );
}

const ideas = ['What should I make this week?', 'What is not selling?', 'How did this month compare with last month?'];
export function AskStock() {
  const [q, setQ] = useState(''), [asked, setAsked] = useState('');
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  const ask = (text: string) => { setQ(text); setAsked(text); setState({}); start(async () => setState(await askStock(text).catch(() => lost))); };
  return (
    <section className="panel">
      <h2>Ask about your stock</h2>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); if (q.trim()) ask(q.trim()); }}>
        <label htmlFor="ask" className="sr-only">Your question</label>
        <input id="ask" className="input !w-auto min-w-0 flex-1 basis-56" maxLength={300} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a question" />
        <button className="btn" disabled={busy}>{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      {!asked && <ul className="mt-3 grid gap-1">{ideas.map((i) => <li key={i}><button type="button" className="link min-h-9 text-left" onClick={() => ask(i)}>{i}</button></li>)}</ul>}
      <div role="status">{state.error ? <p className="error mt-4">{state.error}</p> : state.ok && <div className="mt-4"><p className="font-semibold">{asked}</p><p className="mt-1 whitespace-pre-line">{state.ok}</p></div>}</div>
    </section>
  );
}
