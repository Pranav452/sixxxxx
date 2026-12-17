'use client';

import { useId } from 'react';

import { svgShadow } from '@/kit';

export interface CandleProps {
  x: number;
  y: number;
  /** length incl. the wick, design px (drawn upright: wick at the top; rotate to tilt it) */
  length?: number;
  /** diameter */
  thick?: number;
  rotate?: number;
  /** wax colour */
  wax?: string;
  /** a thin painted spiral line (false = plain twisted wax) */
  stripe?: string | false;
  /** the wick has been lit once */
  burnt?: boolean;
  z?: number;
}

const n = (v: number) => Math.round(v * 100) / 100;

/**
 * A slim twisted birthday candle lying on the page: ivory wax with helical ridges (each ridge catches the light on
 * its upper edge and shades below), round-cylinder shading from the upper-left, a waxy bright rim, an optional thin
 * painted spiral, a tapered top with a cotton wick, and a soft shadow down the page.
 */
export default function Candle({ x, y, length = 180, thick = 13, rotate = 0, wax = '#f2e8d5', stripe = '#a3161c', burnt = false, z }: CandleProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const L = length;
  const t = thick;
  const wick = t * 1.05;
  const top = wick + t * 0.55; // where the full-width wax starts (the tip tapers over the last t*0.55)
  const body = `M0 ${n(top + t * 0.2)}Q0 ${n(top - t * 0.25)} ${n(t * 0.5)} ${n(top - t * 0.55)}Q${t} ${n(top - t * 0.25)} ${t} ${n(top + t * 0.2)}L${t} ${n(L - 1.2)}Q${n(t * 0.5)} ${n(L + 0.5)} 0 ${n(L - 1.2)}Z`;
  // helical ridges: thin diagonal bands, light on the upper lip, shade under it
  const pitch = t * 0.78;
  const slope = t * 0.62;
  const ridges: { hi: string; lo: string }[] = [];
  for (let s = top - t; s < L + t; s += pitch) {
    const band = (o: number, w: number) => `M-2 ${n(s + o)}L${n(t + 2)} ${n(s + o - slope)}L${n(t + 2)} ${n(s + o - slope + w)}L-2 ${n(s + o + w)}Z`;
    ridges.push({ hi: band(0, pitch * 0.22), lo: band(pitch * 0.24, pitch * 0.34) });
  }
  const spiral: string[] = [];
  if (stripe) for (let s = top - t; s < L + t; s += pitch * 2) spiral.push(`M-2 ${n(s + pitch * 0.5)}L${n(t + 2)} ${n(s + pitch * 0.5 - slope)}`);
  const sh = svgShadow(2, rotate, 0.95);
  const wickD = `M${n(t * 0.5)} ${n(top - t * 0.45)}C${n(t * 0.46)} ${n(wick * 0.7)} ${n(t * 0.62)} ${n(wick * 0.35)} ${n(t * 0.54)} 0`;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: t, height: L, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}>
      <svg width={t} height={L} viewBox={`0 0 ${t} ${L}`} style={{ overflow: 'visible', display: 'block' }} aria-hidden>
        <defs>
          <clipPath id={`c${id}`}>
            <path d={body} />
          </clipPath>
          {/* round cylinder lit from the upper-left: a soft highlight left of centre, falloff to both edges */}
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#5a3a1c" stopOpacity={0.26} />
            <stop offset="0.12" stopColor="#5a3a1c" stopOpacity={0.04} />
            <stop offset="0.3" stopColor="#fff" stopOpacity={0.55} />
            <stop offset="0.46" stopColor="#fff" stopOpacity={0.12} />
            <stop offset="0.8" stopColor="#5a3a1c" stopOpacity={0.12} />
            <stop offset="1" stopColor="#5a3a1c" stopOpacity={0.34} />
          </linearGradient>
        </defs>
        {/* shadow on the paper */}
        <g transform={`translate(${n(sh.dx)} ${n(sh.dy)})`} fill="rgb(38,26,18)" stroke="rgb(38,26,18)" strokeLinejoin="round">
          {sh.layers.map(([sw, a], i) => (
            <path key={i} d={body} fillOpacity={sw === 0 ? a : 0} strokeOpacity={sw === 0 ? 0 : a * 0.9} strokeWidth={sw} />
          ))}
        </g>
        {/* cotton wick, waxed stiff; charred at the tip once lit */}
        <path d={wickD} fill="none" stroke={burnt ? '#2a2420' : '#e9e2d4'} strokeWidth={Math.max(1.3, t * 0.13)} strokeLinecap="round" />
        {!burnt && <path d={wickD} fill="none" stroke="#9c9080" strokeWidth={0.5} strokeOpacity={0.6} transform="translate(0.5 0)" />}
        {burnt && <circle cx={t * 0.54} cy={0.6} r={Math.max(0.9, t * 0.09)} fill="#120e0c" />}
        <g clipPath={`url(#c${id})`}>
          <rect x={-2} y={0} width={t + 4} height={L + 2} fill={wax} />
          {ridges.map((r, i) => (
            <g key={i}>
              <path d={r.hi} fill="#fff" fillOpacity={0.42} />
              <path d={r.lo} fill="#7a5a3a" fillOpacity={0.12} />
            </g>
          ))}
          {spiral.length > 0 && (
            <g fill="none" stroke={stripe as string} strokeWidth={t * 0.16} strokeOpacity={0.9} strokeLinecap="round">
              {spiral.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </g>
          )}
          <rect x={-2} y={0} width={t + 4} height={L + 2} fill={`url(#g${id})`} />
          {/* the tapered tip is smoother and catches more light */}
          <ellipse cx={t * 0.42} cy={top - t * 0.05} rx={t * 0.26} ry={t * 0.34} fill="#fff" opacity={0.4} />
          {/* waxy translucency: a bright line just inside the lit edge */}
          <path d={`M${n(t * 0.12)} ${n(top + t * 0.4)}V${n(L - 3)}`} stroke="#fffaf0" strokeOpacity={0.5} strokeWidth={0.7} />
        </g>
        <path d={body} fill="none" stroke="rgba(90,60,35,0.32)" strokeWidth={0.5} />
      </svg>
    </div>
  );
}
