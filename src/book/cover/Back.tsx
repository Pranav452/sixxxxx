'use client';

import { memo, useId, useMemo, type CSSProperties } from 'react';

import type { PageProps, PageSide } from '@/book/types';
import { story } from '@/content/story';
import { tex } from '@/kit';

/*
 * The closed book's back cover — the same hardcover as the front (ivory bookcloth board, hinge groove by the spine,
 * an inset deep-red linen panel framed by a thin blush ribbon with a bow at each corner), mirrored: the spine is on
 * the RIGHT when the book lies face-down. Quiet on purpose: a tiny gold-foil heart pressed into the cloth and
 * story.book.backCover under it, low on the panel.
 */

const W = 640;
const H = 960;
const BLUSH = '#da9596';
const PANEL = '#5e1619';

type Pt = [number, number];
const r1 = (v: number) => Math.round(v * 10) / 10;

/** catmull-rom through points → cubic bezier path (without the leading M) */
function through(pts: Pt[]): string {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}

/** a wavy run of ribbon from a to b, calm near the bows (same hand as the front cover's) */
function run(a: Pt, b: Pt, amp: number, waves: number, phase: number): string {
  const n = Math.max(8, Math.round(waves * 8));
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const env = Math.sin(Math.PI * t) ** 0.6;
    const o = amp * env * (Math.sin(t * Math.PI * 2 * waves + phase) + 0.35 * Math.sin(t * Math.PI * 2 * waves * 2.3 + phase * 1.7));
    pts.push([a[0] + dx * t + nx * o, a[1] + dy * t + ny * o]);
  }
  return `M${r1(a[0])} ${r1(a[1])}${through(pts)}`;
}

/** a small bow tied at a corner: two pinched loops along `ang`, a knot */
function bow(cx: number, cy: number, ang: number, L = 36, Wd = 11): string {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const T = (x: number, y: number): string => `${r1(cx + x * c - y * s)} ${r1(cy + x * s + y * c)}`;
  const loop = (k: 1 | -1) =>
    `M${T(0, 0)}C${T(k * L * 0.35, -Wd * 1.1)} ${T(k * L * 1.02, -Wd * 1.05)} ${T(k * L, 0)}C${T(k * L * 0.98, Wd * 0.95)} ${T(k * L * 0.32, Wd * 0.9)} ${T(0, 0)}`;
  const knot = `M${T(-2.2, -2.4)}C${T(2.5, -3)} ${T(2.8, 2.2)} ${T(-1.6, 2.6)}`;
  return loop(1) + loop(-1) + knot;
}

