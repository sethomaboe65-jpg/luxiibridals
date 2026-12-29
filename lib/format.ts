export const money = (n: number | string | null | undefined) =>
  `GH₵${Number(n ?? 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const date = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Accra' }) : '';

export const dateTime = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : '';

export const sentence = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replaceAll('_', ' ');

export const slugify = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/** Turns a Ghanaian local number (0540222323) into the form WhatsApp links need. */
export function whatsappDigits(phone: string) {
  const d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) return d.slice(2);
  if (d.length === 10 && d.startsWith('0')) return `233${d.slice(1)}`;
  return d;
}

/** Quotes a CSV cell, and stops spreadsheet apps running text as a formula. */
export function csvCell(value: unknown) {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
export const toCsv = (head: string[], rows: unknown[][]) =>
  '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
