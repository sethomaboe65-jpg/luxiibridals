'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { placeOrder } from '@/app/(shop)/checkout/actions';
import { clearBag, useBag, useReady } from '@/components/bag';
import { Area, Check, Field, Select } from '@/components/Field';
import { money } from '@/lib/format';
import { priceBag, type DeliveryZone, type Product } from '@/lib/types';
import type { FieldErrors } from '@/lib/validation';
import { orderMessage, whatsappLink } from '@/lib/whatsapp';

type Props = {
  products: Product[]; zones: DeliveryZone[]; tax: { label: string; percent: number };
  canPayOnline: boolean; preview: boolean; whatsapp: string; email: string;
};

export function CheckoutForm({ products, zones, tax, canPayOnline, preview, whatsapp, email }: Props) {
  const ready = useReady();
  const bag = useBag();
  const lines = priceBag(bag, products);
  const quote = lines.some((l) => l.price === null);
  const online = canPayOnline && !quote;
  const [method, setMethod] = useState<'online' | 'whatsapp'>('online');
  const chosen = online ? method : 'whatsapp';
  const [zoneId, setZoneId] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const summary = useRef<HTMLParagraphElement>(null);

  if (!ready) return <p className="py-10 text-quiet">Opening checkout…</p>;
  if (lines.length === 0 && !busy) return <div><p className="lead">Your bag is empty.</p><Link href="/shop" className="btn mt-6">Browse the shop</Link></div>;

  const zone = zones.find((z) => z.id === zoneId);
  const subtotal = lines.reduce((n, l) => n + (l.price ?? 0) * l.quantity, 0);
  const taxAmount = Math.round(subtotal * tax.percent) / 100;
  const total = subtotal + taxAmount + (zone?.fee ?? 0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    if (preview) {
      const message = orderMessage({
        lines: lines.map((l) => ({ name: l.product.name, variant: l.variant?.name, quantity: l.quantity, price: l.price, note: l.note })),
        name: get('name'), phone: get('phone'), address: [get('address'), get('region')].filter(Boolean).join(', '), notes: get('notes'),
      });
      window.location.assign(whatsappLink(whatsapp, message));
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const result = await placeOrder({
        method: chosen, name: get('name'), phone: get('phone'), email: get('email'), region: get('region'), address: get('address'),
        delivery_zone_id: get('delivery_zone_id'), notes: get('notes'), accept_policies: (f.get('accept_policies') === 'on') as true,
        items: lines.map((l) => ({ product_id: l.productId, variant_id: l.variantId, quantity: l.quantity, note: l.note })),
      });
      if (result.url) { clearBag(); window.location.assign(result.url); return; }
      setErrors(result.errors ?? { form: 'Something went wrong. Try again.' });
    } catch {
      setErrors({ form: 'We could not reach the shop. Check your connection and try again.' });
    }
    setBusy(false);
    requestAnimationFrame(() => summary.current?.focus());
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-10 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-9">
        <p ref={summary} tabIndex={-1} role="alert" className={Object.keys(errors).length ? 'notice notice-bad' : 'sr-only'}>
          {errors.form ?? errors.items ?? (Object.keys(errors).length ? 'Check the fields marked below.' : '')}
        </p>
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-3xl font-semibold">Your details</legend>
          <Field label="Full name" name="name" autoComplete="name" required maxLength={120} error={errors.name} />
          <Field label="Phone or WhatsApp number" name="phone" type="tel" autoComplete="tel" required error={errors.phone} />
          <Field className="sm:col-span-2" label={chosen === 'online' ? 'Email' : 'Email (optional)'} name="email" type="email" autoComplete="email" defaultValue={email} required={chosen === 'online'} error={errors.email} />
        </fieldset>
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-3xl font-semibold">Delivery</legend>
          {zones.length > 0 && (
            <Select className="sm:col-span-2" label="Delivery option" name="delivery_zone_id" value={zoneId} onChange={(e) => setZoneId(e.target.value)} required={chosen === 'online'} error={errors.delivery_zone_id}>
              <option value="">Choose one</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name}{z.note ? `, ${z.note}` : ''}: {z.fee ? money(z.fee) : 'no charge'}</option>)}
            </Select>
          )}
          <Field label="Address" name="address" autoComplete="street-address" maxLength={400} required={chosen === 'online'} error={errors.address} />
          <Field label="Town and region" name="region" autoComplete="address-level2" maxLength={80} error={errors.region} />
          {zones.length === 0 && <p className="text-quiet sm:col-span-2">Delivery is arranged with you after you order, and its cost is not included in this total.</p>}
          <Area className="sm:col-span-2" label="Notes for us (optional)" name="notes" maxLength={1000} placeholder="Event date, colours, anything we should know" error={errors.notes} />
        </fieldset>
        <fieldset className="grid gap-3">
          <legend className="mb-4 font-display text-3xl font-semibold">How would you like to order?</legend>
          {online && (
            <label className="flex cursor-pointer gap-4 rounded-lg border-[1.5px] border-line bg-white p-4 has-checked:border-plum">
              <input type="radio" name="method" className="mt-1" checked={chosen === 'online'} onChange={() => setMethod('online')} />
              <span><strong>Pay online</strong><span className="block text-quiet">Pay on Paystack&apos;s secure page with Mobile Money, card or any other way it offers you.</span></span>
            </label>
          )}
          <label className="flex cursor-pointer gap-4 rounded-lg border-[1.5px] border-line bg-white p-4 has-checked:border-plum">
            <input type="radio" name="method" className="mt-1" checked={chosen === 'whatsapp'} onChange={() => setMethod('whatsapp')} />
            <span><strong>Order on WhatsApp</strong><span className="block text-quiet">Send us your list. It is an enquiry until we confirm availability, the price and how to pay.</span></span>
          </label>
          {quote && <p className="notice">Your bag has a piece without a set price, so it cannot be paid for online yet.</p>}
        </fieldset>
        <Check name="accept_policies" required label={<>I agree to the <Link className="link" href="/policies/terms" target="_blank">terms of sale</Link>, <Link className="link" href="/policies/delivery" target="_blank">delivery</Link>, <Link className="link" href="/policies/returns" target="_blank">returns</Link> and <Link className="link" href="/policies/privacy" target="_blank">privacy</Link> policies.</>} />
        {errors.accept_policies && <p className="error">{errors.accept_policies}</p>}
      </div>

      <aside className="rounded-lg bg-blush p-6 lg:sticky lg:top-24">
        <h2 className="text-2xl">Your order</h2>
        <ul className="mt-4 grid gap-3">
          {lines.map((l) => <li key={l.key} className="flex justify-between gap-4"><span>{l.quantity} × {l.product.name}{l.variant && <span className="block text-quiet">{l.variant.name}</span>}</span><span className="tabular-nums">{l.price === null ? 'On request' : money(l.price * l.quantity)}</span></li>)}
        </ul>
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-[#ecc3d0] pt-4 [&_dd]:text-right [&_dd]:tabular-nums">
          <dt>Subtotal</dt><dd>{money(subtotal)}</dd>
          {taxAmount > 0 && <><dt>{tax.label || 'Tax'}</dt><dd>{money(taxAmount)}</dd></>}
          {zones.length > 0 && <><dt>Delivery</dt><dd>{zone ? money(zone.fee) : 'Choose above'}</dd></>}
          <dt className="text-lg font-semibold">{quote ? 'Total so far' : 'Total'}</dt><dd className="text-lg font-semibold">{money(total)}</dd>
        </dl>
        <button className="btn mt-5 w-full" disabled={busy}>{busy ? 'One moment…' : chosen === 'online' ? `Pay ${money(total)}` : 'Continue to WhatsApp'}</button>
      </aside>
    </form>
  );
}
