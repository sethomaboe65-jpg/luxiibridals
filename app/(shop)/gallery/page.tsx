import type { Metadata } from 'next';
import Image from 'next/image';
import { getGallery, getSettings } from '@/lib/catalogue';

export const metadata: Metadata = { title: 'Gallery', alternates: { canonical: '/gallery' } };
export default async function GalleryPage() {
  const [items, { contact }] = await Promise.all([getGallery(), getSettings()]);
  return (
    <div className="wrap section !pt-12"><h1>Gallery</h1>
      {items.length === 0
        ? <><p className="lead mt-5">Pictures of finished pieces and real weddings will be here soon.</p>{contact.instagram && <a className="btn mt-7" href={contact.instagram} target="_blank" rel="noreferrer">See our work on Instagram</a>}</>
        : <ul className="mt-9 gap-5 [column-fill:balance] columns-2 lg:columns-3">{items.map((g) => (
            <li key={g.id} className="mb-7 break-inside-avoid"><div className="photo-zoom relative aspect-[4/5] overflow-hidden rounded-md bg-blush"><Image src={g.url} alt={g.alt} fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover" /></div>{g.caption && <p className="mt-2 text-quiet">{g.caption}</p>}</li>
          ))}</ul>}
    </div>
  );
}
