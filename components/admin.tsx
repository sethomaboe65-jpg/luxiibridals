import Link from 'next/link';
import type { ReactNode } from 'react';
import { sentence } from '@/lib/format';

const tones: Record<string, string> = {
  paid: 'good', completed: 'good', active: 'good', accepted: 'good', 'In stock': 'good', confirmed: 'good', shipped: 'good', approved: 'good',
  pending: 'warn', new: 'warn', reviewing: 'warn', quoted: 'warn', draft: 'warn', 'Low stock': 'warn',
  failed: 'bad', cancelled: 'bad', 'Out of stock': 'bad', refunded: 'bad', declined: 'bad',
};
export const Badge = ({ children }: { children: string }) => <span className={`badge ${tones[children] ? `badge-${tones[children]}` : ''}`}>{sentence(children)}</span>;

export const PageHead = ({ title, children, back }: { title: ReactNode; children?: ReactNode; back?: [string, string] }) => (
  <div className="mb-6">{back && <Link href={back[0]} className="link mb-3 inline-block">{back[1]}</Link>}<div className="flex flex-wrap items-center justify-between gap-4"><h1>{title}</h1><div className="flex flex-wrap items-center gap-2">{children}</div></div></div>
);
export const Empty = ({ children }: { children: ReactNode }) => <div className="panel text-quiet">{children}</div>;

export const Tabs = ({ items, current }: { items: [string, string][]; current: string }) => (
  <nav aria-label="Filter" className="mb-5 flex flex-wrap gap-2">{items.map(([href, label]) => <Link key={href} href={href} className="chip !min-h-10 !rounded-lg !px-3.5 !text-[.95rem]" aria-current={href === current || undefined}>{label}</Link>)}</nav>
);

export const PAGE = 40;
export function Pager({ path, params, page, count }: { path: string; params: Record<string, string>; page: number; count: number }) {
  if (count <= PAGE) return null;
  const href = (p: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(p) })}`;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-4">
      {page > 1 && <Link className="link" href={href(page - 1)}>Previous</Link>}
      <span className="text-quiet">Page {page} of {Math.ceil(count / PAGE)}</span>
      {page * PAGE < count && <Link className="link" href={href(page + 1)}>Next</Link>}
    </nav>
  );
}
export const pageOf = (v: unknown) => Math.max(1, Math.min(1000, Math.trunc(Number(v)) || 1));
