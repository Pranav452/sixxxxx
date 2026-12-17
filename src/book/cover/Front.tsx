'use client';

import { useMemo, type CSSProperties } from 'react';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import { Photo, tex } from '@/kit';

/*
 * The closed book's front cover (pin: the last frame, .ref/spread-12.png): an ivory bookcloth hardcover with a
 * hinge groove by the spine, an inset deep-red linen panel, a thin blush ribbon drawn round it with a bow at each
 * corner, "the story of us" in a blush copperplate, and a heart cut from a mosaic of our photos — printed on the
 * cloth, so the weave shows through.
 */

const W = 640;
const H = 960;
/** the red panel */
const P = { x: 74, y: 44, w: 550, h: 878 };
/** ribbon rectangle (inset into the panel) */
const R = { x0: P.x + 22, y0: P.y + 74, x1: P.x + P.w - 22, y1: P.y + P.h - 78 };
const BLUSH = '#da9596';
const PANEL = '#5e1619';

const ph = (id: string): PhotoMeta => photo(id) ?? photos[0];

/* ───────────── ribbon ───────────── */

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

/** tiny deterministic PRNG (mulberry32) so the hand-drawn ribbon is identical on server and client */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A run of ribbon from a to b, drawn the way the pin's is: loose, uneven waves (two incommensurate sines with
 * random phases plus a slow drift), calming down into the bow knots at both ends.
 */
function run(a: Pt, b: Pt, amp: number, waves: number, seed: number): string {
  const rnd = prng(seed);
  const p1 = rnd() * Math.PI * 2;
  const p2 = rnd() * Math.PI * 2;
  const p3 = rnd() * Math.PI * 2;
  const n = Math.max(10, Math.round(waves * 9));
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const env = Math.min(1, Math.sin(Math.PI * t) * 2.2) ** 0.8;
    const o =
      amp *
      env *
      (0.78 * Math.sin(t * Math.PI * 2 * waves + p1) +
        0.34 * Math.sin(t * Math.PI * 2 * waves * 1.73 + p2) +
        0.3 * Math.sin(t * Math.PI * 2 * 0.6 + p3));
    pts.push([a[0] + dx * t + nx * o, a[1] + dy * t + ny * o]);
  }
  return `M${r1(a[0])} ${r1(a[1])}${through(pts)}`;
}

/**
 * A bow tied at a corner: two long petal-shaped loops pinched at the knot (axis `ang`, one a little bigger than
 * the other), a tiny wrapped knot, and two short curling tails tucked toward the inside of the frame.
 */
function bow(cx: number, cy: number, ang: number, inward: number, L = 35, Wd = 10, tilt = 0.18): string {
  const T = (x: number, y: number, a = ang): string => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return `${r1(cx + x * c - y * s)} ${r1(cy + x * s + y * c)}`;
  };
  // each loop leaves the knot slightly off-axis (bows never sit dead straight)
  const loop = (k: 1 | -1, l: number, wd: number, tw: number) => {
    const a = ang + tw;
    return `M${T(0, 0, a)}C${T(k * l * 0.28, -wd * 1.35, a)} ${T(k * l * 1.05, -wd * 1.25, a)} ${T(k * l, 0, a)}C${T(k * l * 0.95, wd * 0.85, a)} ${T(k * l * 0.3, wd * 0.75, a)} ${T(0, 0, a)}`;
  };
  // tails: short ribbon ends falling from the knot toward the inside, curling at the tips
  const tail = (spread: number, l: number) => {
    const a = inward + spread;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const P = (u: number, v: number) => `${r1(cx + u * c - v * s)} ${r1(cy + u * s + v * c)}`;
    return `M${P(1.5, 0)}C${P(l * 0.4, 3.2 * Math.sign(spread))} ${P(l * 0.7, -2.6 * Math.sign(spread))} ${P(l, 1.8 * Math.sign(spread))}`;
  };
  const knot = `M${T(-2.6, -2.2)}C${T(1.6, -3.4)} ${T(3.2, 1.6)} ${T(-0.6, 2.8)}`;
  return loop(1, L, Wd, -tilt) + loop(-1, L * 0.88, Wd * 0.92, tilt * 0.7) + tail(0.42, 21) + tail(-0.38, 17) + knot;
}

