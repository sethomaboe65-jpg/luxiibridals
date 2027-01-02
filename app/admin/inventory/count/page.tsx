import type { Metadata } from 'next';
import { saveCounts } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Empty, PageHead, Tabs } from '@/components/admin';
import { Thumb } from '@/components/StockViews';
import { adminDb } from '@/lib/admin';
import { loadInsights } from '@/lib/inventory';
import { inventoryTabs } from '@/lib/stock';

export const metadata: Metadata = { title: 'Count sheet' };
export default async function CountSheet() {
  const items = (await loadInsights(await adminDb())).items.filter((i) => i.state !== 'archived').sort((a, b) => a.name.localeCompare(b.name));
  const groups = [...new Set(items.map((i) => i.category))].sort((a, b) => (a ?? '~').localeCompare(b ?? '~'));
  return (
    <>
      <PageHead title="Count sheet" /><Tabs items={inventoryTabs} current="/admin/inventory/count" />
      <p className="lead mb-6">Walk along your shelf and type how many you see of each piece. Leave a box empty to skip it.</p>
      {items.length === 0 ? <Empty>Add a product with &quot;Count stock&quot; ticked first.</Empty> :
        <ActionForm action={saveCounts} submit="Save counts" clear className="grid gap-6">
          {groups.map((g) => <section key={g}><h2 className="mb-3">{g ?? 'No category'}</h2>
            <ul className="divide-y divide-line rounded-xl border border-line">{items.filter((i) => i.category === g).map((i) => (
              <li key={i.key} className="flex items-center gap-4 p-3 sm:px-4"><Thumb src={i.image} size={44} />
                <label htmlFor={`count:${i.key}`} className="min-w-0 flex-1"><span className="font-semibold">{i.name}</span><span className="block text-sm text-quiet">{i.on_hand} recorded{i.reserved > 0 && `, ${i.reserved} of them held for orders`}</span></label>
                <input type="hidden" name={`was:${i.key}`} value={i.on_hand} /><input id={`count:${i.key}`} name={`count:${i.key}`} type="number" inputMode="numeric" min={0} max={100000} className="input !w-24 text-center" /></li>))}</ul></section>)}
        </ActionForm>}
    </>
  );
}
