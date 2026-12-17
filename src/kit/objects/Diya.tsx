'use client';

import { useId } from 'react';

import { KbKeyframes } from './shared/keyframes';
import { placeStyle } from './shared/place';
import { r2, rngFrom } from './shared/rng';
import { TEX } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface DiyaProps extends ObjectPlacement {
  /** width in design px (default 150; height ≈ 1.05 × width, flame included) */
  width?: number;
  lit?: boolean;
  /** animate the flame (pass the page's `active`) */
  live?: boolean;
  /** plain terracotta, or painted with dots and a festive band */
  variant?: 'clay' | 'painted';
  seed?: number;
}

/** A lit clay diya — terracotta bowl, glossy oil, cotton wick and a soft living flame with its warm glow. */
export function Diya({ width: widthIn, lit = true, live = false, variant = 'painted', seed = 3, ...place }: DiyaProps) {
  const width = widthIn ?? place.w ?? 150;
  const W = width;
  const H = Math.round(W * 1.05);
  const id = useId().replace(/:/g, '');
  const rnd = rngFrom(seed);
  // geometry in a 100 × 105 box
  const rim = { cx: 44, cy: 66, rx: 34, ry: 12.5 };
  const tip = { x: 88, y: 60 };
  const outline = `M${rim.cx - rim.rx} ${rim.cy} C${rim.cx - rim.rx} ${rim.cy + 9} ${rim.cx - 22} ${rim.cy + 27} ${rim.cx + 2} ${rim.cy + 27} C${rim.cx + 22} ${rim.cy + 27} ${rim.cx + 34} ${rim.cy + 15} ${tip.x - 4} ${tip.y + 5} L${tip.x + 2} ${tip.y + 0.5} C${tip.x - 6} ${tip.y - 4} ${rim.cx + 26} ${rim.cy - rim.ry} ${rim.cx} ${rim.cy - rim.ry} C${rim.cx - 20} ${rim.cy - rim.ry} ${rim.cx - rim.rx} ${rim.cy - 7} ${rim.cx - rim.rx} ${rim.cy} Z`;
  const rimTop = `M${rim.cx - rim.rx} ${rim.cy} C${rim.cx - rim.rx} ${rim.cy - 7} ${rim.cx - 20} ${rim.cy - rim.ry} ${rim.cx} ${rim.cy - rim.ry} C${rim.cx + 26} ${rim.cy - rim.ry} ${tip.x - 6} ${tip.y - 4} ${tip.x + 2} ${tip.y + 0.5} C${tip.x - 8} ${tip.y + 5} ${rim.cx + 24} ${rim.cy + rim.ry} ${rim.cx} ${rim.cy + rim.ry} C${rim.cx - 20} ${rim.cy + rim.ry} ${rim.cx - rim.rx} ${rim.cy + 7} ${rim.cx - rim.rx} ${rim.cy} Z`;
  const inner = `M${rim.cx - rim.rx + 4} ${rim.cy} C${rim.cx - rim.rx + 4} ${rim.cy - 5} ${rim.cx - 18} ${rim.cy - rim.ry + 3} ${rim.cx} ${rim.cy - rim.ry + 3} C${rim.cx + 22} ${rim.cy - rim.ry + 3} ${tip.x - 10} ${tip.y - 2} ${tip.x - 4} ${tip.y + 0.6} C${tip.x - 12} ${tip.y + 4} ${rim.cx + 22} ${rim.cy + rim.ry - 3} ${rim.cx} ${rim.cy + rim.ry - 3} C${rim.cx - 18} ${rim.cy + rim.ry - 3} ${rim.cx - rim.rx + 4} ${rim.cy + 5} ${rim.cx - rim.rx + 4} ${rim.cy} Z`;
  // dots follow the painted band (a cubic across the bowl's belly), a little below it
  const band = [
    [rim.cx - rim.rx + 4, rim.cy + 10],
    [rim.cx - 18, rim.cy + 20],
    [rim.cx + 18, rim.cy + 21],
    [tip.x - 12, tip.y + 13],
  ];
  const bez = (t: number, i: 0 | 1) =>
    (1 - t) ** 3 * band[0][i] + 3 * (1 - t) ** 2 * t * band[1][i] + 3 * (1 - t) * t * t * band[2][i] + t ** 3 * band[3][i];
  const dots = Array.from({ length: 13 }, (_, k) => {
    const t = 0.06 + (k / 12) * 0.86;
    return { x: bez(t, 0), y: bez(t, 1) + 4.2 + (rnd() - 0.5) * 0.4 };
  });
  const flameBase = { x: tip.x - 3.2, y: tip.y - 1.2 };

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {lit && live && <KbKeyframes />}
      <svg width={W} height={H} viewBox="0 0 100 105" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <radialGradient id={`body${id}`} cx="38%" cy="30%" r="80%">
            <stop offset="0" stopColor="#c26a3c" />
            <stop offset=".5" stopColor="#9c4a26" />
            <stop offset="1" stopColor="#5e2a14" />
          </radialGradient>
          <linearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#c87a4c" />
            <stop offset=".6" stopColor="#d89060" />
            <stop offset="1" stopColor="#f0b070" />
          </linearGradient>
          <radialGradient id={`oil${id}`} cx="70%" cy="40%" r="75%">
            <stop offset="0" stopColor="#c98a2c" />
            <stop offset=".35" stopColor="#7a4a14" />
            <stop offset="1" stopColor="#2c1708" />
          </radialGradient>
          <radialGradient id={`glow${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffd08a" stopOpacity=".55" />
            <stop offset=".35" stopColor="#ffab4a" stopOpacity=".22" />
            <stop offset="1" stopColor="#ff8a2a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`fl${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#6aa0ff" stopOpacity=".55" />
            <stop offset=".12" stopColor="#fff4d6" />
            <stop offset=".45" stopColor="#ffd36a" />
            <stop offset=".8" stopColor="#ff9a2e" stopOpacity=".9" />
            <stop offset="1" stopColor="#ff6a1a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`core${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".2" />
            <stop offset=".3" stopColor="#ffffff" />
            <stop offset="1" stopColor="#fff2b8" stopOpacity="0" />
          </linearGradient>
          <pattern id={`tx${id}`} width="30" height="30" patternUnits="userSpaceOnUse">
            <image href={TEX.mottle} width="30" height="30" opacity=".25" />
          </pattern>
          <radialGradient id={`cs${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#2a160a" stopOpacity=".42" />
            <stop offset=".6" stopColor="#2a160a" stopOpacity=".16" />
            <stop offset="1" stopColor="#2a160a" stopOpacity="0" />
          </radialGradient>
          <clipPath id={`bc${id}`}>
            <path d={outline} />
          </clipPath>
          <pattern id={`sp${id}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <image href={TEX.speckle} width="18" height="18" opacity=".3" />
          </pattern>
        </defs>

        {/* warm light pooling on the paper */}
        {lit && <ellipse cx={flameBase.x - 10} cy={rim.cy + 14} rx="58" ry="34" fill={`url(#glow${id})`} opacity=".55" />}
        {/* contact shadow: a soft ellipse where the bowl meets the paper, pushed away from the light */}
        <ellipse cx={rim.cx + 6} cy={rim.cy + 27.5} rx="38" ry="7.5" fill={`url(#cs${id})`} />
        <ellipse cx={rim.cx + 3} cy={rim.cy + 26.5} rx="22" ry="3.6" fill={`url(#cs${id})`} />

        {/* bowl */}
        <path d={outline} fill={`url(#body${id})`} />
        <path d={outline} fill={`url(#tx${id})`} />
        <path d={outline} fill={`url(#sp${id})`} />
        <g clipPath={`url(#bc${id})`}>
        {variant === 'painted' && (
          <>
            <path
              d={`M${rim.cx - rim.rx + 1.5} ${rim.cy + 5.5} C${rim.cx - 20} ${rim.cy + 15} ${rim.cx + 20} ${rim.cy + 16} ${tip.x - 8} ${tip.y + 8.5}`}
              stroke="#e8b43c"
              strokeWidth="2.6"
              fill="none"
            />
            <path
              d={`M${rim.cx - rim.rx + 4} ${rim.cy + 10} C${rim.cx - 18} ${rim.cy + 20} ${rim.cx + 18} ${rim.cy + 21} ${tip.x - 12} ${tip.y + 13}`}
              stroke="#b3262a"
              strokeWidth="2"
              fill="none"
            />
            {dots.map((d, k) => (
              <circle key={k} cx={r2(d.x)} cy={r2(d.y)} r={k % 2 ? 0.8 : 1.05} fill="#fbf3dc" opacity=".92" />
            ))}
          </>
        )}
        {/* shading: lit from the flame side + darker underside */}
        <ellipse cx={rim.cx + 4} cy={rim.cy + 26} rx="30" ry="9" fill="rgba(30,10,2,.3)" />
        <ellipse cx={rim.cx - 16} cy={rim.cy + 8} rx="12" ry="7" fill="rgba(255,220,180,.12)" />
        </g>
        <path d={outline} fill="none" stroke="rgba(40,14,4,.35)" strokeWidth=".6" />

        {/* rim + inside */}
        <path d={rimTop} fill={`url(#rim${id})`} />
        <path d={rimTop} fill={`url(#tx${id})`} />
        <path d={inner} fill="#5a2814" />
        <path d={inner} fill={`url(#oil${id})`} transform={`translate(1.2 1.4) scale(.97)`} style={{ transformOrigin: `${rim.cx}px ${rim.cy}px` }} />
        {/* the flame reflected in the oil */}
        {lit && <ellipse cx={tip.x - 18} cy={rim.cy - 1.5} rx="5" ry="1.4" fill="#ffe2a0" opacity=".75" />}
        <path d={`M${rim.cx - 20} ${rim.cy - 4.5} C${rim.cx - 8} ${rim.cy - 9} ${rim.cx + 10} ${rim.cy - 9} ${rim.cx + 22} ${rim.cy - 6}`} stroke="rgba(255,236,200,.35)" strokeWidth=".8" fill="none" />

        {/* wick */}
        <path d={`M${tip.x - 22} ${tip.y + 3.2} C${tip.x - 14} ${tip.y + 1.5} ${tip.x - 8} ${tip.y + 0.6} ${flameBase.x} ${flameBase.y + 0.8}`} stroke="#efe2c4" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d={`M${tip.x - 22} ${tip.y + 3.2} C${tip.x - 14} ${tip.y + 1.5} ${tip.x - 8} ${tip.y + 0.6} ${flameBase.x} ${flameBase.y + 0.8}`} stroke="rgba(150,110,60,.5)" strokeWidth=".7" strokeDasharray="1 1.4" fill="none" />
        <circle cx={flameBase.x} cy={flameBase.y + 0.6} r="1.5" fill="#1b120c" />

        {lit && (
          <g className={live ? 'kb-anim' : undefined} style={{ transformOrigin: `${flameBase.x}px ${flameBase.y}px`, transformBox: 'view-box', animation: live ? 'kbFlicker 1.6s ease-in-out infinite' : undefined }}>
            <ellipse cx={flameBase.x} cy={flameBase.y - 14} rx="18" ry="22" fill={`url(#glow${id})`} className={live ? 'kb-anim' : undefined} style={{ animation: live ? 'kbGlow 2.3s ease-in-out infinite' : undefined }} />
            <path
              d={`M${flameBase.x} ${flameBase.y + 0.5} C${flameBase.x - 7} ${flameBase.y - 3} ${flameBase.x - 5.5} ${flameBase.y - 16} ${flameBase.x + 1.2} ${flameBase.y - 34} C${flameBase.x + 3.8} ${flameBase.y - 19} ${flameBase.x + 7} ${flameBase.y - 4} ${flameBase.x} ${flameBase.y + 0.5} Z`}
              fill={`url(#fl${id})`}
            />
            <path
              d={`M${flameBase.x} ${flameBase.y - 0.5} C${flameBase.x - 2.6} ${flameBase.y - 3} ${flameBase.x - 2.2} ${flameBase.y - 9} ${flameBase.x + 0.4} ${flameBase.y - 15} C${flameBase.x + 1.6} ${flameBase.y - 9} ${flameBase.x + 2.8} ${flameBase.y - 3} ${flameBase.x} ${flameBase.y - 0.5} Z`}
              fill={`url(#core${id})`}
            />
          </g>
        )}
        {/* warm light catching the spout and rim near the flame */}
        {lit && <ellipse cx={tip.x - 8} cy={tip.y + 2} rx="16" ry="7" fill="#ffb15a" opacity=".22" />}
      </svg>
    </div>
  );
}
