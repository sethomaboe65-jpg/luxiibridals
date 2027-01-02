import type { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { check, every } from '@/lib/admin';
import { requireAdmin } from '@/lib/auth';
import { toCsv } from '@/lib/format';
import { stateNames } from '@/lib/insights';
import { loadInsights } from '@/lib/inventory';
import { movementNames, stockLevel, type StockRow } from '@/lib/stock';

const levels = (db: SupabaseClient) => every<StockRow>((a, b) => db.from('stock_levels').select('*').eq('track_inventory', true).neq('status', 'archived').order('product_id').order('variant_id').range(a, b));

const reports: Record<string, (db: SupabaseClient) => Promise<[string[], unknown[][]]>> = {
  stock: async (db) => [['Product', 'Option', 'SKU', 'Category', 'On hand', 'Reserved', 'Available', 'Low stock level', 'Level'],
    (await levels(db)).map((r) => [r.product_name, r.variant_name, r.sku, r.category_name, r.on_hand, r.reserved, r.available, r.low_stock_threshold, stockLevel(r)])],
  valuation: async (db) => [['Product', 'Option', 'SKU', 'On hand', 'Cost price GHS', 'Value GHS'],
    (await levels(db)).map((r) => [r.product_name, r.variant_name, r.sku, r.on_hand, r.cost_price_ghs ?? 'Not entered', r.cost_price_ghs === null ? '' : (r.on_hand * Number(r.cost_price_ghs)).toFixed(2)])],
  replenishment: async (db) => [['Product', 'Option', 'SKU', 'Level', 'Available', 'Low stock level', 'Sold in 30 days', 'Days until sold out', 'Suggested quantity to make'],
    (await loadInsights(db)).items.filter((i) => i.make > 0).map((i) => [i.product_name, i.variant_name, i.sku, stateNames[i.state], i.available, i.low_at, i.sold30, i.daysLeft ?? 'Too few sales to say', i.make])],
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
