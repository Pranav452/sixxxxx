'use client';

import type { CSSProperties } from 'react';

import { placeStyle } from './shared/place';
import { rngFrom } from './shared/rng';
import type { ObjectPlacement } from './shared/types';

export interface DandiyaProps extends ObjectPlacement {
  /** stick length in design px (default 230) */
  length?: number;
  palette?: 'festive' | 'red-gold' | 'mirror';
  /** crossed in an X (default) or lying side by side */
  crossed?: boolean;
}

const PALETTES = {
  festive: ['#c3262a', '#e8b43c', '#1f7a4f', '#2a4fa0', '#e8b43c', '#c3262a', '#7a2a8c'],
  'red-gold': ['#a3151c', '#e3b24a', '#a3151c', '#7c0f14', '#e3b24a'],
  mirror: ['#1f3f8a', '#d9d9d4', '#c3262a', '#d9d9d4', '#e8b43c'],
} as const;

/** A pair of decorated garba sticks: lacquered foil bands, tiny mirrors, ghungroo bells and tassels. */
export function Dandiya({ length: lengthIn, palette = 'festive', crossed = true, ...place }: DandiyaProps) {
  const length = lengthIn ?? place.w ?? 230;
  const L = length;
  const t = L * 0.055;
  const W = crossed ? L * 0.86 : L;
  const H = crossed ? L * 0.66 : t * 5;
  const sticks = crossed
    ? [
        { x: (W - L) / 2, y: H * 0.42, rot: 34, seed: 1 },
        { x: (W - L) / 2, y: H * 0.5, rot: -34, seed: 2 },
      ]
    : [
        { x: 0, y: t * 0.6, rot: -2, seed: 1 },
        { x: L * 0.02, y: t * 2.6, rot: 1.5, seed: 2 },
      ];
  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {sticks.map((s) => (
        <Stick key={s.seed} L={L} t={t} seed={s.seed} colors={PALETTES[palette]} style={{ left: s.x, top: s.y - t / 2, transform: `rotate(${s.rot}deg)` }} />
      ))}
    </div>
  );
}

function Stick({ L, t, seed, colors, style }: { L: number; t: number; seed: number; colors: readonly string[]; style: CSSProperties }) {
  const rnd = rngFrom(seed * 77);
  // bands along the length (percent stops)
  const bands: string[] = [];
  let p = 6;
  let k = 0;
  while (p < 94) {
    const w = 3 + rnd() * 7;
    const c = colors[k++ % colors.length];
    bands.push(`${c} ${p.toFixed(1)}%`, `${c} ${(p + w).toFixed(1)}%`);
    // thin gold separator
    bands.push(`#f0cc6a ${(p + w).toFixed(1)}%`, `#f0cc6a ${(p + w + 0.8).toFixed(1)}%`);
    p += w + 0.8;
  }
  const grad = `linear-gradient(90deg, #8a5a2c 0%, #a8743e 5.5%, ${bands.join(', ')}, #a8743e 94.5%, #8a5a2c 100%)`;
  const mirrors = Array.from({ length: 7 }, (_, i) => 14 + i * 12 + (rnd() - 0.5) * 3);
  return (
    <div style={{ position: 'absolute', width: L, height: t, borderRadius: t / 2, ...style }}>
      {/* shadow on the paper */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: t / 2, boxShadow: `${t * 0.15}px ${t * 0.45}px ${t * 0.5}px rgba(30,15,5,.32), ${t * 0.4}px ${t * 1.1}px ${t * 1.4}px rgba(30,15,5,.18)` }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: t / 2, background: grad, overflow: 'hidden' }}>
        {/* round stick: light along the top, falling off below, a foil glint */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(255,255,255,.18) 0%, rgba(255,255,255,.55) 22%, rgba(255,255,255,.08) 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,.42) 100%)',
          }}
        />
        {mirrors.map((m, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${m}%`,
              top: t * 0.22,
              width: t * 0.5,
              height: t * 0.5,
              borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 30%, #ffffff, #cfd6dc 45%, #7d868e 100%)',
              boxShadow: `0 0 0 ${t * 0.06}px #e8c25a`,
            }}
          />
        ))}
      </div>
      {/* ghungroo bells near one end */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: L * 0.88 + i * t * 0.55,
            top: t * (i % 2 ? 0.75 : -0.25),
            width: t * 0.62,
            height: t * 0.62,
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 30%, #fff2c4, #d9a838 45%, #7a5410 100%)',
            boxShadow: '0 1px 1.5px rgba(0,0,0,.35)',
          }}
        />
      ))}
      {/* tassel */}
      <svg width={t * 3.2} height={t * 2.4} viewBox="0 0 32 24" style={{ position: 'absolute', left: -t * 2.6, top: -t * 0.7, overflow: 'visible' }}>
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M30 12 Q${16 + i} ${4 + i * 2} ${2 + (i % 3)} ${2 + i * 2.5}`} stroke={i % 2 ? '#c3262a' : '#e8b43c'} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        ))}
        <circle cx="30" cy="12" r="2.6" fill="#e8b43c" />
      </svg>
    </div>
  );
}
