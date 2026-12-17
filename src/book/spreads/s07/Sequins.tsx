'use client';

import { useId, useMemo } from 'react';

import { hash01, seedOf } from '@/kit';

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/**
 * Loose shisha mirrors and sequins scattered over the cloth after a garba night — the pin's confetti, our way.
 * Each is a tilted disc of mirror (it reflects either the light or the dark room), with a thin rim and a tiny
 * contact shadow. `areas` are rectangles to scatter into (design px).
 */
export function Sequins({
  areas,
  count = 26,
  seed = 'sequins',
  z,
  glint = false,
}: {
  areas: [number, number, number, number][];
  count?: number;
  seed?: string;
  z?: number;
  /** a few mirrors catch the light in turn (pass the page's `active`) */
  glint?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = seedOf(seed);
  const bits = useMemo(() => {
    const total = areas.reduce((a, [, , w, h]) => a + w * h, 0);
    const out: { x: number; y: number; r: number; tilt: number; rot: number; lit: boolean; gold: boolean }[] = [];
    for (let i = 0; i < count; i++) {
      // pick an area weighted by size
      let pick = hash01(i, S) * total;
      let ar = areas[0];
      for (const a of areas) {
        pick -= a[2] * a[3];
        if (pick <= 0) {
          ar = a;
          break;
        }
      }
      out.push({
        x: ar[0] + hash01(i + 100, S) * ar[2],
        y: ar[1] + hash01(i + 200, S) * ar[3],
        r: 4 + hash01(i + 300, S) ** 1.7 * 8,
        tilt: 0.55 + hash01(i + 400, S) * 0.45,
        rot: hash01(i + 500, S) * 180,
        lit: hash01(i + 600, S) > 0.45,
        gold: hash01(i + 700, S) > 0.78,
      });
    }
    return out;
  }, [areas, count, S]);

  return (
    <svg width={640} height={960} viewBox="0 0 640 960" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', zIndex: z }} aria-hidden>
      {glint && (
        <style>{`@keyframes glint${uid}{0%,100%{opacity:0}45%{opacity:0}50%{opacity:1}58%{opacity:0}}@media (prefers-reduced-motion: reduce){.g${uid}{animation:none!important}}`}</style>
      )}
      <defs>
        <linearGradient id={`lit${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#dfe4ea" />
          <stop offset="1" stopColor="#8c96a3" />
        </linearGradient>
        <linearGradient id={`dark${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b939e" />
          <stop offset="0.5" stopColor="#3b4048" />
          <stop offset="1" stopColor="#1c1f24" />
        </linearGradient>
        <linearGradient id={`gold${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="0.5" stopColor="#d6ae5a" />
          <stop offset="1" stopColor="#7d5c22" />
        </linearGradient>
      </defs>
      {bits.map((b, i) => (
        <g key={i} transform={`translate(${n1(b.x)} ${n1(b.y)}) rotate(${n1(b.rot)})`}>
          <ellipse cx={0.8} cy={1.6} rx={b.r} ry={b.r * b.tilt} fill="#1a0406" fillOpacity={0.35} />
          <ellipse rx={b.r} ry={b.r * b.tilt} fill={`url(#${b.gold ? 'gold' : b.lit ? 'lit' : 'dark'}${uid})`} />
          <ellipse rx={b.r} ry={b.r * b.tilt} fill="none" stroke={b.gold ? '#8a6a2c' : '#6b737e'} strokeWidth={0.7} />
          <ellipse cx={-b.r * 0.3} cy={-b.r * b.tilt * 0.35} rx={b.r * 0.28} ry={b.r * b.tilt * 0.18} fill="#fff" fillOpacity={b.lit ? 0.9 : 0.5} />
          {glint && i % 4 === 1 && (
            <path
              className={`g${uid}`}
              d={`M0 ${-b.r * 1.9}L${b.r * 0.22} ${-b.r * 0.22}L${b.r * 1.9} 0L${b.r * 0.22} ${b.r * 0.22}L0 ${b.r * 1.9}L${-b.r * 0.22} ${b.r * 0.22}L${-b.r * 1.9} 0L${-b.r * 0.22} ${-b.r * 0.22}Z`}
              transform={`rotate(${n1(-b.rot)})`}
              fill="#fff"
              style={{ opacity: 0, animation: `glint${uid} ${n1(3.2 + (i % 5) * 0.7)}s ease-in-out ${n1((i % 7) * 0.45)}s infinite` }}
            />
          )}
        </g>
      ))}
    </svg>
  );
}
