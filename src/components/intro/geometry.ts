/**
 * Deterministic geometry for the envelope intro.
 * Everything here is seeded so server and client render identical SVG (no hydration drift).
 *
 * The envelope is drawn in a 420 × 300 unit space (A7-ish 1.4 : 1), seen from the back:
 *   top flap (closed, V with a rounded tip) over two side flaps and a bottom flap.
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

/* ───────────────────────── envelope ───────────────────────── */

export const EW = 420;
export const EH = 300;

/** top flap: straight edges from the fold corners to a softly rounded tip */
const FL = { x0: 191, y0: 155, cx: 210, cy: 171 }; // left end of the tip curve + its control point
const SLOPE = FL.y0 / FL.x0;
export const FLAP = `M0 0H${EW}L${EW - FL.x0} ${FL.y0}Q${FL.cx} ${FL.cy} ${FL.x0} ${FL.y0}Z`;
export const FLAP_EDGE = `M0 0L${FL.x0} ${FL.y0}Q${FL.cx} ${FL.cy} ${EW - FL.x0} ${FL.y0}L${EW} 0`;
/** the liner is cut a little smaller than the flap */
export const FLAP_LINER = `M9 5.5H${EW - 9}L${EW - FL.x0 - 4} ${FL.y0 - 9}Q${FL.cx} ${FL.cy - 11} ${FL.x0 + 4} ${FL.y0 - 9}Z`;

/** lowest point of the closed flap (envelope units) */
export const FLAP_TIP_Y = 0.5 * FL.y0 + 0.5 * FL.cy;

/** y of the flap's lower edge at x (envelope units) */
export function flapEdgeY(x: number): number {
  if (x <= FL.x0) return x * SLOPE;
  if (x >= EW - FL.x0) return (EW - x) * SLOPE;
  // quadratic with the control point mid-way in x → x(t) is linear
  const t = (x - FL.x0) / (EW - 2 * FL.x0);
  const it = 1 - t;
  return it * it * FL.y0 + 2 * it * t * FL.cy + t * t * FL.y0;
}

export const SIDE_L = `M0 0L${EW / 2} 150L0 ${EH}Z`;
export const SIDE_R = `M${EW} 0L${EW / 2} 150L${EW} ${EH}Z`;
export const BOTTOM = `M0 ${EH}L194 161Q210 150 226 161L${EW} ${EH}Z`;
export const BOTTOM_EDGE = `M0 ${EH}L194 161Q210 150 226 161L${EW} ${EH}`;
export const MOUTH_V = `M0 0L${EW / 2} 150L${EW} 0`;
export const POCKET_SHAPE = `M0 0L${EW / 2} 150L${EW} 0V${EH}H0Z`;

/** wax seal: centre and diameter in envelope units (sits on the flap tip) */
export const SEAL = { cx: 210, cy: 152, d: 108 };

/* ───────────────────────── seal crack ───────────────────────── */

/** envelope units → seal-local units (seal viewBox 0 0 200 200) */
const toSeal = (x: number, y: number): Pt => [
  ((x - SEAL.cx) * 200) / SEAL.d + 100,
  ((y - SEAL.cy) * 200) / SEAL.d + 100,
];

/**
 * The wax breaks exactly where the two papers part: along the flap's edge, jagged.
 * Returns the crack polyline in seal-local units, left → right, extending past the seal.
 */
function crackLine(): Pt[] {
  const rnd = mulberry32(4242);
  const pts: Pt[] = [];
  const n = 46;
  const half = (SEAL.d / 2) * 1.12;
  for (let i = 0; i <= n; i++) {
    const x = SEAL.cx - half + (2 * half * i) / n;
    const [sx, sy] = toSeal(x, flapEdgeY(x));
    // small jitter everywhere, a few sharper kinks where the wax was thick
    const kink = rnd() < 0.18 ? (rnd() - 0.5) * 7 : 0;
    const j = i === 0 || i === n ? 0 : (rnd() - 0.5) * 2.6 + kink;
    pts.push([r2(sx), r2(sy + j)]);
  }
  return pts;
}

export const CRACK: Pt[] = crackLine();
export const CRACK_PATH = CRACK.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
/** wax above the crack: rides up with the flap */
export const PIECE_TOP = `${CRACK_PATH}L215 -15L-15 -15Z`;
/** wax below the crack: stays on the envelope */
export const PIECE_BOTTOM = `${CRACK_PATH}L215 215L-15 215Z`;

/** two hairline branches running off the main crack into the lower piece */
export const CRACK_HAIRS = (() => {
  const rnd = mulberry32(99);
  const out: string[] = [];
  for (const at of [12, 33]) {
    const [x0, y0] = CRACK[at];
    let x = x0;
    let y = y0;
    let d = `M${x} ${y}`;
    const dir = at < 23 ? -1 : 1;
    for (let k = 0; k < 5; k++) {
      x += dir * (2 + rnd() * 3);
      y += 3 + rnd() * 4;
      d += `L${r2(x)} ${r2(y)}`;
    }
    out.push(d);
  }
  return out.join('');
})();

/* ───────────────────────── organic shapes ───────────────────────── */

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

/**
 * Deckled (hand-torn cotton) rectangle outline: many small irregular bites along each edge.
 * Returns a closed path in the given box.
 */
export function deckledRect(w: number, h: number, seed: number, amp: number, step = 6, bias = -0.35): string {
  const rnd = mulberry32(seed);
  const pts: Pt[] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / step));
    let drift = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      drift = drift * 0.7 + (rnd() - 0.5) * 0.9;
      const fine = (rnd() - 0.5) * 0.8;
      const d = (drift + fine) * amp + amp * bias;
      pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
    }
  };
  // inward normals (positive d pushes outward, negative bites in)
  edge(0, 0, w, 0, 0, -1);
  edge(w, 0, w, h, 1, 0);
  edge(w, h, 0, h, 0, 1);
  edge(0, h, 0, 0, -1, 0);
  return polyPath(pts);
}
