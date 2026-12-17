/**
 * Torn-paper geometry. A rip in real coloured paper leaves several nested edges:
 *
 *   tips   ─ the feathery, half-transparent fibre ends (outermost)
 *   outer  ─ the solid white core of the sheet, exposed by the tear
 *   fringe ─ flakes of the coloured/printed surface that are half torn off
 *   inner  ─ where the coloured/printed surface layer ends (the face)
 *
 * All four are inward displacements of the same tear line, so they nest without crossing. Straight (cut) sides
 * have zero displacement for every contour, so torn and cut sides meet cleanly at the corners.
 * Everything is deterministic per seed.
 */
import { clamp, fbm1, fbm1Loop, hash01, n1, noise1, seedOf, type Seed } from './rand';

export type Side = 'top' | 'right' | 'bottom' | 'left';
export const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];

/**
 * Which sides are torn: `true`/'all' = every side, a side name, a list, or a map (a number = that side's depth).
 */
export type TornSpec = boolean | 'all' | Side | Side[] | Partial<Record<Side, boolean | number>>;

/** rip = hand torn · deckle = soft handmade edge · zigzag = receipt cutter · pinked = pinking shears · cut = scissors */
export type EdgeStyle = 'rip' | 'deckle' | 'zigzag' | 'pinked' | 'cut';

export type OutlineShape = 'rect' | 'circle' | 'ellipse' | 'heart' | 'blob';

export interface TearOptions {
  /** how far the tear line wanders into the sheet (design px). default 10 */
  depth?: number;
  /** amplitude of the fine jaggedness (px). default 1.1 */
  rough?: number;
  /** width of the exposed white core (px). 0 = none. default 4.4 */
  rim?: number;
  /** wander frequency (waves per 100 px). default 1.5 */
  freq?: number;
  style?: EdgeStyle;
  /** tooth period for zigzag / pinked (px). default 7 / 9 */
  tooth?: number;
}

export interface TornGeometry {
  w: number;
  h: number;
  tips: string;
  outer: string;
  fringe: string;
  inner: string;
  fibres: string;
  /** true when any edge is ripped (there is a rim to draw) */
  torn: boolean;
}

type Contour = 'tips' | 'outer' | 'fringe' | 'inner';
const CONTOURS: Contour[] = ['tips', 'outer', 'fringe', 'inner'];
type Disp = (u: number) => number;
interface SideFns {
  torn: boolean;
  style: EdgeStyle;
  step: number;
  /** keep samples phase-aligned (teeth) */
  aligned: boolean;
  d: Record<Contour, Disp>;
}

const ZERO: Disp = () => 0;

export function normalizeTorn(spec: TornSpec | undefined): Partial<Record<Side, number | true>> {
  if (!spec) return {};
  if (spec === true || spec === 'all') return { top: true, right: true, bottom: true, left: true };
  if (typeof spec === 'string') return { [spec]: true };
  if (Array.isArray(spec)) return Object.fromEntries(spec.map((s) => [s, true]));
  const out: Partial<Record<Side, number | true>> = {};
  for (const s of SIDES) {
    const v = spec[s];
    if (v === true) out[s] = true;
    else if (typeof v === 'number' && v > 0) out[s] = v;
  }
  return out;
}

