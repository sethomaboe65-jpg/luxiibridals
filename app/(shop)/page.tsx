import Image from 'next/image';
import Link from 'next/link';
import { HeroPhotos } from '@/components/HeroPhotos';
import { ProductGrid } from '@/components/ProductCard';
import { PromoBoard } from '@/components/PromoBoard';
import { Reveal } from '@/components/Reveal';
import { getCategories, getGallery, getProducts, getSettings, getTestimonials } from '@/lib/catalogue';
import { SitePhoto } from '@/components/SitePhoto';
import { heroPhotos, storyPhoto } from '@/lib/bride-photos';
import { mediaUrl } from '@/lib/env';

export default async function Home() {
  const [products, categories, { content, contact, promo }, gallery, testimonials] =
    await Promise.all([getProducts(), getCategories(), getSettings(), getGallery(), getTestimonials()]);
  const chosen = products.filter((p) => p.featured);
  const featured = (chosen.length ? chosen : products).slice(0, 6);
  const photos = [...(content.hero_image ? [{ src: mediaUrl(content.hero_image), alt: content.hero_image_alt }] : heroPhotos)];

  return (
    <>
      <section className="relative isolate flex flex-col min-h-[880px] overflow-hidden bg-white lg:min-h-[680px] lg:justify-center">
        <div className="wrap relative z-10 pt-12 pb-4 lg:py-20">
          <div className="lg:max-w-[27rem] xl:max-w-[30rem]">
            <Reveal><h1>{content.hero_title}</h1></Reveal>
            <Reveal delay={0.15}><p className="mt-5 max-w-[42ch] lg:max-w-[36ch] text-[1.2rem] leading-relaxed">{content.hero_text}</p></Reveal>
            <Reveal delay={0.3} className="mt-8 flex flex-wrap gap-3"><Link href="/shop" className="btn">Shop the collection</Link><Link href="/custom" className="btn btn-ghost">Ask for a custom piece</Link></Reveal>
          </div>
        </div>
        <HeroPhotos photos={photos} />
      </section>

      {promo.items.length > 0 && <PromoBoard items={promo.items} />}

      <nav aria-label="Categories" className="border-b border-line">
        <ul className="wrap flex flex-wrap gap-x-8 gap-y-1 py-6 font-display text-[1.45rem] font-semibold md:justify-between">
          {categories.map((c) => <li key={c.slug}><Link href={`/shop?category=${c.slug}`} className="underline-grow inline-block py-1.5 hover:text-plum">{c.name}</Link></li>)}
        </ul>
      </nav>

      <section className="wrap section">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4"><h2>{chosen.length ? 'Featured pieces' : 'From the collection'}</h2><Link href="/shop" className="link">See every piece</Link></Reveal>
        {featured.length ? <ProductGrid products={featured} /> : (
          <p className="lead">New pieces are being photographed. See the latest on <a className="link" href={contact.instagram} target="_blank" rel="noreferrer">Instagram</a>, or <Link className="link" href="/custom">tell us what you have in mind</Link>.</p>
        )}
      </section>

      <section className="border-y border-line bg-white">
        <div className="wrap section">
          <Reveal><h2>For the whole wedding party</h2>
          <p className="lead mt-4">Pieces can be matched to the colours of the day, from the bride to the last guest.</p></Reveal>
          <dl className="mt-10 grid gap-9 md:grid-cols-3">
            {[['Brides', 'Lacey and ombre crystal hand fans, tiaras and crowns, and statement headpieces to finish the look.'],
              ['Bridesmaids', 'Matching headpieces in the wedding colours, made as a set for the whole group.'],
              ['Guests', 'Fascinators, hatinators and headbands, in sets or one at a time.']].map(([who, what], i) => (
              <Reveal key={who} delay={i * 0.12} className="border-t-2 border-gold pt-4"><dt className="font-display text-[1.75rem] font-semibold">{who}</dt><dd className="mt-2">{what}</dd></Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="wrap section grid items-center gap-8 md:grid-cols-[1.3fr_1fr]">
          <Reveal><h2>Have something of your own in mind?</h2><p className="mt-4 max-w-[56ch] text-lg text-[#ddd6cb]">Tell us about the day, the outfit and the colours, and add pictures that inspire you. We look at the details and come back to you with a price.</p></Reveal>
          <Reveal delay={0.15} className="md:justify-self-end"><Link href="/custom" className="btn btn-light">Start a custom design</Link></Reveal>
        </div>
      </section>

      <section className="wrap section grid items-center gap-10 md:grid-cols-2 md:gap-16">
        {content.story_image
          ? <div className="relative aspect-[4/5] overflow-hidden rounded-md"><Image src={mediaUrl(content.story_image)} alt={content.story_image_alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>
          : <div className="photo-zoom relative aspect-[4/5] overflow-hidden rounded-md"><SitePhoto src={storyPhoto.src} alt={storyPhoto.alt} sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>}
        <Reveal><h2>{content.story_title}</h2><p className="prose-text mt-5 line-clamp-6 text-lg">{content.story_text}</p><Link href="/story" className="link mt-5 inline-block">Read more</Link></Reveal>
      </section>

      {gallery.length > 0 && (
        <section className="wrap pb-24">
          <div className="mb-8 flex items-end justify-between gap-4"><h2>From the gallery</h2><Link href="/gallery" className="link">See all</Link></div>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{gallery.slice(0, 4).map((g) => <li key={g.id} className="photo-zoom relative aspect-[3/4] overflow-hidden rounded-md bg-blush"><Image src={g.url} alt={g.alt} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" /></li>)}</ul>
        </section>
      )}

      {testimonials.length > 0 && (
        <section className="bg-blush"><div className="wrap section"><h2>What customers say</h2>
          <ul className="mt-9 grid gap-9 md:grid-cols-2">{testimonials.slice(0, 4).map((t, i) => <li key={t.id}><Reveal delay={(i % 2) * 0.12}><blockquote className="font-display text-[1.6rem] leading-snug">{t.quote}</blockquote><p className="mt-3 font-semibold">{t.customer_name}{t.occasion && <span className="font-normal text-quiet">, {t.occasion}</span>}</p></Reveal></li>)}</ul>
        </div></section>
      )}
    </>
  );
}
