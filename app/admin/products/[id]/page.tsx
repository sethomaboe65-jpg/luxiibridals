import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addImages, deleteImage, editImage, saveProduct, saveVariant } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { Area, Check, Field, Select } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';
import { mediaUrl } from '@/lib/env';

export const metadata: Metadata = { title: 'Product' };
type Variant = { id: string; name: string; sku: string | null; options: Record<string, string>; price_adjustment_ghs: number; low_stock_threshold: number; sort_order: number; active: boolean; on_hand_quantity: number; reserved_quantity: number };

export default async function ProductEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await adminDb();
  const isNew = id === 'new';
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const categories = check(await db.from('categories').select('id, name').order('sort_order'));
  const p = isNew ? null : check(await db.from('products').select('*, images:product_images(id, path, alt_text, sort_order), variants:product_variants(*), costs:product_costs(variant_id, cost_price_ghs)').eq('id', id).maybeSingle());
  if (!isNew && !p) notFound();
  const cost = (variant: string | null) => p?.costs.find((c: { variant_id: string | null }) => c.variant_id === variant)?.cost_price_ghs ?? '';
  const variants: Variant[] = [...(p?.variants ?? [])].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const images = [...(p?.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <PageHead back={['/admin/products', 'All products']} title={p?.name ?? 'Add product'}>{p && <><Badge>{p.status}</Badge>{p.status === 'active' && <Link className="link" href={`/shop/${p.slug}`} target="_blank">View in shop</Link>}</>}</PageHead>
      <ActionForm action={saveProduct.bind(null, isNew ? null : id)} submit={isNew ? 'Create product' : 'Save product'} className="panel grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" name="name" defaultValue={p?.name} required maxLength={160} />
          <Select label="Category" name="category_id" defaultValue={p?.category_id ?? ''}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Area className="sm:col-span-2" label="Description" name="description" defaultValue={p?.description} maxLength={5000} />
          <Field label="Price in GH₵" name="price_ghs" inputMode="decimal" defaultValue={p?.price_ghs ?? ''} hint="What the customer pays for one." />
          <Field label="Cost price in GH₵ (optional)" name="cost" inputMode="decimal" defaultValue={cost(null)} hint="Only staff see this. Used for stock value." />
          <Field label="Product code (SKU)" name="sku" defaultValue={p?.sku ?? ''} maxLength={60} />
          <Field label="Ready in" name="lead_time" defaultValue={p?.lead_time} maxLength={200} hint="Shown to customers, for example the making time. Leave empty to hide it." />
          <Field label="Low stock level" name="low_stock_threshold" type="number" min={0} defaultValue={p?.low_stock_threshold ?? 3} />
          <Field label="Web address ending" name="slug" defaultValue={p?.slug} hint="Leave empty to make one from the name." />
          <Select label="Status" name="status" defaultValue={p?.status ?? 'draft'}><option value="draft">Draft, hidden from the shop</option><option value="active">Published</option><option value="archived">Archived, no longer sold</option></Select>
        </div>
        <div className="grid gap-3">
          <Check name="price_on_request" defaultChecked={p?.price_on_request ?? true} label="Price on request" hint="Customers order through WhatsApp and cannot pay online until you set a price." />
          <Check name="track_inventory" defaultChecked={p?.track_inventory ?? true} label="Count stock" hint="Untick for pieces made to order. They never sell out." />
          <Check name="featured" defaultChecked={p?.featured} label="Feature on the home page" />
        </div>
      </ActionForm>

      {p && <>
        <section className="mt-8"><h2 className="mb-3">Photos</h2>
          <div className="panel grid gap-6">
            {images.length > 0 && <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{images.map((i) => (
              <li key={i.id} className="grid content-start gap-3"><div className="relative aspect-[4/5] overflow-hidden rounded-md bg-blush"><Image src={mediaUrl(i.path)} alt={i.alt_text} fill sizes="300px" className="object-cover" /></div>
                <ActionForm action={editImage.bind(null, i.id)} submit="Save" tone="btn btn-ghost" className="grid gap-2"><div className="field"><label htmlFor={`alt-${i.id}`}>Describe the photo</label><input id={`alt-${i.id}`} name="alt_text" className="input" defaultValue={i.alt_text} /></div><div className="field"><label htmlFor={`pos-${i.id}`}>Position</label><input id={`pos-${i.id}`} name="sort_order" type="number" min={0} className="input" defaultValue={i.sort_order} /></div></ActionForm>
                <ActionForm action={deleteImage.bind(null, i.id)} submit="Remove photo" tone="link" confirm="Remove this photo?" />
              </li>))}</ul>}
            <ActionForm action={addImages.bind(null, id)} submit="Add photos" clear className="grid gap-4 sm:grid-cols-2"><Field label="Choose photos" name="images" type="file" accept="image/*" multiple required hint="Your own photos of this piece. The first one is the main photo." /><Field label="Describe the photo" name="alt_text" maxLength={200} hint="For people who cannot see it, and for search." /></ActionForm>
          </div>
        </section>

        <section className="mt-8"><h2 className="mb-1">Options</h2><p className="mb-3 text-quiet">Use options when a colour, size or finish has its own stock. Once a product has options, customers must choose one.</p>
          <div className="grid gap-3">
            {variants.map((v) => <details key={v.id} className="panel"><summary className="flex flex-wrap items-center gap-3 font-semibold">{v.name}<span className="font-normal text-quiet">{p.track_inventory ? `${v.on_hand_quantity - v.reserved_quantity} available` : 'made to order'}</span>{!v.active && <Badge>hidden</Badge>}</summary><VariantForm productId={id} v={v} cost={cost(v.id)} /></details>)}
            <details className="panel"><summary className="font-semibold text-plum">Add an option</summary><VariantForm productId={id} cost="" /></details>
          </div>
        </section>
        <section className="mt-8"><h2 className="mb-3">Stock</h2><div className="panel flex flex-wrap items-center justify-between gap-4"><p>{!p.track_inventory ? 'Stock is not counted for this product.' : variants.length ? 'Stock is counted for each option above.' : `${p.on_hand_quantity} on hand, ${p.reserved_quantity} reserved, ${p.on_hand_quantity - p.reserved_quantity} available.`}</p>{p.track_inventory && <Link className="btn btn-ghost" href={`/admin/inventory?product=${id}`}>Change stock</Link>}</div></section>
      </>}
    </>
  );
}

