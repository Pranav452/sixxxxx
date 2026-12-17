/**
 * Pressed & dried petals and flowers, drawn once on 2D canvases (client only).
 * Shared by the envelope intro (2D sprites) and the 3D FlowerSystem (texture atlas), so both
 * read as the same scrapbook botanicals: flat, matte, translucent, veined, darker at the base
 * and along the dried edges — like the pressed red flower in the reference pin.
 */
/** seeded PRNG (kept local: this module is used by the intro and must not pull in three.js) */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Inks {
  /** main petal colour */
  base: string;
  /** dried edge / base pigment */
  dark: string;
  /** thin, light veins + translucent tissue */
  light: string;
}

/** the pin palette: cherry, wine, rosewood + cream */
export const PRESSED_INKS: Record<'cherry' | 'wine' | 'rosewood' | 'cream', Inks> = {
  cherry: { base: '#97212a', dark: '#4e0b10', light: '#d0626a' },
  wine: { base: '#6a141c', dark: '#33060a', light: '#ad4a52' },
  rosewood: { base: '#7a3236', dark: '#3e1416', light: '#c07a78' },
  cream: { base: '#efe4d1', dark: '#bfa27a', light: '#fffaf0' },
};

export type PetalShape = 0 | 1 | 2 | 3;
export const PETAL_SHAPES: PetalShape[] = [0, 1, 2, 3];

type Pt = [number, number];

/** right-half control points (x ≥ 0, y 0 = base … 1 = tip), mirrored for the left half */
const PROFILES: Record<PetalShape, Pt[]> = {
  // rose: claw → broad rounded shoulders → softly notched top
  0: [[0.05, 0], [0.13, 0.07], [0.29, 0.24], [0.42, 0.46], [0.48, 0.66], [0.45, 0.83], [0.34, 0.95], [0.19, 0.995], [0.07, 0.975], [0, 0.955]],
  // cosmos: wedge widening to a scalloped, toothed tip
  1: [[0.035, 0], [0.09, 0.12], [0.21, 0.36], [0.34, 0.62], [0.44, 0.84], [0.47, 0.94], [0.39, 1.0], [0.3, 0.95], [0.2, 1.0], [0.1, 0.96], [0, 1.0]],
  // round / obovate
  2: [[0.05, 0], [0.18, 0.07], [0.36, 0.24], [0.47, 0.48], [0.46, 0.72], [0.36, 0.9], [0.2, 0.985], [0, 1.0]],
  // folded: like the rose but lopsided (handled with an asymmetry term)
  3: [[0.05, 0], [0.14, 0.08], [0.3, 0.26], [0.43, 0.48], [0.48, 0.67], [0.44, 0.84], [0.32, 0.95], [0.17, 0.99], [0, 0.97]],
};

