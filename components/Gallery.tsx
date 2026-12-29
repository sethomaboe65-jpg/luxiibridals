'use client';
import { useState } from 'react';
import Image from 'next/image';

export function Gallery({ images }: { images: { url: string; alt: string }[] }) {
  const [index, setIndex] = useState(0);
  const image = images[index] ?? images[0];
  return (
    <div>
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-blush"><Image src={image.url} alt={image.alt} fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>
      {images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-3">{images.map((i, n) => (
          <li key={i.url}><button type="button" aria-label={`Show picture ${n + 1} of ${images.length}`} aria-pressed={n === index} onClick={() => setIndex(n)} className="relative block h-24 w-19 overflow-hidden rounded-sm border-2 border-transparent aria-pressed:border-plum"><Image src={i.url} alt="" fill sizes="76px" className="object-cover" /></button></li>
        ))}</ul>
      )}
    </div>
  );
}
