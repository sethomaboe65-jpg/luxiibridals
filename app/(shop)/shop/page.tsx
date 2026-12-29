import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { ProductGrid } from '@/components/ProductCard';
import { getCategories, getProducts } from '@/lib/catalogue';

export const metadata: Metadata = { title: 'Shop', description: 'Browse handmade bridal fans, fascinators, hatinators, tiaras, headbands and floral craft.', alternates: { canonical: '/shop' } };

type Query = { category?: string; q?: string; sort?: string };
const sorts = { new: 'Newest', low: 'Price, low to high', high: 'Price, high to low' } as const;

export default async function Shop({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 80) : '';
  const sort = typeof query.sort === 'string' && query.sort in sorts ? query.sort : 'new';
  const [all, categories] = await Promise.all([getProducts(), getCategories()]);
  const current = categories.find((c) => c.slug === query.category);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  let list = all.filter((p) => {
    const text = `${p.name} ${p.description} ${p.category?.name ?? ''} ${p.variants.map((v) => v.name).join(' ')}`.toLowerCase();
    return (!current || p.category?.slug === current.slug) && words.every((w) => text.includes(w));
  });
  // Pieces without a set price go after the priced ones.
  if (sort !== 'new') list = [...list].sort((a, b) => (a.price === null ? 1 : b.price === null ? -1 : sort === 'low' ? a.price - b.price : b.price - a.price));

  const href = (category?: string) => {
    const s = new URLSearchParams({ ...(category && { category }), ...(q && { q }), ...(sort !== 'new' && { sort }) }).toString();
    return s ? `/shop?${s}` : '/shop';
  };

  return (
    <div className="wrap section !pt-12">
      <h1>{current?.name ?? 'The collection'}</h1>
      {current?.description && <p className="lead mt-4">{current.description}</p>}
      <nav aria-label="Filter by category" className="mt-8 flex flex-wrap gap-2.5">
        <Link className="chip" href={href()} aria-current={!current || undefined}>All</Link>
        {categories.map((c) => <Link key={c.slug} className="chip" href={href(c.slug)} aria-current={c === current || undefined}>{c.name}</Link>)}
      </nav>
      <form action="/shop" className="mt-5 flex flex-wrap items-end gap-3">
        {current && <input type="hidden" name="category" value={current.slug} />}
        <div className="field w-full sm:w-72"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={q} placeholder="e.g. gold tiara" /></div>
        {all.some((p) => p.price !== null) && <div className="field w-full sm:w-56"><label htmlFor="sort">Sort by</label><select id="sort" name="sort" className="input" defaultValue={sort}>{Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}
        <button className="btn btn-ghost"><Search size={18} aria-hidden /> Search</button>
      </form>
      <p className="mt-7 mb-8 text-quiet" role="status">{list.length} {list.length === 1 ? 'piece' : 'pieces'}{q && ` matching “${q}”`}</p>
      {list.length ? <ProductGrid products={list} /> : (
        <div><p className="lead">{q ? 'Nothing matches that search. Try a shorter word, or clear it to see everything.' : 'There is nothing here yet. We can still make one for you.'}</p>
          <div className="mt-6 flex flex-wrap gap-3">{q && <Link href="/shop" className="btn">Clear search</Link>}<Link href="/custom" className="btn btn-ghost">Ask for a custom piece</Link></div></div>
      )}
    </div>
  );
}
