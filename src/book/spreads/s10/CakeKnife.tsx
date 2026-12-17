'use client';

import { useId } from 'react';

import { Bow, svgShadow, SHADOW_RGB } from '@/kit';

/** the knife in its own 250 × 60 drawing (handle left, blade right, centre line y = 30) */
const VB_W = 250;
const VB_H = 60;

const HANDLE = 'M11 21.2C30 19.4 70 19.6 103 21.6L103 38.4C70 40.4 30 40.6 11 38.8C3.4 37.6 2.2 22.4 11 21.2Z';
const FERRULE = 'M102 20.6H117C118.6 20.6 119.4 22 119.4 23.6V36.4C119.4 38 118.6 39.4 117 39.4H102Z';
const NECK = 'M119 24.6C122 24.4 124 24.2 126 23.6L126 36.6C124 35.8 122 35.6 119 35.4Z';
const BLADE = 'M125 24C129 21.6 131 13.8 137 12.4L233 12.4C243 12.4 248.6 19.6 248.6 28C248.6 36.4 244.4 42.2 236 45.6L141 45.6C134.6 45.6 129.6 38.6 125 36.2Z';
/** the outline used for the shadow on the page */
const SILHOUETTE = `${HANDLE}${FERRULE}${NECK}${BLADE}`;

/** serrations along the cutting edge (the bottom of the blade) */
const TEETH = (() => {
  let d = 'M146 45.2';
  for (let x = 146; x < 232; x += 3.4) d += `q1.7 -1.9 3.4 0`;
  return d;
})();

export interface CakeKnifeProps {
  x: number;
  y: number;
  /** overall length in design px (default 250) */
  length?: number;
  rotate?: number;
  /** engraved on the blade */
  engraving?: string;
  /** ribbon tied round the ferrule (false = none) */
  ribbon?: string | false;
  z?: number;
}

/**
 * A vintage silver cake knife resting on the page: mother-of-pearl handle, a banded ferrule, a broad blade with a
 * serrated edge and a rounded tip, polished like old silverware (bright spine, dark reflected band, bevelled edge),
 * a few words engraved on it and a satin ribbon tied at the neck. Shadow falls down the page at any rotation.
 */
