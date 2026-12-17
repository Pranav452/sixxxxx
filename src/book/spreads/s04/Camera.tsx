'use client';

import { useId } from 'react';

import { SHADOW_RGB, svgShadow } from '@/kit';

/**
 * A 1970s compact rangefinder seen from the front (pin spread 04 stands one on its end at the page edge):
 * brushed-chrome top cover with the viewfinder and frame windows, pebbled black leatherette, the honeycomb
 * selenium-cell ring round the lens, an engraved chrome barrel, coated glass with a window reflection.
 * Pure SVG (no filters) — a fake brand, the serial is our date.
 * `width` = the camera's long side in design px (it is 0.64× as tall); rotate it like any piece.
 */
export function RangefinderCamera({
  x,
  y,
  width = 330,
  rotate = 0,
  z,
  model = 'LUNA 35',
  lensText = 'LUNA ANASTIGMAT  1:2.8  f=40mm  Nº 120626',
}: {
  x: number;
  y: number;
  width?: number;
  rotate?: number;
  z?: number;
  model?: string;
  lensText?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (s: string) => `${s}${uid}`;
  const VW = 330;
  const VH = 212;
  const k = width / VW;
  const h = VH * k;
  // lens centre / radii (viewBox units)
  const cx = 200;
  const cy = 134;
  const R = 60;
  const rb = 44; // chrome barrel
  const rk = 33.5; // black ring
  const rg = 26.5; // front glass
  const body = 'M30 16H300Q324 16 324 40V186Q324 206 304 206H26Q6 206 6 186V40Q6 16 30 16Z';
  const sh = svgShadow(4, rotate);

  return (
    <div style={{ position: 'absolute', left: x, top: y, width, height: h, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}>
      <svg width={width} height={h} viewBox={`0 0 ${VW} ${VH}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <path id={id('body')} d={body} />
          <clipPath id={id('bodyClip')}>
            <use href={`#${id('body')}`} />
          </clipPath>
          {/* brushed chrome: horizontal bands */}
          <linearGradient id={id('chrome')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbfbfc" />
            <stop offset="0.14" stopColor="#dfe2e6" />
            <stop offset="0.36" stopColor="#b7bcc3" />
            <stop offset="0.5" stopColor="#eceef1" />
            <stop offset="0.68" stopColor="#c4c8ce" />
            <stop offset="0.86" stopColor="#9097a0" />
            <stop offset="1" stopColor="#6d737b" />
          </linearGradient>
          <linearGradient id={id('chromeV')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#7d838b" />
            <stop offset="0.08" stopColor="#d9dce0" />
            <stop offset="0.5" stopColor="#c9cdd2" />
            <stop offset="0.93" stopColor="#e6e8eb" />
            <stop offset="1" stopColor="#80868e" />
          </linearGradient>
          <linearGradient id={id('brush')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.3" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.7" stopColor="#000" stopOpacity="0.08" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
          </linearGradient>
          {/* pebbled leatherette: two dot lattices of different pitch so it never reads as a grid */}
          <pattern id={id('peb1')} width="4.6" height="4.2" patternUnits="userSpaceOnUse" patternTransform="rotate(17)">
            <circle cx="1.2" cy="1.1" r="1.05" fill="#2e2e31" />
            <circle cx="3.5" cy="3.2" r="1.1" fill="#2b2b2e" />
            <circle cx="0.9" cy="0.8" r="0.42" fill="#47474b" />
            <circle cx="3.2" cy="2.9" r="0.42" fill="#444448" />
          </pattern>
          <pattern id={id('peb2')} width="3.3" height="3.7" patternUnits="userSpaceOnUse" patternTransform="rotate(-23)">
            <circle cx="1.6" cy="1.8" r="0.8" fill="#0c0c0d" fillOpacity="0.55" />
          </pattern>
          <linearGradient id={id('leatherLight')} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.35" />
          </linearGradient>
          {/* selenium cell: a honeycomb of little lenses */}
          <pattern id={id('cell')} width="4.4" height="3.8" patternUnits="userSpaceOnUse">
            <rect width="4.4" height="3.8" fill="#2c2b3a" />
            <circle cx="1.1" cy="0.95" r="1.02" fill="#3f3e52" />
            <circle cx="3.3" cy="2.85" r="1.02" fill="#3d3c50" />
            <circle cx="0.8" cy="0.6" r="0.38" fill="#8c8aa6" fillOpacity="0.8" />
            <circle cx="3.0" cy="2.5" r="0.38" fill="#8a88a3" fillOpacity="0.8" />
          </pattern>
          <radialGradient id={id('cellShade')} cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#c6c2e6" stopOpacity="0.32" />
            <stop offset="0.5" stopColor="#6e6b8c" stopOpacity="0.05" />
            <stop offset="1" stopColor="#000" stopOpacity="0.45" />
          </radialGradient>
          <radialGradient id={id('barrel')} cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#f6f7f8" />
            <stop offset="0.55" stopColor="#c2c6cc" />
            <stop offset="0.8" stopColor="#8a9098" />
            <stop offset="1" stopColor="#5c626a" />
          </radialGradient>
          <radialGradient id={id('glass')} cx="0.45" cy="0.42" r="0.62">
            <stop offset="0" stopColor="#262b3d" />
            <stop offset="0.5" stopColor="#141826" />
            <stop offset="0.85" stopColor="#07080d" />
            <stop offset="1" stopColor="#020203" />
          </radialGradient>
          <linearGradient id={id('coat')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c46bd6" stopOpacity="0" />
            <stop offset="0.35" stopColor="#c46bd6" stopOpacity="0.55" />
            <stop offset="0.55" stopColor="#4fc6a0" stopOpacity="0.45" />
            <stop offset="0.8" stopColor="#4fc6a0" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={id('ao')} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.82" stopColor="#000" stopOpacity="0.55" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('vf')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a4658" />
            <stop offset="0.45" stopColor="#141a24" />
            <stop offset="1" stopColor="#06080b" />
          </linearGradient>
          <linearGradient id={id('frost')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6f7f2" />
            <stop offset="1" stopColor="#c9ccc4" />
          </linearGradient>
          <path id={id('ring')} d={`M${cx - 37.6} ${cy}a37.6 37.6 0 1 1 75.2 0a37.6 37.6 0 1 1 -75.2 0`} />
          <clipPath id={id('leatherClip')}>
            <rect x="12" y="70" width="306" height="122" rx="5" />
          </clipPath>
        </defs>

        {/* cast shadow on the page (it is a thick object) */}
        <g transform={`translate(${(sh.dx / k).toFixed(2)} ${(sh.dy / k).toFixed(2)})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
          {sh.layers.map(([sw, a], i) =>
            sw === 0 ? (
              <use key={i} href={`#${id('body')}`} fillOpacity={a} stroke="none" />
            ) : (
              <use key={i} href={`#${id('body')}`} fill="none" strokeOpacity={a} strokeWidth={sw / k} />
            ),
          )}
        </g>

        {/* rewind knob + shutter button stand proud of the top cover */}
        <rect x="34" y="6" width="34" height="14" rx="3" fill={`url(#${id('chromeV')})`} />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${37 + i * 3.4} 7.5V18`} stroke="#5b6168" strokeOpacity="0.55" strokeWidth="0.8" />
        ))}
        <rect x="34" y="6" width="34" height="3" rx="1.5" fill="#fff" fillOpacity="0.55" />
        <rect x="262" y="7" width="30" height="12" rx="4" fill={`url(#${id('chromeV')})`} />
        <ellipse cx="277" cy="8.5" rx="11" ry="2.2" fill="#fff" fillOpacity="0.7" />

        {/* body */}
        <g clipPath={`url(#${id('bodyClip')})`}>
          <rect x="0" y="0" width={VW} height={VH} fill={`url(#${id('chrome')})`} />
          <rect x="0" y="0" width={VW} height={VH} fill={`url(#${id('brush')})`} />
          {/* hairline brushing */}
          {Array.from({ length: 22 }, (_, i) => (
            <path key={i} d={`M0 ${19 + i * 2.3}H${VW}`} stroke={i % 3 ? '#fff' : '#5e646c'} strokeOpacity={i % 3 ? 0.12 : 0.08} strokeWidth="0.5" />
          ))}
          {/* leatherette panel */}
          <rect x="12" y="70" width="306" height="122" rx="5" fill="#1d1d1f" />
          <rect x="12" y="70" width="306" height="122" rx="5" fill={`url(#${id('peb1')})`} />
          <rect x="12" y="70" width="306" height="122" rx="5" fill={`url(#${id('peb2')})`} />
          <rect x="12" y="70" width="306" height="122" rx="5" fill={`url(#${id('leatherLight')})`} />
          {/* the cover's lower lip throws a hairline shadow onto the leather */}
          <path d="M12 71.2H318" stroke="#000" strokeOpacity="0.6" strokeWidth="1.6" />
          <path d="M12 69.2H318" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" />
          <path d="M12 192.4H318" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* body-edge shading: rounded ends turn away from the light */}
          <rect x="0" y="0" width="16" height={VH} fill="#000" fillOpacity="0.12" />
          <rect x={VW - 14} y="0" width="14" height={VH} fill="#000" fillOpacity="0.2" />
        </g>
        <use href={`#${id('body')}`} fill="none" stroke="#3d4248" strokeOpacity="0.55" strokeWidth="1" />
        <path d="M30 17H300Q322 17 323 39" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.2" />

        {/* top cover: viewfinder window, frame window, engraving */}
        <rect x="42" y="27" width="62" height="32" rx="5" fill="#8d939a" />
        <rect x="44" y="29" width="58" height="28" rx="4" fill={`url(#${id('vf')})`} />
        <path d="M48 31 L70 31 L56 55 L46 55 Z" fill="#fff" fillOpacity="0.13" />
        <path d="M44.5 29.5H101" stroke="#000" strokeOpacity="0.5" strokeWidth="1.2" />
        <rect x="112" y="30" width="30" height="26" rx="3" fill="#8d939a" />
        <rect x="113.5" y="31.5" width="27" height="23" rx="2.4" fill={`url(#${id('frost')})`} />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M${116 + i * 3.1} 32.5V53.5`} stroke="#9a9e96" strokeOpacity="0.5" strokeWidth="0.7" />
        ))}
        <text
          x="214"
          y="51"
          style={{ fontFamily: 'var(--font-ui)', fontSize: 14.5, fontWeight: 800, letterSpacing: 2.6 }}
          fill="#fff"
          fillOpacity="0.75"
          transform="translate(0.6 0.8)"
        >
          {model}
        </text>
        <text x="214" y="51" style={{ fontFamily: 'var(--font-ui)', fontSize: 14.5, fontWeight: 800, letterSpacing: 2.6 }} fill="#30343a" fillOpacity="0.78">
          {model}
        </text>
        <circle cx="168" cy="43" r="4.2" fill="#b3201f" />
        <circle cx="167" cy="42" r="1.4" fill="#fff" fillOpacity="0.6" />

        {/* strap lugs */}
        <rect x="0" y="92" width="9" height="16" rx="2" fill={`url(#${id('chromeV')})`} />
        <rect x="321" y="92" width="9" height="16" rx="2" fill={`url(#${id('chromeV')})`} />

        {/* self-timer lever */}
        <path d="M110 104 L124 100 L130 160 L118 163 Z" fill={`url(#${id('chromeV')})`} />
        <path d="M110 104 L124 100" stroke="#fff" strokeOpacity="0.8" strokeWidth="1" />
        <circle cx="121" cy="108" r="4" fill="#cfd3d8" stroke="#6d737a" strokeWidth="0.8" />

        {/* lens: ambient occlusion on the leather, selenium ring, chrome barrel, black ring, glass */}
        <g clipPath={`url(#${id('leatherClip')})`}>
          <circle cx={cx} cy={cy} r={R + 13} fill={`url(#${id('ao')})`} />
        </g>
        <circle cx={cx} cy={cy} r={R + 2} fill="#a1a6ad" />
        <circle cx={cx} cy={cy} r={R} fill={`url(#${id('cell')})`} />
        <circle cx={cx} cy={cy} r={R} fill={`url(#${id('cellShade')})`} />
        <circle cx={cx} cy={cy} r={R + 1.2} fill="none" stroke="#e9ebee" strokeWidth="1.6" />
        <circle cx={cx} cy={cy} r={R + 2.6} fill="none" stroke="#50565d" strokeOpacity="0.6" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={rb} fill={`url(#${id('barrel')})`} />
        <circle cx={cx} cy={cy} r={rb} fill="none" stroke="#4f555c" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={rb - 1.4} fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="0.8" />
        <text style={{ fontFamily: 'var(--font-ui)', fontSize: 6.6, fontWeight: 700, letterSpacing: 0.6 }} fill="#2c3036" fillOpacity="0.85">
          <textPath href={`#${id('ring')}`} startOffset="2%">
            {lensText}
          </textPath>
        </text>
        <circle cx={cx} cy={cy} r={rk} fill="#141416" />
        <circle cx={cx} cy={cy} r={rk} fill="none" stroke="#3a3b3f" strokeWidth="1.4" />
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i / 36) * Math.PI * 2;
          return (
            <path
              key={i}
              d={`M${cx + Math.cos(a) * (rk - 3)} ${cy + Math.sin(a) * (rk - 3)}L${cx + Math.cos(a) * (rk - 0.4)} ${cy + Math.sin(a) * (rk - 0.4)}`}
              stroke="#5a5c62"
              strokeWidth="0.7"
            />
          );
        })}
        <circle cx={cx} cy={cy} r={rg} fill={`url(#${id('glass')})`} />
        <path d={`M${cx - rg * 0.84} ${cy - rg * 0.2}A${rg * 0.87} ${rg * 0.87} 0 0 1 ${cx + rg * 0.26} ${cy - rg * 0.84}`} fill="none" stroke={`url(#${id('coat')})`} strokeWidth="4.2" strokeLinecap="round" />
        <ellipse cx={cx - rg * 0.36} cy={cy - rg * 0.42} rx="6.4" ry="3.9" transform={`rotate(-35 ${cx - rg * 0.36} ${cy - rg * 0.42})`} fill="#fff" fillOpacity="0.55" />
        <rect x={cx + 5} y={cy + 5} width="9.5" height="7" rx="1.5" transform={`rotate(-12 ${cx + 10} ${cy + 9})`} fill="#fff" fillOpacity="0.12" />
        <circle cx={cx} cy={cy} r={rg} fill="none" stroke="#000" strokeWidth="1.2" />
      </svg>
    </div>
  );
}
