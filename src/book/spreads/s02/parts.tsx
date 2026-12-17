'use client';

import { useId, type ReactNode } from 'react';

import { SHADOW_RGB, ShadowPath, shadowOffset, tex } from '@/kit';

import canvasGreen from './canvas-green.webp';

const FULL = { position: 'absolute', inset: 0, pointerEvents: 'none' } as const;

/** deeper tea stain for the newspaper strips (the pin's are a warm, aged ochre) */
export const TEA = 'radial-gradient(130% 120% at 50% 40%, #e6cfa4 0%, #d0b07c 100%)';

/**
 * Dark bottle-green woven canvas (the pin's D page): a seamless plain-weave tile, with soft light from the upper left.
 * Fills its box; put it under a <CutSheet/> so only the cut-away corners show.
 */
export function GreenCanvas({ z = 0 }: { z?: number }) {
  return (
    <div style={{ ...FULL, zIndex: z, backgroundColor: '#303c35', backgroundImage: `url(${canvasGreen.src})`, backgroundSize: '300px 300px' }}>
      <div
        style={{
          ...FULL,
          background:
            'radial-gradient(120% 90% at 20% 10%, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 55%), linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(0,0,0,0.12) 100%)',
        }}
      />
    </div>
  );
}

/**
 * A sheet of white paper cut with scissors along smooth curves (the pin's pages 02: the white sheet is cut in
 * long sweeps and laid over the coloured stock / canvas beneath, casting a soft shadow on it). `d` is the outline in
 * page design px. Children are printed on the sheet (positioned in page px).
 */
export function CutSheet({ d, z = 5, level = 2, children }: { d: string; z?: number; level?: number; children?: ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <div style={{ ...FULL, zIndex: z }}>
      <ShadowPath d={d} w={640} h={960} level={level} />
      <div
        style={{
          ...FULL,
          clipPath: `path('${d}')`,
          WebkitClipPath: `path('${d}')`,
          backgroundColor: '#f6f6f3',
          backgroundImage: `linear-gradient(152deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 38%, rgba(0,0,0,0) 60%, rgba(40,25,15,0.05) 100%), url(${tex('paper-cool')})`,
          backgroundSize: '100% 100%, 520px 520px',
        }}
      >
        {children}
      </div>
      {/* the cut edge: a hair of light on the paper's thickness */}
      <svg aria-hidden width={640} height={960} viewBox="0 0 640 960" style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
        <defs>
          <path id={`c${id}`} d={d} />
        </defs>
        <use href={`#c${id}`} fill="none" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={1.1} />
        <use href={`#c${id}`} fill="none" stroke="rgb(60,45,35)" strokeOpacity={0.12} strokeWidth={0.6} transform="translate(0.3 0.6)" />
      </svg>
    </div>
  );
}

/**
 * A bent-wire paper clip (the pin's clip holding the torn oval photo): two nested loops of steel wire with a
 * highlight along the wire and a soft shadow on the page. `w` = width; the clip is 3.1 × taller than wide.
 */
export function PaperClip({
  x,
  y,
  w = 26,
  rotate = 0,
  z,
  metal = 'steel',
}: {
  x: number;
  y: number;
  w?: number;
  rotate?: number;
  z?: number;
  metal?: 'steel' | 'black' | 'gold';
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = w * 3.1;
  // wire path in a 30 × 93 box: outer loop down the right, inner loop back up
  const d =
    'M9 70 V18 A6 6 0 0 1 21 18 V78 A10.5 10.5 0 0 1 0 78 V12 A12 12 0 0 1 24 12 V30' +
    ' M24 30 V86 A0.01 0.01 0 0 1 24 86';
  const wire = 'M9 70 V18 A6 6 0 0 1 21 18 V78 A10.5 10.5 0 0 1 0 78 V12 A12 12 0 0 1 24 12 V62';
  void d;
  const col = metal === 'black' ? ['#1c1c1f', '#4a4a50', '#0c0c0e'] : metal === 'gold' ? ['#b48a3c', '#f3d48c', '#6f5218'] : ['#8f949a', '#f4f6f8', '#4c5056'];
  const [dx, dy] = shadowOffset(2.2, rotate);
  return (
    <div
      aria-hidden
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}
    >
      <svg width={w} height={h} viewBox="-3 -3 30 93" style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <linearGradient id={`w${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={col[2]} />
            <stop offset="0.45" stopColor={col[1]} />
            <stop offset="1" stopColor={col[0]} />
          </linearGradient>
        </defs>
        <g transform={`translate(${(dx * 30) / w} ${(dy * 30) / w})`} fill="none" stroke={`rgb(${SHADOW_RGB})`} strokeLinecap="round">
          <path d={wire} strokeWidth={3.6} strokeOpacity={0.12} />
          <path d={wire} strokeWidth={2.4} strokeOpacity={0.18} />
        </g>
        <path d={wire} fill="none" stroke={col[2]} strokeWidth={2.3} strokeLinecap="round" />
        <path d={wire} fill="none" stroke={`url(#w${id})`} strokeWidth={1.7} strokeLinecap="round" />
        <path d={wire} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={0.5} strokeLinecap="round" transform="translate(-0.4 -0.2)" />
      </svg>
    </div>
  );
}
