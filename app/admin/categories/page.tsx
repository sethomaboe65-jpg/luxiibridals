import type { Metadata } from 'next';
import { saveCategory } from './actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { Check } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';

export const metadata: Metadata = { title: 'Categories' };
type Category = { id: string; name: string; slug: string; description: string; sort_order: number; active: boolean; products: { count: number }[] };
export default async function Categories() {
  const db = await adminDb();
  const rows = check(await db.from('categories').select('*, products(count)').order('sort_order')) as Category[];
  return (
    <>
      <PageHead title="Categories" />
      <div className="grid gap-3">
        {rows.map((c) => <details key={c.id} className="panel"><summary className="flex flex-wrap items-center gap-3 font-semibold">{c.name}<span className="font-normal text-quiet">{c.products[0].count} products</span>{!c.active && <Badge>hidden</Badge>}</summary><Form c={c} /></details>)}
        <details className="panel"><summary className="font-semibold text-plum">Add a category</summary><Form next={rows.length + 1} /></details>
      </div>
    </>
  );
}
function Form({ c, next }: { c?: Category; next?: number }) {
  const k = c?.id ?? 'new';
  return (
    <ActionForm action={saveCategory.bind(null, c?.id ?? null)} submit={c ? 'Save category' : 'Add category'} clear={!c} className="mt-4 grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]">
        <div className="field"><label htmlFor={`${k}-n`}>Name</label><input id={`${k}-n`} name="name" className="input" defaultValue={c?.name} required /></div>
        <div className="field"><label htmlFor={`${k}-s`}>Web address ending</label><input id={`${k}-s`} name="slug" className="input" defaultValue={c?.slug} placeholder="Made from the name" /></div>
        <div className="field"><label htmlFor={`${k}-o`}>Position</label><input id={`${k}-o`} name="sort_order" type="number" min={0} className="input" defaultValue={c?.sort_order ?? next} /></div>
        <div className="field sm:col-span-3"><label htmlFor={`${k}-d`}>Description</label><textarea id={`${k}-d`} name="description" className="input" defaultValue={c?.description} /></div>
      </div>
      <Check name="active" defaultChecked={c?.active ?? true} label="Show in the shop" />
    </ActionForm>
  );
}
