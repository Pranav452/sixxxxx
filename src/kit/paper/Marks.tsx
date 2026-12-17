'use client';

import { useMemo, type CSSProperties, type ReactNode } from 'react';

import { FONT_CLASS, ink, type HandFont, type InkName } from './lib/ink';
import { placeStyle, type Placement } from './lib/place';
import { fbm1, hash01, n1, seedOf, type Seed } from './lib/rand';

/* ───────────────────────── Handwriting ───────────────────────── */

export interface HandwritingProps extends Placement {
  /** the words. '\n' = new line, blank line = paragraph gap. (or pass `lines`) */
  children?: ReactNode;
  lines?: string[];
  /** 'hand' (Homemade Apple, default) · 'script' · 'marker' · 'type' · 'display' … */
  font?: HandFont;
  /** font size, design px. default 24 (≥ 22 for body copy so it reads at book scale) */
  size?: number;
  /** line height multiplier. default 1.55 (hand), 1.1 (script/marker) */
  lineHeight?: number;
  /** ink name (black, navy, blue, red, pencil, brown, white, gold…) or any CSS colour */
  ink?: InkName | string;
  /** max per-line tilt in degrees (lines are never perfectly level). default .7 */
  drift?: number;
  /** max per-line sideways wander (px). default 3 */
  wobble?: number;
  /** wrap width (design px). Without it every line stays on one line. */
  w?: number;
  align?: 'left' | 'center' | 'right';
  seed?: Seed;
  /** ink opacity. default .92 */
  opacity?: number;
  weight?: number;
  letterSpacing?: number | string;
  textStyle?: CSSProperties;
}

/**
 * Handwritten text in real ink: per-line tilt and wander, slight bleed, never perfectly aligned.
 *
 * @example
 * <Handwriting x={48} y={150} w={250} size={24} ink="black" seed="letter">{story.letter.body.join('\n\n')}</Handwriting>
 * <Handwriting x={60} y={88} font="script" size={64}>My dear Mimus,</Handwriting>
 */
export function Handwriting({
  children,
  lines,
  font = 'hand',
  size = 24,
  lineHeight,
  ink: inkName,
  drift = 0.7,
  wobble = 3,
  w,
  align = 'left',
  seed = 1,
  opacity = 0.92,
  weight,
  letterSpacing,
  textStyle,
  ...place
}: HandwritingProps) {
  const S = seedOf(seed);
  const color = ink(inkName, 'black');
  const lh = lineHeight ?? (font === 'hand' ? 1.55 : font === 'type' ? 1.45 : 1.12);
  const text = typeof children === 'string' ? children : null;
  const list = lines ?? (text != null ? text.split('\n') : null);
  const base: CSSProperties = {
    fontSize: size,
    lineHeight: lh,
    color,
    opacity,
    textAlign: align,
    fontWeight: weight,
    letterSpacing,
    textShadow: `0 0 0.55px ${color}`,
    whiteSpace: w ? 'normal' : 'nowrap',
    overflowWrap: 'break-word',
    ...textStyle,
  };
  return (
    <div className={`${FONT_CLASS[font]} ${place.className ?? ''}`} style={placeStyle(place, w, undefined, base)}>
      {list
        ? list.map((line, i) =>
            line.trim() === '' ? (
              <div key={i} style={{ height: size * lh * 0.45 }} />
            ) : (
              <div
                key={i}
                style={{
                  transform: `translateX(${n1((hash01(i, S) - 0.5) * 2 * wobble)}px) rotate(${n1((hash01(i, S + 7) - 0.5) * 2 * drift)}deg)`,
                  transformOrigin: '0 60%',
                }}
              >
                {line}
              </div>
            ),
          )
        : children}
    </div>
  );
}

/* ───────────────────────── Doodle ───────────────────────── */

export type DoodleKind =
  | 'heart'
  | 'heart-fill'
  | 'arrow'
  | 'curly-arrow'
  | 'circle'
  | 'underline'
  | 'double-underline'
  | 'star'
  | 'scribble-star'
  | 'scribble'
  | 'sparkle'
  | 'x'
  | 'squiggle'
  | 'loops'
  | 'check'
  | 'hearts';

export interface DoodleProps extends Placement {
  kind: DoodleKind;
  /** box in design px (the drawing stretches to it; strokes keep their width). default 100×100 */
  w?: number;
  h?: number;
  /** ink name or CSS colour. default 'black' */
  ink?: InkName | string;
  /** stroke width (design px). default 2.6 */
  stroke?: number;
  seed?: Seed;
  /** mirror */
  flip?: 'x' | 'y' | 'xy';
  opacity?: number;
}

type P = [number, number];

