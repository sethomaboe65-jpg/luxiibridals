'use server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminAction, amount, check, on, Problem, text, uuid, whole } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';
import { imageFiles, storeImage } from '@/lib/images';
import { parseSettings, policyNames, publicKeys, settingSchemas, type SettingKey } from '@/lib/settings';

async function save(db: SupabaseClient, key: SettingKey, value: unknown) {
  const parsed = settingSchemas[key].parse(value);
  check(await db.from('store_settings').upsert({ key, value: parsed, is_public: publicKeys.includes(key) }));
}
const current = async (db: SupabaseClient) => parseSettings(check(await db.from('store_settings').select('key, value')));

export async function saveContact(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    await save(db, 'contact', { whatsapp: text(f, 'whatsapp'), instagram: text(f, 'instagram'), email: text(f, 'email'), phone: text(f, 'phone'), address: text(f, 'address') });
    return 'Contact details saved.';
  });
}
export async function saveTax(_: ActionState, f: FormData) {
  return adminAction(async (db) => { await save(db, 'tax', { label: text(f, 'label', 40), percent: amount(f, 'percent', 'The tax rate', { optional: true }) ?? 0 }); return 'Tax saved. It applies to new orders.'; });
}
export async function saveStockRules(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    await save(db, 'stock', { hold_minutes: whole(f, 'hold_minutes', 'The hold time', 15, 1440), reserve_whatsapp: on(f, 'reserve_whatsapp'), deduct_on: text(f, 'deduct_on') });
    return 'Stock rules saved.';
  });
}
export async function saveNotifications(_: ActionState, f: FormData) {
  return adminAction(async (db) => { await save(db, 'notifications', { order_email: text(f, 'order_email') }); return 'Saved.'; });
}
export async function saveZone(id: string | null, _: ActionState, f: FormData) {
  return adminAction(async (db) => {
    const row = { name: text(f, 'name', 80), note: text(f, 'note', 160), fee_ghs: amount(f, 'fee_ghs', 'The fee'), sort_order: whole(f, 'sort_order', 'The position'), active: on(f, 'active') };
    if (!row.name) throw new Problem('Name the delivery option, for example "Accra" or "Collect in person".');
    check(id ? await db.from('delivery_zones').update(row).eq('id', uuid(id)) : await db.from('delivery_zones').insert(row));
    return 'Delivery option saved.';
  });
}

export async function saveHero(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    const { content } = await current(db);
    const [file] = imageFiles(f, 'image');
    const image = file ? await storeImage(db, 'media', 'site', file) : on(f, 'remove_image') ? '' : content.hero_image;
    await save(db, 'content', { ...content, hero_title: text(f, 'title', 120), hero_text: text(f, 'text', 400), hero_image: image, hero_image_alt: text(f, 'alt', 200) });
    return 'Home page saved.';
  });
}
export async function saveStory(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    const { content } = await current(db);
    const [file] = imageFiles(f, 'image');
    const image = file ? await storeImage(db, 'media', 'site', file) : on(f, 'remove_image') ? '' : content.story_image;
    await save(db, 'content', { ...content, story_title: text(f, 'title', 120), story_text: text(f, 'text', 6000), story_image: image, story_image_alt: text(f, 'alt', 200) });
    return 'Story saved.';
  });
}
export async function saveFaq(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    const q = f.getAll('question').map(String), a = f.getAll('answer').map(String);
    const items = q.map((question, i) => ({ question: question.trim(), answer: (a[i] ?? '').trim() })).filter((x) => x.question || x.answer);
    if (items.some((x) => !x.question || !x.answer)) throw new Problem('Every question needs an answer. Clear both boxes to remove one.');
    await save(db, 'faq', { items });
    return 'Questions saved.';
  });
}
export async function savePromo(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    const all = (k: string) => f.getAll(k).map((v) => String(v).trim());
    const [title, body, button, link] = ['title', 'text', 'button', 'link'].map(all);
    const items = title.map((t, i) => ({ title: t, text: body[i], button: button[i] || undefined, link: link[i] || undefined })).filter((x) => x.title || x.text);
    if (items.some((x) => !x.title)) throw new Problem('Every promo needs a heading. Clear its heading and text to remove it.');
    await save(db, 'promo', { items });
    return items.length ? 'Promo board saved.' : 'Promo board hidden.';
  });
}
export async function savePolicies(_: ActionState, f: FormData) {
  return adminAction(async (db) => {
    await save(db, 'policies', Object.fromEntries(Object.keys(policyNames).map((k) => [k, text(f, k, 20000)])));
    return 'Policies saved.';
  });
}
