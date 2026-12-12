/**
 * Decorative postage stamp: perforated cream paper, plum panel with a pink rose on a gold stem,
 * the value / label from the story, and an inked pink postmark spilling onto the envelope.
 * viewBox 0 0 100 124 (the postmark overflows to the left).
 */

const HOLES_X = Array.from({ length: 14 }, (_, i) => (i + 0.5) * (100 / 14));
const HOLES_Y = Array.from({ length: 17 }, (_, i) => (i + 0.5) * (124 / 17));

const WAVES = [0, 1, 2, 3, 4].map((i) => {
  const y = 27 + i * 6.4;
  let d = `M-78 ${y}`;
  for (let k = 0; k < 8; k++) d += k % 2 ? 'q3.5 2.6 7 0' : 'q3.5 -2.6 7 0';
  return d;
});

export default function PostageStamp({
  uid,
  value,
  label,
  postmark,
}: {
  uid: string;
  value: string;
  label: string;
  postmark: string;
}) {
  const id = (k: string) => `${uid}-${k}`;
  return (
    <svg viewBox="0 0 100 124" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <mask id={id('perf')} maskUnits="userSpaceOnUse" x="-2" y="-2" width="104" height="128">
          <rect x="0" y="0" width="100" height="124" fill="#fff" />
          {HOLES_X.map((x) => (
            <g key={`x${x}`}>
              <circle cx={x} cy={0} r={2.35} fill="#000" />
              <circle cx={x} cy={124} r={2.35} fill="#000" />
            </g>
          ))}
          {HOLES_Y.map((y) => (
            <g key={`y${y}`}>
              <circle cx={0} cy={y} r={2.35} fill="#000" />
              <circle cx={100} cy={y} r={2.35} fill="#000" />
            </g>
          ))}
        </mask>
        <linearGradient id={id('paper')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf4ec" />
          <stop offset="1" stopColor="#eadbcc" />
        </linearGradient>
        <radialGradient id={id('panel')} cx="0.45" cy="0.38" r="0.8">
          <stop offset="0" stopColor="#3a1326" />
          <stop offset="0.6" stopColor="#1d0912" />
          <stop offset="1" stopColor="#10050a" />
        </radialGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8c6a32" />
          <stop offset="0.35" stopColor="#f3dfc1" />
          <stop offset="0.6" stopColor="#c9a15c" />
          <stop offset="1" stopColor="#7d5a26" />
        </linearGradient>
        <radialGradient id={id('bloom')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#ff9cc6" />
          <stop offset="0.55" stopColor="#ff2e88" />
          <stop offset="1" stopColor="#9b0f4c" />
        </radialGradient>
        <filter id={id('lift')} x="-10%" y="-10%" width="125%" height="125%">
          <feDropShadow dx="0.6" dy="1.4" stdDeviation="1.1" floodColor="#000" floodOpacity="0.75" />
        </filter>
        <filter id={id('ink')} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="1.3" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="3" seed="12" result="t2" />
          <feColorMatrix in="t2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.6 -0.55" result="m" />
          <feComposite in="d" in2="m" operator="in" />
        </filter>
        <filter id={id('grain')} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0.35 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      {/* paper with perforated edge */}
      <g filter={`url(#${id('lift')})`}>
        <g mask={`url(#${id('perf')})`}>
          <rect x="0" y="0" width="100" height="124" fill={`url(#${id('paper')})`} />
          <rect x="0" y="0" width="100" height="124" fill="#000" filter={`url(#${id('grain')})`} opacity="0.5" />
        </g>
      </g>

      {/* printed panel */}
      <rect x="7.5" y="7.5" width="85" height="109" fill={`url(#${id('panel')})`} />
      <rect x="10" y="10" width="80" height="104" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="0.7" />
      <rect x="11.6" y="11.6" width="76.8" height="100.8" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="0.3" opacity="0.7" />

      {/* rose on a gold stem */}
      <g transform="translate(52 56)">
        <path
          d="M1 14C0 24 3.5 32 1.5 44"
          fill="none"
          stroke={`url(#${id('gold')})`}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          d="M1.6 27c6-5.4 13-5.6 17.4-2.2-5.2 4.6-11.6 5-17.4 2.2z"
          fill="rgba(232,196,138,0.22)"
          stroke={`url(#${id('gold')})`}
          strokeWidth="0.6"
        />
        <path d="M2.2 26.6c5-1.6 10-1.6 14.6-1.6" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="0.35" />
        <path
          d="M.6 35c-5.8-4.6-12.6-4.4-16.6-.6 5.4 4 11.4 4 16.6.6z"
          fill="rgba(232,196,138,0.22)"
          stroke={`url(#${id('gold')})`}
          strokeWidth="0.6"
        />
        <path d="M0 34.7c-4.6-1.2-9.4-1.2-13.8-.8" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="0.35" />
        {/* bloom: back petals, spiral bud, wrapping front petals */}
        <g transform="translate(0 -1) scale(1.08)">
          <path d="M-15.5-3.5C-16.6-13.4-6.8-17.4 0-13.6 6.8-17.4 16.6-13.4 15.5-3.5 14.6 4.8 8 10.6 0 11.2-8 10.6-14.6 4.8-15.5-3.5Z" fill="#8e0f47" />
          <path d="M-12.4-9.6C-10.6-15.8-3.2-16.8 0-13.6 3.2-16.8 10.6-15.8 12.4-9.6 8.6-12.4 3.6-12.2 0-9.4-3.6-12.2-8.6-12.4-12.4-9.6Z" fill="#c2185f" />
          <path d="M-7.6-8.6C-7-14.2 6.6-14.4 7.6-8.6 8-3.6 3.6-.6 0-.6-3.6-.6-8-3.6-7.6-8.6Z" fill={`url(#${id('bloom')})`} />
          <path d="M-3.4-8.8C-2-12 3.8-11.2 3.4-7.6 3-4.8-.6-4.4-1.2-6.6-1.6-8.2.2-9 1.2-8.2" fill="none" stroke="#7a0a39" strokeWidth="0.85" strokeLinecap="round" />
          <path d="M-6.6-11.6C-4-14.6 4.2-14.8 6.8-11.4" fill="none" stroke="#ffd3e4" strokeWidth="0.55" strokeLinecap="round" opacity="0.75" />
          <path d="M-15.5-3.5C-13.6 4.6-6.4 9.8 1 9.6-3.2 6.6-6.2 1.6-6.2-5.6-9.6-6.8-13.2-6.2-15.5-3.5Z" fill="#e2357b" />
          <path d="M15.5-3.5C13.6 4.6 6.4 9.8-1 9.6 3.2 6.6 6.2 1.6 6.2-5.6 9.6-6.8 13.2-6.2 15.5-3.5Z" fill="#cf2a6e" />
          <path d="M-10.4 2.2C-6.4 10.8 6.4 10.8 10.4 2.2 6.4 5.2-6.4 5.2-10.4 2.2Z" fill="#ff6aa8" />
          <path d="M-14.6-2.8C-12.4 3.4-7.6 7.4-2.6 8.6" fill="none" stroke="#ffd3e4" strokeWidth="0.5" strokeLinecap="round" opacity="0.6" />
          <path d="M-9.6 3.4C-5.4 7.6 5.4 7.6 9.6 3.4" fill="none" stroke="#ffe3ee" strokeWidth="0.55" strokeLinecap="round" opacity="0.8" />
          {/* sepals */}
          <path d="M-4.6 10.4C-2.4 12.6 2.4 12.6 4.6 10.4 2.6 11 1 13.4 0 15.2-1 13.4-2.6 11-4.6 10.4Z" fill={`url(#${id('gold')})`} />
        </g>
      </g>

      <text
        x="15.5"
        y="31"
        fontSize="21"
        fill="#f3dfc1"
        style={{ fontFamily: 'var(--ff-bodoni), "Bodoni Moda", Didot, serif', fontWeight: 600 }}
      >
        {value}
      </text>
      <text
        x="50"
        y="108"
        textAnchor="middle"
        fontSize="5.6"
        letterSpacing="1.5"
        fill="#e8c48a"
        style={{ fontFamily: 'var(--ff-sans), Manrope, system-ui, sans-serif', fontWeight: 600, textTransform: 'uppercase' }}
      >
        {label.toUpperCase()}
      </text>

      {/* inked postmark, half on the stamp, half on the envelope */}
      <g filter={`url(#${id('ink')})`} opacity="0.85" fill="none" stroke="#ff5fa2">
        <circle cx="-4" cy="40" r="21.5" strokeWidth="1.7" />
        <circle cx="-4" cy="40" r="17.2" strokeWidth="0.8" />
        <text
          x="-4"
          y="42"
          textAnchor="middle"
          fontSize="5"
          letterSpacing="0.3"
          fill="#ff5fa2"
          stroke="none"
          style={{ fontFamily: 'var(--ff-bodoni), "Bodoni Moda", Didot, serif', fontWeight: 600 }}
        >
          {postmark}
        </text>
        <path d="M-4 31.2c-.8-1-3.4-2.8-3.4-4.6 0-1.2.9-2 1.9-2 .7 0 1.2.4 1.5.9.3-.5.8-.9 1.5-.9 1 0 1.9.8 1.9 2 0 1.8-2.6 3.6-3.4 4.6z" fill="#ff5fa2" stroke="none" />
        <path d="M-15 47.4h22" strokeWidth="0.5" />
        {WAVES.map((d, i) => (
          <path key={i} d={d} strokeWidth="1.15" strokeLinecap="round" />
        ))}
      </g>
    </svg>
  );
}
