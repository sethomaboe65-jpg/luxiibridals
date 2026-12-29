import type { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { check } from '@/lib/admin';
import { requireAdmin } from '@/lib/auth';
import { toCsv } from '@/lib/format';
import { movementNames, reorderQuantity, stockLevel, type StockRow } from '@/lib/stock';

/** Supabase returns at most 1,000 rows a time, so long reports are read in pages. */
async function every<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = check(await page(from, from + 999)) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
const levels = (db: SupabaseClient) => every<StockRow>((a, b) => db.from('stock_levels').select('*').eq('track_inventory', true).neq('status', 'archived').order('product_id').order('variant_id').range(a, b));

const reports: Record<string, (db: SupabaseClient) => Promise<[string[], unknown[][]]>> = {
  stock: async (db) => [['Product', 'Option', 'SKU', 'Category', 'On hand', 'Reserved', 'Available', 'Low stock level', 'Level'],
    (await levels(db)).map((r) => [r.product_name, r.variant_name, r.sku, r.category_name, r.on_hand, r.reserved, r.available, r.low_stock_threshold, stockLevel(r)])],
  valuation: async (db) => [['Product', 'Option', 'SKU', 'On hand', 'Cost price GHS', 'Value GHS'],
    (await levels(db)).map((r) => [r.product_name, r.variant_name, r.sku, r.on_hand, r.cost_price_ghs ?? 'Not entered', r.cost_price_ghs === null ? '' : (r.on_hand * Number(r.cost_price_ghs)).toFixed(2)])],
  replenishment: async (db) => [['Product', 'Option', 'SKU', 'Available', 'Low stock level', 'Suggested quantity'],
    (await levels(db)).filter((r) => r.status === 'active' && stockLevel(r) !== 'In stock').map((r) => [r.product_name, r.variant_name, r.sku, r.available, r.low_stock_threshold, reorderQuantity(r)])],
  'best-sellers': async (db) => [['Product', 'Option', 'SKU', 'Sold in 90 days', 'Sales GHS'],
    (check(await db.rpc('best_sellers', { p_days: 90 })) as { product_name: string; variant_name: string; sku: string; units: number; revenue_ghs: number }[]).map((r) => [r.product_name, r.variant_name, r.sku, r.units, r.revenue_ghs])],
  movements: async (db) => {
    type M = { created_at: string; product: { name: string }; variant: { name: string } | null; bucket: string; movement_type: string; quantity_delta: number; quantity_before: number; quantity_after: number; reason: string; reference: string | null; actor: string | null };
    const rows = await every<M>((a, b) => db.from('inventory_movements').select('*, product:products(name), variant:product_variants(name)').order('created_at').order('id').range(a, b));
    const staff = new Map((check(await db.from('profiles').select('id, full_name').eq('role', 'admin')) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name || p.id]));
    return [['Date (UTC)', 'Product', 'Option', 'Count', 'What happened', 'Change', 'Before', 'After', 'Reason', 'Reference', 'By'],
      rows.map((m) => [m.created_at, m.product.name, m.variant?.name, m.bucket === 'reserved' ? 'Reserved' : 'On hand', movementNames[m.movement_type], m.quantity_delta, m.quantity_before, m.quantity_after, m.reason, m.reference, m.actor ? staff.get(m.actor) ?? 'Customer' : 'Website'])];
  },
};

export async function GET(request: NextRequest) {
  const { db } = await requireAdmin();
  const name = request.nextUrl.searchParams.get('report') ?? '';
  if (!Object.hasOwn(reports, name)) return new Response('Unknown report', { status: 404 });
  const [head, rows] = await reports[name](db);
  return new Response(toCsv(head, rows), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="luxii-${name}-${new Date().toISOString().slice(0, 10)}.csv"`, 'cache-control': 'private, no-store' },
  });
}