function Ribbon({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) {
  const d = useMemo(() => {
    const g = 16;
    return [
      run([x0 + g, y0], [x1 - g, y0], 6, 2.5, 3.1),
      run([x1, y0 + g], [x1, y1 - g], 6.5, 4, 0.4),
      run([x1 - g, y1], [x0 + g, y1], 6, 2.5, 1.9),
      run([x0, y1 - g], [x0, y0 + g], 6.5, 4, 5.2),
      `M${x0 + g} ${y0}Q${x0 + 4} ${y0 - 2} ${x0} ${y0}Q${x0 - 2} ${y0 + 4} ${x0} ${y0 + g}`,
      `M${x1 - g} ${y0}Q${x1 - 4} ${y0 - 2} ${x1} ${y0}Q${x1 + 2} ${y0 + 4} ${x1} ${y0 + g}`,
      `M${x1 - g} ${y1}Q${x1 - 4} ${y1 + 2} ${x1} ${y1}Q${x1 + 2} ${y1 - 4} ${x1} ${y1 - g}`,
      `M${x0 + g} ${y1}Q${x0 + 4} ${y1 + 2} ${x0} ${y1}Q${x0 - 2} ${y1 - 4} ${x0} ${y1 - g}`,
      bow(x0, y0, -Math.PI / 4 - 0.1),
      bow(x1, y0, Math.PI / 4 + 0.12),
      bow(x1, y1, -Math.PI / 4 + 0.1),
      bow(x0, y1, Math.PI / 4 - 0.14),
    ].join('');
  }, [x0, y0, x1, y1]);
  return (
    <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
      <path d={d} fill="none" stroke="#2a0608" strokeOpacity={0.35} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" transform="translate(0.4 0.8)" />
      <path d={d} fill="none" stroke={BLUSH} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#fff3ef" strokeOpacity={0.22} strokeWidth={0.8} strokeLinecap="round" transform="translate(-0.3 -0.5)" />
    </svg>
  );
}

const BOARD_BG: CSSProperties = {
  backgroundColor: '#f4f1ea',
  backgroundImage: [
    // light falls from the upper left
    'linear-gradient(152deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.12) 35%, rgba(0,0,0,0) 60%, rgba(60,45,30,0.07) 100%)',
    `url(${tex('paper-cool')})`,
  ].join(', '),
  backgroundSize: '100% 100%, 420px 420px',
};

/** gold foil for the small line: a warm metallic gradient clipped to the letters */
const FOIL: CSSProperties = {
  backgroundImage: 'linear-gradient(176deg, #f6e6b4 0%, #d9b770 36%, #ae8a43 58%, #ecd08e 80%, #c09a54 100%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
};

const HEART = 'M17 28.6C15.7 27.3 2 19.5 2 10.2 2 5.3 5.6 2 9.6 2c3.2 0 5.6 1.8 7.4 4.4C18.8 3.8 21.2 2 24.4 2 28.4 2 32 5.3 32 10.2 32 19.5 18.3 27.3 17 28.6Z';

const Cover = memo(function Cover({ side }: { side: PageSide }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  // lying face-down, the book's spine is on the right of the back cover
  const spineRight = side !== 'right';
  const P = { x: spineRight ? 16 : 74, y: 44, w: 550, h: 878 };
  const R = { x0: P.x + 30, y0: P.y + 34, x1: P.x + P.w - 30, y1: P.y + P.h - 34 };
  const spineGrad = spineRight ? '270deg' : '90deg';
  return (
    <div className="absolute inset-0 overflow-hidden" style={BOARD_BG}>
      {/* the spine: the board rolls round it, then the hinge groove */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          [spineRight ? 'right' : 'left']: 0,
          top: 0,
          bottom: 0,
          width: 40,
          background: `linear-gradient(${spineGrad}, rgba(70,55,40,0.16) 0px, rgba(255,255,255,0.5) 5px, rgba(255,255,255,0.1) 11px, rgba(70,55,40,0.1) 15px, rgba(255,255,255,0.0) 19px, rgba(255,255,255,0) 26px, rgba(70,55,40,0.18) 28px, rgba(70,55,40,0.06) 30px, rgba(255,255,255,0.65) 31.5px, rgba(255,255,255,0) 35px)`,
        }}
      />

      {/* the inset red linen panel */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: P.x,
          top: P.y,
          width: P.w,
          height: P.h,
          backgroundColor: PANEL,
          backgroundImage: `linear-gradient(150deg, rgba(255,235,225,0.07) 0%, rgba(255,235,225,0) 45%, rgba(0,0,0,0.12) 100%), linear-gradient(rgba(94,22,25,0.62), rgba(94,22,25,0.62)), url(${tex('linen-red')})`,
          backgroundSize: '100% 100%, 100% 100%, 820px 820px',
          backgroundPosition: '0 0, 0 0, -260px -140px',
          backgroundBlendMode: 'normal, normal, luminosity',
          boxShadow:
            'inset 0 1.2px 2px rgba(20,0,2,0.55), inset 0 0 0 0.8px rgba(20,0,2,0.45), inset 0 -0.8px 0 rgba(255,220,210,0.08), 0 0.8px 0 rgba(255,255,255,0.9), 0 -0.6px 0 rgba(90,70,55,0.2)',
          zIndex: 1,
        }}
      />

      <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
        <Ribbon {...R} />
      </div>

      {/* a blind-debossed heart (no foil, just pressed cloth), the back of the photo heart on the front */}
      <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
        <g transform={`translate(${P.x + P.w / 2 - 110} 300) scale(${220 / 34} ${200 / 30})`} fill="none" strokeLinejoin="round">
          <path d={HEART} stroke="rgba(255,205,195,0.13)" strokeWidth={0.5} transform="translate(0 0.22)" />
          <path d={HEART} stroke="rgba(18,0,3,0.42)" strokeWidth={0.42} />
          <path d={HEART} stroke="rgba(18,0,3,0.16)" strokeWidth={1.1} transform="translate(0 -0.08)" />
        </g>
      </svg>

      {/* the tiny gold heart, pressed into the cloth, and the line under it */}
      <div style={{ position: 'absolute', left: P.x, width: P.w, top: 708, textAlign: 'center', zIndex: 3 }}>
        <svg width={30} height={27} viewBox="0 0 34 30" style={{ display: 'block', margin: '0 auto' }} aria-hidden>
          <defs>
            <linearGradient id={`h${id}`} x1="0" y1="0" x2="0.45" y2="1">
              <stop offset="0" stopColor="#f8e7b0" />
              <stop offset="0.42" stopColor="#d6b066" />
              <stop offset="0.68" stopColor="#a17733" />
              <stop offset="1" stopColor="#e6c57e" />
            </linearGradient>
          </defs>
          {/* debossed: the cloth is pressed down, a dark rim under the foil and a hair of light below it */}
          <path d={HEART} fill="rgba(255,200,190,0.16)" transform="translate(0 1.4)" />
          <path d={HEART} fill="rgba(20,0,4,0.6)" transform="translate(0.3 0.5)" />
          <path d={HEART} fill={`url(#h${id})`} />
          <clipPath id={`c${id}`}>
            <path d={HEART} />
          </clipPath>
          <image href={tex('grain')} x={0} y={0} width={34} height={30} opacity={0.22} clipPath={`url(#c${id})`} style={{ mixBlendMode: 'overlay' }} />
          <path d="M9.6 5.2c-2.6 0-4.6 2-4.6 4.8" fill="none" stroke="#fff8e2" strokeOpacity={0.7} strokeWidth={1.1} strokeLinecap="round" />
        </svg>
        <div
          className="font-display"
          style={{ marginTop: 14, fontSize: 19, fontStyle: 'italic', fontWeight: 500, letterSpacing: '0.04em', lineHeight: 1.3 }}
        >
          <span style={FOIL}>{story.book.backCover}</span>
        </div>
      </div>

      {/* worn edges and corners of the board */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 6,
          boxShadow: 'inset 0 0 0 1px rgba(90,70,50,0.10), inset 0 0 10px rgba(120,95,70,0.12)',
          background: `radial-gradient(60px 60px at ${spineRight ? '0%' : '100%'} 0%, rgba(120,95,70,0.10), rgba(120,95,70,0) 70%), radial-gradient(70px 70px at ${spineRight ? '0%' : '100%'} 100%, rgba(120,95,70,0.12), rgba(120,95,70,0) 70%)`,
        }}
      />
    </div>
  );
});

export default function CoverBack({ side }: PageProps) {
  return <Cover side={side} />;
}