/** catmull-rom → cubic bezier path through points */
function smooth(pts: P[], closed = false): string {
  if (pts.length < 2) return '';
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${n1(p[1][0])} ${n1(p[1][1])}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${n1(c1[0])} ${n1(c1[1])} ${n1(c2[0])} ${n1(c2[1])} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return d;
}

/** hand tremor: low-frequency wander perpendicular to the stroke */
function wobble(pts: P[], seed: number, amp: number): P[] {
  return pts.map((pt, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]);
    let ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const o = (fbm1(i * 0.35, seed, 3) - 0.5) * 2 * amp;
    return [pt[0] + nx * o, pt[1] + ny * o];
  });
}

function sample(f: (t: number) => P, n: number, t0 = 0, t1 = 1): P[] {
  return Array.from({ length: n + 1 }, (_, i) => f(t0 + ((t1 - t0) * i) / n));
}

function arrowHead(pts: P[], len: number, seed: number): string {
  const a = pts[pts.length - 4] ?? pts[0];
  const b = pts[pts.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const sp = 0.5 + hash01(3, seed) * 0.12;
  const l1 = len * (0.9 + hash01(4, seed) * 0.25);
  const l2 = len * (0.85 + hash01(5, seed) * 0.25);
  const p1: P = [b[0] - Math.cos(ang - sp) * l1, b[1] - Math.sin(ang - sp) * l1];
  const p2: P = [b[0] - Math.cos(ang + sp) * l2, b[1] - Math.sin(ang + sp) * l2];
  return `M${n1(p1[0])} ${n1(p1[1])}L${n1(b[0])} ${n1(b[1])}L${n1(p2[0])} ${n1(p2[1])}`;
}

const heartPt = (t: number): P => {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  return [50 + x * 2.9, 44 + y * 2.75];
};

function doodlePaths(kind: DoodleKind, s: number): { d: string[]; fill?: string } {
  const r = (i: number) => hash01(i, s);
  switch (kind) {
    case 'circle': {
      const t0 = r(1) * Math.PI * 2;
      const turns = 1.08 + r(2) * 0.1;
      const pts = sample(
        (t) => {
          const a = t0 + t * Math.PI * 2 * turns;
          const k = 1 - t * 0.05 + Math.sin(2 * a + r(3) * 6) * 0.025;
          return [50 + Math.cos(a) * 47 * k, 50 + Math.sin(a) * 45 * k];
        },
        64,
      );
      return { d: [smooth(wobble(pts, s, 1.1))] };
    }
    case 'underline':
    case 'double-underline': {
      const line = (y: number, sd: number) =>
        smooth(wobble(sample((t) => [3 + t * 94, y + Math.sin(t * Math.PI) * -9 + (t - 0.5) * (r(sd) - 0.5) * 22 + Math.sin(t * 9 + sd) * 2.5], 22), s + sd, 2.2));
      return { d: kind === 'underline' ? [line(55, 1)] : [line(40, 1), line(68, 2)] };
    }
    case 'arrow': {
      const pts = wobble(
        sample((t) => {
          const u = 1 - t;
          return [u * u * 4 + 2 * u * t * (38 + r(1) * 20) + t * t * 94, u * u * 92 + 2 * u * t * (10 + r(2) * 24) + t * t * 12];
        }, 28),
        s,
        1,
      );
      return { d: [smooth(pts), arrowHead(pts, 20, s)] };
    }
    case 'curly-arrow': {
      const ctrl: P[] = [
        [4, 86],
        [22, 78],
        [40, 58],
        [44, 38],
        [32, 30],
        [26, 44],
        [40, 56],
        [62, 54],
        [80, 40],
        [94, 18],
      ];
      const pts = wobble(ctrl, s, 1.2);
      return { d: [smooth(pts), arrowHead(sample((t) => [80 + t * 14, 40 - t * 22], 4), 14, s)] };
    }
    case 'star':
    case 'scribble-star': {
      const star = (rot: number, sd: number, k = 1): P[] => {
        const pts: P[] = [];
        for (let i = 0; i <= 11; i++) {
          const a = -Math.PI / 2 + rot + (i * Math.PI) / 5;
          const R = (i % 2 === 0 ? 48 : 19) * k * (0.92 + hash01(i, s + sd) * 0.14);
          pts.push([50 + Math.cos(a) * R, 52 + Math.sin(a) * R]);
        }
        return pts;
      };
      const lin = (pts: P[]) => `M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}`;
      return {
        d: kind === 'star' ? [lin(wobble(star(r(1) * 0.2 - 0.1, 0), s, 0.5))] : [lin(star(-0.06, 0)), lin(star(0.09, 5, 0.94))],
      };
    }
    case 'heart':
    case 'heart-fill': {
      const pts = sample(heartPt, 60, 0.08, Math.PI * 2 + 0.22);
      const d = smooth(wobble(pts, s, 0.9));
      return { d: [d], fill: kind === 'heart-fill' ? d : undefined };
    }
    case 'hearts': {
      const one = (cx: number, cy: number, k: number, sd: number) =>
        smooth(wobble(sample((t) => { const [x, y] = heartPt(t); return [cx + (x - 50) * k, cy + (y - 44) * k]; }, 36, 0.1, Math.PI * 2 + 0.15), s + sd, 0.6));
      return { d: [one(32, 58, 0.5, 1), one(70, 30, 0.36, 2), one(78, 76, 0.26, 3)] };
    }
    case 'scribble': {
      const pts: P[] = [];
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        pts.push([8 + t * 84 + (i % 2 ? 6 : -6), i % 2 ? 14 + r(i) * 12 : 74 + r(i) * 14]);
      }
      return { d: [smooth(wobble(pts, s, 1.5))] };
    }
    case 'sparkle': {
      const c = 50;
      const d = `M${c} 2Q${c + 6} ${c - 6} 98 ${c}Q${c + 6} ${c + 6} ${c} 98Q${c - 6} ${c + 6} 2 ${c}Q${c - 6} ${c - 6} ${c} 2Z`;
      return { d: [d], fill: d };
    }
    case 'x':
      return {
        d: [smooth(wobble(sample((t) => [12 + t * 76, 10 + t * 80], 10), s, 1)), smooth(wobble(sample((t) => [86 - t * 74, 12 + t * 76], 10), s + 3, 1))],
      };
    case 'squiggle':
      return { d: [smooth(wobble(sample((t) => [2 + t * 96, 50 + Math.sin(t * Math.PI * 6) * 24], 60), s, 0.8))] };
    case 'loops': {
      const pts = sample((t) => {
        const a = t * Math.PI * 2 * 5;
        return [6 + t * 80 + Math.cos(a + Math.PI) * 9 + 9, 56 + Math.sin(a + Math.PI) * -22];
      }, 120);
      return { d: [smooth(wobble(pts, s, 0.6))] };
    }
    case 'check':
      return { d: [smooth(wobble([[8, 52], [22, 64], [38, 84], [60, 46], [92, 10]], s, 1))] };
    default:
      return { d: [] };
  }
}

