/**
 * A vintage engraved postage stamp: perforated cream stock printed in one deep wine ink — a
 * line-cut pressed flower (the pin's red cosmos) over fine engraving, the value and a label band —
 * with a navy-black circular date stamp and wavy cancel lines spilling off its left side onto the
 * envelope. viewBox 0 0 100 124 (the postmark overflows to the left).
 */

const HOLES_X = Array.from({ length: 13 }, (_, i) => (i + 0.5) * (100 / 13));
const HOLES_Y = Array.from({ length: 16 }, (_, i) => (i + 0.5) * (124 / 16));

const WAVES = [0, 1, 2, 3, 4].map((i) => {
  const y = 32 + i * 6.2;
  let d = `M-86 ${y}`;
  for (let k = 0; k < 8; k++) d += k % 2 ? 'q3.6 2.3 7.2 0' : 'q3.6 -2.3 7.2 0';
  return d;
});

/** fine engraving: horizontal lines, a touch heavier toward the bottom (darker tone) */
const ENGRAVE = Array.from({ length: 42 }, (_, i) => 12.6 + i * 2.05);

/** one cosmos petal, pointing up from the flower centre, with a toothed tip */
const PETAL =
  'M0 -2.4C-3.4-5.2-7.6-12-7-16.7C-5.6-18.9-3.9-17.3-2.5-19C-.9-20.3.9-20.3 2.5-19C3.9-17.3 5.6-18.9 7-16.7C7.6-12 3.4-5.2 0-2.4Z';
const VEINS = 'M0 -3.4V-18.2M-.7 -4.2L-3.9-16.2M.7-4.2L3.9-16.2';
const PETALS = Array.from({ length: 7 }, (_, i) => (i * 360) / 7 + 8);
const STAMENS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  return [Math.cos(a) * 4.9, Math.sin(a) * 4.9] as const;
});

const INK = '#6f141c';
const PAPER = '#f6eddf';
const bodoni = { fontFamily: 'var(--ff-bodoni), "Bodoni Moda", Didot, serif' } as const;
const display = { fontFamily: 'var(--ff-display), "Cormorant Garamond", Georgia, serif' } as const;

