import { describe, expect, it } from 'vitest';
import { csvCell, whatsappDigits } from '@/lib/format';
import { sniffImage } from '@/lib/images';
import { parseSettings } from '@/lib/settings';
import { priceBag, type Product } from '@/lib/types';
import { checkoutSchema, safeNext } from '@/lib/validation';
import { orderMessage, whatsappLink } from '@/lib/whatsapp';

describe('WhatsApp', () => {
  it('turns local and international numbers into the same link', () => {
    for (const n of ['0540222323', '+233 54 022 2323', '00233540222323', '233540222323']) expect(whatsappDigits(n)).toBe('233540222323');
  });
  it('lists every piece, option, quantity and note, and keeps them intact in the link', () => {
    const text = orderMessage({ orderNumber: 'LB-1', name: 'Ama & Kofi', phone: '024', total: 840, lines: [
      { name: 'Tiara and Crown', variant: 'Silver', quantity: 2, price: 420, note: '#1 choice' }, { name: 'Hatinator', quantity: 1, price: null }] });
    expect(text).toContain('- 2 x Tiara and Crown (Silver): GH₵840.00');
    expect(text).toContain('Note: #1 choice');
    expect(text).toContain('- 1 x Hatinator: price on request');
    expect(text).not.toContain('Total:');
    expect(new URL(whatsappLink('0540222323', text)).searchParams.get('text')).toBe(text);
  });
});

describe('bag', () => {
  const product = { id: 'p', price: 100, available: 5, variants: [{ id: 'v', name: 'Gold', sku: null, price: 120, available: 1 }] } as unknown as Product;
  it('uses today\'s price and flags what cannot be bought', () => {
    const line = (variantId: string | null, quantity: number) => priceBag([{ productId: 'p', variantId, quantity, note: '' }], [product])[0];
    expect(line('v', 1)).toMatchObject({ price: 120, problem: null });
    expect(line('v', 2).problem).toBe('Only 1 available.');
    expect(line('gone', 1).problem).toContain('no longer available');
    expect(priceBag([{ productId: 'gone', variantId: null, quantity: 1, note: '' }], [product])).toEqual([]);
  });
});

describe('input checks', () => {
  const base = { method: 'online', name: 'Ama', phone: '024 123 4567', email: 'a@example.test', region: '', address: 'Here', delivery_zone_id: '', notes: '', accept_policies: true,
    items: [{ product_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', variant_id: null, quantity: 1, note: '' }] };
  it('drops prices and totals the browser adds', () => {
    const out = checkoutSchema.parse({ ...base, total: 1, items: [{ ...base.items[0], unit_price: 1 }] });
    expect(JSON.stringify(out)).not.toMatch(/total|unit_price/);
  });
  it('needs an email and address to pay online but not for WhatsApp', () => {
    expect(checkoutSchema.safeParse({ ...base, email: '', address: '' }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, method: 'whatsapp', email: '', address: '' }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, accept_policies: false }).success).toBe(false);
  });
  it('only returns to pages on this site after sign-in', () => {
    expect(safeNext('/admin/orders?page=2', '/')).toBe('/admin/orders?page=2');
    for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', 'javascript:alert(1)', null]) expect(safeNext(bad, '/x')).toBe('/x');
  });
  it('recognises pictures by their contents', () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe('jpg');
    expect(sniffImage(new TextEncoder().encode('<svg onload="x">'))).toBeNull();
    expect(sniffImage(new TextEncoder().encode('RIFF1234WAVE'))).toBeNull();
  });
  it('stops spreadsheet formulas in downloads', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(-3)).toBe('-3');
    expect(csvCell('Gold, large')).toBe('"Gold, large"');
  });
  it('survives a damaged setting', () => {
    expect(parseSettings([{ key: 'contact', value: { whatsapp: '!' } }]).contact.whatsapp).toBe('+233540222323');
  });
});
