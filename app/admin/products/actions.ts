'use server';
import { adminAction, amount, check, on, Problem, text, uuid, whole } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';
import { slugify } from '@/lib/format';
import { imageFiles, storeImage } from '@/lib/images';

export async function saveProduct(id: string | null, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const name = text(f, 'name', 160);
    if (!name) throw new Problem('Give the product a name.');
    const slug = slugify(text(f, 'slug') || name);
    if (!slug) throw new Problem('Use letters or numbers in the web address.');
    const onRequest = on(f, 'price_on_request');
    const price = amount(f, 'price_ghs', 'Price', { optional: true });
    if (!onRequest && !price) throw new Problem('Enter a price above zero, or tick "Price on request".');
    const status = text(f, 'status');
    const row = {
      name, slug, price_ghs: price || null, price_on_request: onRequest,
      category_id: text(f, 'category_id') ? uuid(text(f, 'category_id')) : null,
      description: text(f, 'description', 5000), lead_time: text(f, 'lead_time', 200), sku: text(f, 'sku', 60) || null,
      track_inventory: on(f, 'track_inventory'), low_stock_threshold: whole(f, 'low_stock_threshold', 'The low stock level'),
      featured: on(f, 'featured'), status: ['draft', 'active', 'archived'].includes(status) ? status : 'draft',
    };
    const cost = amount(f, 'cost', 'Cost price', { optional: true });
    let productId = id;
    if (id) check(await db.from('products').update(row).eq('id', uuid(id)));
    else productId = check(await db.from('products').insert(row).select('id').single()).id;
    await saveCost(db, productId!, null, cost);
    return id ? 'Product saved.' : { ok: 'Product created.', redirect: `/admin/products/${productId}` };
  });
}

async function saveCost(db: Parameters<Parameters<typeof adminAction>[0]>[0], product: string, variant: string | null, cost: number | null) {
  if (cost === null) {
    const q = db.from('product_costs').delete().eq('product_id', product);
    check(await (variant ? q.eq('variant_id', variant) : q.is('variant_id', null)));
  } else {
    check(await db.from('product_costs').upsert({ product_id: product, variant_id: variant, cost_price_ghs: cost }, { onConflict: 'product_id,variant_id' }));
  }
}

export async function saveVariant(productId: string, id: string | null, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const name = text(f, 'name', 120);
    if (!name) throw new Problem('Give the option a name, for example "Gold, large".');
    const options = Object.fromEntries((['colour', 'size', 'finish'] as const).map((k) => [k, text(f, k, 60)]).filter(([, v]) => v));
    const row = {
      name, options, sku: text(f, 'sku', 60) || null, price_adjustment_ghs: amount(f, 'price_adjustment_ghs', 'The price difference', { optional: true, negative: true }) ?? 0,
      low_stock_threshold: whole(f, 'low_stock_threshold', 'The low stock level'), sort_order: whole(f, 'sort_order', 'The position'), active: on(f, 'active'),
    };
    let variantId = id;
    if (id) check(await db.from('product_variants').update(row).eq('id', uuid(id)));
    else variantId = check(await db.from('product_variants').insert({ ...row, product_id: uuid(productId) }).select('id').single()).id;
    await saveCost(db, uuid(productId), variantId, amount(f, 'cost', 'Cost price', { optional: true }));
    return id ? 'Option saved.' : 'Option added. Record its stock in Inventory.';
  });
}

export async function addImages(productId: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const files = imageFiles(f, 'images');
    if (files.length === 0) throw new Problem('Choose at least one picture.');
    if (files.length > 6) throw new Problem('Add up to 6 pictures at a time.');
    const { count } = await db.from('product_images').select('id', { count: 'exact', head: true }).eq('product_id', uuid(productId));
    let order = count ?? 0;
    for (const file of files) {
      const path = await storeImage(db, 'media', `products/${productId}`, file);
      check(await db.from('product_images').insert({ product_id: productId, path, alt_text: text(f, 'alt_text', 200), sort_order: order++ }));
    }
    return files.length === 1 ? 'Picture added.' : `${files.length} pictures added.`;
  });
}

export async function editImage(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    check(await db.from('product_images').update({ alt_text: text(f, 'alt_text', 200), sort_order: whole(f, 'sort_order', 'The position') }).eq('id', uuid(id)));
    return 'Saved.';
  });
}
export async function deleteImage(id: string): Promise<ActionState> {
  return adminAction(async (db) => {
    const row = check(await db.from('product_images').delete().eq('id', uuid(id)).select('path').single());
    await db.storage.from('media').remove([row.path]);
    return 'Picture removed.';
  });
}
