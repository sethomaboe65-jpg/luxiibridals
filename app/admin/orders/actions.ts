'use server';
import { adminAction, amount, check, on, Problem, text, uuid } from '@/lib/admin';
import type { ActionState } from '@/lib/errors';

// The rules live in the database functions, which check the admin role again.
export async function changeStatus(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    check(await db.rpc('set_order_status', { p_order: uuid(id), p_status: text(f, 'status'), p_note: text(f, 'note', 500) || null }));
    return 'Status saved.';
  });
}
export async function savePrices(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => {
    const prices = [...f.keys()].filter((k) => k.startsWith('price-')).map((k) => ({ item_id: uuid(k.slice(6)), unit_price: amount(f, k, 'Each price') }));
    check(await db.rpc('price_order', { p_order: uuid(id), p_prices: prices, p_delivery_fee: amount(f, 'delivery_fee', 'The delivery fee', { optional: true }) ?? 0, p_open_payment: on(f, 'open_payment') }));
    return 'Prices saved.';
  });
}
export async function recordPayment(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => { check(await db.rpc('record_manual_payment', { p_order: uuid(id), p_note: text(f, 'note', 500) })); return 'Payment recorded.'; });
}
export async function recordRefund(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db) => { check(await db.rpc('record_refund', { p_order: uuid(id), p_note: text(f, 'note', 500) })); return 'Refund recorded.'; });
}
export async function addOrderNote(id: string, _: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (db, author) => {
    const body = text(f, 'body', 3000);
    if (!body) throw new Problem('Write a note first.');
    check(await db.from('order_notes').insert({ order_id: uuid(id), kind: text(f, 'kind') === 'materials' ? 'materials' : 'internal', body, author }));
    return 'Note added.';
  });
}
export async function clearAttention(id: string): Promise<ActionState> {
  return adminAction(async (db) => { check(await db.from('orders').update({ attention: null }).eq('id', uuid(id))); return 'Cleared.'; });
}
