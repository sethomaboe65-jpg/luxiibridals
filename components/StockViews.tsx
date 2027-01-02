import Image from 'next/image';
import { ImageIcon } from 'lucide-react';
import { stateNames, type Insights, type State } from '@/lib/insights';

const tones: Partial<Record<State, string>> = { out: 'badge-bad', soon: 'badge-bad', low: 'badge-warn', slow: 'badge-warn', good: 'badge-good' };
export const StateBadge = ({ state }: { state: State }) => <span className={`badge ${tones[state] ?? ''}`}>{stateNames[state]}</span>;

export const Thumb = ({ src, size = 56 }: { src: string | null; size?: number }) => (
  <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-white text-[#a89c8b]" style={{ width: size, height: size * 1.2 }}>{src ? <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" /> : <ImageIcon size={20} aria-hidden />}</span>
);

const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
/** Pieces sold in each of the last twelve weeks. */
export function WeekChart({ weeks }: { weeks: Insights['weeks'] }) {
  const top = Math.max(1, ...weeks.map((w) => w.units)), peak = weeks.findIndex((w) => w.units === top);
  return (
    <section className="panel flex flex-col">
      <h2>Pieces sold each week</h2>
      <ol className="mt-6 flex min-h-40 flex-1 items-end gap-[3px] border-b border-[#cfc7ba]">
        {weeks.map((w, i) => (
          <li key={w.start} tabIndex={0} aria-label={`Week from ${day(w.start)}: ${w.units} sold`} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            {(i === peak || i === weeks.length - 1) && <span aria-hidden className="text-sm font-semibold tabular-nums">{w.units}</span>}
            <span aria-hidden className="w-full max-w-7 rounded-t bg-gold group-hover:bg-plum group-focus:bg-plum" style={{ height: w.units ? `${(w.units / top) * 82}%` : 0 }} />
            <span aria-hidden className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-ink px-2.5 py-1 text-sm whitespace-nowrap text-white group-hover:block group-focus:block ${i < 3 ? 'left-0' : i > weeks.length - 4 ? 'right-0' : ''}`}>{w.units} sold, week from {day(w.start)}</span>
          </li>))}
      </ol>
      <p aria-hidden className="mt-2 flex justify-between text-sm text-quiet"><span>{day(weeks[0].start)}</span><span>Last 7 days</span></p>
    </section>
  );
}
