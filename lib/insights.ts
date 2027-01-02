import { money } from '@/lib/format';
import { reorderQuantity, type StockRow } from '@/lib/stock';

// Everything the inventory page knows is worked out here, from the shop's own
// numbers. The AI only puts these results into words.

export type Sale = { product_id: string | null; variant_id: string | null; quantity: number; at: string };
/** Changes to the shelf count (never to holds). */
export type Move = { product_id: string; variant_id: string | null; movement_type: string; quantity_delta: number; reason: string; created_at: string };
export type Extra = { price: number | null; image: string | null };

export type State = 'out' | 'soon' | 'low' | 'slow' | 'draft' | 'good' | 'archived';
export const stateNames: Record<State, string> = { out: 'Out of stock', soon: 'Running out', low: 'Low stock', slow: 'Not selling', draft: 'Not published', good: 'Healthy', archived: 'Not sold any more' };
export const IN_PERSON = 'Sold in person';

export type Item = Extra & {
  key: string; product_id: string; variant_id: string | null; name: string; product_name: string; variant_name: string | null; sku: string | null; category: string | null;
  on_hand: number; reserved: number; available: number; low_at: number; cost: number | null; reviewed: boolean;
  state: State; sold30: number; sold84: number; perWeek: number | null; daysLeft: number | null; make: number;
};
export type Insights = {
  items: Item[]; weeks: { start: string; units: number }[];
  totals: { onHand: number; reserved: number; retail: number; unpriced: number; cost: number; uncosted: number; sold30: number; soldBefore: number; act: number; published: number };
};

const DAY = 86_400_000;
export const WINDOW_DAYS = 84;
/** Fewer sales than this and a forecast would be a guess, so none is given. */
const MIN_SALES = 3;
const COVER_WEEKS = 6;
export const itemKey = (r: { product_id: string | null; variant_id: string | null }) => `${r.product_id}:${r.variant_id ?? ''}`;
export const fullName = (r: { product_name: string; variant_name: string | null }) => `${r.product_name}${r.variant_name ? `, ${r.variant_name}` : ''}`;
const group = <T extends { product_id: string | null; variant_id: string | null }>(rows: T[]) => {
  const m = new Map<string, T[]>();
  for (const r of rows) { const k = itemKey(r), list = m.get(k); if (list) list.push(r); else m.set(k, [r]); }
  return m;
};

export function buildInsights(stock: StockRow[], orders: Sale[], moves: Move[], extras: Map<string, Extra>, now = Date.now()): Insights {
  const start = now - WINDOW_DAYS * DAY;
  // Website orders, plus sales the owner records by hand.
  const sales = [...orders, ...moves.filter((m) => m.movement_type === 'manual_decrease' && m.reason.startsWith(IN_PERSON))
    .map((m) => ({ product_id: m.product_id, variant_id: m.variant_id, quantity: -m.quantity_delta, at: m.created_at }))]
    .map((s) => ({ ...s, ms: Date.parse(s.at) })).filter((s) => s.ms > start && s.ms <= now);
  const soldOf = group(sales), movesOf = group(moves);
  const units = (rows: { quantity: number; ms: number }[], from: number, to = 0) => rows.reduce((n, s) => n + (s.ms > now - from * DAY && s.ms <= now - to * DAY ? s.quantity : 0), 0);

  const items = stock.map((r): Item => {
    const key = itemKey(r), sold = soldOf.get(key) ?? [], mine = movesOf.get(key) ?? [];
    const shelfAt = (ms: number) => r.on_hand - mine.reduce((n, m) => n + (Date.parse(m.created_at) > ms ? m.quantity_delta : 0), 0);
    const sold30 = units(sold, 30), sold84 = units(sold, WINDOW_DAYS);
    // A piece added three weeks ago is judged on three weeks, not twelve.
    const first = Math.min(...mine.map((m) => Date.parse(m.created_at)), ...sold.map((s) => s.ms));
    const since = shelfAt(start) > 0 || !Number.isFinite(first) ? start : first;
    const weeks = Math.max(2, (now - since) / (7 * DAY));
    const perWeek = sold84 >= MIN_SALES ? sold84 / weeks : null;
    const available = Math.max(0, r.available);
    const daysLeft = perWeek ? Math.floor((available / perWeek) * 7) : null;
    const live = r.status === 'active';
    const state: State = r.status === 'archived' ? 'archived' : !live ? 'draft' : available <= 0 ? 'out' : daysLeft !== null && daysLeft <= 14 ? 'soon' : available <= r.low_stock_threshold ? 'low'
      : units(sold, 60) === 0 && shelfAt(now - 60 * DAY) > 0 ? 'slow' : 'good';
    const needs = state === 'out' || state === 'soon' || state === 'low';
    const make = needs ? Math.max(1, reorderQuantity(r), perWeek ? Math.ceil(perWeek * COVER_WEEKS) - r.available : 0) : 0;
    const extra = extras.get(key) ?? { price: null, image: null };
    return { ...extra, key, product_id: r.product_id, variant_id: r.variant_id, name: fullName(r), product_name: r.product_name, variant_name: r.variant_name, sku: r.sku, category: r.category_name,
      on_hand: r.on_hand, reserved: r.reserved, available, low_at: r.low_stock_threshold, cost: r.cost_price_ghs === null ? null : Number(r.cost_price_ghs), reviewed: Boolean(r.low_stock_reviewed_at),
      state, sold30, sold84, perWeek, daysLeft, make };
  });
  const order: State[] = ['out', 'soon', 'low', 'slow', 'good', 'draft', 'archived'];
  items.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || b.sold84 - a.sold84 || a.name.localeCompare(b.name));

  const sold = items.filter((i) => i.state !== 'archived'), held = sold.filter((i) => i.on_hand > 0), sum = (f: (i: Item) => number) => sold.reduce((n, i) => n + f(i), 0);
  return {
    items,
    weeks: Array.from({ length: WINDOW_DAYS / 7 }, (_, i) => { const from = WINDOW_DAYS - i * 7; return { start: new Date(now - from * DAY).toISOString(), units: units(sales, from, from - 7) }; }),
    totals: {
      onHand: sum((i) => i.on_hand), reserved: sum((i) => i.reserved),
      retail: sum((i) => i.on_hand * (i.price ?? 0)), unpriced: held.filter((i) => i.price === null).length,
      cost: sum((i) => i.on_hand * (i.cost ?? 0)), uncosted: held.filter((i) => i.cost === null).length,
      sold30: units(sales, 30), soldBefore: units(sales, 60, 30),
      act: items.filter((i) => i.make > 0).length, published: sold.filter((i) => i.state !== 'draft').length,
    },
  };
}

