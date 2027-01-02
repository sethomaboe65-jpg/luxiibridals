'use client';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { SitePhoto } from '@/components/SitePhoto';
import { useAutoplay } from '@/components/useAutoplay';
import { promoPhoto } from '@/lib/bride-photos';
import type { Settings } from '@/lib/settings';

const control = 'grid size-11 place-items-center rounded-full border-[1.5px] border-[#d9d2c5] bg-white text-plum hover:border-plum';

/** An advertising board that moves along by itself. */
export function PromoBoard({ items }: { items: Settings['promo']['items'] }) {
  const n = items.length;
  const { index, playing, go, toggle, rest } = useAutoplay(n, 5);
  return (
    <section aria-label="Promotions" aria-roledescription="carousel" className="wrap pt-10 md:pt-14">
      <div {...rest}>
        <div className="rounded-lg border border-gold p-1.5">
          <div className="relative grid overflow-hidden rounded-md bg-ink text-white" aria-live={playing ? 'off' : 'polite'}>
            {items.map((p, i) => {
              // Place each one before or after the current slide, taking the shorter way round.
              const step = ((i - index + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
              const photo = promoPhoto(p.link);
              return (
                <div key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} inert={step !== 0}
                  className="col-start-1 row-start-1 relative grid content-end sm:min-h-[420px] sm:content-center transition-transform duration-1000 ease-[cubic-bezier(.65,0,.25,1)] motion-reduce:transition-none"
                  style={{ transform: `translateX(${step * 100}%)`, visibility: Math.abs(step) > 1 ? 'hidden' : 'visible' }}>
                  <div className="absolute inset-x-0 top-0 h-80 mask-[linear-gradient(to_bottom,black_60%,transparent)] sm:inset-y-0 sm:left-auto sm:h-auto sm:w-[54%] sm:mask-[linear-gradient(to_right,transparent,black_38%)]">
                    <SitePhoto src={photo.src} alt="" sizes="(min-width: 640px) 600px, 100vw" className="object-cover" style={{ objectPosition: photo.focus ?? '50% 35%' }} />
                  </div>
                  <div className="relative px-6 pt-72 pb-8 sm:w-[56%] sm:px-10 sm:py-12 lg:px-14">
                    <h2>{p.title}</h2>
                    {p.text && <p className="mt-3 max-w-[40ch] text-lg text-[#efe9df]">{p.text}</p>}
                    <Link href={p.link} className="btn btn-light mt-6">{p.button}</Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {n > 1 && (
          <div className="mt-4 flex items-center justify-center gap-2">
            <button type="button" className={control} aria-label="Previous promotion" onClick={() => go(index - 1)}><ChevronLeft size={20} aria-hidden /></button>
            <span className="min-w-14 text-center tabular-nums" aria-hidden="true">{index + 1} of {n}</span>
            <button type="button" className={control} aria-label="Next promotion" onClick={() => go(index + 1)}><ChevronRight size={20} aria-hidden /></button>
            <button type="button" className={control} aria-label={playing ? 'Stop the board moving' : 'Let the board move'} onClick={toggle}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>
          </div>
        )}
      </div>
    </section>
  );
}
