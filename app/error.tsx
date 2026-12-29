'use client';
import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="wrap section"><h1>This page did not load</h1><p className="lead mt-4">Something went wrong on our side. Your bag is safe.</p>
      <div className="mt-7 flex flex-wrap gap-3"><button className="btn" onClick={reset}>Try again</button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload is wanted after an error */}
        <a className="btn btn-ghost" href="/">Go to the home page</a></div>
      {error.digest && <p className="mt-6 text-sm text-quiet">Error code {error.digest}</p>}
    </main>
  );
}
