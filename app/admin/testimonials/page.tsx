import type { Metadata } from 'next';
import { deleteTestimonial, saveTestimonial } from '../gallery/actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { Check } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';

export const metadata: Metadata = { title: 'Testimonials' };
type T = { id: string; customer_name: string; occasion: string; quote: string; permission_confirmed: boolean; approved: boolean; sort_order: number };
export default async function Testimonials() {
  const db = await adminDb();
  const rows = check(await db.from('testimonials').select('*').order('sort_order')) as T[];
  return (
    <>
      <PageHead title="Testimonials" /><p className="mb-5 text-quiet">Real words from real customers only. The section stays hidden on the website until one is showing.</p>
      <div className="grid gap-3">
        {rows.map((t) => <details key={t.id} className="panel"><summary className="flex flex-wrap items-center gap-3 font-semibold">{t.customer_name}<Badge>{t.approved ? 'approved' : 'hidden'}</Badge></summary><Form t={t} /><div className="mt-4"><ActionForm action={deleteTestimonial.bind(null, t.id)} submit="Delete" tone="link" confirm="Delete this testimonial for good?" /></div></details>)}
        <details className="panel" open={rows.length === 0}><summary className="font-semibold text-plum">Add a testimonial</summary><Form /></details>
      </div>
    </>
  );
}
function Form({ t }: { t?: T }) {
  const k = t?.id ?? 'new';
  return (
    <ActionForm action={saveTestimonial.bind(null, t?.id ?? null)} submit={t ? 'Save' : 'Add testimonial'} clear={!t} className="mt-4 grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]">
        <div className="field"><label htmlFor={`${k}-n`}>Customer name</label><input id={`${k}-n`} name="customer_name" className="input" required defaultValue={t?.customer_name} /></div>
        <div className="field"><label htmlFor={`${k}-o`}>Occasion (optional)</label><input id={`${k}-o`} name="occasion" className="input" defaultValue={t?.occasion} /></div>
        <div className="field"><label htmlFor={`${k}-p`}>Position</label><input id={`${k}-p`} name="sort_order" type="number" min={0} className="input" defaultValue={t?.sort_order ?? 0} /></div>
      </div>
      <div className="field"><label htmlFor={`${k}-q`}>Their words</label><textarea id={`${k}-q`} name="quote" className="input" required maxLength={1500} defaultValue={t?.quote} /></div>
      <Check name="permission_confirmed" defaultChecked={t?.permission_confirmed} label="These are the customer's own words, and they agreed to share them" />
      <Check name="approved" defaultChecked={t?.approved} label="Show on the website" />
    </ActionForm>
  );
}
