import { money, whatsappDigits } from '@/lib/format';

export const whatsappLink = (phone: string, message?: string) =>
  `https://wa.me/${whatsappDigits(phone)}${message ? `?text=${encodeURIComponent(message)}` : ''}`;

type MessageLine = { name: string; variant?: string | null; quantity: number; price: number | null; note?: string | null };

export function orderMessage(o: {
  orderNumber?: string; lines: MessageLine[]; name: string; phone: string;
  address?: string | null; delivery?: string | null; deliveryFee?: number; total?: number | null; notes?: string | null;
}) {
  const unpriced = o.lines.some((l) => l.price === null);
  const out = ['Hello Luxii Bridals, I would like to order:', ''];
  for (const l of o.lines) {
    out.push(`- ${l.quantity} x ${l.name}${l.variant ? ` (${l.variant})` : ''}: ${l.price === null ? 'price on request' : money(l.price * l.quantity)}`);
    if (l.note) out.push(`  Note: ${l.note}`);
  }
  out.push('');
  if (o.delivery) out.push(`Delivery: ${o.delivery}${o.deliveryFee ? ` (${money(o.deliveryFee)})` : ''}`);
  if (!unpriced && o.total) out.push(`Total: ${money(o.total)}`);
  if (o.orderNumber) out.push(`Reference: ${o.orderNumber}`);
  out.push(`Name: ${o.name}`, `Phone: ${o.phone}`);
  if (o.address) out.push(`Address: ${o.address}`);
  if (o.notes) out.push(`Notes: ${o.notes}`);
  out.push('', unpriced ? 'Please confirm availability and prices.' : 'Please confirm availability and how to pay.');
  return out.join('\n');
}

export function enquiryMessage(e: {
  number?: string; name: string; occasion?: string; eventDate?: string; colours?: string; quantity?: string | number | null;
  budget?: string; description: string; images?: number;
}) {
  const out = ['Hello Luxii Bridals, I would like something custom made.', '', e.description, ''];
  if (e.occasion) out.push(`Occasion: ${e.occasion}`);
  if (e.eventDate) out.push(`Event date: ${e.eventDate}`);
  if (e.colours) out.push(`Colours: ${e.colours}`);
  if (e.quantity) out.push(`Quantity: ${e.quantity}`);
  if (e.budget) out.push(`Budget: ${e.budget}`);
  if (e.number) out.push(`Reference: ${e.number}`);
  if (e.images) out.push(`I sent ${e.images} ${e.images === 1 ? 'picture' : 'pictures'} through the website.`);
  out.push(`Name: ${e.name}`);
  return out.join('\n');
}
