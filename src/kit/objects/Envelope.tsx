'use client';

import { useId } from 'react';

import { WaxSeal, type WaxColor, type WaxMotif } from './WaxSeal';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW, SvgSoftShadow } from './shared/shadow';
import { TEX } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface EnvelopeProps extends ObjectPlacement {
  /** width in design px (default 200; height = 0.7 × width) */
  width?: number;
  /** 'back' = flap + wax seal (default), 'front' = address side with a stamp */
  side?: 'back' | 'front';
  /** 'airmail' = ivory with the red/blue striped border (+ a PAR AVION label on the front) */
  paper?: 'cream' | 'ivory' | 'kraft' | 'blush' | 'red' | 'airmail';
  /** wax seal on the flap tip (back only); false = no seal */
  seal?: WaxMotif | false;
  sealColor?: WaxColor | (string & {});
  /** small handwritten line (back: on the flap; front: the address) */
  note?: string;
  /** front: big handwritten name */
  to?: string;
  ink?: string;
}

const PAPER = {
  cream: { base: '#efe5d3', flap: '#f3ead9', edge: 'rgba(120,96,64,.35)' },
  ivory: { base: '#f6f1e6', flap: '#f9f5ec', edge: 'rgba(120,104,80,.3)' },
  kraft: { base: '#c7a678', flap: '#cdae82', edge: 'rgba(90,62,30,.4)' },
  blush: { base: '#ecd6cb', flap: '#f0ddd3', edge: 'rgba(120,80,70,.35)' },
  red: { base: '#7e1a20', flap: '#871e25', edge: 'rgba(40,6,8,.5)' },
  airmail: { base: '#f5f1e7', flap: '#f8f4eb', edge: 'rgba(110,100,84,.32)' },
} as const;

