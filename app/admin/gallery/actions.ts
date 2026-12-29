'use server';
import { adminAction, check, on, Problem, text, uuid, whole } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';
import { imageFiles, storeImage } from '@/lib/images';

function galleryRow(f: FormData) {
  const alt_text = text(f, 'alt_text', 200);
  if (!alt_text) throw new Problem('Describe the photo for people who cannot see it.');
  const row = { alt_text, caption: text(f, 'caption', 200), shows_customer: on(f, 'shows_customer'), permission_confirmed: on(f, 'permission_confirmed'), approved: on(f, 'approved'), sort_order: whole(f, 'sort_order', 'The position') };
  if (row.approved && row.shows_customer && !row.permission_confirmed) throw new Problem('Confirm you have the customer\'s permission before showing this photo.');
  return row;
}
export async function addGalleryItem(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const row = galleryRow(f);
    const [file] = imageFiles(f, 'image');
    if (!file) throw new Problem('Choose a photo.');
    check(await db.from('gallery_items').insert({ ...row, path: await storeImage(db, 'media', 'gallery', file) }));
    return row.approved ? 'Photo added and showing.' : 'Photo added. It is hidden until you show it.';
  });
}
export async function saveGalleryItem(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => { check(await db.from('gallery_items').update(galleryRow(f)).eq('id', uuid(id))); return 'Saved.'; });
}
export async function deleteGalleryItem(id: string): Promise<ActionState> {
  return adminAction(async (db) => {
    const row = check(await db.from('gallery_items').delete().eq('id', uuid(id)).select('path').single());
    await db.storage.from('media').remove([row.path]);
    return 'Photo deleted.';
  });
}

export async function saveTestimonial(id: string | null, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const row = { customer_name: text(f, 'customer_name', 120), occasion: text(f, 'occasion', 120), quote: text(f, 'quote', 1500), permission_confirmed: on(f, 'permission_confirmed'), approved: on(f, 'approved'), sort_order: whole(f, 'sort_order', 'The position') };
    if (!row.customer_name || !row.quote) throw new Problem('Add the customer\'s name and their words.');
    if (row.approved && !row.permission_confirmed) throw new Problem('Confirm these are the customer\'s own words, used with permission.');
    check(id ? await db.from('testimonials').update(row).eq('id', uuid(id)) : await db.from('testimonials').insert(row));
    return 'Saved.';
  });
}
export async function deleteTestimonial(id: string): Promise<ActionState> {
  return adminAction(async (db) => { check(await db.from('testimonials').delete().eq('id', uuid(id))); return 'Deleted.'; });
}
