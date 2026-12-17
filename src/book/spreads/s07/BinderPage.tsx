'use client';

import { useId, type ReactNode } from 'react';

import { elevation, Photo, ShadowPath, type PhotoSource } from '@/kit';

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/**
 * A white ring-binder album refill page (pin spread 09: "Our first concert"): matte card with rounded corners,
 * three punched holes you can see through, silver rings looping out past the left edge, and children laid on it.
 */
export function BinderPage({
  x,
  y,
  w = 470,
  h = 700,
  rotate = 0,
  z,
  children,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  rotate?: number;
  z?: number;
  children?: ReactNode;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = 12;
  const holeX = 30;
  const holes = [0.17, 0.5, 0.83].map((t) => h * t);
  const hr = 9;
  const outline = `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
  const holePath = holes
    .map((hy) => `M${n1(holeX - hr)} ${n1(hy)}a${hr} ${hr} 0 1 0 ${n1(hr * 2)} 0a${hr} ${hr} 0 1 0 ${n1(-hr * 2)} 0Z`)
    .join('');
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z }}>
      <ShadowPath d={outline + holePath} w={w} h={h} level={3} rotate={rotate} evenOdd />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: `path(evenodd, '${outline}${holePath}')`,
          backgroundColor: '#f7f6f2',
          backgroundImage: 'linear-gradient(150deg, rgba(255,255,255,.6) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,.04) 100%), url(/tex/paper-cool.webp)',
          backgroundSize: '100% 100%, 420px 420px',
          boxShadow: 'inset 0 0 0 1px rgba(60,50,40,.1)',
        }}
      >
        {/* a faint margin rule where the rings sit */}
        <div style={{ position: 'absolute', left: holeX + 24, top: 0, bottom: 0, width: 1, background: 'rgba(60,50,40,.08)' }} />
        {children}
      </div>
      {/* silver rings: each loops out of its hole and round past the page edge */}
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
        <defs>
          <linearGradient id={`ring${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fdfdfd" />
            <stop offset="0.35" stopColor="#a9adb3" />
            <stop offset="0.55" stopColor="#eceef0" />
            <stop offset="1" stopColor="#6d7278" />
          </linearGradient>
        </defs>
        {holes.map((hy, i) => {
          const d = `M${holeX + 2} ${hy + 3}C${holeX - 8} ${hy + 20} ${-46} ${hy + 20} ${-50} ${hy}C${-46} ${hy - 20} ${holeX - 8} ${hy - 20} ${holeX + 2} ${hy - 3}`;
          return (
            <g key={i}>
              <path d={d} fill="none" stroke="rgba(30,20,14,.28)" strokeWidth={7} transform="translate(2 4)" strokeLinecap="round" />
              <path d={d} fill="none" stroke={`url(#ring${uid})`} strokeWidth={5.5} strokeLinecap="round" />
              <path d={d} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.2} transform="translate(0 -1.2)" strokeLinecap="round" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** a clear album sleeve: whatever is slid in sits under a plastic sheen with a thin welded edge */
export function Sleeve({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children?: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      {children}
      <div
        style={{
          position: 'absolute',
          inset: -6,
          border: '1px solid rgba(255,255,255,.75)',
          boxShadow: 'inset 0 0 0 1px rgba(80,80,90,.12), 0 0 0 .6px rgba(80,80,90,.1)',
          background: 'linear-gradient(120deg, rgba(255,255,255,.24) 0%, rgba(255,255,255,.04) 35%, rgba(255,255,255,0) 55%, rgba(255,255,255,.12) 100%)',
          borderRadius: 2,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

/** a photo slid into a clear sleeve on the album page */
export function SleevedPhoto({
  src,
  x,
  y,
  w,
  h,
  focus,
  zoom,
}: {
  src: PhotoSource;
  x: number;
  y: number;
  w: number;
  h: number;
  focus?: string;
  zoom?: number;
}) {
  return (
    <Sleeve x={x} y={y} w={w} h={h}>
      <div style={{ position: 'absolute', inset: 0, boxShadow: elevation(1) }}>
        <Photo src={src} x={0} y={0} w={w} h={h} focus={focus} zoom={zoom} grade="warm" seed={`sl-${x}-${y}`} />
      </div>
    </Sleeve>
  );
}