/** Closed Catmull-Rom through points → dense polygon */
function spline(points: Pt[], per = 6): Pt[] {
  const n = points.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/**
 * Petal outline in a unit box (x −0.5…0.5, y 0 = base … 1 = tip), as a closed polygon.
 * 0 rose (broad, softly notched) · 1 cosmos (wedge, toothed tip) · 2 round · 3 folded/asymmetric
 */
function petalOutline(shape: PetalShape, rnd: () => number): Pt[] {
  const prof = PROFILES[shape];
  const j = () => (rnd() - 0.5) * 0.03;
  const lean = (rnd() - 0.5) * 0.06 + (shape === 3 ? 0.07 : 0);
  const right = prof.map(([x, y]) => [x + j(), y + j() * 0.6] as Pt);
  const left = prof
    .slice(0, -1)
    .reverse()
    .map(([x, y]) => [-x + j(), y + j() * 0.6 - (shape === 3 ? 0.05 * y : 0)] as Pt);
  // tip point (last of the profile, on the axis) belongs to both halves
  const pts = [...right, ...left].map(([x, y]) => [x + lean * y * y, y] as Pt);
  return spline(pts, 6);
}

function tracePath(g: CanvasRenderingContext2D, pts: Pt[], map: (p: Pt) => Pt) {
  g.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = map(p);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.closePath();
}

/**
 * Draw one pressed petal into `g`, base at (cx, by), tip toward −y, `len` px long, rotated `rot`.
 */
export function drawPetal(
  g: CanvasRenderingContext2D,
  cx: number,
  by: number,
  len: number,
  rot: number,
  shape: PetalShape,
  inks: Inks,
  seed: number,
  widthScale = 1,
  alpha = 0.94,
) {
  const rnd = mulberry32(seed);
  const outline = petalOutline(shape, rnd);
  const W = len * widthScale;
  g.save();
  g.translate(cx, by);
  g.rotate(rot);
  const map = (p: Pt): Pt => [p[0] * W, -p[1] * len];
  g.globalAlpha = alpha;
  tracePath(g, outline, map);
  g.save();
  g.clip();

  // body: pigment pools toward the base and the dried rim; the middle stays thinner/lighter
  const lg = g.createLinearGradient(0, 0, 0, -len);
  lg.addColorStop(0, inks.dark);
  lg.addColorStop(0.22, inks.base);
  lg.addColorStop(0.75, inks.base);
  lg.addColorStop(1, inks.base);
  g.fillStyle = lg;
  g.fillRect(-W, -len * 1.1, W * 2, len * 1.2);

  // thin translucent tissue in the middle (a pressed petal lets light through)
  const rg = g.createRadialGradient(0, -len * 0.55, len * 0.05, 0, -len * 0.5, len * 0.62);
  rg.addColorStop(0, hexA(inks.light, 0.32));
  rg.addColorStop(0.6, hexA(inks.light, 0.08));
  rg.addColorStop(1, hexA(inks.light, 0));
  g.fillStyle = rg;
  g.fillRect(-W, -len * 1.1, W * 2, len * 1.2);

  // mottled drying blotches
  for (let i = 0; i < 9; i++) {
    const x = (rnd() - 0.5) * W * 0.8;
    const y = -len * (0.15 + rnd() * 0.8);
    const r = len * (0.06 + rnd() * 0.16);
    const bg = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.55;
    bg.addColorStop(0, hexA(dark ? inks.dark : inks.light, dark ? 0.18 : 0.14));
    bg.addColorStop(1, hexA(dark ? inks.dark : inks.light, 0));
    g.fillStyle = bg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // veins fanning from the claw
  const veins = shape === 1 ? 7 : 11;
  for (let i = 0; i < veins; i++) {
    const f = i / (veins - 1) - 0.5;
    const ex = f * W * (shape === 1 ? 0.8 : 0.95);
    const ey = -len * (0.86 + rnd() * 0.12 - Math.abs(f) * 0.25);
    g.beginPath();
    g.moveTo(f * W * 0.06, -len * 0.02);
    g.quadraticCurveTo(f * W * 0.35 + (rnd() - 0.5) * W * 0.05, -len * 0.45, ex, ey);
    g.strokeStyle = hexA(inks.dark, 0.2 + rnd() * 0.12);
    g.lineWidth = Math.max(0.5, len * 0.009);
    g.stroke();
    g.strokeStyle = hexA(inks.light, 0.14);
    g.lineWidth = Math.max(0.35, len * 0.005);
    g.beginPath();
    g.moveTo(f * W * 0.06 + 0.6, -len * 0.02);
    g.quadraticCurveTo(f * W * 0.35 + 0.6, -len * 0.45, ex + 0.6, ey);
    g.stroke();
  }

  // a fold/crease or two from pressing
  for (let i = 0; i < 2; i++) {
    const x0 = (rnd() - 0.5) * W * 0.9;
    const y0 = -len * (0.25 + rnd() * 0.6);
    const x1 = x0 + (rnd() - 0.5) * W * 0.8;
    const y1 = y0 - len * (rnd() * 0.3);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.strokeStyle = hexA(inks.dark, 0.16);
    g.lineWidth = Math.max(0.6, len * 0.012);
    g.stroke();
    g.beginPath();
    g.moveTo(x0 + 0.8, y0 + 0.8);
    g.lineTo(x1 + 0.8, y1 + 0.8);
    g.strokeStyle = hexA(inks.light, 0.16);
    g.lineWidth = Math.max(0.4, len * 0.007);
    g.stroke();
  }

  // the folded-over shoulder of shape 3
  if (shape === 3) {
    g.beginPath();
    g.moveTo(W * 0.5, -len * 0.62);
    g.quadraticCurveTo(W * 0.12, -len * 0.72, W * 0.18, -len * 1.0);
    g.lineTo(W * 0.6, -len * 1.0);
    g.closePath();
    g.fillStyle = hexA(inks.dark, 0.22);
    g.fill();
  }

  // dried rim: pigment pools just inside the edge (soft, not an outline)
  tracePath(g, outline, map);
  g.strokeStyle = hexA(inks.dark, 0.32);
  g.lineWidth = Math.max(1.2, len * 0.05);
  g.stroke();
  g.restore();
  tracePath(g, outline, map);
  g.strokeStyle = hexA(inks.dark, 0.22);
  g.lineWidth = Math.max(0.5, len * 0.008);
  g.stroke();
  g.restore();
}

/** a whole pressed flower head, centred at (cx, cy), radius r (px) */
export function drawFlower(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  kind: FlowerKind,
  inks: Inks,
  seed: number,
) {
  const rnd = mulberry32(seed);
  const n = kind === 'cosmos' ? 8 : kind === 'anemone' ? 6 : 5;
  const a0 = rnd() * Math.PI * 2;
  const shape: PetalShape = kind === 'cosmos' ? 1 : kind === 'anemone' ? 2 : 0;
  const wScale = kind === 'cosmos' ? 1.0 : kind === 'anemone' ? 1.0 : 1.05;
  // back layer first so the overlaps read as layered tissue
  const order = Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5);
  for (const i of order) {
    const a = a0 + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.18;
    const len = r * (0.86 + rnd() * 0.16);
    const inner = r * (kind === 'blossom' ? 0.08 : 0.14);
    drawPetal(
      g,
      cx + Math.cos(a) * inner,
      cy + Math.sin(a) * inner,
      len,
      a + Math.PI / 2,
      shape,
      inks,
      seed * 13 + i * 7,
      wScale,
      0.9,
    );
  }
  // centre: a dark domed disc with a ring of dried stamens
  const cr = r * (kind === 'anemone' ? 0.24 : kind === 'blossom' ? 0.13 : 0.18);
  const dg = g.createRadialGradient(cx - cr * 0.3, cy - cr * 0.3, cr * 0.1, cx, cy, cr);
  if (kind === 'blossom') {
    dg.addColorStop(0, '#c99a45');
    dg.addColorStop(1, '#7a5420');
  } else {
    dg.addColorStop(0, '#4a1a12');
    dg.addColorStop(1, '#1d0605');
  }
  g.fillStyle = dg;
  g.beginPath();
  g.arc(cx, cy, cr, 0, Math.PI * 2);
  g.fill();
  const dots = kind === 'anemone' ? 26 : 22;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * Math.PI * 2 + rnd() * 0.3;
    if (kind === 'blossom' && i > 10) break;
    const rr = cr * (kind === 'anemone' ? 1.05 + rnd() * 0.35 : kind === 'blossom' ? 0.9 + rnd() * 0.5 : 0.65 + rnd() * 0.45);
    g.fillStyle = kind === 'anemone' ? hexA('#140303', 0.85) : hexA(kind === 'blossom' ? '#8a5f22' : '#b07a3a', 0.85);
    g.beginPath();
    g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, Math.max(0.6, r * 0.028), 0, Math.PI * 2);
    g.fill();
  }
}

