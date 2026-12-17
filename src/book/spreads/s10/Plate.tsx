'use client';

import { useId } from 'react';

import { svgShadow, SHADOW_RGB } from '@/kit';

/** a dessert fork in a 150 × 20 drawing (handle left, tines right, centre line y = 10) */
const FORK =
  'M4 8.4C30 7.6 70 8 96 8.8C100 9 103 9.2 108 7.4C111 5.6 114 3.4 119 3.2L149 3.2C150.2 3.2 150.6 4 150.6 4.6C150.6 5.4 150 5.8 149 5.8L124 5.8C123.4 5.8 123.4 6.6 124 6.6L149.4 6.6C150.4 6.6 150.8 7.4 150.8 8.6C150.8 9.6 150.2 10.4 149.4 10.4H124C123.4 10.4 123.4 11.2 124 11.2H149.4C150.4 11.2 150.8 12 150.8 13C150.8 14 150.2 14.6 149.4 14.6H124C123.4 14.6 123.4 15.4 124 15.4L149 15.4C150 15.4 150.6 15.8 150.6 16.6C150.6 17.2 150.2 18 149 18H119C114 17.8 111 15.6 108 13.6C103 11.8 100 12 96 12.2C70 13 30 13.4 4 12.6C1.4 12.4 0.6 11.6 0.6 10.5C0.6 9.4 1.4 8.6 4 8.4Z';

/**
 * A white porcelain dessert plate seen from above, waiting for the first slice: a shallow well (its wall shaded on
 * the upper-left, catching light on the lower-right), a wide rim with a thin gold band, a glaze highlight, and a
 * silver dessert fork resting across it. `size` = diameter in design px.
 */
export default function Plate({ x, y, size = 200, rotate = 0, fork = true, z }: { x: number; y: number; size?: number; rotate?: number; fork?: boolean; z?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = (s: string) => `${s}${id}`;
  const R = 100;
  const k = size / 200;
  const sh = svgShadow(3, 0, 1.1);
  const fsh = svgShadow(1, -32 + rotate, 1);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: size, height: size, zIndex: z, pointerEvents: 'none' }}>
      <svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute', inset: 0, overflow: 'visible' }} aria-hidden>
        <defs>
          <radialGradient id={g('glaze')} cx="0.42" cy="0.38" r="0.7">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#f7f6f2" />
            <stop offset="1" stopColor="#e9e7e1" />
          </radialGradient>
          {/* rim: the outer slope is lit on the upper-left, turns away on the lower-right */}
          <linearGradient id={g('rim')} x1="0.15" y1="0.1" x2="0.85" y2="0.92">
            <stop offset="0" stopColor="#ffffff" stopOpacity={0.9} />
            <stop offset="0.45" stopColor="#f3f2ee" stopOpacity={0} />
            <stop offset="1" stopColor="#b9b4aa" stopOpacity={0.55} />
          </linearGradient>
          {/* the well's wall: shaded where it faces away (upper-left), bright where it faces the light */}
          <linearGradient id={g('wall')} x1="0.2" y1="0.15" x2="0.8" y2="0.85">
            <stop offset="0" stopColor="#a49e93" stopOpacity={0.55} />
            <stop offset="0.5" stopColor="#d6d2ca" stopOpacity={0.1} />
            <stop offset="1" stopColor="#ffffff" stopOpacity={0.95} />
          </linearGradient>
          <linearGradient id={g('gold')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f1dda0" />
            <stop offset="0.35" stopColor="#c99f4e" />
            <stop offset="0.6" stopColor="#e8cc85" />
            <stop offset="1" stopColor="#a87e35" />
          </linearGradient>
          <linearGradient id={g('silver')} x1="0" y1="3" x2="0" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fbfcfd" />
            <stop offset="0.35" stopColor="#c3c7ce" />
            <stop offset="0.6" stopColor="#80868f" />
            <stop offset="0.85" stopColor="#dfe1e5" />
            <stop offset="1" stopColor="#9a9fa7" />
          </linearGradient>
        </defs>

        {/* shadow on the page */}
        <g transform={`translate(${(sh.dx / k).toFixed(2)} ${(sh.dy / k).toFixed(2)})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`}>
          {sh.layers.map(([sw, a], i) => (
            <circle key={i} cx={R} cy={R} r={R - 0.5} fillOpacity={sw === 0 ? a : 0} strokeOpacity={sw === 0 ? 0 : a} strokeWidth={sw / k} />
          ))}
        </g>

        {/* porcelain */}
        <circle cx={R} cy={R} r={R} fill={`url(#${g('glaze')})`} />
        <circle cx={R} cy={R} r={R} fill={`url(#${g('rim')})`} />
        {/* the well */}
        <circle cx={R} cy={R} r={R * 0.64} fill="#f6f5f1" />
        <circle cx={R} cy={R} r={R * 0.665} fill="none" stroke={`url(#${g('wall')})`} strokeWidth={R * 0.07} />
        <circle cx={R + 0.8} cy={R + 1} r={R * 0.635} fill="none" stroke="#8d877c" strokeOpacity={0.12} strokeWidth={3} />
        {/* gold band on the rim */}
        <circle cx={R} cy={R} r={R * 0.9} fill="none" stroke={`url(#${g('gold')})`} strokeWidth={1.6} />
        <circle cx={R} cy={R} r={R * 0.875} fill="none" stroke={`url(#${g('gold')})`} strokeWidth={0.5} strokeOpacity={0.8} />
        {/* the very edge + a glaze highlight */}
        <circle cx={R} cy={R} r={R - 0.4} fill="none" stroke="#a7a196" strokeOpacity={0.45} strokeWidth={0.8} />
        <path d={`M${R - 72} ${R - 52}A90 90 0 0 1 ${R - 18} ${R - 86}`} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeOpacity={0.85} />
        <path d={`M${R + 52} ${R + 66}A86 86 0 0 1 ${R + 22} ${R + 82}`} fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeOpacity={0.5} />

        {fork && (
          <g transform={`translate(28 118) rotate(${-32 + rotate}) scale(0.98)`}>
            <g transform={`translate(${(fsh.dx / k).toFixed(2)} ${(fsh.dy / k).toFixed(2)})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
              {fsh.layers.map(([sw, a], i) => (
                <path key={i} d={FORK} fillOpacity={sw === 0 ? a : 0} strokeOpacity={sw === 0 ? 0 : a} strokeWidth={sw / k} />
              ))}
            </g>
            <path d={FORK} fill={`url(#${g('silver')})`} />
            <path d="M6 9.4C32 8.8 70 9.2 96 9.8" fill="none" stroke="#fff" strokeWidth={0.9} strokeOpacity={0.9} strokeLinecap="round" />
            <path d={FORK} fill="none" stroke="#6b717a" strokeWidth={0.4} strokeOpacity={0.75} />
          </g>
        )}
      </svg>
    </div>
  );
}
