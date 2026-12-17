'use client';

import { useId } from 'react';

import { KbKeyframes } from './shared/keyframes';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import { TEX } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface CassetteProps extends ObjectPlacement {
  /** handwritten on the label (e.g. 'mimus mix') */
  title?: string;
  /** small printed line in the coloured band (default 'C-60') */
  brand?: string;
  side?: 'A' | 'B';
  /** width in design px (default 260; height = width / 1.57) */
  width?: number;
  shell?: 'black' | 'white' | 'smoke';
  /** label band colour (default cherry) */
  band?: string;
  /** ink colour of the handwriting */
  ink?: string;
  /** turn the reels (pass the page's `active`) */
  spin?: boolean;
  /** how much tape is on the left reel, 0–1 (default 0.7) */
  progress?: number;
}

const SHELL = {
  black: { top: '#2b2a29', mid: '#1b1a19', bot: '#121110', edge: 'rgba(255,255,255,.2)', hub: '#efebe3', print: 'rgba(255,255,255,.35)' },
  white: { top: '#f4f2ee', mid: '#e7e4de', bot: '#d3cfc7', edge: 'rgba(255,255,255,.9)', hub: '#f8f6f2', print: 'rgba(0,0,0,.3)' },
  smoke: { top: '#5c5a58', mid: '#43413f', bot: '#2e2c2b', edge: 'rgba(255,255,255,.25)', hub: '#e9e5dc', print: 'rgba(255,255,255,.35)' },
} as const;

