'use client';
import { useState } from 'react';

export function CopyLink({ url, label = 'Copy link' }: { url: string; label?: string }) {
  const [done, setDone] = useState('');
  return (
    <button type="button" className="btn btn-ghost" onClick={async () => {
      try { await navigator.clipboard.writeText(url); setDone('Copied'); } catch { window.prompt('Copy this link:', url); }
      setTimeout(() => setDone(''), 2000);
    }}><span aria-live="polite">{done || label}</span></button>
  );
}
