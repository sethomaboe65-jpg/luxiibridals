import type { Metadata } from 'next';
import Link from 'next/link';
import { getSettings } from '@/lib/catalogue';

export const metadata: Metadata = { title: 'Questions', alternates: { canonical: '/faq' } };
export default async function Faq() {
  const { faq } = await getSettings();
  return (
    <div className="wrap section !pt-12"><h1>Questions</h1>
      <div className="mt-9 max-w-3xl border-t border-line">
        {faq.items.map((f) => (
          <details key={f.question} className="group border-b border-line">
            <summary className="flex items-center justify-between gap-4 py-5 font-display text-2xl font-semibold marker:content-none">{f.question}<span aria-hidden className="text-3xl leading-none text-plum transition-transform group-open:rotate-45">+</span></summary>
            <p className="prose-text pb-6">{f.answer}</p>
          </details>
        ))}
      </div>
      <p className="mt-9">Something else? <Link className="link" href="/contact">Contact us</Link>.</p>
    </div>
  );
}
