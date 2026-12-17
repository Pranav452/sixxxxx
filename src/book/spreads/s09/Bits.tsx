'use client';

import { useId, type ReactNode } from 'react';

import type { PhotoMeta } from '@/content/photos';
import { elevation, Photo, svgShadow, tex, type Grade } from '@/kit';

import { faceCrop } from '../s08/crop';

/* ───────────────────────── candy conversation heart ───────────────────────── */

const HEART =
  'M50 92C47 89 12 64 6 44 1 28 9 10 27 8 38 7 46 13 50 22 54 13 62 7 73 8 91 10 99 28 94 44 88 64 53 89 50 92Z';

const CANDY: Record<string, { fill: string; light: string; rim: string; ink: string }> = {
  pink: { fill: '#f4b3c2', light: '#fcd9e1', rim: '#e290a4', ink: '#d0364e' },
  blush: { fill: '#f7c9d2', light: '#fde6eb', rim: '#e9a5b4', ink: '#c9304a' },
  white: { fill: '#f3ede4', light: '#fffaf3', rim: '#d9cfc1', ink: '#d0364e' },
  lilac: { fill: '#e3c4e6', light: '#f4e4f5', rim: '#c9a2cd', ink: '#b5304d' },
};

/**
 * A chalky candy conversation heart ("BE MINE") — pastel sugar with a pressed rim and stamped red letters,
 * a soft contact shadow. Text: one or two short lines.
 */
export function CandyHeart({ x, y, size = 64, lines, color = 'pink', rotate = 0, z }: { x: number; y: number; size?: number; lines: string[]; color?: keyof typeof CANDY; rotate?: number; z?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = CANDY[color];
  const sh = svgShadow(2, rotate, 1);
  const fs = lines.length > 1 ? 15.5 : 17;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: size, height: size, transform: `rotate(${rotate}deg)`, zIndex: z, pointerEvents: 'none' }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <radialGradient id={`g${id}`} cx="42%" cy="36%" r="70%">
            <stop offset="0" stopColor={c.light} />
            <stop offset="0.55" stopColor={c.fill} />
            <stop offset="1" stopColor={c.rim} />
          </radialGradient>
          <clipPath id={`c${id}`}>
            <path d={HEART} />
          </clipPath>
        </defs>
        <g transform={`translate(${(sh.dx * 100) / size} ${(sh.dy * 100) / size})`} fill="rgb(38,26,18)" stroke="rgb(38,26,18)" strokeLinejoin="round">
          {sh.layers.map(([sw, a], i) => (
            <path key={i} d={HEART} fillOpacity={sw === 0 ? a : 0} strokeOpacity={sw === 0 ? 0 : a} strokeWidth={(sw * 100) / size} />
          ))}
        </g>
        <path d={HEART} fill={`url(#g${id})`} />
        {/* chalky sugar */}
        <image href={tex('grain')} x={-20} y={-20} width={140} height={140} opacity={0.35} clipPath={`url(#c${id})`} style={{ mixBlendMode: 'overlay' }} />
        {/* the pressed bevel: a lighter ridge inside the rim, a shadowed groove below it */}
        <path d={HEART} fill="none" stroke={c.rim} strokeWidth={5} strokeOpacity={0.75} clipPath={`url(#c${id})`} />
        <path d={HEART} fill="none" stroke="#fff" strokeWidth={1.6} strokeOpacity={0.55} transform="translate(50 50) scale(0.9) translate(-50 -50)" />
        <g fill={c.ink} fontFamily="var(--font-ui)" fontWeight={800} fontSize={fs} textAnchor="middle" letterSpacing="0.02em" opacity={0.92}>
          {lines.map((l, i) => (
            <text key={i} x={50} y={(lines.length > 1 ? 44 : 52) + i * (fs + 1)}>
              {l}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
}

/* ───────────────────────── pink photo mat ───────────────────────── */

/**
 * A photo mounted on a candy-pink card mat (the pin's appreciation-post frames): matte pink stock with fibre,
 * a thin darker edge, a soft paper shadow. Faces are framed with the PhotoMeta face boxes.
 */
export function PinkFrame({
  x,
  y,
  w,
  h,
  src,
  mat = 7,
  zoom,
  at,
  who,
  grade = 'vintage',
  rotate = 0,
  z,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  src: PhotoMeta;
  mat?: number;
  zoom?: number;
  at?: [number, number];
  who?: 'her' | 'him';
  grade?: Grade;
  rotate?: number;
  z?: number;
  children?: ReactNode;
}) {
  const iw = w - mat * 2;
  const ih = h - mat * 2;
  const crop = faceCrop(src, iw, ih, at, who);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        zIndex: z,
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
        backgroundColor: '#f2b9c4',
        backgroundImage: `linear-gradient(160deg, rgba(255,255,255,0.22), rgba(255,255,255,0) 45%, rgba(120,40,60,0.06)), url(${tex('paper-fibre')})`,
        backgroundSize: '100% 100%, 300px 300px',
        backgroundBlendMode: 'normal, overlay',
        boxShadow: `${elevation(1, rotate)}, inset 0 0 0 0.6px rgba(150,60,80,0.35)`,
      }}
    >
      <Photo src={src} x={mat} y={mat} w={iw} h={ih} zoom={zoom} grade={grade} imgStyle={crop.imgStyle} alt={src.desc} />
      <div style={{ position: 'absolute', left: mat, top: mat, width: iw, height: ih, boxShadow: 'inset 0 0.8px 1.2px rgba(0,0,0,0.3), inset 0 0 0 0.5px rgba(0,0,0,0.2)', pointerEvents: 'none' }} />
      {children}
    </div>
  );
}

/* ───────────────────────── masthead flourish ───────────────────────── */

/** a symmetrical engraved scroll ornament for a newspaper masthead */
export function Flourish({ x, y, w = 150, color = '#1a1714' }: { x: number; y: number; w?: number; color?: string }) {
  const h = w * 0.22;
  const half = 'M50 16 C44 8 36 7 31 11 C27 14 29 20 34 19 C38 18 37 13 33 13 M31 11 C22 4 12 8 6 14 C3 17 2 19 0 19 M34 19 C26 24 16 22 10 18';
  return (
    <svg viewBox="0 0 100 22" width={w} height={h} style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }} aria-hidden>
      <g fill="none" stroke={color} strokeWidth={0.9} strokeLinecap="round" opacity={0.9}>
        <path d={half} />
        <path d={half} transform="translate(100 0) scale(-1 1)" />
      </g>
      <path d="M50 9 L53.5 14 L50 19 L46.5 14 Z" fill={color} />
      <circle cx={50} cy={4.5} r={1.4} fill={color} />
      <circle cx={42} cy={16} r={1} fill={color} />
      <circle cx={58} cy={16} r={1} fill={color} />
    </svg>
  );
}
