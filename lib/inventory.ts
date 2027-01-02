import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { check, every } from '@/lib/admin';
import { mediaUrl } from '@/lib/env';
import { buildInsights, itemKey, WINDOW_DAYS, type Extra, type Move, type Sale } from '@/lib/insights';
import type { StockRow } from '@/lib/stock';

export async function loadInsights(db: SupabaseClient) {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
  type Line = Omit<Sale, 'at'> & { order: { paid_at: string } };
  type P = { id: string; price_ghs: number | null; price_on_request: boolean; images: { path: string; sort_order: number }[]; variants: { id: string; price_adjustment_ghs: number }[] };
  const [stock, lines, moves, products] = await Promise.all([
    every<StockRow>((a, b) => db.from('stock_levels').select('*').eq('track_inventory', true).order('product_id').order('variant_id').range(a, b)),
    every<Line>((a, b) => db.from('order_items').select('product_id, variant_id, quantity, order:orders!inner(paid_at)').eq('order.payment_status', 'paid').gt('order.paid_at', since).not('product_id', 'is', null).order('id').range(a, b)),
    every<Move>((a, b) => db.from('inventory_movements').select('product_id, variant_id, movement_type, quantity_delta, reason, created_at').eq('bucket', 'on_hand').gt('created_at', since).order('id').range(a, b)),
    every<P>((a, b) => db.from('products').select('id, price_ghs, price_on_request, images:product_images(path, sort_order), variants:product_variants(id, price_adjustment_ghs)').order('id').range(a, b)),
  ]);
  const extras = new Map<string, Extra>();
  for (const p of products) {
    const first = [...p.images].sort((a, b) => a.sort_order - b.sort_order)[0], image = first ? mediaUrl(first.path) : null;
    const price = p.price_on_request || p.price_ghs === null ? null : Number(p.price_ghs);
    extras.set(itemKey({ product_id: p.id, variant_id: null }), { price, image });
    for (const v of p.variants) extras.set(itemKey({ product_id: p.id, variant_id: v.id }), { price: price === null ? null : price + Number(v.price_adjustment_ghs), image });
  }
  return buildInsights(stock, lines.map(({ order, ...l }) => ({ ...l, at: order.paid_at })), moves, extras);
}

// The last AI summary is kept as a private setting, so opening the page costs nothing.
const KEY = 'inventory_brief';
const DAY = 86_400_000;
const saved = z.object({ headline: z.string(), summary: z.string(), actions: z.array(z.object({ key: z.string(), advice: z.enum(['make', 'promote', 'publish', 'check']), why: z.string() })), at: z.string() });
export type SavedBrief = z.infer<typeof saved>;
export async function readBrief(db: SupabaseClient): Promise<(SavedBrief & { fresh: boolean }) | null> {
  const { data } = await db.from('store_settings').select('value').eq('key', KEY).maybeSingle();
  const parsed = saved.safeParse(data?.value);
  return parsed.success ? { ...parsed.data, fresh: Date.now() - Date.parse(parsed.data.at) < DAY } : null;
}
export const keepBrief = async (db: SupabaseClient, value: SavedBrief) => { check(await db.from('store_settings').upsert({ key: KEY, value, is_public: false }).select('key')); };
