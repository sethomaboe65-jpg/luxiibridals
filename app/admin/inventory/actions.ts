'use server';
import { adminAction, check, Problem, text, uuid, whole } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';

export async function adjustStock(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const [product, variant] = text(f, 'item').split(':');
    if (!product) throw new Problem('Choose a product.');
    const now = check(await db.rpc('adjust_stock', {
      p_product: uuid(product), p_variant: variant ? uuid(variant) : null, p_type: text(f, 'type'), p_quantity: whole(f, 'quantity', 'The quantity'),
      p_reason: text(f, 'reason', 300), p_reference: text(f, 'reference', 120) || null,
    }));
    return `Saved. ${now} on hand now.`;
  });
}
export async function reviewAlert(product: string, variant: string | null): Promise<ActionState> {
  return adminAction(async (db) => {
    const row = { low_stock_reviewed_at: new Date().toISOString() };
    check(variant ? await db.from('product_variants').update(row).eq('id', uuid(variant)) : await db.from('products').update(row).eq('id', uuid(product)));
    return 'Marked as reviewed.';
  });
}
