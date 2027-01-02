import type { Metadata } from 'next';
import { Empty, PageHead, Tabs } from '@/components/admin';
import { adminDb, check } from '@/lib/admin';
import { money } from '@/lib/format';
import { fullName as name } from '@/lib/insights';
import { loadInsights } from '@/lib/inventory';
import { inventoryTabs } from '@/lib/stock';

export const metadata: Metadata = { title: 'Stock reports' };
const Download = ({ report }: { report: string }) => <a className="link" href={`/admin/inventory/export?report=${report}`}>Download (CSV)</a>;
export default async function Reports() {
  const db = await adminDb();
  const [{ items, totals }, best] = await Promise.all([loadInsights(db), db.rpc('best_sellers', { p_days: 90 })]);
  const sellers = check(best) as { product_name: string; variant_name: string | null; units: number; revenue_ghs: number }[];
  const { cost: value, uncosted } = totals, low = items.filter((i) => i.make > 0);
  return (
    <>
      <PageHead title="Stock reports" /><Tabs current="/admin/inventory/reports" items={inventoryTabs} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="panel"><div className="flex items-baseline justify-between gap-4"><h2>Stock value at cost</h2><Download report="valuation" /></div><p className="mt-3 text-3xl font-semibold tabular-nums">{money(value)}</p><p className="mt-2 text-quiet">Only pieces with a cost price are counted.{uncosted > 0 && ` ${uncosted} in stock ${uncosted === 1 ? 'has' : 'have'} no cost price, so the real value is higher.`}</p></section>
        <section className="panel"><h2>Other downloads</h2><ul className="mt-3 grid gap-2"><li>Stock on hand: <Download report="stock" /></li><li>Every stock change: <Download report="movements" /></li></ul></section>
        <section><div className="mb-3 flex items-baseline justify-between gap-4"><h2>To restock</h2><Download report="replenishment" /></div>{low.length === 0 ? <Empty>Nothing needs restocking.</Empty> : <div className="table-scroll"><table className="table"><thead><tr><th>Product</th><th className="num">Available</th><th className="num">Low at</th><th className="num">Make</th></tr></thead><tbody>{low.map((r) => <tr key={r.key}><td>{name(r)}</td><td className="num">{r.available}</td><td className="num">{r.low_at}</td><td className="num font-semibold">{r.make}</td></tr>)}</tbody></table></div>}<p className="mt-2 text-sm text-quiet">Enough for about 6 weeks of sales, or twice the low stock level if that is more.</p></section>
        <section><div className="mb-3 flex items-baseline justify-between gap-4"><h2>Best sellers on the website, last 90 days</h2><Download report="best-sellers" /></div>{sellers.length === 0 ? <Empty>Paid orders will show here.</Empty> : <div className="table-scroll"><table className="table"><thead><tr><th>Product</th><th className="num">Sold</th><th className="num">Sales</th></tr></thead><tbody>{sellers.slice(0, 15).map((r) => <tr key={name(r)}><td>{name(r)}</td><td className="num">{r.units}</td><td className="num">{money(r.revenue_ghs)}</td></tr>)}</tbody></table></div>}</section>
      </div>
    </>
  );
}