function hexA(hex: string, a: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const gg = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${gg},${b},${a})`;
}

/* ───────────────────────── sprites & atlas ───────────────────────── */

export type InkName = keyof typeof PRESSED_INKS;
export type FlowerKind = 'cosmos' | 'anemone' | 'blossom';

/** a single petal sprite (canvas), tip up, base at the bottom centre */
export function petalSprite(shape: PetalShape, ink: InkName, seed: number, px = 96): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(px * 0.8);
  c.height = px;
  const g = c.getContext('2d')!;
  drawPetal(g, c.width / 2, px * 0.97, px * 0.9, 0, shape, PRESSED_INKS[ink], seed, shape === 1 ? 0.95 : 0.86);
  return c;
}

export function flowerSprite(kind: FlowerKind, ink: InkName, seed: number, px = 160): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  drawFlower(g, px / 2, px / 2, px * 0.46, kind, PRESSED_INKS[ink], seed);
  return c;
}

export interface AtlasCell {
  /** uv rect in the atlas: u0, v0 (bottom-left, three convention), u1, v1 */
  uv: [number, number, number, number];
  /** width / height of the drawn content box */
  aspect: number;
  kind: 'petal' | 'flower';
  ink: InkName;
}

/**
 * Atlas for the 3D system: 16 petal cells (4 shapes × cherry/wine/rosewood/cream) in two rows of
 * 128 px, and 4 flower cells of 256 px below them. 1024 × 512.
 */
export function buildPressedAtlas(): { canvas: HTMLCanvasElement; cells: AtlasCell[] } {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const cells: AtlasCell[] = [];
  const inks: InkName[] = ['cherry', 'wine', 'rosewood', 'cream'];
  // loose petals: the broad shapes only (the cosmos wedge reads as a shard when it's small)
  const shapes: PetalShape[] = [0, 2, 3, 0];
  let k = 0;
  for (const ink of inks) {
    for (const shape of shapes) {
      const col = k % 8;
      const row = Math.floor(k / 8);
      const x = col * 128;
      const y = row * 128;
      const len = 116;
      const ws = shape === 1 ? 0.95 : 1.0;
      drawPetal(g, x + 64, y + 122, len, 0, shape, PRESSED_INKS[ink], 101 + k * 17, ws);
      cells.push({ uv: [x / W, 1 - (y + 128) / H, (x + 128) / W, 1 - y / H], aspect: 1, kind: 'petal', ink });
      k++;
    }
  }
  const flowers: [FlowerKind, InkName][] = [
    ['cosmos', 'cherry'],
    ['anemone', 'wine'],
    ['cosmos', 'rosewood'],
    ['blossom', 'cream'],
  ];
  flowers.forEach(([kind, ink], i) => {
    const x = i * 256;
    const y = 256;
    drawFlower(g, x + 128, y + 128, kind === 'blossom' ? 96 : kind === 'cosmos' ? 100 : 108, kind, PRESSED_INKS[ink], 700 + i * 31);
    cells.push({ uv: [x / W, 0, (x + 256) / W, 256 / H], aspect: 1, kind: 'flower', ink });
  });
  return { canvas: c, cells };
}
