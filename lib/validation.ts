import { z } from 'zod';

export const phone = z.string().trim().regex(/^\+?[\d\s()-]{8,20}$/, 'Enter a phone number, for example 024 123 4567.');
const line = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const optionalEmail = z.union([z.literal(''), z.email('Enter a full email address.')]);

export const checkoutSchema = z.object({
  method: z.enum(['online', 'whatsapp']),
  name: line(120).min(1, 'Add your name.'),
  phone,
  email: optionalEmail,
  region: line(80),
  address: line(400),
  delivery_zone_id: z.union([z.literal(''), z.uuid()]),
  notes: line(1000),
  accept_policies: z.literal(true, 'Agree to the order policies to continue.'),
  items: z.array(z.object({
    product_id: z.uuid(), variant_id: z.uuid().nullable(), quantity: z.number().int().min(1).max(99), note: line(300),
  })).min(1, 'Your bag is empty.').max(40),
}).superRefine((v, ctx) => {
  if (v.method !== 'online') return;
  if (!v.email) ctx.addIssue({ code: 'custom', path: ['email'], message: 'Add your email so Paystack can send a receipt.' });
  if (!v.address) ctx.addIssue({ code: 'custom', path: ['address'], message: 'Add a delivery address.' });
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

export const enquirySchema = z.object({
  name: line(120).min(1, 'Add your name.'),
  phone,
  email: optionalEmail,
  occasion: line(80),
  event_date: z.union([z.literal(''), z.iso.date('Choose a date.')]),
  colours: line(200),
  quantity: z.union([z.literal(''), z.string().regex(/^[1-9]\d{0,2}$/, 'Enter a number, for example 5.')]),
  budget: line(80),
  description: line(3000).min(10, 'Tell us a little more about what you have in mind.'),
});

export type FieldErrors = Record<string, string>;
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? 'form')] ??= issue.message;
  return out;
}

/** Only allows returning to a page on this site. */
export const safeNext = (next: unknown, fallback: string) =>
  typeof next === 'string' && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(next) ? next : fallback;