/** displacement functions for one edge (u = absolute coordinate along the edge, len = edge length) */
function edgeFns(seed: number, depth: number, len: number, o: Required<TearOptions>): SideFns {
  const { rough, rim, freq, style } = o;
  if (style === 'cut') {
    const cut: Disp = (u) => (noise1(u / 40, seed) - 0.5) * 0.6 + 0.3;
    return { torn: true, style, step: 6, aligned: false, d: { tips: cut, outer: cut, fringe: cut, inner: cut } };
  }
  if (style === 'zigzag' || style === 'pinked') {
    const P = o.tooth;
    const D = style === 'pinked' ? P * 0.5 : Math.max(1.6, P * 0.36);
    const z: Disp = (u) => {
      const k = Math.round((u / P) * 2);
      const peak = k % 2 === 0; // even half-steps are the outer tips of the teeth
      const j = (hash01(k, seed) - 0.5) * (style === 'pinked' ? 0.5 : D * 0.5);
      return (peak ? 0.2 : D) + j + depth * 0.15 * fbm1(u / 120, seed + 7);
    };
    const zr = rim > 0 ? (u: number) => z(u) + rim * 0.5 : z;
    return { torn: true, style, step: P / 2, aligned: true, d: { tips: z, outer: z, fringe: zr, inner: zr } };
  }
  const deckle = style === 'deckle';
  const f = (deckle ? freq * 2.2 : freq) / 100;
  const wanderAmp = deckle ? depth * 0.35 : depth;
  // a torn side is never parallel to the opposite one: lean the whole tear a little
  const lean = deckle ? 0 : hash01(3, seed) * depth * 0.85;
  const flip = hash01(4, seed) < 0.5;
  const wander: Disp = (u) => {
    const t = clamp((fbm1(u * f, seed, 4, 0.55) - 0.24) / 0.52);
    // occasional sharp bite where the tear changed direction
    const bite = Math.pow(clamp((noise1(u / 23, seed + 9) - 0.72) / 0.28), 2) * wanderAmp * 0.45;
    const lu = clamp(u / Math.max(1, len));
    return wanderAmp * (0.08 + 0.92 * t) * (1 - lean / (depth * 2.2)) + bite + lean * (flip ? 1 - lu : lu);
  };
  const jag = (s: number, scale: number, amp: number): Disp => (u) => (fbm1(u / scale, seed + s, 3, 0.62) - 0.5) * 2 * amp;
  const jo = jag(1, 2.4, rough);
  const ji = jag(4, 1.5, rough * 1.25);
  const spike: Disp = (u) => Math.pow(clamp((noise1(u / 1.35, seed + 2) - 0.45) / 0.55), 2) * rough * 2.4;
  // the white core is wildly uneven: hairline in places, wide where a flake of the surface came away
  const rimW: Disp = (u) => {
    const base = rim * (0.1 + 1.45 * Math.pow(clamp((fbm1(u * 0.042, seed + 3, 3) - 0.22) / 0.56), 1.5));
    const fl = clamp((fbm1(u / 26, seed + 11, 3, 0.45) - 0.62) / 0.16);
    return base + fl * fl * (3 - 2 * fl) * rim * 1.7;
  };
  const outer: Disp = (u) => wander(u) + rough * 1.1 + jo(u);
  const inner: Disp = (u) => outer(u) + rimW(u) + Math.max(-rimW(u) * 0.85, ji(u));
  return {
    torn: true,
    style,
    step: 1.7,
    aligned: false,
    d: {
      tips: (u) => Math.max(0, outer(u) - 0.45 - spike(u)),
      outer,
      fringe: (u) => Math.max(outer(u) + 0.2, inner(u) - 0.6 - 1.1 * noise1(u / 2.1, seed + 5)),
      inner,
    },
  };
}

const STRAIGHT: SideFns = { torn: false, style: 'cut', step: 0, aligned: false, d: { tips: ZERO, outer: ZERO, fringe: ZERO, inner: ZERO } };

function defaults(o: TearOptions): Required<TearOptions> {
  const style = o.style ?? 'rip';
  return {
    depth: o.depth ?? 10,
    rough: o.rough ?? (style === 'deckle' ? 0.9 : 0.95),
    rim: o.rim ?? (style === 'rip' ? 4.4 : style === 'deckle' ? 1.6 : 0),
    freq: o.freq ?? 1.5,
    style,
    tooth: o.tooth ?? (style === 'pinked' ? 9 : 7),
  };
}

/* ─────────────── path helpers ─────────────── */

type Pt = [number, number];

