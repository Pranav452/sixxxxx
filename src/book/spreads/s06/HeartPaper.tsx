'use client';

import { useMemo } from 'react';

import { hash01, Paper, seedOf } from '@/kit';

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/** a plump printed heart, ~1×0.92 of `s`, centred on 0,0 */
const heartD = (s: number) => {
  const k = s / 24;
  return `M0 ${n1(10 * k)}C${n1(-7 * k)} ${n1(4.5 * k)} ${n1(-12 * k)} ${n1(0.5 * k)} ${n1(-12 * k)} ${n1(-4.5 * k)}C${n1(-12 * k)} ${n1(-9.5 * k)} ${n1(-8 * k)} ${n1(-12 * k)} ${n1(-4.6 * k)} ${n1(-12 * k)}C${n1(-2.2 * k)} ${n1(-12 * k)} ${n1(-0.6 * k)} ${n1(-10.6 * k)} 0 ${n1(-8.8 * k)}C${n1(0.6 * k)} ${n1(-10.6 * k)} ${n1(2.2 * k)} ${n1(-12 * k)} ${n1(4.6 * k)} ${n1(-12 * k)}C${n1(8 * k)} ${n1(-12 * k)} ${n1(12 * k)} ${n1(-9.5 * k)} ${n1(12 * k)} ${n1(-4.5 * k)}C${n1(12 * k)} ${n1(0.5 * k)} ${n1(7 * k)} ${n1(4.5 * k)} 0 ${n1(10 * k)}Z`;
};

/**
 * Pin spread 06's background: soft greige stock printed with rows of red hearts (each a little off — a cheap
 * gift-wrap print), multiplied into the paper so the fibres show through, and a dry-brushed red edge where
 * someone painted the border in a hurry. Full page, no filters.
 */
export function HeartPaper({ seed, w = 640, h = 960, brush = ['left', 'bottom'] }: { seed: string; w?: number; h?: number; brush?: ('left' | 'bottom' | 'right' | 'top')[] }) {
  const S = seedOf(seed);
  const hearts = useMemo(() => {
    const out: { x: number; y: number; r: number; s: number; o: number }[] = [];
    const dx = 98;
    const dy = 84;
    let k = 0;
    for (let row = 0; row * dy < h + dy; row++) {
      for (let col = -1; col * dx < w + dx; col++) {
        k++;
        const x = col * dx + (row % 2 ? dx / 2 : 0) + (hash01(k, S) - 0.5) * 10;
        const y = row * dy + 30 + (hash01(k + 999, S) - 0.5) * 10;
        out.push({ x, y, r: (hash01(k + 77, S) - 0.5) * 26, s: 30 + hash01(k + 5, S) * 6, o: 0.82 + hash01(k + 9, S) * 0.16 });
      }
    }
    return out;
  }, [w, h, S]);

  // dry brush along the chosen edges: a translucent wash, streaky bristle marks with ragged ends, a few dabs
  const strokes = useMemo(() => {
    const out: { d: string; o: number; sw: number }[] = [];
    let k = 0;
    const P = (side: string, t: number, depthIn: number): [number, number] =>
      side === 'left' ? [depthIn, t] : side === 'right' ? [w - depthIn, t] : side === 'bottom' ? [t, h - depthIn] : [t, depthIn];
    for (const side of brush) {
      const along = side === 'left' || side === 'right' ? h : w;
      for (let i = 0; i < 46; i++) {
        k++;
        const t = hash01(k, S + 31) * along;
        const reach = 8 + hash01(k + 3, S + 31) ** 1.6 * 58;
        const wob = (hash01(k + 5, S + 31) - 0.5) * 22;
        const wide = hash01(k + 11, S + 31) < 0.3;
        const sw = wide ? 12 + hash01(k + 7, S + 31) * 14 : 1.5 + hash01(k + 7, S + 31) * 5;
        const o = wide ? 0.05 + hash01(k + 9, S + 31) * 0.1 : 0.12 + hash01(k + 9, S + 31) * 0.3;
        const a = P(side, t, -6);
        const b = P(side, t + wob * 0.4, reach * 0.45);
        const c = P(side, t + wob, reach * 0.8);
        const e = P(side, t + wob * 1.3, reach);
        out.push({ d: `M${n1(a[0])} ${n1(a[1])}C${n1(b[0])} ${n1(b[1])} ${n1(c[0])} ${n1(c[1])} ${n1(e[0])} ${n1(e[1])}`, o, sw });
      }
      for (let i = 0; i < 7; i++) {
        k++;
        const t = hash01(k, S + 57) * along;
        const p = P(side, t, 6 + hash01(k + 2, S + 57) * 26);
        const r = 3 + hash01(k + 4, S + 57) * 9;
        out.push({ d: `M${n1(p[0] - r)} ${n1(p[1])}a${n1(r)} ${n1(r * 0.7)} 0 1 0 ${n1(r * 2)} 0a${n1(r)} ${n1(r * 0.7)} 0 1 0 ${n1(-r * 2)} 0`, o: 0.18 + hash01(k + 6, S + 57) * 0.25, sw: 0 });
      }
    }
    return out;
  }, [brush, w, h, S]);

  return (
    <Paper x={0} y={0} w={w} h={h} kind="rough" tone="#ddd3c4" elevation={false} seed={seed}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply' }} aria-hidden>
        {strokes.map((s, i) =>
          s.sw === 0 ? (
            <path key={`b${i}`} d={s.d} fill="#a3111a" fillOpacity={s.o} />
          ) : (
            <path key={`b${i}`} d={s.d} stroke="#a3111a" strokeOpacity={s.o} strokeWidth={s.sw} strokeLinecap="round" fill="none" />
          ),
        )}
        {hearts.map((p, i) => (
          <path key={i} d={heartD(p.s)} transform={`translate(${n1(p.x)} ${n1(p.y)}) rotate(${n1(p.r)})`} fill="#b3141d" fillOpacity={p.o} />
        ))}
      </svg>
      {/* the print never covers perfectly: paper tooth lifts a little ink everywhere */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'url(/tex/grain.webp)',
          backgroundSize: '260px 260px',
          mixBlendMode: 'screen',
          opacity: 0.12,
        }}
      />
    </Paper>
  );
}
