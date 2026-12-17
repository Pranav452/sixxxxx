'use client';

import { useId } from 'react';

import { Paper } from '@/kit';

/**
 * A torn scrap of a printed road map: pale land with a contour wash, sea, highways, a railway line, and our route
 * inked over it in red dashes from a pin to a hand-drawn "?" — where we went is ours.
 */
export function MapScrap({ x, y, w = 230, h = 160, rotate = 0, z }: { x: number; y: number; w?: number; h?: number; rotate?: number; z?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Paper x={x} y={y} w={w} h={h} color="#efe8d6" torn="all" depth={6} rotate={rotate} elevation={2} seed={`map-${x}-${y}`} z={z}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <pattern id={`g${uid}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M18 0H0V18" fill="none" stroke="#b8a98a" strokeOpacity=".35" strokeWidth=".6" />
          </pattern>
        </defs>
        <rect width={w} height={h} fill={`url(#g${uid})`} />
        {/* sea along the left */}
        <path d={`M0 0 H${w * 0.24} C${w * 0.2} ${h * 0.25} ${w * 0.3} ${h * 0.45} ${w * 0.2} ${h * 0.7} S ${w * 0.12} ${h} ${w * 0.16} ${h} H0 Z`} fill="#a9c4d6" />
        <path d={`M${w * 0.24} 0 C${w * 0.2} ${h * 0.25} ${w * 0.3} ${h * 0.45} ${w * 0.2} ${h * 0.7} S ${w * 0.12} ${h} ${w * 0.16} ${h}`} fill="none" stroke="#7fa2ba" strokeWidth="1.2" />
        {/* green patches */}
        <ellipse cx={w * 0.62} cy={h * 0.3} rx={w * 0.12} ry={h * 0.13} fill="#c9d6b0" opacity=".8" />
        <ellipse cx={w * 0.82} cy={h * 0.78} rx={w * 0.1} ry={h * 0.1} fill="#c9d6b0" opacity=".8" />
        {/* highways */}
        <path d={`M${w * 0.28} ${h} C${w * 0.4} ${h * 0.6} ${w * 0.55} ${h * 0.55} ${w} ${h * 0.2}`} fill="none" stroke="#e9b949" strokeWidth="5" />
        <path d={`M${w * 0.28} ${h} C${w * 0.4} ${h * 0.6} ${w * 0.55} ${h * 0.55} ${w} ${h * 0.2}`} fill="none" stroke="#b98a2a" strokeWidth="5" strokeOpacity=".25" strokeDasharray="0 0" />
        <path d={`M${w * 0.35} 0 C${w * 0.42} ${h * 0.4} ${w * 0.7} ${h * 0.6} ${w * 0.78} ${h}`} fill="none" stroke="#f3f0e6" strokeWidth="3.4" />
        <path d={`M${w * 0.35} 0 C${w * 0.42} ${h * 0.4} ${w * 0.7} ${h * 0.6} ${w * 0.78} ${h}`} fill="none" stroke="#9c9383" strokeWidth="0.7" />
        {/* railway */}
        <path d={`M${w * 0.26} ${h * 0.15} L${w} ${h * 0.6}`} fill="none" stroke="#5b5549" strokeWidth="1.6" />
        <path d={`M${w * 0.26} ${h * 0.15} L${w} ${h * 0.6}`} fill="none" stroke="#efe8d6" strokeWidth="1" strokeDasharray="4 4" />
        {/* printed names */}
        <text x={w * 0.3} y={h * 0.13} fontSize="8.5" fill="#5b5549" letterSpacing="1.5" style={{ fontFamily: 'var(--font-ui)', fontWeight: 600 }}>
          MUMBAI
        </text>
        <text x={w * 0.03} y={h * 0.55} fontSize="7" fill="#4d6d84" letterSpacing="1.2" fontStyle="italic" style={{ fontFamily: 'var(--font-news)' }}>
          Arabian Sea
        </text>
        {/* our route, inked by hand */}
        <path d={`M${w * 0.34} ${h * 0.22} C${w * 0.5} ${h * 0.2} ${w * 0.5} ${h * 0.62} ${w * 0.78} ${h * 0.55}`} fill="none" stroke="#a3161c" strokeWidth="2.4" strokeDasharray="6 5" strokeLinecap="round" />
        <circle cx={w * 0.34} cy={h * 0.22} r="5" fill="#a3161c" stroke="#fff" strokeWidth="1.4" />
        <text x={w * 0.8} y={h * 0.62} fontSize="30" fill="#a3161c" style={{ fontFamily: 'var(--font-marker)' }}>
          ?
        </text>
      </svg>
    </Paper>
  );
}