/** closed path with relative linetos and 0.1 px precision (compact for CSS clip-path strings) */
function toPath(pts: Pt[]): string {
  if (!pts.length) return '';
  let px = Math.round(pts[0][0] * 10);
  let py = Math.round(pts[0][1] * 10);
  let s = `M${n1(px / 10)} ${n1(py / 10)}l`;
  for (let i = 1; i < pts.length; i++) {
    const x = Math.round(pts[i][0] * 10);
    const y = Math.round(pts[i][1] * 10);
    const dx = x - px;
    const dy = y - py;
    if (dx === 0 && dy === 0) continue;
    s += `${n1(dx / 10)} ${n1(dy / 10)} `;
    px = x;
    py = y;
  }
  return `${s.trimEnd()}z`;
}

function sampleEdge(pts: Pt[], a: number, b: number, side: SideFns, at: (u: number) => Pt) {
  pts.push(at(a));
  if (!side.torn) return;
  const dir = b > a ? 1 : -1;
  const st = side.step;
  let u = side.aligned ? (dir > 0 ? Math.floor(a / st) + 1 : Math.ceil(a / st) - 1) * st : a + dir * st;
  // avoid a sliver segment right at the start
  if (Math.abs(u - a) < st * 0.3) u += dir * st;
  while (dir > 0 ? u < b - st * 0.3 : u > b + st * 0.3) {
    pts.push(at(u));
    u += dir * st;
  }
}

/* ─────────────── rectangles ─────────────── */

export function tornRect(w: number, h: number, torn: TornSpec | undefined, seed: Seed = 1, opts: TearOptions = {}): TornGeometry {
  const o = defaults(opts);
  const S = seedOf(seed);
  const spec = normalizeTorn(torn);
  const F = {} as Record<Side, SideFns>;
  SIDES.forEach((side, i) => {
    const v = spec[side];
    if (!v) {
      F[side] = STRAIGHT;
      return;
    }
    const len = side === 'top' || side === 'bottom' ? w : h;
    // keep tears proportionate on small pieces
    const depth = Math.min(typeof v === 'number' ? v : o.depth, (side === 'top' || side === 'bottom' ? h : w) * 0.22, len * 0.2 + 2);
    F[side] = edgeFns(S * 31 + i * 7919, depth, len, o);
  });

  const contour = (k: Contour): Pt[] => {
    const T = F.top.d[k];
    const R = F.right.d[k];
    const B = F.bottom.d[k];
    const L = F.left.d[k];
    const corner = (fx: Disp, fy: Disp, x0: number, y0: number): Pt => {
      let x = x0;
      let y = y0;
      for (let i = 0; i < 5; i++) {
        x = fx(y);
        y = fy(x);
      }
      return [x, y];
    };
    const TL = corner((y) => L(y), (x) => T(x), 0, 0);
    const TR = corner((y) => w - R(y), (x) => T(x), w, 0);
    const BR = corner((y) => w - R(y), (x) => h - B(x), w, h);
    const BL = corner((y) => L(y), (x) => h - B(x), 0, h);
    const pts: Pt[] = [];
    sampleEdge(pts, TL[0], TR[0], F.top, (x) => [x, T(x)]);
    sampleEdge(pts, TR[1], BR[1], F.right, (y) => [w - R(y), y]);
    sampleEdge(pts, BR[0], BL[0], F.bottom, (x) => [x, h - B(x)]);
    sampleEdge(pts, BL[1], TL[1], F.left, (y) => [L(y), y]);
    return pts;
  };

  const paths = Object.fromEntries(CONTOURS.map((k) => [k, toPath(contour(k))])) as Record<Contour, string>;

  // fibres: short curved hairs leaving the outer edge of ripped sides
  let fib = '';
  const anyRip = SIDES.some((s) => F[s].torn && (F[s].style === 'rip' || F[s].style === 'deckle'));
  if (anyRip && o.rim > 0) {
    SIDES.forEach((side, si) => {
      const fn = F[side];
      if (!fn.torn || (fn.style !== 'rip' && fn.style !== 'deckle')) return;
      const horiz = side === 'top' || side === 'bottom';
      const len = horiz ? w : h;
      const nOut: Pt = side === 'top' ? [0, -1] : side === 'bottom' ? [0, 1] : side === 'left' ? [-1, 0] : [1, 0];
      const fs = S * 13 + si * 101;
      for (let u = 3, i = 0; u < len - 3; u += 1.9, i++) {
        if (hash01(i, fs) > 0.62) continue;
        const d = fn.d.outer(u);
        const base: Pt =
          side === 'top' ? [u, d] : side === 'bottom' ? [u, h - d] : side === 'left' ? [d, u] : [w - d, u];
        const ang = (hash01(i, fs + 1) - 0.5) * 1.9;
        const L = 0.7 + Math.pow(hash01(i, fs + 2), 2.2) * 4.2;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const dir: Pt = [nOut[0] * c - nOut[1] * s, nOut[0] * s + nOut[1] * c];
        // start a little inside the rim so the hair grows out of the paper
        const sx = base[0] - nOut[0] * 0.6;
        const sy = base[1] - nOut[1] * 0.6;
        const bend = (hash01(i, fs + 3) - 0.5) * L * 0.8;
        const cx = sx + dir[0] * L * 0.5 - dir[1] * bend;
        const cy = sy + dir[1] * L * 0.5 + dir[0] * bend;
        fib += `M${n1(sx)} ${n1(sy)}Q${n1(cx)} ${n1(cy)} ${n1(sx + dir[0] * L)} ${n1(sy + dir[1] * L)}`;
      }
      void horiz;
    });
  }

  return { w, h, ...paths, fibres: fib, torn: anyRip && o.rim > 0 };
}

