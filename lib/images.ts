import 'server-only';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Looks at the file's own bytes; its name and declared type are not trusted. */
export function sniffImage(b: Uint8Array): { ext: string; mime: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d) return { ext: 'png', mime: 'image/png' };
  const s = String.fromCharCode(...b.slice(0, 12));
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
}

export class ImageError extends Error {}

export const imageFiles = (form: FormData, field: string) =>
  form.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);

export async function storeImage(client: SupabaseClient, bucket: 'media' | 'enquiries', folder: string, file: File) {
  if (file.size > MAX_IMAGE_BYTES) throw new ImageError('Each picture must be under 4 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) throw new ImageError('Use JPG, PNG or WebP pictures.');
  const path = `${folder}/${randomUUID()}.${type.ext}`;
  const { error } = await client.storage.from(bucket).upload(path, bytes, { contentType: type.mime, cacheControl: '31536000' });
  if (error) {
    console.error('[luxii] upload failed:', error.message);
    throw new ImageError('The picture could not be saved. Try again.');
  }
  return path;
}