/** A small sealed envelope: crisp folds, flap shadow, paper fibres, a glossy wax seal. */
export function Envelope({
  width: widthIn,
  side = 'back',
  paper = 'cream',
  seal = 'heart',
  sealColor = 'wine',
  note,
  to = 'Mimus',
  ink = '#2b2a4a',
  ...place
}: EnvelopeProps) {
  const width = widthIn ?? place.w ?? 200;
  const W = width;
  const H = Math.round(W * 0.7);
  const id = useId().replace(/:/g, '');
  const p = PAPER[paper];
  const tipY = H * 0.6;
  const flap = `M0 0 L${W} 0 L${W * 0.5 + W * 0.035} ${tipY - H * 0.03} Q${W * 0.5} ${tipY + H * 0.012} ${W * 0.5 - W * 0.035} ${tipY - H * 0.03} Z`;
  const bottom = `M0 ${H} L${W * 0.5} ${H * 0.47} L${W} ${H} Z`;
  const dark = paper === 'red';
  const sealSize = W * 0.2;

  return (
    <div style={placeStyle(place, W, H, { borderRadius: 2, boxShadow: OBJ_SHADOW.thin })} aria-hidden>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', borderRadius: 2, overflow: 'hidden' }}>
        <defs>
          <pattern id={`f${id}`} width="160" height="160" patternUnits="userSpaceOnUse">
            <image href={TEX.fibre} width="160" height="160" opacity={dark ? 0.12 : 0.2} />
          </pattern>
          <pattern id={`s${id}`} width="120" height="120" patternUnits="userSpaceOnUse">
            <image href={TEX.speckle} width="120" height="120" opacity=".1" />
          </pattern>
          <radialGradient id={`v${id}`} cx="50%" cy="45%" r="75%">
            <stop offset=".55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#5a3a1a" stopOpacity={dark ? 0.25 : 0.14} />
          </radialGradient>
          <pattern id={`am${id}`} width={W * 0.06} height={W * 0.06} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width={W * 0.06} height={W * 0.06} fill="#f8f4eb" />
            <rect width={W * 0.017} height={W * 0.06} fill="#c4302c" />
            <rect x={W * 0.03} width={W * 0.017} height={W * 0.06} fill="#26408c" />
          </pattern>
          <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".18" />
            <stop offset=".6" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={p.base} />
        <rect width={W} height={H} fill={`url(#f${id})`} />
        <rect width={W} height={H} fill={`url(#s${id})`} />
        {paper === 'airmail' && (
          <>
            <path d={`M0 0 H${W} V${H} H0 Z M${W * 0.04} ${W * 0.04} V${H - W * 0.04} H${W - W * 0.04} V${W * 0.04} Z`} fill={`url(#am${id})`} fillRule="evenodd" />
            <rect width={W} height={H} fill={`url(#f${id})`} opacity=".6" />
          </>
        )}

        {side === 'back' ? (
          <>
            {/* side-flap seams */}
            <path d={`M0 ${H} L${W * 0.47} ${H * 0.5}`} stroke={p.edge} strokeWidth=".5" opacity=".6" />
            <path d={`M${W} ${H} L${W * 0.53} ${H * 0.5}`} stroke={p.edge} strokeWidth=".5" opacity=".6" />
            {/* bottom flap, its edges throw a hairline shadow */}
            <path d={`M0 ${H} L${W * 0.5} ${H * 0.47} L${W} ${H}`} fill="none" stroke="rgba(40,25,10,.16)" strokeWidth="1.6" transform="translate(0 1)" />
            <path d={bottom} fill={p.base} />
            <path d={bottom} fill={`url(#f${id})`} />
            <path d={`M0 ${H} L${W * 0.5} ${H * 0.47} L${W} ${H}`} fill="none" stroke="rgba(255,255,255,.45)" strokeWidth=".6" />
            {/* top flap + its soft shadow */}
            <SvgSoftShadow d={flap} dx={0.6} dy={1.8} blur={3.2} opacity={0.2} steps={6} />
            <path d={flap} fill={p.flap} />
            <path d={flap} fill={`url(#f${id})`} />
            <path d={flap} fill={`url(#l${id})`} />
            <path d={flap} fill="none" stroke="rgba(255,255,255,.5)" strokeWidth=".7" />
            <path d={flap} fill="none" stroke={p.edge} strokeWidth=".35" />
          </>
        ) : (
          <>
            {/* stamp */}
            <g transform={`translate(${W * 0.78} ${H * 0.08})`}>
              <rect width={W * 0.16} height={W * 0.19} fill="#fbf7ef" />
              <rect x={W * 0.012} y={W * 0.012} width={W * 0.136} height={W * 0.166} fill="#8b1a1f" />
              <path d={`M${W * 0.08} ${W * 0.13} c-${W * 0.04} -${W * 0.025} -${W * 0.04} -${W * 0.06} -${W * 0.015} -${W * 0.06} c${W * 0.01} 0 ${W * 0.015} ${W * 0.01} ${W * 0.015} ${W * 0.015} c0 -${W * 0.005} ${W * 0.005} -${W * 0.015} ${W * 0.015} -${W * 0.015} c${W * 0.025} 0 ${W * 0.025} ${W * 0.035} -${W * 0.015} ${W * 0.06} z`} fill="#f3dfc1" />
              <text x={W * 0.02} y={W * 0.045} fill="#f3dfc1" style={{ fontFamily: 'var(--font-news)', fontSize: W * 0.03, fontWeight: 700 }}>
                6
              </text>
              {Array.from({ length: 9 }, (_, k) => (
                <circle key={`t${k}`} cx={(k * W * 0.16) / 8} cy={0} r={W * 0.006} fill={p.base} />
              ))}
              {Array.from({ length: 9 }, (_, k) => (
                <circle key={`b${k}`} cx={(k * W * 0.16) / 8} cy={W * 0.19} r={W * 0.006} fill={p.base} />
              ))}
              {Array.from({ length: 10 }, (_, k) => (
                <circle key={`l${k}`} cx={0} cy={(k * W * 0.19) / 9} r={W * 0.006} fill={p.base} />
              ))}
              {Array.from({ length: 10 }, (_, k) => (
                <circle key={`r${k}`} cx={W * 0.16} cy={(k * W * 0.19) / 9} r={W * 0.006} fill={p.base} />
              ))}
            </g>
            {/* postmark */}
            <g transform={`translate(${W * 0.7} ${H * 0.2})`} opacity=".55" fill="none" stroke="#2a2a3a">
              <circle r={W * 0.075} strokeWidth=".8" />
              <circle r={W * 0.055} strokeWidth=".5" />
              {[-1, 0, 1].map((k) => (
                <path key={k} d={`M${W * 0.08} ${k * W * 0.022} q${W * 0.04} -${W * 0.012} ${W * 0.08} 0 t${W * 0.08} 0`} strokeWidth=".7" />
              ))}
            </g>
            <text x={W * 0.7} y={H * 0.2 + W * 0.012} textAnchor="middle" fill="rgba(42,42,58,.6)" style={{ fontFamily: 'var(--font-type)', fontSize: W * 0.03 }}>
              12·XII
            </text>
            {paper === 'airmail' && (
              <g transform={`translate(${W * 0.08} ${H * 0.12})`}>
                <rect width={W * 0.26} height={H * 0.17} rx={W * 0.008} fill="#26408c" />
                <text x={W * 0.13} y={H * 0.075} textAnchor="middle" fill="#f8f4eb" style={{ fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: W * 0.032, letterSpacing: '0.12em' }}>
                  PAR AVION
                </text>
                <text x={W * 0.13} y={H * 0.135} textAnchor="middle" fill="#f8f4eb" style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: W * 0.024, letterSpacing: '0.1em' }}>
                  BY AIR MAIL
                </text>
              </g>
            )}
            <text x={W * 0.2} y={H * 0.6} fill={ink} style={{ fontFamily: 'var(--font-script)', fontSize: W * 0.15 }}>
              {to}
            </text>
            {note && (
              <text x={W * 0.24} y={H * 0.78} fill={ink} style={{ fontFamily: 'var(--font-hand)', fontSize: W * 0.04 }}>
                {note}
              </text>
            )}
            <path d={`M${W * 0.2} ${H * 0.82} H${W * 0.85}`} stroke="rgba(60,50,40,.18)" strokeWidth=".5" />
          </>
        )}
        <rect width={W} height={H} fill={`url(#v${id})`} />
        <rect x=".25" y=".25" width={W - 0.5} height={H - 0.5} fill="none" stroke={p.edge} strokeWidth=".5" />
      </svg>

      {side === 'back' && note && (
        <div
          style={{
            position: 'absolute',
            left: W * 0.18,
            right: W * 0.18,
            top: H * 0.12,
            textAlign: 'center',
            fontFamily: 'var(--font-hand)',
            fontSize: Math.max(7, W * 0.042),
            lineHeight: 1.5,
            color: ink,
            opacity: 0.85,
            transform: 'rotate(-1.5deg)',
          }}
        >
          {note}
        </div>
      )}
      {side === 'back' && seal !== false && (
        <WaxSeal size={sealSize} motif={seal} color={sealColor} x={W * 0.5 - sealSize / 2} y={tipY - sealSize * 0.56} seed={`env-${seal}`} />
      )}
    </div>
  );
}