function Ribbon() {
  const d = useMemo(() => {
    const { x0, y0, x1, y1 } = R;
    const g = 2; // runs end right at the knots
    const q = Math.PI / 4;
    return [
      run([x0 + g, y0], [x1 - g, y0], 9.5, 3.4, 11),
      run([x1, y0 + g], [x1, y1 - g], 10, 5.6, 23),
      run([x1 - g, y1], [x0 + g, y1], 9.5, 3.4, 37),
      run([x0, y1 - g], [x0, y0 + g], 10, 5.6, 41),
      // bows: loops across the corner (perpendicular to its bisector), tails toward the inside
      bow(x0, y0, -q - 0.08, q),
      bow(x1, y0, q + 0.1, 3 * q),
      bow(x1, y1, -q + 0.12, -3 * q),
      bow(x0, y1, q - 0.1, -q),
    ].join('');
  }, []);
  return (
    <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
      {/* printed into the cloth: the ink sinks into the weave (soft dark halo), then the ink, then a faint sheen */}
      <path d={d} fill="none" stroke="#2a0608" strokeOpacity={0.3} strokeWidth={2.9} strokeLinecap="round" strokeLinejoin="round" transform="translate(0.3 0.7)" />
      <path d={d} fill="none" stroke={BLUSH} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#ffe9e4" strokeOpacity={0.2} strokeWidth={0.7} strokeLinecap="round" transform="translate(-0.3 -0.4)" />
    </svg>
  );
}

/* ───────────── heart mosaic ───────────── */

const HW = 466;
const HH = 430;
const HX = P.x + (P.w - HW) / 2 + 6;
const HY = 382;
/** a full, round-lobed heart with a shallow cleft (the pin's), in a 100 × 92 box */
const HEART_D = (() => {
  const sx = HW / 100;
  const sy = HH / 92;
  const pts = [
    'M', 50, 14,
    'C', 46, 4.5, 37, 0, 26.5, 0,
    'C', 10.5, 0, 0, 12.5, 0, 28.5,
    'C', 0, 53, 29, 70, 50, 92,
    'C', 71, 70, 100, 53, 100, 28.5,
    'C', 100, 12.5, 89.5, 0, 73.5, 0,
    'C', 63, 0, 54, 4.5, 50, 14,
    'Z',
  ];
  let d = '';
  let xy = 0;
  for (const p of pts) {
    if (typeof p === 'string') {
      d += p;
      xy = 0;
    } else {
      d += `${r1(xy % 2 === 0 ? p * sx : p * sy)} `;
      xy++;
    }
  }
  return d.trim();
})();

interface Tile {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  focus?: string;
  zoom?: number;
}

/** 12 prints laid edge to edge in rows of different heights; the heart is cut out of them */
const TILES: Tile[] = [
  // row 1 — the lobes
  { id: '2026-10-20', x: 0, y: 0, w: 168, h: 134, focus: '48% 30%' },
  { id: '2026-06-13', x: 168, y: 0, w: 128, h: 134, focus: '50% 30%' },
  { id: '2026-11-21', x: 296, y: 0, w: 170, h: 134, focus: '45% 28%' },
  // row 2
  { id: '2026-09-26', x: 0, y: 134, w: 122, h: 118, focus: '45% 40%' },
  { id: '2026-10-12', x: 122, y: 134, w: 116, h: 118, focus: '52% 26%', zoom: 1.4 },
  { id: '2026-07-26', x: 238, y: 134, w: 104, h: 118, focus: '50% 52%', zoom: 1.25 },
  { id: '2026-11-28-2', x: 342, y: 134, w: 124, h: 118, focus: '55% 42%' },
  // row 3
  { id: '2026-10-19', x: 40, y: 252, w: 136, h: 98, focus: '50% 40%' },
  { id: '2026-09-09', x: 176, y: 252, w: 132, h: 98, focus: '62% 28%' },
  { id: '2026-10-12-3', x: 308, y: 252, w: 130, h: 98, focus: '28% 36%', zoom: 1.5 },
  // row 4 — the tip
  { id: '2026-10-12-2', x: 132, y: 350, w: 102, h: 80, focus: '48% 34%', zoom: 1.3 },
  { id: '2026-11-21-2', x: 234, y: 350, w: 106, h: 80, focus: '45% 50%' },
];