export default function PostageStamp({
  uid,
  value,
  label,
  postmark,
  place = 'MUMBAI',
}: {
  uid: string;
  value: string;
  label: string;
  postmark: string;
  place?: string;
}) {
  const id = (k: string) => `${uid}-${k}`;
  return (
    <svg viewBox="0 0 100 124" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <mask id={id('perf')} maskUnits="userSpaceOnUse" x="-3" y="-3" width="106" height="130">
          <rect x="0" y="0" width="100" height="124" fill="#fff" />
          {HOLES_X.map((x) => (
            <g key={`x${x}`}>
              <circle cx={x} cy={0} r={2.5} fill="#000" />
              <circle cx={x} cy={124} r={2.5} fill="#000" />
            </g>
          ))}
          {HOLES_Y.map((y) => (
            <g key={`y${y}`}>
              <circle cx={0} cy={y} r={2.5} fill="#000" />
              <circle cx={100} cy={y} r={2.5} fill="#000" />
            </g>
          ))}
        </mask>
        <linearGradient id={id('paper')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9f3e8" />
          <stop offset="1" stopColor="#eee2cf" />
        </linearGradient>
        <clipPath id={id('vig')}>
          <rect x="13" y="12" width="74" height="86" />
        </clipPath>
        <filter id={id('lift')} x="-15%" y="-15%" width="135%" height="135%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="b" />
          <feOffset in="b" dx="0.9" dy="1.8" result="o" />
          <feFlood floodColor="#2c2016" floodOpacity="0.34" />
          <feComposite in2="o" operator="in" result="s" />
          <feMerge>
            <feMergeNode in="s" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* printing: ink squeezed unevenly into the paper */}
        <filter id={id('print')} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="7" result="t" />
          <feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 1.6" result="m" />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
        {/* rubber date stamp: slightly smeared, ink skipping in patches */}
        <filter id={id('ink')} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="1" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="3" seed="21" result="t2" />
          <feColorMatrix in="t2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.9 -0.2" result="m" />
          <feComposite in="d" in2="m" operator="in" />
        </filter>
        <path id={id('arcTop')} d="M-18.3 46a18.3 18.3 0 0 1 36.6 0" />
        <path id={id('arcBot')} d="M-20.2 46a20.2 20.2 0 0 0 40.4 0" />
      </defs>

      {/* paper with perforated edge */}
      <g filter={`url(#${id('lift')})`}>
        <g mask={`url(#${id('perf')})`}>
          <rect x="0" y="0" width="100" height="124" fill={`url(#${id('paper')})`} />
        </g>
      </g>

      {/* the printed design, one ink */}
      <g filter={`url(#${id('print')})`}>
        <rect x="7" y="7" width="86" height="110" fill="none" stroke={INK} strokeWidth="1.7" />
        <rect x="9.7" y="9.7" width="80.6" height="104.6" fill="none" stroke={INK} strokeWidth="0.45" />
        <g clipPath={`url(#${id('vig')})`}>
          {ENGRAVE.map((y, i) => (
            <path key={i} d={`M13 ${y}H87`} stroke={INK} strokeWidth={0.3 + (i / ENGRAVE.length) * 0.22} opacity="0.5" />
          ))}
          {/* stem and leaves */}
          <path d="M53 50C54.2 63 49.4 76 50.6 99" fill="none" stroke={PAPER} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M53 50C54.2 63 49.4 76 50.6 99" fill="none" stroke={INK} strokeWidth="1.25" strokeLinecap="round" />
          <path d="M51.6 72C45 66.4 37.4 66.8 32.6 71.6 38 75.6 45.6 76 51.6 72Z" fill={INK} stroke={PAPER} strokeWidth="0.9" />
          <path d="M51 72C45 70.8 39.6 71 34.4 71.6" fill="none" stroke={PAPER} strokeWidth="0.5" />
          <path d="M51.2 83C57.6 77.6 65 78 69.6 82.6 64.4 86.6 57 87 51.2 83Z" fill={INK} stroke={PAPER} strokeWidth="0.9" />
          <path d="M51.8 83C57.6 81.8 62.8 82 67.8 82.6" fill="none" stroke={PAPER} strokeWidth="0.5" />
          {/* the flower: a paper halo first so the engraving stops at its edge */}
          <g transform="translate(52.5 44)">
            {PETALS.map((a) => (
              <path key={`h${a}`} d={PETAL} transform={`rotate(${a}) scale(0.86 1.08)`} fill={PAPER} />
            ))}
            {PETALS.map((a) => (
              <g key={a} transform={`rotate(${a}) scale(0.74 1)`}>
                <path d={PETAL} fill={INK} />
                <path d={VEINS} fill="none" stroke={PAPER} strokeWidth="0.42" strokeLinecap="round" opacity="0.9" />
              </g>
            ))}
            <circle r="4.6" fill={PAPER} />
            <circle r="3.4" fill={INK} />
            {STAMENS.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="0.62" fill={INK} />
            ))}
          </g>
        </g>
        {/* value */}
        <rect x="13" y="12" width="15.5" height="19" fill={PAPER} />
        <text x="20.6" y="28" textAnchor="middle" fontSize="18" fontWeight={700} fill={INK} style={bodoni}>
          {value}
        </text>
        {/* label band */}
        <rect x="13" y="99" width="74" height="13.5" fill={INK} />
        <text x="50" y="108.6" textAnchor="middle" fontSize="7" fontWeight={700} letterSpacing="2.3" fill={PAPER} style={display}>
          {label.toUpperCase()}
        </text>
      </g>

      {/* circular date stamp + wavy cancel, navy-black ink, half on the stamp, half on the envelope */}
      <g filter={`url(#${id('ink')})`} opacity="0.82" fill="none" stroke="#22253a">
        <circle cx="0" cy="46" r="23.5" strokeWidth="1.5" />
        <circle cx="0" cy="46" r="14.6" strokeWidth="0.7" />
        <text fontSize="5.6" letterSpacing="1.5" fill="#22253a" stroke="none" fontWeight={700} style={display}>
          <textPath href={`#${id('arcTop')}`} startOffset="50%" textAnchor="middle">
            {place}
          </textPath>
        </text>
        <text fontSize="4.4" fill="#22253a" stroke="none" style={display}>
          <textPath href={`#${id('arcBot')}`} startOffset="50%" textAnchor="middle">
            ★ ★ ★
          </textPath>
        </text>
        <text x="0" y="47.8" textAnchor="middle" fontSize="4.9" letterSpacing="0.1" fill="#22253a" stroke="none" fontWeight={700} style={bodoni}>
          {postmark}
        </text>
        {WAVES.map((d, i) => (
          <path key={i} d={d} strokeWidth="1.05" strokeLinecap="round" />
        ))}
      </g>
    </svg>
  );
}
