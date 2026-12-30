'use client';
import { Pause, Play } from 'lucide-react';
import { SitePhoto } from '@/components/SitePhoto';
import { useAutoplay } from '@/components/useAutoplay';
import type { Photo } from '@/lib/bride-photos';

/** Photos of brides behind the words, fading to transparent where the words are. */
export function HeroPhotos({ photos }: { photos: Photo[] }) {
  const { index, playing, toggle } = useAutoplay(photos.length, 7);
  return (
    <>
      <div className="absolute inset-x-0 top-[42%] bottom-0 -z-10 overflow-hidden mask-[linear-gradient(to_bottom,transparent_1%,rgb(0_0_0/.55)_18%,black_40%)] lg:top-0 lg:left-[24%] lg:mask-[linear-gradient(to_right,transparent_2%,rgb(0_0_0/.3)_24%,black_55%)]">
        {photos.map((p, i) => (
          <SitePhoto key={p.src} src={p.src} alt={i === index ? p.alt : ''} aria-hidden={i !== index} preload={i === 0} sizes="(min-width: 1024px) 76vw, 100vw"
            className={`hero-photo object-cover object-[50%_30%] transition-opacity duration-[1600ms] ${i === index ? 'hero-photo-on opacity-100' : 'opacity-0'}`} />
        ))}
      </div>
      {photos.length > 1 && (
        <button type="button" onClick={toggle} aria-label={playing ? 'Stop the pictures changing' : 'Let the pictures change'} className="absolute right-4 bottom-4 z-10 grid size-11 place-items-center rounded-full bg-white/85 text-ink hover:bg-white">
          {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
      )}
    </>
  );
}