function HeartMosaic() {
  const clip: CSSProperties = { clipPath: `path('${HEART_D}')`, WebkitClipPath: `path('${HEART_D}')` };
  const F: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' };
  return (
    <div aria-hidden style={{ position: 'absolute', left: HX, top: HY, width: HW, height: HH, zIndex: 3 }}>
      <div style={{ ...F, ...clip, background: '#3a1a12', isolation: 'isolate' }}>
        {/* prints butt edge to edge (a hair of overlap so no seam of panel shows between them) */}
        {TILES.map((t) => (
          <Photo
            key={t.id}
            src={ph(t.id)}
            x={t.x - 0.4}
            y={t.y - 0.4}
            w={t.w + 0.8}
            h={t.h + 0.8}
            focus={t.focus}
            zoom={t.zoom}
            grade="none"
            vignette={0}
            grain={0}
            sizes="240px"
          />
        ))}
        {/* one print run over all of them, like the pin's: golden, sun-faded, soft — so the heart reads as one warm
            photograph on the red cloth rather than a grid of phone pictures */}
        <div style={{ ...F, background: '#000', mixBlendMode: 'saturation', opacity: 0.16 }} />
        <div style={{ ...F, background: '#eebd78', mixBlendMode: 'multiply', opacity: 0.5 }} />
        <div style={{ ...F, background: '#4a2618', mixBlendMode: 'lighten', opacity: 0.7 }} />
        <div style={{ ...F, background: '#ffe3b8', mixBlendMode: 'soft-light', opacity: 0.55 }} />
        <div style={{ ...F, background: '#c28d4e', mixBlendMode: 'color', opacity: 0.22 }} />
        <div style={{ ...F, background: '#fff1dc', mixBlendMode: 'screen', opacity: 0.1 }} />
        {/* fine print grain, and the weave of the cloth showing through the ink */}
        <div style={{ ...F, backgroundImage: `url(${tex('grain')})`, backgroundSize: '200px 200px', mixBlendMode: 'overlay', opacity: 0.32 }} />
        <div style={{ ...F, backgroundImage: `url(${tex('linen-red')})`, backgroundSize: '520px 520px', mixBlendMode: 'luminosity', opacity: 0.08 }} />
        {/* the ink thins toward the heart's edge */}
        <div style={{ ...F, background: 'radial-gradient(85% 78% at 48% 38%, rgba(255,240,220,0) 58%, rgba(70,16,14,0.3) 100%)' }} />
      </div>
    </div>
  );
}

/* ───────────── the cover ───────────── */

const BOARD_BG: CSSProperties = {
  backgroundColor: '#f4f1ea',
  backgroundImage: [
    // light falls from the upper left
    'linear-gradient(152deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.12) 35%, rgba(0,0,0,0) 60%, rgba(60,45,30,0.07) 100%)',
    `url(${tex('paper-cool')})`,
  ].join(', '),
  backgroundSize: '100% 100%, 420px 420px',
};

export default function CoverFront({ active }: PageProps) {
  void active;
  const B = story.book;
  return (
    <div className="absolute inset-0 overflow-hidden" style={BOARD_BG}>
      {/* the spine: the board rolls round it, then the hinge groove */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 40,
          background:
            'linear-gradient(90deg, rgba(70,55,40,0.16) 0px, rgba(255,255,255,0.5) 5px, rgba(255,255,255,0.1) 11px, rgba(70,55,40,0.1) 15px, rgba(255,255,255,0.0) 19px, rgba(255,255,255,0) 26px, rgba(70,55,40,0.18) 28px, rgba(70,55,40,0.06) 30px, rgba(255,255,255,0.65) 31.5px, rgba(255,255,255,0) 35px)',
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
          // the weave is kept faint: it must read as cloth up close and stay smooth (no moiré) at book scale
          backgroundImage: `linear-gradient(150deg, rgba(255,235,225,0.07) 0%, rgba(255,235,225,0) 45%, rgba(0,0,0,0.12) 100%), linear-gradient(rgba(94,22,25,0.62), rgba(94,22,25,0.62)), url(${tex('linen-red')})`,
          backgroundSize: '100% 100%, 100% 100%, 820px 820px',
          backgroundBlendMode: 'normal, normal, luminosity',
          boxShadow:
            'inset 0 1.2px 2px rgba(20,0,2,0.55), inset 0 0 0 0.8px rgba(20,0,2,0.45), inset 0 -0.8px 0 rgba(255,220,210,0.08), 0 0.8px 0 rgba(255,255,255,0.9), 0 -0.6px 0 rgba(90,70,55,0.2)',
          zIndex: 1,
        }}
      />

      <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
        <Ribbon />
      </div>

      {/* title */}
      <div
        className="font-script"
        style={{
          position: 'absolute',
          left: P.x,
          width: P.w,
          top: 186,
          textAlign: 'center',
          fontSize: 124,
          lineHeight: 1,
          color: BLUSH,
          textShadow: '0 0.8px 0 rgba(30,2,5,0.45), 0 -0.4px 0 rgba(255,235,230,0.18)',
          zIndex: 4,
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{ transform: 'translateX(-6px)' }}>the story of</div>
        <div style={{ marginTop: -58, transform: 'translateX(10px)' }}>us</div>
      </div>

      <HeartMosaic />

      {/* the small print */}
      <div
        className="font-display"
        style={{
          position: 'absolute',
          left: P.x,
          width: P.w,
          top: 868,
          textAlign: 'center',
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: '0.3em',
          textTransform: 'uppercase',
          color: BLUSH,
          opacity: 0.92,
          textShadow: '0 0.6px 0 rgba(30,2,5,0.4)',
          zIndex: 4,
        }}
      >
        {B.coverSub}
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
          background:
            'radial-gradient(60px 60px at 100% 0%, rgba(120,95,70,0.10), rgba(120,95,70,0) 70%), radial-gradient(70px 70px at 100% 100%, rgba(120,95,70,0.12), rgba(120,95,70,0) 70%)',
        }}
      />
    </div>
  );
}
