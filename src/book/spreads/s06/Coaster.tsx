'use client';

import { useId } from 'react';

import { SHADOW_RGB, svgShadow } from '@/kit';

/**
 * A round pulpboard beer mat from the bar: off-white board with a visible cut edge, a printed red ring and
 * lettering round it, a script word in the middle, and the brown ring a cold glass left on it.
 */
export function Coaster({
  x,
  y,
  size = 190,
  rotate = 0,
  z,
  word = 'cheers',
  ringText = 'TABLE FOR TWO · SEPTEMBER 2026 · ONE MORE ROUND · ',
  stain = true,
}: {
  x: number;
  y: number;
  size?: number;
  rotate?: number;
  z?: number;
  word?: string;
  ringText?: string;
  stain?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = size / 2;
  const sh = svgShadow(3, rotate);
  const red = '#a3161c';
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: size, height: size, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <radialGradient id={`face${uid}`} cx="0.4" cy="0.35" r="0.75">
            <stop offset="0" stopColor="#fbf8f1" />
            <stop offset="0.7" stopColor="#f1ebdf" />
            <stop offset="1" stopColor="#e4dccd" />
          </radialGradient>
          <pattern id={`pulp${uid}`} width="160" height="160" patternUnits="userSpaceOnUse">
            <image href="/tex/paper-rough.webp" width="160" height="160" opacity="0.55" />
          </pattern>
          <path id={`ring${uid}`} d={`M${r} ${r}m${-(r - 22)} 0a${r - 22} ${r - 22} 0 1 1 ${2 * (r - 22)} 0a${r - 22} ${r - 22} 0 1 1 ${-2 * (r - 22)} 0`} />
          <radialGradient id={`st${uid}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.8" stopColor="#8a5a2b" stopOpacity="0" />
            <stop offset="0.9" stopColor="#8a5a2b" stopOpacity="0.22" />
            <stop offset="0.95" stopColor="#7a4a20" stopOpacity="0.34" />
            <stop offset="1" stopColor="#8a5a2b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform={`translate(${sh.dx} ${sh.dy})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`}>
          {sh.layers.map(([sw, a], i) =>
            sw === 0 ? <circle key={i} cx={r} cy={r} r={r} fillOpacity={a} stroke="none" /> : <circle key={i} cx={r} cy={r} r={r} fill="none" strokeOpacity={a} strokeWidth={sw} />,
          )}
        </g>
        {/* the board's cut edge shows as a darker rim below the face */}
        <circle cx={r + 0.6} cy={r + 1.4} r={r} fill="#cfc4b0" />
        <circle cx={r} cy={r} r={r - 0.4} fill={`url(#face${uid})`} />
        <circle cx={r} cy={r} r={r - 0.4} fill={`url(#pulp${uid})`} style={{ mixBlendMode: 'multiply' }} />
        {/* print */}
        <circle cx={r} cy={r} r={r - 9} fill="none" stroke={red} strokeWidth={2.4} strokeOpacity={0.9} />
        <circle cx={r} cy={r} r={r - 35} fill="none" stroke={red} strokeWidth={1.2} strokeOpacity={0.85} />
        <text style={{ fontFamily: 'var(--font-news)', fontSize: 10.5, fontWeight: 700, letterSpacing: 2.2 }} fill={red} fillOpacity={0.9}>
          <textPath href={`#ring${uid}`}>{ringText}</textPath>
        </text>
        <text x={r} y={r + 6} textAnchor="middle" style={{ fontFamily: 'var(--font-script)', fontSize: size * 0.26 }} fill={red} fillOpacity={0.92}>
          {word}
        </text>
        <path d={`M${r - 26} ${r + 22}H${r + 26}`} stroke={red} strokeWidth={1} strokeOpacity={0.7} />
        <text x={r} y={r + 36} textAnchor="middle" style={{ fontFamily: 'var(--font-news)', fontSize: 8.5, letterSpacing: 2.4 }} fill={red} fillOpacity={0.85}>
          EST · 12.06.26
        </text>
        {/* a cold glass sat here */}
        {stain && <circle cx={r + size * 0.08} cy={r - size * 0.06} r={size * 0.36} fill={`url(#st${uid})`} />}
        {/* soft light across the board */}
        <circle cx={r} cy={r} r={r - 0.4} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={1} />
      </svg>
    </div>
  );
}
