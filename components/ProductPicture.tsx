import Image from 'next/image';
import { Fan } from '@/components/Fan';
import type { Product } from '@/lib/types';

function Flower({ x, y, r, fill = '#e0447f', core = '#b08a3e' }: { x: number; y: number; r: number; fill?: string; core?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} transform={`rotate(${a})`} d={`M0 0 C${-r * 0.75} ${-r * 0.45} ${-r * 0.5} ${-r * 1.15} 0 ${-r} C${r * 0.5} ${-r * 1.15} ${r * 0.75} ${-r * 0.45} 0 0Z`} fill={fill} stroke="#fffaf6" strokeWidth="1.5" />
      ))}
      <circle r={r * 0.2} fill={core} />
    </g>
  );
}

function Drawing({ kind }: { kind: string }) {
  if (kind === 'bridal-fans') return <Fan tone="lace" className="w-[86%]" />;
  const art: Record<string, React.ReactNode> = {
    fascinators: <><path d="M52 128 C70 70 170 60 192 112" fill="none" stroke="#a3175a" strokeWidth="1.2" />{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${60 + i * 24} ${118 - Math.abs(2.5 - i) * -3} L${72 + i * 20} 172`} stroke="#a3175a" strokeWidth=".8" opacity=".5" />)}<ellipse cx="124" cy="122" rx="62" ry="17" fill="#a3175a" transform="rotate(-8 124 122)" /><path d="M150 106 C176 60 214 58 218 34 C190 40 158 62 144 104Z M140 104 C146 62 170 44 172 18 C146 34 128 66 132 104Z" fill="#c62a70" /><Flower x={118} y={106} r={32} /></>,
    hatinators: <><ellipse cx="120" cy="136" rx="98" ry="26" fill="#a3175a" transform="rotate(-7 120 136)" /><path d="M72 132 C72 78 166 68 172 120 C150 140 96 144 72 132Z" fill="#c62a70" /><path d="M72 128 C98 142 150 138 172 116 L173 126 C150 146 96 150 72 138Z" fill="#b08a3e" /><Flower x={160} y={112} r={22} fill="#fde6ee" /></>,
    'tiaras-and-crowns': <><path d="M34 158 C52 128 188 128 206 158 L206 166 C188 138 52 138 34 166Z" fill="#b08a3e" />{[-2, -1, 0, 1, 2].map((i) => { const x = 120 + i * 32, h = 92 - Math.abs(i) * 20, b = 137 + i * i * 2.4; return <g key={i}><path d={`M${x - 16} ${b} C${x - 14} ${b - h * 0.5} ${x - 4} ${b - h * 0.7} ${x} ${b - h} C${x + 4} ${b - h * 0.7} ${x + 14} ${b - h * 0.5} ${x + 16} ${b}`} fill="none" stroke="#b08a3e" strokeWidth="3" /><circle cx={x} cy={b - h - 5} r="5" fill="#e0447f" /><path d={`M${x} ${b - h * 0.62} l6 11 l-6 11 l-6 -11Z`} fill="#a3175a" /></g>; })}</>,
    headbands: <><path d="M42 178 C36 58 204 58 198 178" fill="none" stroke="#b08a3e" strokeWidth="6" strokeLinecap="round" />{Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.14 + (i * 0.72) / 12); return <circle key={i} cx={120 - Math.cos(a) * 77} cy={158 - Math.sin(a) * 71} r={i % 2 ? 5 : 8} fill={i % 2 ? '#a3175a' : '#fffaf6'} stroke="#b08a3e" strokeWidth="1.5" />; })}</>,
    bridesmaids: <>{[[66, 134, 26], [174, 134, 26], [120, 96, 34]].map(([x, y, r]) => <g key={x}><path d={`M${x - r} ${y + r * 1.1} q${r} ${-r * 0.7} ${r * 2} 0`} stroke="#b08a3e" strokeWidth="4" fill="none" strokeLinecap="round" /><Flower x={x} y={y} r={r} fill={x === 120 ? '#a3175a' : '#e0447f'} /></g>)}</>,
    'floral-craft': <>{[[120, 74], [80, 100], [160, 100], [104, 122], [140, 122]].map(([x, y]) => <path key={`${x}`} d={`M${x} ${y} Q${(x + 120) / 2} 160 120 206`} stroke="#5f7a55" strokeWidth="3" fill="none" />)}<path d="M62 128 q-22 -4 -28 -22 q24 0 28 22Z M178 128 q22 -4 28 -22 q-24 0 -28 22Z" fill="#5f7a55" /><Flower x={120} y={70} r={34} fill="#a3175a" /><Flower x={78} y={100} r={28} /><Flower x={162} y={100} r={28} /><Flower x={120} y={124} r={26} fill="#fffaf6" /><path d="M104 172 h32 l-3 14 h-26Z" fill="#b08a3e" /></>,
  };
  return <svg viewBox="0 0 240 220" className="w-[78%]" aria-hidden="true">{art[kind] ?? <Flower x={120} y={114} r={60} />}</svg>;
}

/** The real photo when there is one; otherwise a drawing that says it is a drawing. */
export function ProductPicture({ product, sizes, eager = false }: { product: Product; sizes: string; eager?: boolean }) {
  const image = product.images[0];
  if (image) return <Image src={image.url} alt={image.alt} fill sizes={sizes} preload={eager} className="object-cover" />;
  return (
    <div className="absolute inset-0 grid place-items-center">
      <Drawing kind={product.category?.slug ?? ''} />
      <span className="absolute inset-x-0 bottom-3 text-center text-sm text-quiet">Drawing. Photo to come.</span>
    </div>
  );
}
