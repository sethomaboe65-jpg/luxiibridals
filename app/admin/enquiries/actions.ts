'use server';
import { adminAction, amount, check, Problem, text, uuid, whole } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';

const statuses = ['new', 'reviewing', 'quoted', 'accepted', 'declined', 'completed'];
export async function changeEnquiryStatus(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const status = text(f, 'status');
    if (!statuses.includes(status)) throw new Problem('Choose a status.');
    check(await db.from('custom_enquiries').update({ status }).eq('id', uuid(id)));
    return 'Status saved.';
  });
}
export async function addEnquiryNote(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db, author) => {
    const body = text(f, 'body', 3000);
    if (!body) throw new Problem('Write a note first.');
    check(await db.from('enquiry_notes').insert({ enquiry_id: uuid(id), body, author }));
    return 'Note added.';
  });
}
export async function createQuote(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const order = check(await db.rpc('create_quote', {
      p_enquiry: uuid(id), p_title: text(f, 'title', 200), p_quantity: whole(f, 'quantity', 'The quantity', 1, 1000),
      p_unit_price: amount(f, 'unit_price', 'The price'), p_delivery_fee: amount(f, 'delivery_fee', 'The delivery fee', { optional: true }) ?? 0, p_note: text(f, 'note', 2000) || null,
    }));
    return { ok: 'Quote made.', redirect: `/admin/orders/${order}` };
  });
}
