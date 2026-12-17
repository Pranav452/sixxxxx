'use client';

import { useId, useMemo } from 'react';

import { placeStyle } from './shared/place';
import { r2, rngFrom } from './shared/rng';
import { SvgSoftShadow } from './shared/shadow';
import { heartPath } from './shared/shapes';
import { TEX } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface HeartMapProps extends ObjectPlacement {
  /** width in design px (default 360; height = 0.92 × width) */
  width?: number;
  /** place-name callout next to the marker (default 'Fanaswadi') */
  label?: string;
  /** marker position inside the heart, as fractions of width/height (default 0.6, 0.5) */
  pin?: { x: number; y: number };
  /** a red push pin stuck through the top of the heart */
  pushPin?: boolean;
  /** street layout variation */
  seed?: number;
}

const VB_W = 100;
const VB_H = 92;

/** A heart cut out of a printed street map — South Mumbai around Fanaswadi — with a red marker and a push pin. */
export function HeartMap({ width: widthIn, label = 'Fanaswadi', pin = { x: 0.6, y: 0.5 }, pushPin = true, seed = 12, ...place }: HeartMapProps) {
  const width = widthIn ?? place.w ?? 360;
  const W = width;
  const H = Math.round(W * (VB_H / VB_W));
  const id = useId().replace(/:/g, '');
  const heart = heartPath(0, 0, VB_W, VB_H);
  const map = useMemo(() => buildMap(seed), [seed]);
  const px = pin.x * VB_W;
  const py = pin.y * VB_H;

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      <svg width={W} height={H} viewBox={`0 0 ${VB_W} ${VB_H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <clipPath id={`hc${id}`}>
            <path d={heartPath(1.6, 1.5, VB_W - 3.2, VB_H - 3.1)} />
          </clipPath>
          <clipPath id={`land${id}`}>
            <path d={`${map.landPath}`} />
          </clipPath>
          <pattern id={`pp${id}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <image href={TEX.fibre} width="40" height="40" opacity=".18" />
          </pattern>
          <radialGradient id={`ph${id}`} cx="38%" cy="32%" r="70%">
            <stop offset="0" stopColor="#ff8a7a" />
            <stop offset=".45" stopColor="#d42a23" />
            <stop offset="1" stopColor="#7c0f0c" />
          </radialGradient>
        </defs>

        <SvgSoftShadow d={heart} dx={0.5} dy={1.4} blur={1.8} opacity={0.26} steps={7} />
        <path d={heart} fill="#fbfaf6" />

        <g clipPath={`url(#hc${id})`}>
          {/* sea */}
          <rect x="0" y="0" width={VB_W} height={VB_H} fill="#b5d3e7" />
          <path d={map.wavePath} stroke="rgba(255,255,255,.35)" strokeWidth=".35" fill="none" />
          {/* land */}
          <path d={map.landPath} fill="#f2eee6" />
          {/* beach + parks */}
          <path d={map.beachPath} fill="#f1e3bd" />
          {map.parks.map((d, k) => (
            <path key={k} d={d} fill="#cfe3c2" />
          ))}
          <g clipPath={`url(#land${id})`}>
            {/* lanes: faint casing, then white */}
            <path d={map.lanes} stroke="#dcd6ca" strokeWidth="1.45" strokeLinecap="round" fill="none" />
            <path d={map.lanes} stroke="#ffffff" strokeWidth="1.05" strokeLinecap="round" fill="none" />
            {/* railway */}
            <path d={map.rail} stroke="#9b9a97" strokeWidth="1.1" fill="none" />
            <path d={map.rail} stroke="#f2eee6" strokeWidth=".45" strokeDasharray="1.6 1.6" fill="none" />
            {/* main roads */}
            {map.roads.map((d, k) => (
              <g key={k}>
                <path d={d} stroke="#e2b552" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <path d={d} stroke="#f9d97f" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </g>
            ))}
          </g>
          {/* Marine Drive along the bay */}
          <path d={map.coastRoad} stroke="#e2b552" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d={map.coastRoad} stroke="#f9d97f" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path id={`md${id}`} d={map.coastLabel} fill="none" />
          <text style={{ fontFamily: 'var(--font-ui)', fontSize: 2.2, fontWeight: 600, letterSpacing: '0.12em' }} fill="#8a6a2a">
            <textPath href={`#md${id}`} startOffset="12%">
              MARINE DRIVE
            </textPath>
          </text>
          <text x="10.5" y="43" style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: 4.4, fontWeight: 600 }} fill="#6f97b6" transform="rotate(-8 10.5 43)">
            Back Bay
          </text>
          <text x="13" y="50.5" style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: 2.6, fontWeight: 600 }} fill="#86a9c4">
            Arabian Sea
          </text>
          <text x="52" y="26" style={{ fontFamily: 'var(--font-ui)', fontSize: 2.5, fontWeight: 700, letterSpacing: '0.3em' }} fill="#8f8a82">
            GIRGAON
          </text>
          <text x="52" y="69" style={{ fontFamily: 'var(--font-ui)', fontSize: 2.3, fontWeight: 700, letterSpacing: '0.24em' }} fill="#8f8a82">
            KALBADEVI
          </text>
          <g transform="translate(31.5 47)">
            <rect x="-1.5" y="-1.5" width="3" height="3" rx=".7" fill="#fff" stroke="#6d6c69" strokeWidth=".45" />
            <text x="2.6" y="1" style={{ fontFamily: 'var(--font-ui)', fontSize: 2.1, fontWeight: 600 }} fill="#5d5c59">
              Charni Rd
            </text>
          </g>
          {/* printed paper feel */}
          <rect x="0" y="0" width={VB_W} height={VB_H} fill={`url(#pp${id})`} />
        </g>
        <path d={heartPath(1.6, 1.5, VB_W - 3.2, VB_H - 3.1)} fill="none" stroke="rgba(0,0,0,.08)" strokeWidth=".3" />

        {/* marker + callout */}
        <g transform={`translate(${r2(px)} ${r2(py)})`}>
          <ellipse cx=".6" cy=".4" rx="2.4" ry=".9" fill="rgba(0,0,0,.25)" />
          <path d="M0 0 C-1.2 -3.2 -4.2 -5.2 -4.2 -8.4 A4.2 4.2 0 1 1 4.2 -8.4 C4.2 -5.2 1.2 -3.2 0 0 Z" fill="#d93025" stroke="#a51d16" strokeWidth=".45" />
          <circle cx="0" cy="-8.4" r="1.6" fill="#7a1410" />
          <path d="M-2.2 -10.8 A3.2 3.2 0 0 1 1.4 -11.6" stroke="rgba(255,255,255,.55)" strokeWidth=".7" fill="none" strokeLinecap="round" />
          {label && (
            <g transform="translate(5.2 -9.8)">
              <rect x="0" y="-3" width={label.length * 1.85 + 3.4} height="5.4" rx="1.2" fill="#fff" stroke="rgba(0,0,0,.12)" strokeWidth=".3" />
              <text x="1.7" y="1.1" style={{ fontFamily: 'var(--font-ui)', fontSize: 3, fontWeight: 700 }} fill="#202124">
                {label}
              </text>
            </g>
          )}
        </g>

        {pushPin && (
          <g transform="translate(50 15.5)">
            <path d="M0.4 0.4 L7 7.6" stroke="rgba(0,0,0,.28)" strokeWidth="1.1" strokeLinecap="round" />
            <ellipse cx="1.6" cy="2.4" rx="4.6" ry="4" fill="rgba(0,0,0,.22)" />
            <circle cx="0" cy="0" r="4.4" fill={`url(#ph${id})`} />
            <circle cx="0" cy="-0.4" r="2.6" fill="#e2453b" opacity=".85" />
            <ellipse cx="-1.4" cy="-1.8" rx="1.5" ry="1" fill="#fff" opacity=".55" />
          </g>
        )}
      </svg>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */

