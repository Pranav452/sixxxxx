'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { KbKeyframes } from './shared/keyframes';
import { placeStyle } from './shared/place';
import { r2, rngFrom } from './shared/rng';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface TearOffCalendarProps extends ObjectPlacement {
  /** printed in the header (default 'DECEMBER') */
  month?: string;
  year?: string;
  /** small line above the big value (e.g. 'SATURDAY') */
  weekday?: string;
  /** the big number/word — pass live content, e.g. a counter: <>{days}</> */
  value: ReactNode;
  /** under the value (e.g. 'days together') */
  label?: string;
  /** tiny line at the bottom */
  sub?: string;
  /** width in design px (default 180; height = 1.3 × width) */
  width?: number;
  /** header colour */
  color?: string;
  /** colour of the big value */
  ink?: string;
  /** change this (e.g. to the value) to tear the old sheet off with a little flourish */
  tearKey?: string | number;
}

/** A desk tear-off calendar block: printed header, twin-wire binding, torn stubs, today's sheet with live text. */
export function TearOffCalendar({
  month = 'DECEMBER',
  year = '2026',
  weekday = 'SATURDAY',
  value,
  label = 'days together',
  sub,
  width: widthIn,
  color = '#8b1a1f',
  ink = '#1d1a1a',
  tearKey,
  ...place
}: TearOffCalendarProps) {
  const width = widthIn ?? place.w ?? 180;
  const W = width;
  const H = Math.round(W * 1.3);
  const headH = H * 0.25;
  // jagged stubs of torn-off sheets (cheap; the compiler memoises the component)
  const stub = (() => {
    const rnd = rngFrom(month + W);
    let d = `M0 0 H${W} V${r2(H * 0.012)}`;
    const n = 26;
    for (let k = n; k >= 0; k--) {
      const x = (k / n) * W;
      const y = H * (0.012 + rnd() * 0.026);
      d += ` L${r2(x)} ${r2(y)}`;
    }
    return d + ' Z';
  })();

  // tear animation: remember the sheet that was showing when tearKey changes
  const [torn, setTorn] = useState<{ key: number; node: ReactNode } | null>(null);
  const prev = useRef<{ key: string | number | undefined; node: ReactNode }>({ key: tearKey, node: value });
  useEffect(() => {
    if (tearKey !== undefined && prev.current.key !== undefined && tearKey !== prev.current.key) {
      setTorn({ key: Date.now(), node: prev.current.node });
      const id = setTimeout(() => setTorn(null), 950);
      prev.current = { key: tearKey, node: value };
      return () => clearTimeout(id);
    }
    prev.current = { key: tearKey, node: value };
  }, [tearKey, value]);

  const sheet = (content: ReactNode, extra: React.CSSProperties = {}) => (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: headH,
        bottom: H * 0.025,
        background: '#fbf8f1',
        overflow: 'hidden',
        ...extra,
      }}
    >
      <div style={texOverlay('fibre', 0.12, 200)} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.07, textAlign: 'center', fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: W * 0.06, letterSpacing: '0.3em', color }}>
        {weekday}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: H * 0.13,
          height: H * 0.36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-bodoni)',
          fontWeight: 700,
          fontSize: W * 0.42,
          lineHeight: 1,
          letterSpacing: '-0.03em',
          color: ink,
          fontVariantNumeric: 'lining-nums tabular-nums',
        }}
      >
        {content}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.52, textAlign: 'center', fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 600, fontSize: W * 0.1, color: '#3a3330' }}>
        {label}
      </div>
      {sub && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.63, textAlign: 'center', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: W * 0.045, letterSpacing: '0.18em', color: 'rgba(60,50,45,.7)', textTransform: 'uppercase' }}>
          {sub}
        </div>
      )}
    </div>
  );

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {torn && <KbKeyframes />}
      {/* the pad: a couple of sheets peeking below, slightly off-register */}
      <div style={{ position: 'absolute', left: W * 0.006, right: -W * 0.004, top: headH, bottom: 0, background: '#e9e3d6', boxShadow: OBJ_SHADOW.mid }} />
      <div style={{ position: 'absolute', left: 0, right: W * 0.002, top: headH, bottom: H * 0.012, background: '#f2ede2', boxShadow: '0 0.5px 0 rgba(0,0,0,.12)' }} />
      {sheet(value, { boxShadow: '0 0.6px 0 rgba(0,0,0,.1)' })}
      {/* lifted corner */}
      <div style={{ position: 'absolute', right: 0, bottom: H * 0.025, width: W * 0.16, height: W * 0.16, background: 'linear-gradient(135deg, transparent 49%, rgba(0,0,0,.13) 50%, rgba(0,0,0,0) 62%)' }} />
      <div
        style={{
          position: 'absolute',
          right: 0,
          bottom: H * 0.025,
          width: W * 0.1,
          height: W * 0.1,
          background: 'linear-gradient(315deg, transparent 49%, #fffdf8 50%, #ebe5d8 100%)',
          boxShadow: '-1px -1px 2px rgba(0,0,0,.08)',
        }}
      />
      {torn && (
        <div key={torn.key} style={{ position: 'absolute', inset: 0, animation: 'kbTear .9s cubic-bezier(.5,0,.75,0) forwards', transformOrigin: '10% 26%' }} className="kb-anim">
          {sheet(torn.node, { boxShadow: OBJ_SHADOW.thin })}
        </div>
      )}
      {/* header block */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: headH,
          background: `linear-gradient(180deg, ${color}, ${color})`,
          boxShadow: `${OBJ_SHADOW.mid}, inset 0 -${H * 0.006}px 0 rgba(0,0,0,.22), inset 0 ${H * 0.004}px 0 rgba(255,255,255,.14)`,
          overflow: 'hidden',
        }}
      >
        <div style={texOverlay('fibre', 0.14, 160)} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(170deg, rgba(255,255,255,.12), transparent 50%, rgba(0,0,0,.18))' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: headH * 0.36, textAlign: 'center', color: '#fbf3e4', fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: W * 0.088, letterSpacing: '0.24em' }}>
          {month}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: headH * 0.72, textAlign: 'center', color: 'rgba(251,243,228,.75)', fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: W * 0.05, letterSpacing: '0.3em' }}>
          {year}
        </div>
      </div>
      {/* torn stubs of the sheets already gone */}
      <svg width={W} height={H * 0.05} viewBox={`0 0 ${W} ${H * 0.05}`} style={{ position: 'absolute', left: 0, top: headH - 0.5 }}>
        <path d={stub} fill="rgba(0,0,0,.14)" transform="translate(0.4 1)" />
        <path d={stub} fill="#f6f1e6" />
      </svg>
      {/* twin-wire binding */}
      <svg width={W} height={H * 0.08} viewBox={`0 0 ${W} ${H * 0.08}`} style={{ position: 'absolute', left: 0, top: -H * 0.035, overflow: 'visible' }}>
        <defs>
          <linearGradient id={`wire${W}`} x1="0" x2="1">
            <stop offset="0" stopColor="#8c8b87" />
            <stop offset=".5" stopColor="#f4f3ef" />
            <stop offset="1" stopColor="#8c8b87" />
          </linearGradient>
        </defs>
        {Array.from({ length: 11 }, (_, k) => {
          const x = W * 0.12 + (k * W * 0.76) / 10;
          const y = H * 0.065;
          return (
            <g key={k}>
              <ellipse cx={x} cy={y} rx={W * 0.014} ry={W * 0.011} fill="#2b1414" />
              <path d={`M${r2(x - W * 0.011)} ${r2(y)} C${r2(x - W * 0.011)} ${r2(y - H * 0.06)} ${r2(x + W * 0.011)} ${r2(y - H * 0.06)} ${r2(x + W * 0.011)} ${r2(y)}`} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth={W * 0.011} transform="translate(0.6 1.2)" />
              <path d={`M${r2(x - W * 0.011)} ${r2(y)} C${r2(x - W * 0.011)} ${r2(y - H * 0.06)} ${r2(x + W * 0.011)} ${r2(y - H * 0.06)} ${r2(x + W * 0.011)} ${r2(y)}`} fill="none" stroke={`url(#wire${W})`} strokeWidth={W * 0.009} strokeLinecap="round" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
