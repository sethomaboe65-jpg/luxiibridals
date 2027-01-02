'use server';
import { adminAction, check, Problem, text, uuid, whole } from '@/lib/admin';
import { aiReady, AiError, answerQuestion, writeBrief } from '@/lib/ai';
import { requireAdmin } from '@/lib/auth';
import { friendly, type ActionState } from '@/lib/errors';
import { IN_PERSON } from '@/lib/insights';
import { keepBrief, loadInsights, readBrief } from '@/lib/inventory';
import { allowed } from '@/lib/rate-limit';
import { movementNames } from '@/lib/stock';

const splitKey = (key: string) => { const [product, variant] = key.split(':'); return { p_product: uuid(product), p_variant: variant ? uuid(variant) : null }; };

export async function adjustStock(key: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const chosen = text(f, 'type'), inPerson = chosen === 'sold_in_person', note = text(f, 'reason', 280);
    const now = check(await db.rpc('adjust_stock', {
      ...splitKey(key), p_type: inPerson ? 'manual_decrease' : chosen, p_quantity: whole(f, 'quantity', 'The number'),
      // "Sold in person" at the start is what counts it as a sale in the forecasts.
      p_reason: inPerson ? [IN_PERSON, note].filter(Boolean).join(': ') : note || movementNames[chosen], p_reference: text(f, 'reference', 120) || null,
    }));
    return `Saved. ${now} on the shelf now.`;
  });
}

/** The count sheet: only boxes with a number in them are saved. */
export async function saveCounts(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const filled = [...f.keys()].filter((k) => k.startsWith('count:') && text(f, k) !== '').map((k) => ({ key: k.slice(6), count: whole(f, k, 'Each count') }));
    if (!filled.length) throw new Problem('Type at least one count first.');
    const current = check(await db.from('stock_levels').select('product_id, variant_id, product_name, variant_name, on_hand').in('product_id', [...new Set(filled.map((c) => splitKey(c.key).p_product))]));
    const problems: string[] = [];
    let changed = 0, same = 0;
    for (const { key, count } of filled) {
      const row = current.find((r) => `${r.product_id}:${r.variant_id ?? ''}` === key);
      if (!row) { problems.push('One piece no longer exists.'); continue; }
      const name = `${row.product_name}${row.variant_name ? `, ${row.variant_name}` : ''}`;
      // An order may have gone out while she was counting.
      if (row.on_hand !== Number(text(f, `was:${key}`))) { problems.push(`${name} changed while you were counting. Count it again.`); continue; }
      if (row.on_hand === count) { same += 1; continue; }
      const { error } = await db.rpc('adjust_stock', { ...splitKey(key), p_type: 'stocktake_correction', p_quantity: count, p_reason: 'Count sheet', p_reference: null });
      if (error) problems.push(friendly(error)); else changed += 1;
    }
    const done = [changed && `${changed} ${changed === 1 ? 'count' : 'counts'} updated.`, same && `${same} already matched.`].filter(Boolean).join(' ');
    return problems.length ? { error: [done, ...problems].filter(Boolean).join(' ') } : done;
  });
}

export async function reviewAlert(product: string, variant: string | null): Promise<ActionState> {
  return adminAction(async (db) => {
    const row = { low_stock_reviewed_at: new Date().toISOString() };
    check(variant ? await db.from('product_variants').update(row).eq('id', uuid(variant)) : await db.from('products').update(row).eq('id', uuid(product)));
    return 'Marked as reviewed.';
  });
}

// Each AI answer costs a little money, so there is a daily limit per person.
const aiAllowed = async (user: string) => { if (!(await allowed('ai', 40, 86_400, user))) throw new Problem('That is the limit of 40 AI answers for one day. Try again tomorrow.'); };
const aiAction = (work: Parameters<typeof adminAction>[0]) => adminAction(async (db, user) => {
  if (!aiReady()) throw new Problem('The AI is not connected yet.');
  try { return await work(db, user); } catch (e) { if (e instanceof AiError) throw new Problem(e.message); throw e; }
});

/** auto: asked for by the page itself, at most once a day, and never for an empty shop. */
export async function refreshBrief(auto: boolean): Promise<ActionState> {
  return aiAction(async (db, user) => {
    if (auto && (await readBrief(db))?.fresh) return '';
    const data = await loadInsights(db);
    if (data.totals.onHand === 0 && data.totals.sold30 === 0) { if (auto) return ''; throw new Problem('Enter some stock first, so there is something to summarise.'); }
    await aiAllowed(user);
    await keepBrief(db, { ...(await writeBrief(data)), at: new Date().toISOString() });
    return 'Summary updated.';
  });
}

/** Reads only, so nothing on the page needs refreshing afterwards. */
export async function askStock(question: string): Promise<ActionState> {
  const { db, id } = await requireAdmin();
  const q = String(question).trim().slice(0, 300);
  if (q.length < 3) return { error: 'Type a question first.' };
  if (!aiReady()) return { error: 'The AI is not connected yet.' };
  try { await aiAllowed(id); return { ok: await answerQuestion(await loadInsights(db), q) }; }
  catch (e) { return { error: e instanceof AiError || e instanceof Problem ? e.message : friendly(e as Error) }; }
}
