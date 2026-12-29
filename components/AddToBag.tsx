'use client';
import { useState } from 'react';
import Link from 'next/link';
import { addToBag } from '@/components/bag';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';

export function QuickAdd({ id, name, href, hasOptions, soldOut }: { id: string; name: string; href: string; hasOptions: boolean; soldOut: boolean }) {
  const [added, setAdded] = useState(false);
  const small = 'btn btn-ghost !min-h-11 !px-4 text-[.95rem]';
  if (soldOut) return <span className="inline-flex min-h-11 items-center text-quiet">Sold out</span>;
  if (hasOptions) return <Link href={href} className={small}>Choose options<span className="sr-only"> for {name}</span></Link>;
  return (
    <button type="button" className={small} onClick={() => { addToBag({ productId: id, variantId: null, quantity: 1, note: '' }); setAdded(true); setTimeout(() => setAdded(false), 2500); }}>
      <span aria-live="polite">{added ? 'Added to bag' : 'Add to bag'}</span><span className="sr-only">: {name}</span>
    </button>
  );
}

const availability = (n: number | null) =>
  n === null ? 'Made to order' : n === 0 ? 'Sold out' : n <= 3 ? `Only ${n} left` : 'In stock';

export function AddToBag({ product }: { product: Product }) {
  const { variants } = product;
  const [variantId, setVariantId] = useState<string | null>(variants.length === 1 && variants[0].available !== 0 ? variants[0].id : null);
  const [quantity, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const variant = variants.find((v) => v.id === variantId) ?? null;
  const available = variants.length ? (variant ? variant.available : product.available) : product.available;
  const price = variant ? variant.price : product.price;
  const max = available === null ? 99 : Math.max(1, available);

  return (
    <form className="mt-6 grid gap-6" onSubmit={(e) => {
      e.preventDefault();
      if (variants.length && !variant) { setMessage({ bad: true, text: 'Choose an option first.' }); return; }
      addToBag({ productId: product.id, variantId, quantity: Math.min(quantity, max), note: note.trim() });
      setMessage({ bad: false, text: `Added ${quantity} to your bag.` });
    }}>
      <p className="text-2xl font-semibold" aria-live="polite">
        {price === null ? 'Price on request' : variants.length && !variant ? `From ${money(Math.min(...variants.map((v) => v.price ?? 0)))}` : money(price)}
        <span className="ml-3 text-base font-normal text-quiet">{availability(available)}</span>
      </p>
      {price === null && <p className="notice">We agree the price with you before anything is made. Add it to your bag and send your order on WhatsApp.</p>}

      {variants.length > 0 && (
        <fieldset><legend className="mb-3">Option</legend>
          <div className="flex flex-wrap gap-2.5">
            {variants.map((v) => (
              <label key={v.id} className="chip cursor-pointer">
                <input type="radio" name="variant" className="sr-only" checked={variantId === v.id} disabled={v.available === 0}
                  onChange={() => { setVariantId(v.id); setMessage(null); setQty((q) => Math.min(q, v.available ?? 99)); }} />
                {v.name}{v.available === 0 && <span className="sr-only"> (sold out)</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="field max-w-md"><label htmlFor="note">Colour or finishing notes <span className="hint">(optional)</span></label>
        <input id="note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. match a champagne dress" /></div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="field w-28"><label htmlFor="qty">Quantity</label>
          <input id="qty" className="input" type="number" inputMode="numeric" min={1} max={max} value={quantity} disabled={available === 0}
            onChange={(e) => setQty(Math.max(1, Math.min(max, Math.trunc(Number(e.target.value)) || 1)))} /></div>
        <button className="btn grow sm:grow-0" disabled={available === 0}>{available === 0 ? 'Sold out' : 'Add to bag'}</button>
      </div>
      <p role="status" className={message?.bad ? 'error' : 'font-medium'}>
        {message?.text}{message && !message.bad && <> <Link href="/bag" className="link">View your bag</Link></>}
      </p>
    </form>
  );
}
