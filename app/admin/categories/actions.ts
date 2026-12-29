'use server';
import { adminAction, check, on, Problem, text, uuid, whole } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';
import { slugify } from '@/lib/format';

export async function saveCategory(id: string | null, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const name = text(f, 'name', 80);
    const slug = slugify(text(f, 'slug') || name);
    if (!name || !slug) throw new Problem('Give the category a name.');
    const row = { name, slug, description: text(f, 'description', 600), sort_order: whole(f, 'sort_order', 'The position'), active: on(f, 'active') };
    check(id ? await db.from('categories').update(row).eq('id', uuid(id)) : await db.from('categories').insert(row));
    return id ? 'Category saved.' : 'Category added.';
  });
}