function VariantForm({ productId, v, cost }: { productId: string; v?: Variant; cost: number | string }) {
  const k = v?.id ?? 'new';
  const input = (name: string, label: string, value: string | number | undefined, extra: React.ComponentProps<'input'> = {}) => <div className="field"><label htmlFor={`${k}-${name}`}>{label}</label><input id={`${k}-${name}`} name={name} className="input" defaultValue={value} {...extra} /></div>;
  return (
    <ActionForm action={saveVariant.bind(null, productId, v?.id ?? null)} submit={v ? 'Save option' : 'Add option'} clear={!v} className="mt-4 grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {input('name', 'Name customers see', v?.name, { required: true, maxLength: 120 })}{input('sku', 'Product code (SKU)', v?.sku ?? '')}{input('price_adjustment_ghs', 'Price difference in GH₵', v?.price_adjustment_ghs ?? 0, { inputMode: 'decimal' })}
        {input('colour', 'Colour', v?.options.colour)}{input('size', 'Size', v?.options.size)}{input('finish', 'Finish', v?.options.finish)}
        {input('cost', 'Cost price in GH₵', cost, { inputMode: 'decimal' })}{input('low_stock_threshold', 'Low stock level', v?.low_stock_threshold ?? 3, { type: 'number', min: 0 })}{input('sort_order', 'Position', v?.sort_order ?? 0, { type: 'number', min: 0 })}
      </div>
      <Check name="active" defaultChecked={v?.active ?? true} label="Offer this option in the shop" />
    </ActionForm>
  );
}
