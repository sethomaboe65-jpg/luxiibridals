import type { Metadata } from 'next';
import { Empty, PAGE, PageHead, pageOf, Pager } from '@/components/admin';
import { adminDb, check, type Search } from '@/lib/admin';
import { dateTime, sentence } from '@/lib/format';

export const metadata: Metadata = { title: 'Change log' };
const things: Record<string, string> = { products: 'product', product_variants: 'product option', product_images: 'product photo', product_costs: 'cost price', categories: 'category', delivery_zones: 'delivery option', orders: 'order', custom_enquiries: 'enquiry', gallery_items: 'gallery photo', testimonials: 'testimonial', store_settings: 'settings', profiles: 'account' };
const verbs: Record<string, string> = { insert: 'Added', update: 'Changed', delete: 'Deleted' };
function describe(changes: Record<string, unknown>) {
  return Object.entries(changes).map(([k, v]) => {
    const d = v as { from?: unknown; to?: unknown };
    const short = (x: unknown) => { const t = x === null || x === '' ? 'empty' : typeof x === 'object' ? '' : String(x); return t.length > 60 ? `${t.slice(0, 60)}…` : t; };
    const plain = v !== 'changed' && typeof d.from !== 'object' && typeof d.to !== 'object' || (d.from === null || d.to === null);
    return `${sentence(k).replace(/ ghs$/i, '')}${plain && v !== 'changed' ? `: ${short(d.from)} to ${short(d.to)}` : ''}`;
  });
}
export default async function Audit({ searchParams }: { searchParams: Search }) {
  const page = pageOf((await searchParams).page);
  const db = await adminDb();
  const [result, staffRows] = await Promise.all([db.from('audit_logs').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1), db.from('profiles').select('id, full_name').eq('role', 'admin')]);
  const rows = check(result);
  const staff = new Map(check(staffRows).map((p) => [p.id, p.full_name || 'Staff']));
  return (
    <>
      <PageHead title="Change log" /><p className="mb-5 text-quiet">Changes made by staff. Entries cannot be edited or deleted, and customer details are not copied here.</p>
      {rows.length === 0 ? <Empty>No changes yet.</Empty> : <div className="table-scroll"><table className="table"><thead><tr><th>Date</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{dateTime(r.created_at)}</td><td>{staff.get(r.actor) ?? 'Former staff'}</td><td>{verbs[r.action]} {things[r.entity] ?? r.entity}{r.label && <strong className="block">{r.label}</strong>}</td><td>{describe(r.changes).map((d) => <span key={d} className="block break-words">{d}</span>)}</td></tr>)}</tbody></table></div>}
      <Pager path="/admin/audit" params={{}} page={page} count={result.count ?? 0} />
    </>
  );
}
