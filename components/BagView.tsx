'use client';
import Link from 'next/link';
import { removeLine, setQuantity, useBag, useReady } from '@/components/bag';
import { ProductPicture } from '@/components/ProductPicture';
import { money } from '@/lib/format';
import { priceBag, type Product } from '@/lib/types';

export function BagView({ products }: { products: Product[] }) {
  const ready = useReady();
  const bag = useBag();
  const lines = priceBag(bag, products);
  const missing = bag.length - lines.length;
  if (!ready) return <p className="py-10 text-quiet">Opening your bag…</p>;
  if (lines.length === 0) {
    return <div className="py-6"><p className="lead">{missing ? 'The pieces you saved are no longer in the shop.' : 'Your bag is empty. Add a piece you like and it will wait here for you.'}</p><Link href="/shop" className="btn mt-6">Browse the shop</Link></div>;
  }
  const quote = lines.some((l) => l.price === null);
  const subtotal = lines.reduce((n, l) => n + (l.price ?? 0) * l.quantity, 0);
  const blocked = lines.some((l) => l.problem);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_340px]">
      <ul className="border-t border-line">
        {lines.map((l) => (
          <li key={l.key} className="grid grid-cols-[84px_1fr] gap-4 border-b border-line py-5 sm:grid-cols-[104px_1fr_auto]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-t-full rounded-b-sm bg-blush [&_span]:hidden"><ProductPicture product={l.product} sizes="104px" /></div>
            <div>
              <h2 className="text-2xl"><Link href={`/shop/${l.product.slug}`} className="hover:text-plum">{l.product.name}</Link></h2>
              {l.variant && <p>{l.variant.name}</p>}
              {l.note && <p className="text-quiet">Note: {l.note}</p>}
              <p className="font-semibold">{l.price === null ? 'Price on request' : money(l.price)}</p>
              {l.problem && <p className="error mt-1">{l.problem}</p>}
            </div>
            <div className="col-start-2 flex items-center gap-4 sm:col-start-3 sm:flex-col sm:items-end">
              <div className="flex items-center rounded-full border-[1.5px] border-[#e3c3ce] bg-white">
                <button type="button" className="size-11 text-xl disabled:opacity-40" aria-label={`One fewer ${l.product.name}`} disabled={l.quantity <= 1} onClick={() => setQuantity(l.key, l.quantity - 1)}>−</button>
                <span className="min-w-7 text-center tabular-nums" aria-label={`Quantity ${l.quantity}`}>{l.quantity}</span>
                <button type="button" className="size-11 text-xl disabled:opacity-40" aria-label={`One more ${l.product.name}`} disabled={l.quantity >= (l.available ?? 99)} onClick={() => setQuantity(l.key, l.quantity + 1)}>+</button>
              </div>
              <button type="button" className="link min-h-11" onClick={() => removeLine(l.key)}>Remove<span className="sr-only"> {l.product.name}</span></button>
            </div>
          </li>
        ))}
      </ul>
      <aside className="rounded-lg bg-blush p-6">
        <h2 className="text-2xl">Summary</h2>
        <dl className="mt-4 flex justify-between text-lg"><dt>{quote ? 'Priced pieces' : 'Subtotal'}</dt><dd className="font-semibold tabular-nums">{money(subtotal)}</dd></dl>
        <p className="mt-3 text-quiet">{quote ? 'Some pieces need a price from us, so this order goes through WhatsApp.' : 'Delivery is added at checkout.'}</p>
        {missing > 0 && <p className="mt-3 text-quiet">A piece you saved is no longer in the shop, so it is not shown.</p>}
        {blocked
          ? <p className="error mt-5">Fix the pieces marked in red to continue.</p>
          : <Link href="/checkout" className="btn mt-5 w-full">Check out</Link>}
      </aside>
    </div>
  );
}
