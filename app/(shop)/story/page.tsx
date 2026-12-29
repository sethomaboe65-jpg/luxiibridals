import type { Metadata } from 'next';
import Image from 'next/image';
import { Fan } from '@/components/Fan';
import { getSettings } from '@/lib/catalogue';
import { mediaUrl } from '@/lib/env';

export const metadata: Metadata = { title: 'Our story', alternates: { canonical: '/story' } };
export default async function Story() {
  const { content, contact } = await getSettings();
  return (
    <div className="wrap section !pt-12 grid items-start gap-12 md:grid-cols-[1.2fr_1fr] md:gap-16">
      <div><h1>{content.story_title}</h1><p className="prose-text mt-7 text-lg">{content.story_text}</p>
        {contact.instagram && <p className="mt-7">See the latest pieces on <a className="link" href={contact.instagram} target="_blank" rel="noreferrer">Instagram</a>.</p>}</div>
      {content.story_image
        ? <div className="relative aspect-[4/5] overflow-hidden rounded-t-full rounded-b-md"><Image src={mediaUrl(content.story_image)} alt={content.story_image_alt} fill preload sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" /></div>
        : <div className="rounded-lg bg-blush px-6 pt-12"><Fan /></div>}
    </div>
  );
}
