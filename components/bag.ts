'use client';
import { useSyncExternalStore } from 'react';
import { lineKey, type BagLine } from '@/lib/types';

// The bag keeps ids, quantities and notes only. Names and prices always come
// from the shop, so nothing saved here can change what is charged.
const KEY = 'luxii-bag-v1';
const EMPTY: BagLine[] = [];
let raw: string | null = null;
let lines: BagLine[] = EMPTY;
const listeners = new Set<() => void>();

function clean(value: unknown): BagLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((l) =>
    l && typeof l.productId === 'string' && Number.isInteger(l.quantity) && l.quantity > 0
      ? [{ productId: l.productId, variantId: typeof l.variantId === 'string' ? l.variantId : null, quantity: Math.min(99, l.quantity), note: typeof l.note === 'string' ? l.note.slice(0, 300) : '' }]
      : []).slice(0, 40);
}
function read() {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) { raw = now; lines = clean(JSON.parse(now ?? '[]')); }
  } catch { /* storage is off: keep the bag for this page only */ }
  return lines;
}
function write(next: BagLine[]) {
  lines = next;
  try { raw = JSON.stringify(next); localStorage.setItem(KEY, raw); } catch { /* as above */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => { listeners.delete(l); window.removeEventListener('storage', l); };
}

export const useBag = () => useSyncExternalStore(subscribe, read, () => EMPTY);
const subscribeNever = () => () => {};
/** False while the server's version is showing, so pages do not flash "empty". */
export const useReady = () => useSyncExternalStore(subscribeNever, () => true, () => false);

export function addToBag(line: BagLine) {
  const all = read();
  const found = all.find((l) => lineKey(l) === lineKey(line));
  write(found
    ? all.map((l) => (l === found ? { ...l, quantity: Math.min(99, l.quantity + line.quantity) } : l))
    : [...all, line]);
}
export const setQuantity = (key: string, quantity: number) =>
  write(read().map((l) => (lineKey(l) === key ? { ...l, quantity: Math.max(1, Math.min(99, quantity)) } : l)));
export const removeLine = (key: string) => write(read().filter((l) => lineKey(l) !== key));
export const clearBag = () => write([]);
