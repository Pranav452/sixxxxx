'use client';

import { useId } from 'react';

import { placeStyle } from './shared/place';
import { r2 } from './shared/rng';
import { SvgSoftShadow } from './shared/shadow';
import { TEX } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface RosetteProps extends ObjectPlacement {
  /** the big centre text (default '6') */
  title?: string;
  /** script line under it (default 'months') */
  sub?: string;
  /** tiny caps line above (default 'of us') */
  top?: string;
  /** ribbon colour */
  color?: 'cherry' | 'wine' | 'navy' | 'gold' | 'cream' | (string & {});
  /** inner ring colour */
  accent?: string;
  /** width in design px (default 170; height = 1.5 × width with tails) */
  width?: number;
  tails?: boolean;
}

const RIBBON: Record<string, [string, string, string]> = {
  cherry: ['#b0242a', '#8b1a1f', '#5e0f13'],
  wine: ['#7a1d24', '#5c121a', '#3a0a0e'],
  navy: ['#3a4a82', '#26305a', '#161c38'],
  gold: ['#e8c770', '#c9a45c', '#8c6a2a'],
  cream: ['#fbf3e2', '#eadcc0', '#c9b896'],
};

/** A pleated satin prize rosette with ribbon tails and a gold-foil centre — "6 months". */
export function Rosette({ title = '6', sub = 'months', top = 'of us', color = 'cherry', accent, width: widthIn, tails = true, ...place }: RosetteProps) {
  const width = widthIn ?? place.w ?? 170;
  const W = width;
  const H = Math.round(W * (tails ? 1.5 : 1));
  const id = useId().replace(/:/g, '');
  const rib = RIBBON[color] ?? [color, color, color];
  const acc = accent ? [accent, accent, accent] : color === 'cream' || color === 'gold' ? RIBBON.cherry : RIBBON.cream;
  const cx = 50;
  const cy = 50;

  const pleats = (R0: number, R1: number, n: number, cols: readonly string[], rot = 0) => {
    const els = [];
    for (let k = 0; k < n; k++) {
      const a0 = ((k / n) * 360 + rot) * (Math.PI / 180);
      const a1 = (((k + 1) / n) * 360 + rot) * (Math.PI / 180);
      const am = (a0 + a1) / 2;
      const Rm = R1 * 1.035;
      const d = `M${r2(cx + Math.cos(a0) * R0)} ${r2(cy + Math.sin(a0) * R0)} L${r2(cx + Math.cos(a0) * R1)} ${r2(cy + Math.sin(a0) * R1)} Q${r2(cx + Math.cos(am) * Rm)} ${r2(cy + Math.sin(am) * Rm)} ${r2(cx + Math.cos(a1) * R1)} ${r2(cy + Math.sin(a1) * R1)} L${r2(cx + Math.cos(a1) * R0)} ${r2(cy + Math.sin(a1) * R0)} Z`;
      // each pleat: lit half / shaded half, light from upper-left
      const lit = Math.cos(am + Math.PI * 0.75);
      els.push(<path key={`a${k}`} d={d} fill={k % 2 ? cols[0] : cols[1]} />);
      els.push(<path key={`b${k}`} d={d} fill={lit > 0 ? '#fff' : '#000'} opacity={Math.round(Math.abs(lit) * 160) / 1000} />);
      els.push(
        <path
          key={`c${k}`}
          d={`M${r2(cx + Math.cos(a0) * R0)} ${r2(cy + Math.sin(a0) * R0)} L${r2(cx + Math.cos(a0) * R1)} ${r2(cy + Math.sin(a0) * R1)}`}
          stroke={cols[2]}
          strokeWidth=".35"
          opacity=".55"
        />,
      );
    }
    return els;
  };

  const tail = (dir: 1 | -1) => {
    const x0 = cx + dir * 5;
    const y0 = 58;
    const len = 88;
    const w = 25;
    const ang = (dir * 15 * Math.PI) / 180;
    const ex = x0 + Math.sin(ang) * len;
    const ey = y0 + Math.cos(ang) * len;
    const nx = Math.cos(ang) * (w / 2);
    const ny = -Math.sin(ang) * (w / 2);
    const notch = 9;
    const d = `M${r2(x0 - nx)} ${r2(y0 - ny)} L${r2(x0 + nx)} ${r2(y0 + ny)} L${r2(ex + nx)} ${r2(ey + ny)} L${r2(ex - Math.sin(ang) * notch)} ${r2(ey - Math.cos(ang) * notch)} L${r2(ex - nx)} ${r2(ey - ny)} Z`;
    return { d, x0, y0, ex, ey, nx, ny };
  };
  const tl = tail(-1);
  const tr = tail(1);

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      <svg width={W} height={H} viewBox={`0 0 100 ${tails ? 150 : 100}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id={`satL${id}`} gradientUnits="userSpaceOnUse" x1={tl.x0 - tl.nx} y1={tl.y0 - tl.ny} x2={tl.x0 + tl.nx} y2={tl.y0 + tl.ny}>
            <stop offset="0" stopColor={rib[2]} />
            <stop offset=".35" stopColor={rib[0]} />
            <stop offset=".5" stopColor={rib[0]} />
            <stop offset=".62" stopColor={rib[1]} />
            <stop offset="1" stopColor={rib[2]} />
          </linearGradient>
          <linearGradient id={`satR${id}`} gradientUnits="userSpaceOnUse" x1={tr.x0 - tr.nx} y1={tr.y0 - tr.ny} x2={tr.x0 + tr.nx} y2={tr.y0 + tr.ny}>
            <stop offset="0" stopColor={rib[2]} />
            <stop offset=".3" stopColor={rib[1]} />
            <stop offset=".55" stopColor={rib[0]} />
            <stop offset=".7" stopColor={rib[1]} />
            <stop offset="1" stopColor={rib[2]} />
          </linearGradient>
          <radialGradient id={`btn${id}`} cx="40%" cy="35%" r="70%">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset=".6" stopColor="#f1e6cf" />
            <stop offset="1" stopColor="#d6c6a4" />
          </radialGradient>
          <linearGradient id={`foil${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6e2a2" />
            <stop offset=".3" stopColor="#c9a24c" />
            <stop offset=".55" stopColor="#fff1c0" />
            <stop offset=".8" stopColor="#a8822f" />
            <stop offset="1" stopColor="#e9cf86" />
          </linearGradient>
          <radialGradient id={`dome${id}`} cx="50%" cy="50%" r="50%">
            <stop offset=".55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".28" />
          </radialGradient>
          <pattern id={`tx${id}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <image href={TEX.fibre} width="40" height="40" opacity=".18" />
          </pattern>
        </defs>

        {tails && (
          <>
            <SvgSoftShadow d={tl.d} dx={1} dy={2.2} blur={2.4} opacity={0.22} steps={6} />
            <SvgSoftShadow d={tr.d} dx={1} dy={2.2} blur={2.4} opacity={0.22} steps={6} />
            <path d={tl.d} fill={`url(#satL${id})`} />
            <path d={tr.d} fill={`url(#satR${id})`} />
            {/* gold print + fold shading on the tails */}
            <path d={tl.d} fill="none" stroke="#e3c06a" strokeWidth=".7" opacity=".75" transform="translate(0 0)" />
            <path d={tr.d} fill="none" stroke="#e3c06a" strokeWidth=".7" opacity=".75" />
            <path d={`M${r2(tl.x0 - tl.nx)} ${r2(tl.y0 - tl.ny + 18)} L${r2(tl.x0 + tl.nx)} ${r2(tl.y0 + tl.ny + 22)}`} stroke="rgba(0,0,0,.22)" strokeWidth="3" />
            <path d={`M${r2(tr.x0 - tr.nx)} ${r2(tr.y0 - tr.ny + 26)} L${r2(tr.x0 + tr.nx)} ${r2(tr.y0 + tr.ny + 22)}`} stroke="rgba(255,255,255,.12)" strokeWidth="3" />
          </>
        )}

        <SvgSoftShadow d={`M${cx - 49} ${cy} a49 49 0 1 0 98 0 a49 49 0 1 0 -98 0`} dx={1} dy={2.6} blur={2.8} opacity={0.26} steps={7} />
        {pleats(20, 48.5, 36, rib)}
        <circle cx={cx} cy={cy} r="48.5" fill={`url(#dome${id})`} />
        {pleats(18, 36, 28, acc, 6)}
        <circle cx={cx} cy={cy} r="36" fill={`url(#dome${id})`} opacity=".7" />

        {/* centre button */}
        <circle cx={cx + 0.6} cy={cy + 1.4} r="25.5" fill="rgba(0,0,0,.28)" />
        <circle cx={cx} cy={cy} r="25" fill={`url(#btn${id})`} />
        <circle cx={cx} cy={cy} r="25" fill={`url(#tx${id})`} />
        <circle cx={cx} cy={cy} r="22.6" fill="none" stroke={`url(#foil${id})`} strokeWidth="1.1" />
        <circle cx={cx} cy={cy} r="21.2" fill="none" stroke={`url(#foil${id})`} strokeWidth=".4" />
        <text x={cx} y={cy - 11} textAnchor="middle" style={{ fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: 3.6, letterSpacing: '0.32em' }} fill="#a8822f">
          {top.toUpperCase()}
        </text>
        <text x={cx} y={cy + 8.5} textAnchor="middle" style={{ fontFamily: 'var(--font-bodoni)', fontWeight: 700, fontSize: title.length > 2 ? 15 : 24 }} fill={`url(#foil${id})`} stroke="rgba(110,80,20,.35)" strokeWidth=".25">
          {title}
        </text>
        <text x={cx} y={cy + 17} textAnchor="middle" style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 700, fontSize: 7 }} fill="#8b1a1f">
          {sub}
        </text>
        <circle cx={cx} cy={cy} r="25" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth=".4" />
        <path d={`M${cx - 17} ${cy - 15} A23 23 0 0 1 ${cx + 6} ${cy - 23}`} stroke="rgba(255,255,255,.65)" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}