/** A compact cassette (C-60) with a handwritten label, smoky window and real-looking reels. */
export function Cassette({
  title = 'mimus mix',
  brand = 'C-60',
  side = 'A',
  width: widthIn,
  shell = 'black',
  band = '#8b1a1f',
  ink = '#1f2d5c',
  spin = false,
  progress = 0.7,
  ...place
}: CassetteProps) {
  const width = widthIn ?? place.w ?? 260;
  const W = width;
  const H = W / 1.5686;
  const id = useId().replace(/:/g, '');
  const s = SHELL[shell];
  const left = 11 + 13 * progress;
  const right = 11 + 13 * (1 - progress);
  const spinStyle = (dur: number) =>
    spin ? { animation: `kbSpinRev ${dur}s linear infinite`, transformBox: 'fill-box' as const, transformOrigin: 'center' } : undefined;

  return (
    <div style={placeStyle(place, W, H, { borderRadius: (W * 5) / 200, boxShadow: OBJ_SHADOW.mid })} aria-hidden>
      {spin && <KbKeyframes />}
      <svg viewBox="0 0 200 127.5" width={W} height={H} style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id={`sh${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={s.top} />
            <stop offset=".5" stopColor={s.mid} />
            <stop offset="1" stopColor={s.bot} />
          </linearGradient>
          <linearGradient id={`gl${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".16" />
            <stop offset=".35" stopColor="#fff" stopOpacity="0" />
            <stop offset=".75" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".18" />
          </linearGradient>
          <pattern id={`gr${id}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <image href={TEX.grain} width="40" height="40" opacity=".22" />
          </pattern>
          <pattern id={`fb${id}`} width="90" height="90" patternUnits="userSpaceOnUse">
            <image href={TEX.fibre} width="90" height="90" opacity=".16" />
          </pattern>
          <linearGradient id={`lab${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f1e9d6" />
            <stop offset="1" stopColor="#e6dbc3" />
          </linearGradient>
          <linearGradient id={`win${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a4846" stopOpacity=".55" />
            <stop offset=".5" stopColor="#2a2928" stopOpacity=".42" />
            <stop offset="1" stopColor="#1b1a19" stopOpacity=".55" />
          </linearGradient>
          <radialGradient id={`hub${id}`} cx="45%" cy="40%" r="60%">
            <stop offset="0" stopColor="#fff" />
            <stop offset=".7" stopColor={s.hub} />
            <stop offset="1" stopColor="#bdb6aa" />
          </radialGradient>
          <radialGradient id={`tp${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#3b2418" />
            <stop offset=".93" stopColor="#4a2e1e" />
            <stop offset="1" stopColor="#24150d" />
          </radialGradient>
          <radialGradient id={`scr${id}`} cx="40%" cy="35%" r="65%">
            <stop offset="0" stopColor="#f2f0ea" />
            <stop offset=".55" stopColor="#a9a59c" />
            <stop offset="1" stopColor="#56534d" />
          </radialGradient>
          <clipPath id={`wc${id}`}>
            <rect x="58" y="51" width="84" height="22" rx="4" />
          </clipPath>
        </defs>

        {/* shell */}
        <rect x="0" y="0" width="200" height="127.5" rx="5" fill={`url(#sh${id})`} />
        <rect x="0" y="0" width="200" height="127.5" rx="5" fill={`url(#gr${id})`} />
        <rect x="0" y="0" width="200" height="127.5" rx="5" fill={`url(#gl${id})`} />
        <rect x=".4" y=".4" width="199.2" height="126.7" rx="4.7" fill="none" stroke={s.edge} strokeWidth=".7" />
        {/* moulded recess around the label */}
        <rect x="11" y="4.5" width="178" height="86" rx="3.5" fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="1" />
        <rect x="11.5" y="5.4" width="177" height="85" rx="3.2" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth=".6" />

        {/* tape packs + hubs, seen through the window */}
        <g clipPath={`url(#wc${id})`}>
          <rect x="58" y="51" width="84" height="22" fill="#0d0c0b" />
          <circle cx="71" cy="62" r={left} fill={`url(#tp${id})`} />
          <circle cx="129" cy="62" r={right} fill={`url(#tp${id})`} />
          {/* tape path between the reels */}
          <path d={`M ${71 - left * 0.2} ${62 + left} L 100 72.6 L ${129 + right * 0.2} ${62 + right}`} stroke="#2e1c12" strokeWidth=".9" fill="none" />
          {[71, 129].map((cx, k) => (
            <g key={cx} style={spinStyle(k ? 2.2 : 3.1)} className={spin ? 'kb-anim' : undefined}>
              <circle cx={cx} cy="62" r="8.3" fill={`url(#hub${id})`} />
              <circle cx={cx} cy="62" r="8.3" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth=".5" />
              <circle cx={cx} cy="62" r="5.2" fill="#121110" />
              {Array.from({ length: 6 }, (_, i) => {
                const a = (i * Math.PI) / 3;
                return (
                  <rect
                    key={i}
                    x={cx - 0.8}
                    y={62 - 5.3}
                    width="1.6"
                    height="2.4"
                    fill={`url(#hub${id})`}
                    transform={`rotate(${(a * 180) / Math.PI} ${cx} 62)`}
                  />
                );
              })}
            </g>
          ))}
        </g>

        {/* label */}
        <path
          d="M14 7.5 H186 a2.5 2.5 0 0 1 2.5 2.5 V86 H11.5 V10 a2.5 2.5 0 0 1 2.5 -2.5 Z M60 49 a5 5 0 0 0 -5 5 v16 a5 5 0 0 0 5 5 h80 a5 5 0 0 0 5 -5 v-16 a5 5 0 0 0 -5 -5 Z"
          fill={`url(#lab${id})`}
          fillRule="evenodd"
        />
        <path
          d="M14 7.5 H186 a2.5 2.5 0 0 1 2.5 2.5 V86 H11.5 V10 a2.5 2.5 0 0 1 2.5 -2.5 Z M60 49 a5 5 0 0 0 -5 5 v16 a5 5 0 0 0 5 5 h80 a5 5 0 0 0 5 -5 v-16 a5 5 0 0 0 -5 -5 Z"
          fill={`url(#fb${id})`}
          fillRule="evenodd"
        />
        {/* coloured band */}
        <path d="M14 7.5 H186 a2.5 2.5 0 0 1 2.5 2.5 V27 H11.5 V10 a2.5 2.5 0 0 1 2.5 -2.5 Z" fill={band} />
        <path d="M14 7.5 H186 a2.5 2.5 0 0 1 2.5 2.5 V27 H11.5 V10 a2.5 2.5 0 0 1 2.5 -2.5 Z" fill={`url(#fb${id})`} />
        <rect x="11.5" y="27" width="177" height=".9" fill="rgba(0,0,0,.18)" />
        <text x="20" y="21" fill="#f6eedd" style={{ fontFamily: 'var(--font-type)', fontSize: 9.5, letterSpacing: '0.04em' }}>
          {brand}
        </text>
        <text x="182" y="15.5" textAnchor="end" fill="rgba(246,238,221,.8)" style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 4.2, letterSpacing: '0.2em' }}>
          NORMAL BIAS
        </text>
        <rect x="150" y="18" width="32" height="6.5" rx="1.2" fill="none" stroke="rgba(246,238,221,.75)" strokeWidth=".6" />
        <text x="166" y="23" textAnchor="middle" fill="rgba(246,238,221,.9)" style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 600, fontSize: 5.4 }}>
          for you
        </text>
        {/* writing line + handwriting */}
        <line x1="34" y1="44.5" x2="182" y2="44.5" stroke="rgba(60,50,40,.25)" strokeWidth=".45" />
        <text x="22" y="44" fill="#2a2420" style={{ fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: 11 }}>
          {side}
        </text>
        <text x="108" y="42.5" textAnchor="middle" fill={ink} style={{ fontFamily: 'var(--font-marker)', fontSize: title.length > 16 ? 13 : 16 }} transform="rotate(-1.2 108 40)">
          {title}
        </text>
        {/* bottom stripes */}
        <rect x="11.5" y="78" width="177" height="1.4" fill={band} opacity=".85" />
        <rect x="11.5" y="81" width="177" height=".7" fill={band} opacity=".6" />
        <text x="22" y="72" fill="rgba(40,34,28,.55)" style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 4, letterSpacing: '0.16em' }}>
          SIDE {side}
        </text>
        <text x="178" y="72" textAnchor="end" fill="rgba(40,34,28,.55)" style={{ fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 4, letterSpacing: '0.16em' }}>
          30 MIN
        </text>
        {/* label edge shading */}
        <path d="M14 7.5 H186 a2.5 2.5 0 0 1 2.5 2.5 V86 H11.5 V10 a2.5 2.5 0 0 1 2.5 -2.5 Z" fill="none" stroke="rgba(80,60,40,.25)" strokeWidth=".5" />

        {/* window: smoked plastic + scale + glint */}
        <rect x="58" y="51" width="84" height="22" rx="4" fill={`url(#win${id})`} />
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={84 + i * 4} y1="52.5" x2={84 + i * 4} y2={i % 4 === 0 ? 55.5 : 54.2} stroke={s.print} strokeWidth=".35" />
        ))}
        <rect x="58" y="51" width="84" height="22" rx="4" fill="none" stroke="rgba(0,0,0,.6)" strokeWidth=".8" />
        <path d="M61 53.5 H139" stroke="rgba(255,255,255,.28)" strokeWidth=".7" strokeLinecap="round" />
        <path d="M66 70.5 L80 53" stroke="rgba(255,255,255,.09)" strokeWidth="5" />

        {/* head area trapezoid */}
        <path d="M38 127.5 L50 95.5 H150 L162 127.5 Z" fill="rgba(0,0,0,.22)" />
        <path d="M50 95.5 H150" stroke="rgba(255,255,255,.12)" strokeWidth=".7" />
        <path d="M38 127.5 L50 95.5" stroke="rgba(255,255,255,.09)" strokeWidth=".7" />
        <path d="M150 95.5 L162 127.5" stroke="rgba(0,0,0,.4)" strokeWidth=".7" />
        {[64, 136].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="113" r="3.6" fill="#050505" />
            <circle cx={cx} cy="113" r="3.6" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth=".5" />
          </g>
        ))}
        <rect x="84" y="114" width="5" height="5" rx=".8" fill="#050505" />
        <rect x="111" y="114" width="5" height="5" rx=".8" fill="#050505" />
        <rect x="92" y="119.5" width="16" height="8" rx="1" fill="#050505" />
        <circle cx="100" cy="104" r="3" fill={`url(#scr${id})`} />
        <path d="M98 104 H102 M100 102 V106" stroke="rgba(30,28,25,.7)" strokeWidth=".8" />

        {/* corner screws */}
        {[
          [6.5, 6.5],
          [193.5, 6.5],
          [6.5, 121],
          [193.5, 121],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x + 0.3} cy={y + 0.6} r="3.1" fill="rgba(0,0,0,.6)" />
            <circle cx={x} cy={y} r="3" fill={`url(#scr${id})`} />
            <path d={`M${x - 1.9} ${y} H${x + 1.9} M${x} ${y - 1.9} V${y + 1.9}`} stroke="rgba(30,28,25,.75)" strokeWidth=".75" transform={`rotate(${20 + i * 27} ${x} ${y})`} />
          </g>
        ))}
        {/* write-protect tabs */}
        <rect x="16" y="93" width="9" height="3.6" rx=".8" fill="rgba(0,0,0,.45)" />
        <rect x="175" y="93" width="9" height="3.6" rx=".8" fill="rgba(0,0,0,.45)" />
      </svg>
    </div>
  );
}
