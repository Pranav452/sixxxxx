/**
 * Deterministic little geometry helpers for the envelope intro.
 * Everything here is seeded so server and client render identical SVG (no hydration drift).
 */
export type Pt = [number, number];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const r2 = (n: number) => Math.round(n * 100) / 100;

/** Irregular closed outline around (cx, cy): a circle wobbled by a few seeded harmonics. */
export function blobPoints(cx: number, cy: number, r: number, seed: number, amp: number, n = 72): Pt[] {
  const rand = mulberry32(seed);
  const harmonics = [2, 3, 4, 5, 7, 9, 12, 17].map((k, i) => ({
    k,
    a: ((rand() * 2 - 1) * amp) / (1 + i * 0.45),
    p: rand() * Math.PI * 2,
  }));
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    let rr = 1;
    for (const h of harmonics) rr += h.a * Math.sin(h.k * th + h.p);
    pts.push([cx + Math.cos(th) * r * rr, cy + Math.sin(th) * r * rr]);
  }
  return pts;
}

/** Closed Catmull-Rom spline through points → SVG path of cubic Béziers. */
export function closedSmoothPath(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${r2(c1x)} ${r2(c1y)} ${r2(c2x)} ${r2(c2y)} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  return `${d}Z`;
}

export function polyPath(pts: Pt[], close = true): string {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${r2(p[0])} ${r2(p[1])}`).join('') + (close ? 'Z' : '');
}

/** Jagged crack polyline from (x0, y0) heading `angle` (rad) for `length`. */
export function crackPoints(x0: number, y0: number, angle: number, length: number, seed: number, segs = 7, jitter = 5): Pt[] {
  const rand = mulberry32(seed);
  const pts: Pt[] = [[x0, y0]];
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    // ease the step lengths so the crack is finer near the impact point
    const d = length * Math.pow(t, 0.92);
    const j = i === segs ? 0 : (rand() * 2 - 1) * jitter * (0.45 + t);
    pts.push([x0 + Math.cos(angle) * d + nx * j, y0 + Math.sin(angle) * d + ny * j]);
  }
  return pts;
}

/** Polygon centroid (shoelace). */
export function centroid(pts: Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  a *= 0.5;
  return [cx / (6 * a), cy / (6 * a)];
}
