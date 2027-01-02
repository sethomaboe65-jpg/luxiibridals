import type { Metadata } from 'next';
import Link from 'next/link';
import { reviewAlert } from './actions';
import { ActionForm } from '@/components/ActionForm';
import { Empty, PageHead, Tabs } from '@/components/admin';
import { AskStock, BriefRefresh } from '@/components/StockAI';
import { StockDialog } from '@/components/StockDialog';
import { StateBadge, Thumb, WeekChart } from '@/components/StockViews';
import { adminDb, one, type Search } from '@/lib/admin';
import { aiReady } from '@/lib/ai';
import { dateTime, money } from '@/lib/format';
import { lasts, plainBrief, stateNames, type Advice, type Item } from '@/lib/insights';
import { loadInsights, readBrief } from '@/lib/inventory';
import { inventoryTabs } from '@/lib/stock';

export const metadata: Metadata = { title: 'Inventory' };
// Writing a summary can take longer than the usual time limit.
export const maxDuration = 60;

const views: [string, string, (i: Item) => boolean][] = [
  ['', 'All', (i) => i.state !== 'archived'], ['low', 'Needs restocking', (i) => i.make > 0], ['out', stateNames.out, (i) => i.state === 'out'], ['slow', stateNames.slow, (i) => i.state === 'slow'],
  ['good', stateNames.good, (i) => i.state === 'good'], ['draft', stateNames.draft, (i) => i.state === 'draft'], ['archived', stateNames.archived, (i) => i.state === 'archived'],
];
const adviceText: Record<Advice, (i: Item) => string> = { make: (i) => `Make ${i.make}`, promote: () => 'Promote', publish: () => 'Publish', check: () => 'Check' };
const Stat = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt className="text-sm text-quiet">{label}</dt><dd className="font-semibold tabular-nums">{children}</dd></div>;