/* ─────────────── closed shapes (torn all round) ─────────────── */

function baseCurve(shape: OutlineShape, w: number, h: number, seed: number): Pt[] {
  const N = 720;
  const raw: Pt[] = [];
  if (shape === 'heart') {
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      raw.push([x, y]);
    }
  } else if (shape === 'blob') {
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const r = 1 + (fbm1Loop((i / N) * 6, 6, seed + 77, 3) - 0.5) * 0.32;
      raw.push([Math.cos(t) * r, Math.sin(t) * r]);
    }
  } else {
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      raw.push([Math.cos(t), Math.sin(t)]);
    }
  }
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of raw) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return raw.map(([x, y]) => [((x - x0) / (x1 - x0)) * w, ((y - y0) / (y1 - y0)) * h]);
}

/** resample a closed polyline at uniform arc length */
function resample(pts: Pt[], step: number): { p: Pt[]; P: number } {
  const n = pts.length;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1];
    const b = pts[i % n];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const P = cum[n];
  const m = Math.max(12, Math.round(P / step));
  const out: Pt[] = [];
  let j = 0;
  for (let k = 0; k < m; k++) {
    const s = (k / m) * P;
    while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    const a = pts[j];
    const b = pts[(j + 1) % n];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { p: out, P };
}

export function tornShape(shape: OutlineShape, w: number, h: number, seed: Seed = 1, opts: TearOptions = {}): TornGeometry {
  const o = defaults(opts);
  const S = seedOf(seed);
  const { p, P } = resample(baseCurve(shape, w, h, S), o.style === 'zigzag' || o.style === 'pinked' ? o.tooth / 2 : 1.7);
  const m = p.length;
  // displace towards an interior anchor (radially) — robust at the heart's cusps where local normals flip
  const cx = w / 2;
  const cy = shape === 'heart' ? h * 0.46 : h / 2;
  const nrm: Pt[] = p.map((pt) => {
    const dx = cx - pt[0];
    const dy = cy - pt[1];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  });
  const depth = Math.min(o.depth, Math.min(w, h) * 0.12);
  const { rough, rim, style } = o;
  const wander = (u: number) => {
    if (style === 'cut') return 0.3;
    const t = clamp((fbm1Loop(u * (o.freq / 100), (P * o.freq) / 100, S, 4, 0.55) - 0.24) / 0.52);
    return depth * (0.08 + 0.92 * t);
  };
  const jag = (s: number, sc: number, amp: number) => (u: number) => (fbm1Loop(u / sc, P / sc, S + s, 3, 0.62) - 0.5) * 2 * amp;
  const jo = jag(1, 2.4, rough);
  const ji = jag(4, 1.7, rough * 0.9);
  const rimW = (u: number) => rim * (0.18 + 1.3 * Math.pow(clamp((fbm1Loop(u * 0.028, P * 0.028, S + 3, 3) - 0.2) / 0.6), 1.35));
  const teeth = style === 'zigzag' || style === 'pinked';
  const D = style === 'pinked' ? o.tooth * 0.5 : o.tooth * 0.36;
  const outer = (u: number, k: number) =>
    teeth ? (k % 2 === 0 ? 0.2 : D) : style === 'cut' ? 0.3 : wander(u) + rough * 1.1 + jo(u);
  const disp = (c: Contour, u: number, k: number) => {
    const ou = outer(u, k);
    if (teeth || style === 'cut' || rim <= 0) return c === 'fringe' || c === 'inner' ? ou + (teeth ? 0 : 0) : ou;
    const inner = ou + rimW(u) + Math.max(-rimW(u) * 0.8, ji(u));
    if (c === 'outer') return ou;
    if (c === 'inner') return inner;
    if (c === 'tips') return Math.max(0, ou - 0.45 - Math.pow(clamp((noise1(u / 1.35, S + 2) - 0.45) / 0.55), 2) * rough * 2.4);
    return Math.max(ou + 0.2, inner - 0.55 - 0.9 * noise1(u / 2.1, S + 5));
  };
  const step = P / m;
  const paths = Object.fromEntries(
    CONTOURS.map((c) => [
      c,
      toPath(p.map((pt, k) => {
        const d = disp(c, k * step, k);
        return [pt[0] + nrm[k][0] * d, pt[1] + nrm[k][1] * d] as Pt;
      })),
    ]),
  ) as Record<Contour, string>;

  let fib = '';
  const ripped = style === 'rip' || style === 'deckle';
  if (ripped && rim > 0) {
    for (let k = 0, i = 0; k < m; k += 1, i++) {
      if (hash01(i, S + 17) > 0.6) continue;
      const d = disp('outer', k * step, k);
      const nOut: Pt = [-nrm[k][0], -nrm[k][1]];
      const base: Pt = [p[k][0] + nrm[k][0] * d, p[k][1] + nrm[k][1] * d];
      const ang = (hash01(i, S + 18) - 0.5) * 1.9;
      const L = 0.7 + Math.pow(hash01(i, S + 19), 2.2) * 4.2;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const dir: Pt = [nOut[0] * c - nOut[1] * s, nOut[0] * s + nOut[1] * c];
      const sx = base[0] - nOut[0] * 0.6;
      const sy = base[1] - nOut[1] * 0.6;
      const bend = (hash01(i, S + 20) - 0.5) * L * 0.8;
      fib += `M${n1(sx)} ${n1(sy)}Q${n1(sx + dir[0] * L * 0.5 - dir[1] * bend)} ${n1(sy + dir[1] * L * 0.5 + dir[0] * bend)} ${n1(sx + dir[0] * L)} ${n1(sy + dir[1] * L)}`;
    }
  }
  return { w, h, ...paths, fibres: fib, torn: ripped && rim > 0 };
}

/** plain closed outline (no tearing) for die-cut shapes */
export function shapePath(shape: OutlineShape, w: number, h: number, seed: Seed = 1): string {
  const { p } = resample(baseCurve(shape, w, h, seedOf(seed)), 2.5);
  return toPath(p);
}
