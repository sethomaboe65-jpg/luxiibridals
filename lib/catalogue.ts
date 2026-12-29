import 'server-only';
import { cache } from 'react';
import { isConfigured, mediaUrl } from '@/lib/env';
import { parseSettings, type Settings } from '@/lib/settings';
import { publicClient } from '@/lib/supabase/public';
import { previewCategories, previewProducts } from '@/lib/preview';
import type { Category, DeliveryZone, GalleryItem, Product, Testimonial } from '@/lib/types';

const PRODUCT = `id, slug, name, description, lead_time, sku, price_ghs, price_on_request, track_inventory,
  on_hand_quantity, reserved_quantity, featured, created_at, updated_at,
  category:categories(name, slug),
  images:product_images(path, alt_text, sort_order),
  variants:product_variants(id, name, sku, price_adjustment_ghs, on_hand_quantity, reserved_quantity, sort_order)`;

/* eslint-disable @typescript-eslint/no-explicit-any -- rows from the untyped database client */
function toProduct(row: any): Product {
  const price = row.price_on_request ? null : Number(row.price_ghs);
  const free = (r: any) => (row.track_inventory ? Math.max(0, r.on_hand_quantity - r.reserved_quantity) : null);
  const by = (a: any, b: any) => a.sort_order - b.sort_order;
  return {
    id: row.id, slug: row.slug, name: row.name, description: row.description, leadTime: row.lead_time, sku: row.sku,
    price, featured: row.featured, updatedAt: row.updated_at, category: row.category ?? null,
    images: [...row.images].sort(by).map((i: any) => ({ url: mediaUrl(i.path), alt: i.alt_text || row.name })),
    available: row.variants.length
      ? row.track_inventory ? row.variants.reduce((n: number, v: any) => n + (free(v) ?? 0), 0) : null
      : free(row),
    variants: [...row.variants].sort(by).map((v: any) => ({
      id: v.id, name: v.name, sku: v.sku, price: price === null ? null : price + Number(v.price_adjustment_ghs), available: free(v),
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) {
    throw new Error(`Could not read the shop from Supabase (${error?.message ?? 'no data'}). Has supabase/setup.sql been run?`);
  }
  return data;
}

export const getProducts = cache(async (): Promise<Product[]> => {
  if (!isConfigured) return previewProducts;
  return must(await publicClient().from('products').select(PRODUCT).eq('status', 'active').order('created_at', { ascending: false })).map(toProduct);
});
export const getProduct = async (slug: string) => (await getProducts()).find((p) => p.slug === slug) ?? null;

export const getCategories = cache(async (): Promise<Category[]> => {
  if (!isConfigured) return previewCategories;
  return must(await publicClient().from('categories').select('name, slug, description').order('sort_order'));
});

export const getSettings = cache(async (): Promise<Settings> => {
  if (!isConfigured) return parseSettings([]);
  return parseSettings(must(await publicClient().from('store_settings').select('key, value')));
});

export const getDeliveryZones = cache(async (): Promise<DeliveryZone[]> => {
  if (!isConfigured) return [];
  const rows = must(await publicClient().from('delivery_zones').select('id, name, note, fee_ghs').order('sort_order'));
  return rows.map((z) => ({ id: z.id, name: z.name, note: z.note, fee: Number(z.fee_ghs) }));
});

export const getGallery = cache(async (): Promise<GalleryItem[]> => {
  if (!isConfigured) return [];
  const rows = must(await publicClient().from('gallery_items').select('id, path, caption, alt_text').order('sort_order'));
  return rows.map((g) => ({ id: g.id, url: mediaUrl(g.path), caption: g.caption, alt: g.alt_text }));
});

export const getTestimonials = cache(async (): Promise<Testimonial[]> => {
  if (!isConfigured) return [];
  return must(await publicClient().from('testimonials').select('id, customer_name, occasion, quote').order('sort_order'));
});
