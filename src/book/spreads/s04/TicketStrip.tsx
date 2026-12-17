'use client';

import { useMemo } from 'react';

import { faceBackground, ShadowPath, type PaperKind } from '@/kit';

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/**
 * A strip of connected raffle tickets ("5 days" — one ticket per day), die-cut notches at every perforation,
 * real see-through perforation holes, printed double border, typewriter print. The last ticket is torn off
 * along its perforation (ragged bottom) when `tornLast` is set.
 */
export function TicketStrip({
  x,
  y,
  w = 150,
  h = 74,
  count = 5,
  rotate = 0,
  kind = 'red',
  ink = '#f7efe6',
  kicker = 'ADMIT TWO',
  label = (i: number) => `DAY ${i + 1}`,
  foot = (i: number) => `JULY 2026 · Nº 0${(612 + i).toString()}`,
  z,
}: {
  x: number;
  y: number;
  w?: number;
  /** height of one ticket */
  h?: number;
  count?: number;
  rotate?: number;
  kind?: PaperKind;
  ink?: string;
  kicker?: string;
  label?: (i: number) => string;
  foot?: (i: number) => string;
  z?: number;
}) {
  const H = h * count;
  const nr = 5.5;
  const outline = useMemo(() => {
    // notches bite in from both sides at every perforation
    let d = `M3 0H${w - 3}Q${w} 0 ${w} 3`;
    for (let i = 1; i < count; i++) d += `V${n1(i * h - nr)}A${nr} ${nr} 0 0 0 ${w} ${n1(i * h + nr)}`;
    d += `V${H - 3}Q${w} ${H} ${w - 3} ${H}H3Q0 ${H} 0 ${H - 3}`;
    for (let i = count - 1; i >= 1; i--) d += `V${n1(i * h + nr)}A${nr} ${nr} 0 0 0 0 ${n1(i * h - nr)}`;
    return `${d}V3Q0 0 3 0Z`;
  }, [w, h, H, count]);
  const holes = useMemo(() => {
    let d = '';
    for (let i = 1; i < count; i++)
      for (let xx = nr + 7; xx < w - nr - 5; xx += 6.4) {
        const r = 1.2;
        d += `M${n1(xx - r)} ${n1(i * h)}a${r} ${r} 0 1 0 ${n1(r * 2)} 0a${r} ${r} 0 1 0 ${n1(-r * 2)} 0Z`;
      }
    return d;
  }, [w, h, count]);
  const bg = faceBackground({ kind, w, h: H, seed: 'tickets' });
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: H, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z }}>
      <ShadowPath d={outline} w={w} h={H} level={1} rotate={rotate} />
      <div style={{ position: 'absolute', inset: 0, ...bg, clipPath: `path(evenodd, '${outline}${holes}')` }}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(255,255,255,.12), rgba(255,255,255,0) 45%, rgba(0,0,0,.08))' }} />
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="font-type" style={{ position: 'absolute', left: 0, top: i * h, width: w, height: h, color: ink }}>
            <div
              style={{
                position: 'absolute',
                left: 8,
                right: 8,
                top: 7,
                bottom: 7,
                border: `1.2px solid ${ink}`,
                outline: `0.6px solid ${ink}`,
                outlineOffset: 2.2,
                opacity: 0.5,
                borderRadius: 2,
              }}
            />
            <div style={{ position: 'absolute', left: 0, right: 0, top: h * 0.17, textAlign: 'center', fontSize: h * 0.13, letterSpacing: '0.24em', opacity: 0.82 }}>
              {kicker}
            </div>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: h * 0.3,
                textAlign: 'center',
                fontSize: h * 0.36,
                lineHeight: 1,
                letterSpacing: '0.12em',
                fontFamily: 'var(--font-news)',
                fontWeight: 700,
                opacity: 0.94,
              }}
            >
              {label(i)}
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: h * 0.7, textAlign: 'center', fontSize: h * 0.105, letterSpacing: '0.16em', opacity: 0.75 }}>
              {foot(i)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