function buildMap(seed: number) {
  const rnd = rngFrom(seed);
  // coastline of the bay: water to the left/bottom-left, a smooth "Queen's Necklace" arc
  const coast = (t: number) => {
    // t: 0 (top) → 1 (bottom)
    const y = t * VB_H;
    const x = 17 + 10 * Math.sin(t * Math.PI * 0.95) + t * t * 22;
    return [x, y] as const;
  };
  let landPath = `M${VB_W} 0 L${VB_W} ${VB_H}`;
  for (let k = 40; k >= 0; k--) {
    const [x, y] = coast(k / 40);
    landPath += ` L${r2(x)} ${r2(y)}`;
  }
  landPath += ' Z';
  let coastRoad = '';
  let coastLabel = '';
  let beachPath = '';
  for (let k = 0; k <= 40; k++) {
    const [x, y] = coast(k / 40);
    coastRoad += `${k ? 'L' : 'M'}${r2(x + 2.2)} ${r2(y)} `;
    if (k >= 18 && k <= 40) coastLabel += `${k === 18 ? 'M' : 'L'}${r2(x + 4.6)} ${r2(y + 0.8)} `;
  }
  // beach strip at the top of the bay (Chowpatty)
  for (let k = 0; k <= 10; k++) {
    const [x, y] = coast(k / 40);
    beachPath += `${k ? 'L' : 'M'}${r2(x - 0.2)} ${r2(y)} `;
  }
  for (let k = 10; k >= 0; k--) {
    const [x, y] = coast(k / 40);
    beachPath += `L${r2(x - 3.2 - Math.sin((k / 10) * Math.PI) * 1.2)} ${r2(y)} `;
  }
  beachPath += 'Z';
  let wavePath = '';
  for (let k = 0; k < 8; k++) {
    const t = 0.15 + k * 0.1;
    const [x, y] = coast(t);
    wavePath += `M${r2(x - 6)} ${r2(y)} q1.5 -1 3 0 t3 0 `;
  }

  // lanes: three districts with their own grain direction, jittered lattice segments
  const districts = [
    { x0: 26, y0: 0, x1: 66, y1: 46, ang: -12, sp: 4.6 },
    { x0: 54, y0: 0, x1: 100, y1: 60, ang: 14, sp: 4.2 },
    { x0: 38, y0: 42, x1: 100, y1: 92, ang: 4, sp: 4.8 },
  ];
  let lanes = '';
  for (const d of districts) {
    const a = (d.ang * Math.PI) / 180;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cx = (d.x0 + d.x1) / 2;
    const cy = (d.y0 + d.y1) / 2;
    const span = Math.max(d.x1 - d.x0, d.y1 - d.y0) * 0.75;
    for (const dir of [0, 1]) {
      for (let o = -span; o <= span; o += d.sp * (0.8 + rnd() * 0.5)) {
        let s = -span;
        while (s < span) {
          const len = 6 + rnd() * 16;
          if (rnd() < 0.78) {
            const p0 = dir === 0 ? [s, o] : [o, s];
            const p1 = dir === 0 ? [s + len, o + (rnd() - 0.5) * 1.2] : [o + (rnd() - 0.5) * 1.2, s + len];
            const X0 = cx + p0[0] * ca - p0[1] * sa;
            const Y0 = cy + p0[0] * sa + p0[1] * ca;
            const X1 = cx + p1[0] * ca - p1[1] * sa;
            const Y1 = cy + p1[0] * sa + p1[1] * ca;
            const inBox = (X: number, Y: number) => X > d.x0 - 4 && X < d.x1 + 4 && Y > d.y0 - 4 && Y < d.y1 + 4;
            if (inBox(X0, Y0) || inBox(X1, Y1)) lanes += `M${r2(X0)} ${r2(Y0)}L${r2(X1)} ${r2(Y1)}`;
          }
          s += len + 1.5 + rnd() * 3;
        }
      }
    }
  }

  // western railway, a few units inland, parallel to the coast
  let rail = '';
  for (let k = 0; k <= 30; k++) {
    const [x, y] = coast(k / 30);
    rail += `${k ? 'L' : 'M'}${r2(x + 11 + k * 0.08)} ${r2(y)} `;
  }

  const roads = [
    // Jagannath Shankarseth Rd: sweeps up through Girgaon
    'M44 92 C48 70 52 52 58 38 S70 10 74 0',
    // Girgaon / Charni Rd: east–west links
    'M30 49 C44 47 60 50 100 44',
    'M36 30 C52 28 70 31 100 24',
    // Kalbadevi Rd
    'M58 92 C64 76 78 66 100 62',
  ];

  const parks = ['M70 34 C74 31 80 33 81 37 C80 41 74 42 71 40 Z', 'M84 78 C87 75 92 76 93 80 C92 84 87 85 85 83 Z'];

  return { landPath, coastRoad, coastLabel, beachPath, wavePath, lanes, rail, roads, parks };
}