/**
 * Hand-drawn ink marks: hearts, arrows (straight / curly), loose circles around words, underlines, scribbled
 * stars (like the pin's red stars), sparkles, squiggles, ticks. Wobbly, pressure-varied double stroke.
 *
 * @example
 * <Doodle kind="circle" x={300} y={60} w={240} h={90} ink="navy" />   // around a name
 * <Doodle kind="curly-arrow" x={200} y={300} w={90} h={70} ink="navy" rotate={20} />
 * <Doodle kind="scribble-star" x={500} y={80} w={46} h={46} ink="red" stroke={3.2} />
 */
export function Doodle({
  kind,
  w = 100,
  h = 100,
  ink: inkName,
  stroke = 2.6,
  seed = 1,
  flip,
  opacity = 0.92,
  ...place
}: DoodleProps) {
  const S = seedOf(seed);
  const color = ink(inkName, 'black');
  const { d, fill } = useMemo(() => doodlePaths(kind, S), [kind, S]);
  const sx = flip === 'x' || flip === 'xy' ? -1 : 1;
  const sy = flip === 'y' || flip === 'xy' ? -1 : 1;
  const tr = sx !== 1 || sy !== 1 ? `translate(${sx < 0 ? 100 : 0} ${sy < 0 ? 100 : 0}) scale(${sx} ${sy})` : undefined;
  return (
    <div style={placeStyle(place, w, h, { pointerEvents: 'none', opacity })} className={place.className}>
      <svg width={w} height={h} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ overflow: 'visible', display: 'block' }}>
        <g transform={tr} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
          {fill && <path d={fill} fill={color} fillOpacity={0.9} stroke="none" />}
          {d.map((p, i) => (
            <g key={i}>
              <path d={p} strokeWidth={stroke} vectorEffect="non-scaling-stroke" />
              {/* second, thinner pass a hair off: uneven pen pressure */}
              <path
                d={p}
                strokeWidth={stroke * 0.45}
                strokeOpacity={0.55}
                vectorEffect="non-scaling-stroke"
                transform={`translate(${n1((hash01(i, S + 40) - 0.5) * 1.4)} ${n1((hash01(i, S + 41) - 0.5) * 1.4)})`}
              />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