export const lasts = (i: Item) => (i.daysLeft === null ? null : i.available === 0 ? 'None left' : i.daysLeft < 14 ? `About ${Math.max(1, i.daysLeft)} ${i.daysLeft <= 1 ? 'day' : 'days'}` : i.daysLeft > 365 ? 'Over a year' : `About ${Math.round(i.daysLeft / 7)} weeks`);

export type Advice = 'make' | 'promote' | 'publish' | 'check';
export type Brief = { headline: string; summary: string; actions: { key: string; advice: Advice; why: string }[] };
const pieces = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;
const designs = (n: number) => `${n} ${n === 1 ? 'design' : 'designs'}`;

/** A plain summary built from the numbers alone. Always available, no AI needed. */
export function plainBrief({ items, totals: t }: Insights): Brief {
  const urgent = items.filter((i) => i.make > 0), slow = items.filter((i) => i.state === 'slow'), drafts = items.filter((i) => i.state === 'draft' && i.on_hand > 0);
  const best = items.filter((i) => i.state !== 'archived').sort((a, b) => b.sold30 - a.sold30)[0];
  const headline = t.published === 0 ? 'Nothing is on sale yet' : urgent.length ? `${designs(urgent.length)} ${urgent.length === 1 ? 'needs' : 'need'} restocking` : 'Your stock is in good shape';
  const change = t.sold30 - t.soldBefore;
  const summary = [
    t.onHand === 0 ? 'No stock has been counted yet. Use the count sheet to enter what is on your shelf.' : `You have ${pieces(t.onHand)} on the shelf${t.retail ? `, worth ${money(t.retail)} at your selling prices` : ''}.`,
    t.sold30 > 0 && `${pieces(t.sold30)} sold in the last 30 days${t.soldBefore ? `, ${change === 0 ? 'the same as' : `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than`} the 30 days before` : ''}.`,
    best?.sold30 > 0 && `The best seller was ${best.name}, with ${best.sold30}.`,
    slow.length > 0 && `${designs(slow.length)} on your shelf ${slow.length === 1 ? 'has' : 'have'} not sold in 60 days.`,
  ].filter(Boolean).join(' ');
  return { headline, summary, actions: [
    ...urgent.slice(0, 4).map((i) => ({ key: i.key, advice: 'make' as const, why: i.state === 'out' ? 'Sold out, so customers cannot order it.' : i.state === 'soon' ? 'At the current pace it runs out within two weeks.' : 'At or below the low stock level you set.' })),
    ...slow.slice(0, 2).map((i) => ({ key: i.key, advice: 'promote' as const, why: 'No sales in 60 days. Try a new photo or a WhatsApp status post.' })),
    ...drafts.slice(0, 2).map((i) => ({ key: i.key, advice: 'publish' as const, why: 'You have this in stock, but it is not showing in the shop.' })),
  ].slice(0, 6) };
}
