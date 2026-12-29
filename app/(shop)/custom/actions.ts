'use server';
import { after } from 'next/server';
import { emailEnquiry } from '@/lib/email';
import { isConfigured } from '@/lib/env';
import { friendly } from '@/lib/errors';
import { ImageError, imageFiles, storeImage } from '@/lib/images';
import { allowed, TOO_MANY } from '@/lib/rate-limit';
import { serviceClient } from '@/lib/supabase/service';
import { enquirySchema, fieldErrors, type FieldErrors } from '@/lib/validation';

export async function sendEnquiry(form: FormData): Promise<{ number?: string; errors?: FieldErrors }> {
  if (!isConfigured) return { errors: { form: 'The form is not open yet. Message us on WhatsApp.' } };
  // Bots fill hidden boxes and finish forms at once. They get an ordinary-looking refusal.
  if (form.get('website') || Number(form.get('elapsed') ?? 0) < 2500) return { errors: { form: 'That was very quick. Check your details and send it again.' } };
  const parsed = enquirySchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const files = imageFiles(form, 'images');
  if (files.length > 3) return { errors: { images: 'Choose up to 3 pictures.' } };
  if (!(await allowed('enquiry', 5, 3600))) return { errors: { form: TOO_MANY } };

  const db = serviceClient();
  const paths: string[] = [];
  const clean = () => (paths.length ? db.storage.from('enquiries').remove(paths) : null);
  try {
    for (const f of files) paths.push(await storeImage(db, 'enquiries', new Date().toISOString().slice(0, 7), f));
  } catch (e) {
    await clean();
    return { errors: { images: e instanceof ImageError ? e.message : 'The pictures could not be saved. Try again.' } };
  }
  const { data, error } = await db.rpc('create_enquiry', { p: { ...parsed.data, inspiration_paths: paths } });
  if (error) { await clean(); return { errors: { form: friendly(error) } }; }
  after(() => emailEnquiry(data, parsed.data.name));
  return { number: data };
}
