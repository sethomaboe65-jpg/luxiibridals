import type { Category, Product } from '@/lib/types';

// Shown only while no database is connected. The nine example pieces from the
// original page, with no prices and no claim about stock.
const pieces: [string, string, string, string][] = [
  ['lacey-bridal-hand-fan', 'Lacey Bridal Hand Fan', 'Bridal fans', 'A delicate lace fan for the bride to carry through the day.'],
  ['pink-floral-fascinator', 'Pink Floral Fascinator', 'Fascinators', 'A sculpted fascinator with soft petals and a netted trim.'],
  ['tiara-and-crown', 'Tiara and Crown', 'Tiaras and crowns', 'A sparkling crown for the bride, in gold or silver tones.'],
  ['ombre-crystal-fan', 'Ombre Crystal Fan', 'Bridal fans', 'A fan finished with crystals that fade from one colour to the next.'],
  ['hatinator', 'Hatinator', 'Hatinators', 'A larger, hat-style headpiece that sits flat on the crown.'],
  ['feather-fascinator', 'Feather Fascinator', 'Fascinators', 'Curled feathers on a comfortable base for a statement look.'],
  ['beaded-headband', 'Beaded Headband', 'Headbands', 'A headband with beads and crystals that is easy to wear.'],
  ['bridesmaid-set', 'Bridesmaid Set', 'Bridesmaids', 'Matching headpieces in the wedding colours, made for the whole group.'],
  ['floral-craft', 'Floral Craft', 'Floral craft', 'Handmade flowers and arrangements to match the wedding theme.'],
];
const names = ['Bridal fans', 'Fascinators', 'Hatinators', 'Tiaras and crowns', 'Headbands', 'Bridesmaids', 'Floral craft'];
const slug = (s: string) => s.toLowerCase().replaceAll(' ', '-');

export const previewCategories: Category[] = names.map((name) => ({ name, slug: slug(name), description: '' }));
export const previewProducts: Product[] = pieces.map(([id, name, category, description], i) => ({
  id, slug: id, name, description, leadTime: '', sku: null, price: null, featured: i < 3, updatedAt: null, available: null,
  category: { name: category, slug: slug(category) }, images: [], variants: [],
}));
