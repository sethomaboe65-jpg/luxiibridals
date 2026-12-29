export type Variant = { id: string; name: string; sku: string | null; price: number | null; available: number | null };
/** `price: null` means price on request. `available: null` means made to order. */
export type Product = {
  id: string; slug: string; name: string; description: string; leadTime: string; sku: string | null;
  price: number | null; featured: boolean; updatedAt: string | null; available: number | null;
  category: { name: string; slug: string } | null;
  images: { url: string; alt: string }[];
  variants: Variant[];
};
export type Category = { name: string; slug: string; description: string };
export type DeliveryZone = { id: string; name: string; note: string; fee: number };
export type GalleryItem = { id: string; url: string; caption: string; alt: string };
export type Testimonial = { id: string; customer_name: string; occasion: string; quote: string };

export type BagLine = { productId: string; variantId: string | null; quantity: number; note: string };
export type PricedLine = BagLine & {
  key: string; product: Product; variant: Variant | null; price: number | null; available: number | null; problem: string | null;
};

/** Matches saved bag lines to today's catalogue. Display only: the server prices the order again. */
export function priceBag(lines: BagLine[], products: Product[]): PricedLine[] {
  return lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.productId);
    if (!product) return [];
    const variant = product.variants.find((v) => v.id === line.variantId) ?? null;
    const available = variant ? variant.available : product.available;
    let problem: string | null = null;
    if (product.variants.length > 0 && !variant) problem = 'This option is no longer available.';
    else if (available === 0) problem = 'Sold out.';
    else if (available !== null && line.quantity > available) problem = `Only ${available} available.`;
    return [{ ...line, key: lineKey(line), product, variant, price: variant ? variant.price : product.price, available, problem }];
  });
}
export const lineKey = (l: Pick<BagLine, 'productId' | 'variantId' | 'note'>) => `${l.productId}|${l.variantId ?? ''}|${l.note}`;
