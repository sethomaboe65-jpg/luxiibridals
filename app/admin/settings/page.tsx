import type { Metadata } from 'next';
import { saveContact, saveNotifications, saveStockRules, saveTax, saveZone } from './actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { Area, Check, Field, Select } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';
import { emailReady } from '@/lib/email';
import { money } from '@/lib/format';
import { paystackReady } from '@/lib/paystack';
import { parseSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Settings' };
type Zone = { id: string; name: string; note: string; fee_ghs: number; sort_order: number; active: boolean };
export default async function SettingsPage() {
  const db = await adminDb();
  const [rows, zoneRows] = await Promise.all([db.from('store_settings').select('key, value'), db.from('delivery_zones').select('*').order('sort_order')]);
  const s = parseSettings(check(rows));
  const zones = check(zoneRows) as Zone[];
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid gap-6">
        <section className="panel"><h2 className="mb-4">Contact details</h2><ActionForm action={saveContact} submit="Save contact details" className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="WhatsApp number" name="whatsapp" required defaultValue={s.contact.whatsapp} hint="With the country code, like +233 54 022 2323." /><Field label="Instagram address" name="instagram" type="url" defaultValue={s.contact.instagram} /><Field label="Email (optional)" name="email" type="email" defaultValue={s.contact.email} /><Field label="Phone for calls (optional)" name="phone" defaultValue={s.contact.phone} /><Area className="sm:col-span-2" label="Address (optional)" name="address" defaultValue={s.contact.address} hint="Everyone can see this. Leave it empty if customers should not visit." /></div></ActionForm></section>

        <section className="panel"><h2 className="mb-1">Delivery options</h2><p className="mb-4 text-quiet">Customers choose one at checkout, and its fee is added to the total. Add collection as an option with a fee of 0.</p>
          <div className="grid gap-3">{zones.map((z) => <details key={z.id} className="rounded-lg border border-line p-4"><summary className="flex flex-wrap items-center gap-3 font-semibold">{z.name}<span className="font-normal text-quiet">{money(z.fee_ghs)}</span>{!z.active && <Badge>hidden</Badge>}</summary><ZoneForm z={z} /></details>)}<details className="rounded-lg border border-line p-4"><summary className="font-semibold text-plum">Add a delivery option</summary><ZoneForm next={zones.length + 1} /></details></div></section>

        <section className="panel"><h2 className="mb-4">Stock rules</h2><ActionForm action={saveStockRules} submit="Save stock rules" className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Hold stock during online payment, minutes" name="hold_minutes" type="number" min={15} max={1440} defaultValue={s.stock.hold_minutes} hint="Unpaid orders are cancelled after this, and the stock goes back on sale." /><Select label="Take stock off the shelf count when" name="deduct_on" defaultValue={s.stock.deduct_on} hint="Until then it stays held for the order."><option value="fulfilled">the order is shipped or completed</option><option value="paid">the order is paid</option></Select></div><Check name="reserve_whatsapp" defaultChecked={s.stock.reserve_whatsapp} label="Hold stock for WhatsApp orders for 24 hours" hint="When unticked, stock is held once you confirm the order." /></ActionForm></section>

        <section className="panel"><h2 className="mb-1">Tax</h2><p className="mb-4 text-quiet">Leave the rate at 0 if your prices already include any tax, or if you are not registered. Ask an accountant if you are unsure.</p><ActionForm action={saveTax} submit="Save tax" className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Name on orders" name="label" defaultValue={s.tax.label} /><Field label="Rate, %" name="percent" inputMode="decimal" defaultValue={s.tax.percent} /></div></ActionForm></section>

        <section className="panel"><h2 className="mb-4">Payments and email</h2><ul className="mb-5 grid gap-1"><li>Online payment: <strong>{paystackReady() ? 'Paystack key is set' : 'off, customers order on WhatsApp'}</strong></li><li>Email: <strong>{emailReady() ? 'on' : 'off, nothing is sent'}</strong></li></ul><ActionForm action={saveNotifications} submit="Save" className="grid gap-4"><Field className="max-w-md" label="Send new orders and enquiries to" name="order_email" type="email" defaultValue={s.notifications.order_email} /></ActionForm></section>
      </div>
    </>
  );
}
function ZoneForm({ z, next }: { z?: Zone; next?: number }) {
  const k = z?.id ?? 'new';
  const input = (n: string, label: string, v: string | number | undefined, x: React.ComponentProps<'input'> = {}) => <div className="field"><label htmlFor={`${k}-${n}`}>{label}</label><input id={`${k}-${n}`} name={n} className="input" defaultValue={v} {...x} /></div>;
  return <ActionForm action={saveZone.bind(null, z?.id ?? null)} submit={z ? 'Save option' : 'Add option'} clear={!z} className="mt-4 grid gap-4"><div className="grid gap-4 sm:grid-cols-4">{input('name', 'Name', z?.name, { required: true })}{input('note', 'Note (optional)', z?.note)}{input('fee_ghs', 'Fee in GH₵', z?.fee_ghs ?? '', { required: true, inputMode: 'decimal' })}{input('sort_order', 'Position', z?.sort_order ?? next, { type: 'number', min: 0 })}</div><Check name="active" defaultChecked={z?.active ?? true} label="Offer at checkout" /></ActionForm>;
}
