import 'server-only';
import { revalidatePath, updateTag } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { friendly, type ActionState } from '@/lib/errors';
import { ImageError } from '@/lib/images';
import { STORE_TAG } from '@/lib/supabase/public';

export const adminDb = async () => (await requireAdmin()).db;

/** Raised inside an admin action to show a sentence beside the form. */
export class Problem extends Error {}

/** Every admin action runs through here: check the role, do the work, refresh pages. */
export async function adminAction(work: (db: SupabaseClient, userId: string) => Promise<string | ActionState>): Promise<ActionState> {
  const { db, id } = await requireAdmin();
  try {
    const result = await work(db, id);
    updateTag(STORE_TAG);
    revalidatePath('/admin', 'layout');
    return typeof result === 'string' ? { ok: result } : result;
  } catch (e) {
    if (e instanceof Problem || e instanceof ImageError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0].message };
    return { error: friendly(e as Error) };
  }
}
export function check<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error;
  return data as NonNullable<T>;
}
/** Supabase returns at most 1,000 rows a time, so long lists are read in pages. */
export async function every<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = check(await page(from, from + 999)) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

export const text = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);
export const on = (f: FormData, k: string) => f.get(k) === 'on';
export const uuid = (v: unknown) => {
  const r = z.uuid().safeParse(v);
  if (!r.success) throw new Problem('That record no longer exists. Refresh the page.');
  return r.data;
};
export function whole(f: FormData, k: string, label: string, min = 0, max = 100000) {
  const n = Number(text(f, k) || '0');
  if (!Number.isInteger(n) || n < min || n > max) throw new Problem(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}
export function amount(f: FormData, k: string, label: string, opts: { optional?: boolean; negative?: boolean } = {}) {
  const raw = text(f, k).replaceAll(',', '');
  if (!raw && opts.optional) return null;
  if (!/^-?\d{1,7}(\.\d{1,2})?$/.test(raw) || (!opts.negative && raw.startsWith('-'))) throw new Problem(`${label} must be an amount such as 250 or 250.50.`);
  return Number(raw);
}
/** Strips the characters that have meaning in a database filter. */
export const searchTerm = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N}\s@.+-]/gu, '').trim().slice(0, 60) : '');
export const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
export type Search = Promise<Record<string, string | string[] | undefined>>;
