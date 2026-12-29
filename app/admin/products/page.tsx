import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Empty, PAGE, PageHead, pageOf, Pager, Tabs } from '@/components/admin';
import { adminDb, check, one, searchTerm, type Search } from '@/lib/admin';
import { money } from '@/lib/format';

export const metadata: Metadata = { title: 'Products' };
export default async function Products({ searchParams }: { searchParams: Search }) {
  const s = await searchParams;
  const db = await adminDb();
  const q = searchTerm(s.q), status = ['draft', 'active', 'archived'].includes(one(s.status)) ? one(s.status) : '', page = pageOf(s.page);
  let query = db.from('products').select('id, name, sku, status, price_ghs, price_on_request, featured, category:categories(name), images:product_images(id), variants:product_variants(id)', { count: 'exact' }).order('name').range((page - 1) * PAGE, page * PAGE - 1);
  query = status ? query.eq('status', status) : query.neq('status', 'archived');
  if (q) query = query.or(`name.ilike."%${q}%",sku.ilike."%${q}%"`);
  const result = await query;
  const rows = check(result);
  return (
    <>
      <PageHead title="Products"><Link href="/admin/products/new" className="btn">Add product</Link></PageHead>
      <Tabs current={status ? `/admin/products?status=${status}` : '/admin/products'} items={[['/admin/products', 'All'], ['/admin/products?status=active', 'Published'], ['/admin/products?status=draft', 'Drafts'], ['/admin/products?status=archived', 'Archived']]} />
      <form className="mb-5 flex gap-2"><input className="input max-w-xs" type="search" name="q" defaultValue={q} aria-label="Search by name or product code" placeholder="Name or product code" />{status && <input type="hidden" name="status" value={status} />}<button className="btn btn-ghost">Search</button></form>
      {rows.length === 0 ? <Empty>No products match. Change the search, or add a product.</Empty> : (
        <div className="table-scroll"><table className="table"><thead><tr><th>Name</th><th>Category</th><th>Status</th><th>Photos</th><th>Options</th><th className="num">Price</th></tr></thead><tbody>
          {rows.map((p) => <tr key={p.id}><td><Link className="link font-semibold" href={`/admin/products/${p.id}`}>{p.name}</Link>{p.sku && <span className="block text-sm text-quiet">{p.sku}</span>}{p.featured && <span className="block text-sm text-quiet">Featured</span>}</td><td>{(p.category as unknown as { name: string } | null)?.name ?? 'None'}</td><td><Badge>{p.status}</Badge></td><td>{p.images.length || 'None'}</td><td>{p.variants.length || 'None'}</td><td className="num">{p.price_on_request ? 'On request' : money(p.price_ghs)}</td></tr>)}
        </tbody></table></div>
      )}
      <Pager path="/admin/products" params={{ q, status }} page={page} count={result.count ?? 0} />
    </>
  );
}
