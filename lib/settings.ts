import { z } from 'zod';

const text = (max: number, fallback = '') => z.string().trim().max(max).default(fallback);
const httpsUrl = z.union([z.literal(''), z.url({ protocol: /^https$/ })]);

// The starting values repeat only what the original page said. Anything the
// owner has not supplied is left empty, and the site shows nothing in its place.
export const settingSchemas = {
  contact: z.object({
    whatsapp: z.string().trim().regex(/^\+?[\d\s()-]{8,20}$/, 'Enter a phone number').default('+233540222323'),
    instagram: httpsUrl.default('https://www.instagram.com/luxiibridals_gh/'),
    email: z.union([z.literal(''), z.email()]).default(''),
    phone: text(30),
    address: text(300),
  }),
  content: z.object({
    hero_title: text(120, 'Handmade for the walk down the aisle'),
    hero_text: text(400, 'Bridal hand fans, fascinators, hatinators, tiaras and floral craft, made by hand in Ghana for brides, bridesmaids and guests.'),
    hero_image: text(300),
    hero_image_alt: text(200),
    story_title: text(120, 'About Luxii Bridals'),
    story_text: text(6000, 'Luxii Bridals makes bridal accessories by hand: floral craft, bridal hand fans, and fascinators and headpieces.'),
    story_image: text(300),
    story_image_alt: text(200),
  }),
  // The moving board on the home page. Edited in Admin > Pages and policies.
  promo: z.object({
    items: z.array(z.object({
      title: z.string().trim().min(1).max(60),
      text: text(160),
      button: text(30, 'See more'),
      link: z.string().trim().regex(/^(\/(?![/\\])|https:\/\/)\S*$/, 'Links must start with / or https://').default('/shop'),
    })).max(8).default([
      { title: 'Hand fans for your big day', text: 'Lacey and ombre crystal fans for the bride to carry down the aisle.', button: 'See the fans', link: '/shop?category=bridal-fans' },
      { title: 'Fascinators that finish the look', text: 'Statement headpieces for brides, bridesmaids and guests.', button: 'See fascinators', link: '/shop?category=fascinators' },
      { title: 'Matching sets for bridesmaids', text: 'Headpieces in the wedding colours, made for the whole group.', button: 'See bridesmaid sets', link: '/shop?category=bridesmaids' },
      { title: 'Made to your own idea', text: 'Send your colours, your date and pictures that inspire you.', button: 'Start a custom design', link: '/custom' },
    ]),
  }),
  faq: z.object({
    items: z.array(z.object({ question: z.string().trim().min(1).max(200), answer: z.string().trim().min(1).max(2000) })).max(30).default([
      { question: 'How do I order?', answer: 'Add the pieces you like to your bag and check out, or send your list to us on WhatsApp. For something made to your own idea, use the custom design form.' },
      { question: 'What does "Price on request" mean?', answer: 'The price depends on the details, such as colour, size and finish. Send us the piece you like and we agree the price with you before anything is made.' },
      { question: 'Can pieces match our wedding colours?', answer: 'Yes. Tell us the colours of the day, or send a picture of the outfit, when you order.' },
    ]),
  }),
  policies: z.object({ delivery: text(20000), returns: text(20000), privacy: text(20000), terms: text(20000) }),
  tax: z.object({ label: text(40), percent: z.coerce.number().min(0).max(100).default(0) }),
  stock: z.object({
    hold_minutes: z.coerce.number().int().min(15).max(1440).default(60),
    reserve_whatsapp: z.boolean().default(false),
    deduct_on: z.enum(['fulfilled', 'paid']).default('fulfilled'),
  }),
  notifications: z.object({ order_email: z.union([z.literal(''), z.email()]).default('') }),
} as const;

export type SettingKey = keyof typeof settingSchemas;
export type Settings = { [K in SettingKey]: z.infer<(typeof settingSchemas)[K]> };
export const publicKeys: SettingKey[] = ['contact', 'content', 'promo', 'faq', 'policies', 'tax'];

/** One damaged setting falls back to its starting value instead of taking the site down. */
export function parseSettings(rows: { key: string; value: unknown }[]): Settings {
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return Object.fromEntries(
    Object.entries(settingSchemas).map(([key, schema]) => {
      const parsed = schema.safeParse(saved[key] ?? {});
      return [key, parsed.success ? parsed.data : schema.parse({})];
    }),
  ) as Settings;
}

export const policyNames = {
  delivery: 'Delivery',
  returns: 'Returns and refunds',
  privacy: 'Privacy',
  terms: 'Terms of sale',
} as const;
export type PolicyKey = keyof typeof policyNames;
