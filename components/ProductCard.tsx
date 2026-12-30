import Link from 'next/link';
import { ProductPicture } from '@/components/ProductPicture';
import { Reveal } from '@/components/Reveal';
import { QuickAdd } from '@/components/AddToBag';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';

export function priceLabel(p: Product) {
  if (p.price === null) return 'Price on request';
  const prices = p.variants.map((v) => v.price ?? 0);
  return prices.length && Math.min(...prices) !== Math.max(...prices) ? `From ${money(Math.min(...prices))}` : money(prices[0] ?? p.price);
}
export const stockLabel = (available: number | null) =>
  available === null ? 'Made to order' : available === 0 ? 'Sold out' : available <= 3 ? `Only ${available} left` : 'In stock';

export function ProductCard({ product: p, eager }: { product: Product; eager?: boolean }) {
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-blush">
        <div className="card-zoom absolute inset-0"><ProductPicture product={p} eager={eager} sizes="(min-width: 1024px) 33vw, 50vw" /></div>
        <span className="card-shine" aria-hidden="true" />
      </div>
      <h3 className="mt-4"><Link href={`/shop/${p.slug}`} className="after:absolute after:inset-0 after:content-[''] transition-colors group-hover:text-plum">{p.name}</Link></h3>
      <p className="mt-1 text-quiet">{p.category?.name}</p>
      <p className="mt-1 font-semibold">{priceLabel(p)} <span className="font-normal text-quiet">({stockLabel(p.available).toLowerCase()})</span></p>
      <div className="relative mt-3 self-start"><QuickAdd id={p.id} name={p.name} href={`/shop/${p.slug}`} hasOptions={p.variants.length > 0} soldOut={p.available === 0} /></div>
    </article>
  );
}
export const ProductGrid = ({ products }: { products: Product[] }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-7 lg:grid-cols-3 lg:gap-x-10 lg:gap-y-14">{products.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 0.1}><ProductCard product={p} eager={i < 3} /></Reveal>)}</div>
);