export default function CakeKnife({ x, y, length = 250, rotate = 0, engraving = 'to us · 12.12.26', ribbon = 'cherry', z }: CakeKnifeProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const k = length / VB_W;
  const w = length;
  const h = VB_H * k;
  const sh = svgShadow(3, rotate, 1.05);
  const g = (s: string) => `${s}${id}`;
  // the ribbon is tied round the ferrule: its point on the page, so the bow's own shadow is cast in page space
  const t = (rotate * Math.PI) / 180;
  const fx = x + w / 2 + (110 / VB_W - 0.5) * w * Math.cos(t);
  const fy = y + h / 2 + (110 / VB_W - 0.5) * w * Math.sin(t);
  const bw = w * 0.27;
  return (
    <>
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}>
      <svg width={w} height={h} viewBox={`0 0 ${VB_W} ${VB_H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }} aria-hidden>
        <defs>
          {/* polished silver: bright spine, the dark band of the room reflected mid-blade, bright bevel at the edge */}
          <linearGradient id={g('blade')} x1="0" y1="12" x2="0" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fbfcfd" />
            <stop offset="0.12" stopColor="#e3e6ea" />
            <stop offset="0.36" stopColor="#b9bec7" />
            <stop offset="0.52" stopColor="#8a909b" />
            <stop offset="0.66" stopColor="#c2c6cd" />
            <stop offset="0.84" stopColor="#eef0f3" />
            <stop offset="0.93" stopColor="#d4d7dc" />
            <stop offset="1" stopColor="#9a9fa8" />
          </linearGradient>
          <linearGradient id={g('sweep')} x1="125" y1="0" x2="249" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.3" stopColor="#fff" stopOpacity={0.34} />
            <stop offset="0.42" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.78" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.9" stopColor="#fff" stopOpacity={0.22} />
            <stop offset="1" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
          <linearGradient id={g('metal')} x1="0" y1="20" x2="0" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f6f7f9" />
            <stop offset="0.3" stopColor="#c5c9d0" />
            <stop offset="0.55" stopColor="#7d838e" />
            <stop offset="0.78" stopColor="#d9dce1" />
            <stop offset="1" stopColor="#959aa3" />
          </linearGradient>
          {/* mother-of-pearl: warm ivory with a faint pink/green play of colour */}
          <linearGradient id={g('pearl')} x1="0" y1="19" x2="0" y2="41" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fffdf8" />
            <stop offset="0.22" stopColor="#f6efe3" />
            <stop offset="0.6" stopColor="#e2d6c3" />
            <stop offset="0.86" stopColor="#cdbfa9" />
            <stop offset="1" stopColor="#e9e0d2" />
          </linearGradient>
          <linearGradient id={g('nacre')} x1="4" y1="0" x2="104" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f3c9d4" stopOpacity={0.3} />
            <stop offset="0.3" stopColor="#cfe6dc" stopOpacity={0.28} />
            <stop offset="0.55" stopColor="#e9d8f2" stopOpacity={0.26} />
            <stop offset="0.8" stopColor="#f6dcc4" stopOpacity={0.3} />
            <stop offset="1" stopColor="#d8e7f3" stopOpacity={0.26} />
          </linearGradient>
          <clipPath id={g('bc')}>
            <path d={BLADE} />
          </clipPath>
          <clipPath id={g('hc')}>
            <path d={HANDLE} />
          </clipPath>
        </defs>

        {/* shadow on the page */}
        <g transform={`translate(${(sh.dx / k).toFixed(2)} ${(sh.dy / k).toFixed(2)})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
          {sh.layers.map(([sw, a], i) => (
            <path key={i} d={SILHOUETTE} fillOpacity={sw === 0 ? a : 0} strokeOpacity={sw === 0 ? 0 : a} strokeWidth={sw / k} />
          ))}
        </g>

        {/* handle */}
        <path d={HANDLE} fill={`url(#${g('pearl')})`} />
        <g clipPath={`url(#${g('hc')})`}>
          <rect x={0} y={18} width={106} height={24} fill={`url(#${g('nacre')})`} style={{ mixBlendMode: 'multiply' }} />
          {/* nacre ripples */}
          {[14, 29, 47, 63, 81, 95].map((cx, i) => (
            <ellipse key={i} cx={cx} cy={30 + (i % 2 ? 2 : -2)} rx={9 + (i % 3) * 3} ry={5.5} fill="#fff" opacity={0.16} />
          ))}
          <path d="M9 23.4C40 21.8 72 22 102 23.6" fill="none" stroke="#fff" strokeWidth={1.4} strokeOpacity={0.85} strokeLinecap="round" />
          <path d="M10 37.6C40 39 72 38.8 102 37" fill="none" stroke="#8a7a63" strokeWidth={0.8} strokeOpacity={0.35} />
        </g>
        <path d={HANDLE} fill="none" stroke="#a89881" strokeWidth={0.5} strokeOpacity={0.6} />

        {/* ferrule + neck */}
        <path d={FERRULE} fill={`url(#${g('metal')})`} />
        {[105.5, 109, 113.6].map((bx) => (
          <path key={bx} d={`M${bx} 20.8V39.2`} stroke="#5d636d" strokeOpacity={0.45} strokeWidth={0.7} />
        ))}
        <path d={FERRULE} fill="none" stroke="#6e737c" strokeWidth={0.45} strokeOpacity={0.6} />
        <path d={NECK} fill={`url(#${g('metal')})`} />

        {/* blade */}
        <path d={BLADE} fill={`url(#${g('blade')})`} />
        <g clipPath={`url(#${g('bc')})`}>
          <rect x={120} y={10} width={132} height={40} fill={`url(#${g('sweep')})`} />
          {/* fine polishing lines along the blade */}
          {[17, 22, 27.5, 33, 39].map((ly, i) => (
            <path key={ly} d={`M${132 + i * 3} ${ly}H${238 - i * 2}`} stroke={i % 2 ? '#ffffff' : '#6b717b'} strokeOpacity={i % 2 ? 0.22 : 0.12} strokeWidth={0.45} />
          ))}
          {/* bevel: a bright line just inside the cutting edge, the edge itself darker */}
          <path d="M141 42.6H236C242 40.8 245.6 35.4 246 29" fill="none" stroke="#fdfdfe" strokeOpacity={0.75} strokeWidth={0.9} />
        </g>
        <path d={TEETH} fill="none" stroke="#7c828c" strokeWidth={0.7} strokeOpacity={0.8} />
        <path d={BLADE} fill="none" stroke="#6c727c" strokeWidth={0.5} strokeOpacity={0.7} />
        {/* the spine catches the light */}
        <path d="M137 12.9H233C240 12.9 245 16.4 247.2 21.4" fill="none" stroke="#fff" strokeWidth={0.9} strokeOpacity={0.95} strokeLinecap="round" />

        {engraving && (
          <g className="font-script" fontSize={11.5} textAnchor="middle">
            {/* engraved: a dark cut with a hair of light on its lower lip */}
            <text x={188} y={33.6} fill="#fff" fillOpacity={0.55}>
              {engraving}
            </text>
            <text x={188} y={33} fill="#4a505a" fillOpacity={0.62}>
              {engraving}
            </text>
          </g>
        )}
      </svg>
    </div>
    {ribbon && <Bow x={fx - bw / 2} y={fy - (bw * 0.875) / 2} w={bw} color={ribbon} rotate={rotate * 0.5 - 14} seed="knife-bow" z={z} />}
    </>
  );
}
