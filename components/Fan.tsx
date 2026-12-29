const BLADES = 15;
const SPREAD = 78;
const HALF = SPREAD / (BLADES - 1) + 0.35;

const at = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(300 + r * Math.sin(a)).toFixed(1)} ${(372 - r * Math.cos(a)).toFixed(1)}`;
};
const half = (from: number, to: number) =>
  `M${at(140, from)} L${at(318, from)} Q${at(338, (from + to) / 2)} ${at(326, to)} L${at(140, to)} Z`;

/** A folding bridal hand fan in the brand colours. Drawn for this site. */
export function Fan({ opening = false, className, tone = 'plum' }: { opening?: boolean; className?: string; tone?: 'plum' | 'lace' }) {
  const c = tone === 'plum'
    ? { light: '#c62a70', dark: '#a3175a', lace: '#fde6ee', stick: '#b08a3e', stickDark: '#8d6c2a' }
    : { light: '#ffffff', dark: '#f6dfe6', lace: '#b08a3e', stick: '#b08a3e', stickDark: '#8d6c2a' };
  return (
    <svg viewBox="-40 24 680 392" className={`${opening ? 'fan-opening ' : ''}${className ?? ''}`} aria-hidden="true">
      {Array.from({ length: BLADES }, (_, i) => {
        const angle = -SPREAD + (i * 2 * SPREAD) / (BLADES - 1);
        const guard = i === 0 || i === BLADES - 1;
        return (
          <g key={i} className="fan-blade" style={{ '--angle': `${angle.toFixed(2)}deg` } as React.CSSProperties}>
            <path d={`M297 372 L295 226 L305 226 L303 372 Z`} fill={i % 2 ? c.stick : c.stickDark} />
            <path d={half(-HALF, 0)} fill={c.dark} />
            <path d={half(0, HALF)} fill={c.light} />
            <path d={`M${at(292, -HALF)} Q${at(312, 0)} ${at(292, HALF)}`} fill="none" stroke={c.lace} strokeWidth="1.6" />
            <path d={`M${at(276, -HALF)} Q${at(262, 0)} ${at(276, HALF)}`} fill="none" stroke={c.lace} strokeWidth="1.6" />
            <circle cx="300" cy="86" r="4.2" fill={c.lace} />
            <circle cx="300" cy="58" r="2.6" fill={c.lace} />
            <circle cx="300" cy="122" r="2.2" fill={c.lace} />
            <circle cx="300" cy="142" r="1.5" fill={c.lace} />
            {guard && <path d="M296 372 L293 44 L307 44 L304 372 Z" fill={c.stick} />}
          </g>
        );
      })}
      <circle cx="300" cy="372" r="9" fill="#fffaf6" stroke={c.stickDark} strokeWidth="3" />
    </svg>
  );
}