export default async function Inventory({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const ai = aiReady();
  const [data, saved] = await Promise.all([loadInsights(db), ai ? readBrief(db) : null]);
  const { items, totals: t, weeks } = data;
  const brief = saved ?? plainBrief(data);
  // Advice is shown with today's numbers, and drops off once it is done.
  const actions = brief.actions.flatMap((a) => { const item = items.find((i) => i.key === a.key); return item && item.state !== 'archived' && (a.advice !== 'make' || item.make > 0) && (a.advice !== 'publish' || item.state === 'draft') ? [{ ...a, item }] : []; });
  const q = one(s.q).trim().toLowerCase(), category = one(s.category), product = one(s.product);
  const view = views.find(([k]) => k === one(s.level)) ?? views[0];
  const found = items.filter((i) => (!product || i.product_id === product) && (!category || i.category === category) && (!q || `${i.name} ${i.sku ?? ''}`.toLowerCase().includes(q)));
  const rows = product ? found : found.filter(view[2]);
  const link = (level: string) => { const p = new URLSearchParams(Object.entries({ q: one(s.q), category, level }).filter(([, v]) => v)); return `/admin/inventory${p.size ? `?${p}` : ''}`; };
  const canAsk = ai && t.onHand + t.sold30 > 0;
  const change = t.sold30 - t.soldBefore;

  return (
    <>
      <PageHead title="Inventory"><Link className="btn" href="/admin/inventory/count">Count stock</Link><a className="btn btn-ghost" href="/admin/inventory/export?report=stock">Download</a></PageHead>
      <Tabs items={inventoryTabs} current="/admin/inventory" />

      {!product && <>
        <section aria-label="Stock summary" className="mb-6 grid gap-x-12 gap-y-7 rounded-xl bg-blush p-[clamp(20px,3.4vw,40px)] lg:grid-cols-[1fr_1.05fr]">
          <div>
            <h2 className="!text-[clamp(1.9rem,3.4vw,2.7rem)]">{brief.headline}</h2>
            <p className="mt-4 max-w-[60ch] text-[1.08rem] whitespace-pre-line">{brief.summary}</p>
            <div className="mt-5 text-[.95rem] text-quiet">{saved ? <p>Written by AI on {dateTime(saved.at)}. AI can make mistakes, so check the numbers before you spend money.</p> : !ai && <p>Worked out from your stock and sales. Connect the AI to have it written for you and to ask questions (add ANTHROPIC_API_KEY in Vercel).</p>}{canAsk && <BriefRefresh stale={!saved?.fresh} />}</div>
          </div>
          {actions.length > 0 ? <div><h3 className="mb-1">What to do next</h3>
            <ul className="divide-y divide-[#ddd5c6]">{actions.map(({ item, advice, why }) => (
              <li key={item.key} className="flex gap-4 py-3.5"><Thumb src={item.image} size={46} />
                <div className="min-w-0"><p className="font-semibold"><span>{adviceText[advice](item)}:</span> <Link className="link" href={advice === 'make' ? `/admin/inventory?product=${item.product_id}` : `/admin/products/${item.product_id}`}>{item.name}</Link></p><p>{why}</p><p className="text-sm text-quiet">{item.available} available, {item.sold30} sold in 30 days</p></div></li>))}</ul></div>
            : t.onHand === 0 && <div className="self-center"><Link className="btn" href="/admin/inventory/count">Enter your first count</Link></div>}
        </section>

        <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([['On the shelf', t.onHand, t.reserved ? `${t.reserved} held for orders` : 'None held for orders'],
            ['Worth at selling price', money(t.retail), t.unpriced ? `${t.unpriced} in stock without a price` : t.cost && !t.uncosted ? `Cost you ${money(t.cost)}` : t.retail ? 'Add cost prices to see your margin' : 'Nothing in stock yet'],
            ['Sold in 30 days', t.sold30, t.sold30 + t.soldBefore === 0 ? 'No sales recorded yet' : change === 0 ? 'Same as the 30 days before' : `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than the 30 days before`],
            ['Designs to restock', t.act, `Out of ${t.published} published`]] as const).map(([k, n, note]) => <div key={k} className="panel !p-4"><dt className="text-quiet">{k}</dt><dd><span className="block text-[clamp(1.35rem,2.4vw,1.9rem)] font-semibold tabular-nums">{n}</span><span className="text-sm text-quiet">{note}</span></dd></div>)}
        </dl>
        {(canAsk || weeks.some((w) => w.units > 0)) && <div className={`mb-8 grid gap-6 ${canAsk && weeks.some((w) => w.units > 0) ? 'lg:grid-cols-2' : ''}`}>{weeks.some((w) => w.units > 0) && <WeekChart weeks={weeks} />}{canAsk && <AskStock />}</div>}
      </>}

      {product ? <p className="mb-5"><Link className="link" href="/admin/inventory">Show all stock</Link></p> : <>
        <h2 className="mb-4">Every piece</h2>
        <form className="mb-4 flex flex-wrap items-end gap-3">
          {view[0] && <input type="hidden" name="level" value={view[0]} />}
          <div className="field"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={one(s.q)} placeholder="Name, option or code" /></div>
          <div className="field"><label htmlFor="category">Category</label><select id="category" name="category" className="input" defaultValue={category}><option value="">All</option>{[...new Set(items.map((i) => i.category).filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select></div>
          <button className="btn btn-ghost">Filter</button>{(q || category || view[0]) && <Link className="link self-center" href="/admin/inventory">Clear</Link>}
        </form>
        <nav aria-label="Stock level" className="mb-4 flex flex-wrap gap-2">{views.map((v) => { const n = found.filter(v[2]).length; return v[0] && !n && v !== view ? null : <Link key={v[0]} href={link(v[0])} scroll={false} className="chip !min-h-10 !rounded-lg !px-3.5 !text-[.95rem]" aria-current={v === view || undefined}>{v[1]} ({n})</Link>; })}</nav>
      </>}

      {rows.length === 0 ? <Empty>{items.length ? 'Nothing matches here.' : 'Add a product with "Count stock" ticked first.'}</Empty> : (
        <ul className="divide-y divide-line rounded-xl border border-line">{rows.map((i) => {
          const scale = Math.max(i.available, i.low_at * 3, 1), last = lasts(i);
          return (
            <li key={i.key} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 p-4 lg:grid-cols-[auto_minmax(0,1.25fr)_minmax(0,1.7fr)_auto]">
              <Thumb src={i.image} />
              <div><Link className="link font-semibold" href={`/admin/products/${i.product_id}`}>{i.name}</Link><span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1"><StateBadge state={i.state} />{i.sku && <span className="text-sm text-quiet">{i.sku}</span>}</span></div>
              <div className="max-lg:col-span-2">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4"><Stat label="Available">{i.available}{i.reserved > 0 && <span className="font-normal text-quiet"> + {i.reserved} held</span>}</Stat><Stat label="Sold in 30 days">{i.sold30}</Stat><Stat label="Will last">{last ?? <span className="font-normal text-quiet">Too few sales</span>}</Stat><Stat label="Make">{i.make || <span className="font-normal text-quiet">None</span>}</Stat></dl>
                <div aria-hidden title={`The mark is your low stock level, ${i.low_at}`} className="relative mt-2.5 h-1.5 rounded-full bg-[#ece7dd]"><span className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: `${(i.available / scale) * 100}%` }} />{i.low_at > 0 && <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `${(i.low_at / scale) * 100}%` }} />}</div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 max-lg:col-span-2 lg:w-32 lg:flex-col lg:items-stretch lg:text-center"><StockDialog item={i.key} name={i.name} onHand={i.on_hand} /><Link className="link text-[.95rem]" href={`/admin/inventory/history?product=${i.product_id}`}>History</Link>{i.make > 0 && !i.reviewed && <ActionForm inline className="lg:[&>div]:justify-center" action={reviewAlert.bind(null, i.product_id, i.variant_id)} submit="Hide alert" tone="link text-[.95rem]" />}</div>
            </li>);
        })}</ul>)}
      <p className="mt-3 text-sm text-quiet">The dark mark on each bar is your low stock level. &quot;Will last&quot; needs at least 3 sales in 12 weeks. &quot;Make&quot; covers about 6 weeks of sales, or twice your low stock level if that is more.</p>
    </>
  );
}
