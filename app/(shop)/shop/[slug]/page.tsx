import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToBag } from '@/components/AddToBag';
import { Gallery } from '@/components/Gallery';
import { ProductGrid } from '@/components/ProductCard';
import { ProductPicture } from '@/components/ProductPicture';
import { getProduct, getProducts, getSettings } from '@/lib/catalogue';
import { siteUrl } from '@/lib/env';
import { whatsappLink } from '@/lib/whatsapp';

type Props = { params: Promise<{ slug: string }> };
export async function generateStaticParams() {
  return (await getProducts()).map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: 'Piece not found' };
  return { title: p.name, description: p.description.slice(0, 160), alternates: { canonical: `/shop/${p.slug}` }, openGraph: { title: p.name, images: p.images.slice(0, 1).map((i) => i.url) } };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const [all, { contact }] = await Promise.all([getProducts(), getSettings()]);
  const related = all.filter((p) => p.id !== product.id && p.category?.slug === product.category?.slug).slice(0, 3);

  // Search engines get price details only when there is a real price and photo.
  const jsonLd = product.price !== null && product.images.length > 0 && {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.description, ...(product.sku && { sku: product.sku }),
    image: product.images.map((i) => i.url), brand: { '@type': 'Brand', name: 'Luxii Bridals' },
    offers: { '@type': 'Offer', url: `${siteUrl}/shop/${product.slug}`, priceCurrency: 'GHS', price: Math.min(...(product.variants.length ? product.variants.map((v) => v.price ?? 0) : [product.price])).toFixed(2),
      availability: `https://schema.org/${product.available === null ? 'MadeToOrder' : product.available > 0 ? 'InStock' : 'OutOfStock'}` },
  };

  return (
    <div className="wrap section !pt-8">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replaceAll('<', '\\u003c') }} />}
      <nav aria-label="Breadcrumb" className="mb-6 text-quiet"><Link className="link" href="/shop">Shop</Link>{product.category && <> / <Link className="link" href={`/shop?category=${product.category.slug}`}>{product.category.name}</Link></>}</nav>
      <div className="grid items-start gap-10 md:grid-cols-[1.05fr_1fr] md:gap-16">
        {product.images.length > 0 ? <Gallery images={product.images} /> : <div className="relative aspect-[4/5] max-h-[680px] w-full overflow-hidden rounded-t-full rounded-b-md bg-blush"><ProductPicture product={product} sizes="50vw" eager /></div>}
        <div className="md:sticky md:top-28">
          <h1>{product.name}</h1>
          <p className="prose-text mt-5 text-lg">{product.description}</p>
          <AddToBag product={product} />
          <dl className="mt-9 grid gap-x-6 gap-y-3 border-t border-line pt-6 sm:grid-cols-[auto_1fr] [&_dt]:font-semibold">
            {product.leadTime && <><dt>Ready in</dt><dd>{product.leadTime}</dd></>}
            <dt>Delivery</dt><dd><Link className="link" href="/policies/delivery">How delivery works</Link></dd>
            {product.sku && <><dt>Product code</dt><dd>{product.sku}</dd></>}
            <dt>Questions</dt><dd><a className="link" target="_blank" rel="noreferrer" href={whatsappLink(contact.whatsapp, `Hello Luxii Bridals, I have a question about the ${product.name}.\n${siteUrl}/shop/${product.slug}`)}>Ask about this piece on WhatsApp</a></dd>
          </dl>
        </div>
      </div>
      {related.length > 0 && <section className="mt-24"><h2 className="mb-9">You may also like</h2><ProductGrid products={related} /></section>}
    </div>
  );
}
