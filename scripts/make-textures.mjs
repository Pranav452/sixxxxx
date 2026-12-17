#!/usr/bin/env node
/**
 * KIT-A — procedural, deterministic material textures for the scrapbook → public/tex/*.webp
 *
 *   node scripts/make-textures.mjs            # everything
 *   node scripts/make-textures.mjs crumpled   # only names containing "crumpled"
 *   node scripts/make-textures.mjs --preview  # also writes 100% PNG crops to .shots/kit-a/tex/
 *
 * Everything is pure JS math (seeded PRNG + periodic gradient noise) so the output is identical on every run.
 * Tiles marked `tile` wrap seamlessly (periodic noise + wrapped strokes). Light is always from the upper-left,
 * matching the soft key light of the pin (shadows fall down/right).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve('public/tex');
const PREVIEW = path.resolve('.shots/kit-a/tex');
fs.mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2);
const wantPreview = args.includes('--preview');
const only = args.filter((a) => !a.startsWith('--'));

/* ───────────────────────────── math ───────────────────────────── */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const rr = (rng, [a, b]) => a + (b - a) * rng();
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** periodic 2D gradient noise, ≈ [-1, 1]; periods (px, py) in lattice cells, up to 4096 */
function makePerlin(seed) {
  const N = 4096;
  const rnd = mulberry32(seed);
  const perm = new Int32Array(N);
  for (let i = 0; i < N; i++) perm[i] = i;
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  const gx = new Float32Array(N);
  const gy = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, px, py) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const x0 = ((xi % px) + px) % px;
    const y0 = ((yi % py) + py) % py;
    const x1 = (x0 + 1) % px;
    const y1 = (y0 + 1) % py;
    const p0 = perm[x0 % N];
    const p1 = perm[x1 % N];
    const h00 = perm[(p0 + y0) % N];
    const h10 = perm[(p1 + y0) % N];
    const h01 = perm[(p0 + y1) % N];
    const h11 = perm[(p1 + y1) % N];
    const d00 = gx[h00] * xf + gy[h00] * yf;
    const d10 = gx[h10] * (xf - 1) + gy[h10] * yf;
    const d01 = gx[h01] * xf + gy[h01] * (yf - 1);
    const d11 = gx[h11] * (xf - 1) + gy[h11] * (yf - 1);
    const u = fade(xf);
    const v = fade(yf);
    const a = d00 + (d10 - d00) * u;
    const b = d01 + (d11 - d01) * u;
    return (a + (b - a) * v) * 1.42;
  };
}

/** fractal noise field, periodic over the texture (cells = lattice cells across the width at octave 0) */
function fbmField(W, H, seed, cells, octaves = 4, gain = 0.5) {
  const noise = makePerlin(seed);
  const out = new Float32Array(W * H);
  let norm = 0;
  for (let o = 0, amp = 1; o < octaves; o++, amp *= gain) norm += amp;
  for (let o = 0, amp = 1, c = cells; o < octaves; o++, amp *= gain, c *= 2) {
    const cx = Math.max(1, Math.round(c));
    const cy = Math.max(1, Math.round((c * H) / W));
    const sx = cx / W;
    const sy = cy / H;
    const a = amp / norm;
    for (let y = 0; y < H; y++) {
      const ny = y * sy;
      for (let x = 0; x < W; x++) out[y * W + x] += a * noise(x * sx, ny, cx, cy);
    }
  }
  return out;
}

/** separable box blur, `passes` times (≈ gaussian), wrapping or clamped edges */
function blur(buf, W, H, r, passes = 2, wrap = true) {
  if (r <= 0) return buf;
  let src = buf;
  let dst = new Float32Array(W * H);
  const n = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < H; y++) {
      const row = y * W;
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const xx = wrap ? (k + W) % W : clamp(k, 0, W - 1);
        acc += src[row + xx];
      }
      for (let x = 0; x < W; x++) {
        dst[row + x] = acc / n;
        const xo = x - r;
        const xi = x + r + 1;
        acc -= src[row + (wrap ? (xo + W) % W : clamp(xo, 0, W - 1))];
        acc += src[row + (wrap ? xi % W : clamp(xi, 0, W - 1))];
      }
    }
    [src, dst] = [dst, src];
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const yy = wrap ? (k + H) % H : clamp(k, 0, H - 1);
        acc += src[yy * W + x];
      }
      for (let y = 0; y < H; y++) {
        dst[y * W + x] = acc / n;
        const yo = y - r;
        const yi = y + r + 1;
        acc -= src[(wrap ? (yo + H) % H : clamp(yo, 0, H - 1)) * W + x];
        acc += src[(wrap ? yi % H : clamp(yi, 0, H - 1)) * W + x];
      }
    }
    [src, dst] = [dst, src];
  }
  return src;
}

/** deposit a soft round dot (gaussian-ish) — the brush for fibres, flecks and dots */
function splat(buf, W, H, x, y, rad, amp, wrap = true) {
  const R = Math.ceil(rad * 1.6) + 1;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const inv = 1 / (rad * rad);
  for (let dy = -R; dy <= R; dy++) {
    let yy = yi + dy;
    if (wrap) yy = ((yy % H) + H) % H;
    else if (yy < 0 || yy >= H) continue;
    const fy = yi + dy + 0.5 - y;
    for (let dx = -R; dx <= R; dx++) {
      let xx = xi + dx;
      if (wrap) xx = ((xx % W) + W) % W;
      else if (xx < 0 || xx >= W) continue;
      const fx = xi + dx + 0.5 - x;
      const d2 = (fx * fx + fy * fy) * inv;
      if (d2 > 2.6) continue;
      buf[yy * W + xx] += amp * Math.exp(-d2 * 1.6);
    }
  }
}

/** short curved strokes: paper fibres, felt hairs, cracks */
function fibres(buf, W, H, rng, o) {
  const step = 0.7;
  for (let i = 0; i < o.count; i++) {
    let x = rng() * W;
    let y = rng() * H;
    let ang = o.dir != null ? o.dir + (rng() - 0.5) * (o.spread ?? 0.6) : rng() * Math.PI * 2;
    const L = rr(rng, o.len);
    const wd = rr(rng, o.width);
    const sign = rng() < (o.darkRatio ?? 0.5) ? -1 : 1;
    const amp = sign * rr(rng, o.amp);
    const curv = (rng() - 0.5) * (o.curve ?? 1.5);
    const steps = Math.max(2, Math.ceil(L / step));
    const k = step / (wd * 1.25);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const taper = Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.02));
      splat(buf, W, H, x, y, wd, amp * k * taper, o.wrap ?? true);
      ang += (curv * step) / Math.max(L, 1) + (rng() - 0.5) * 0.08;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
    }
  }
}

const LIGHT = (() => {
  const v = [-0.5, -0.62, 0.6];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();

/** lambert shading of a height field relative to a flat surface (1 = flat) */
function shade(h, W, H, strength, wrap = true) {
  const out = new Float32Array(W * H);
  const [lx, ly, lz] = LIGHT;
  for (let y = 0; y < H; y++) {
    const ym = wrap ? ((y - 1 + H) % H) * W : Math.max(0, y - 1) * W;
    const yp = wrap ? ((y + 1) % H) * W : Math.min(H - 1, y + 1) * W;
    for (let x = 0; x < W; x++) {
      const xm = wrap ? (x - 1 + W) % W : Math.max(0, x - 1);
      const xp = wrap ? (x + 1) % W : Math.min(W - 1, x + 1);
      const dx = ((h[y * W + xp] - h[y * W + xm]) / 2) * strength;
      const dy = ((h[yp + x] - h[ym + x]) / 2) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      out[y * W + x] = Math.max(0, (-dx * lx - dy * ly + lz) * inv) / lz;
    }
  }
  return out;
}

/* ───────────────────────────── output ───────────────────────────── */

const made = [];
async function save(name, W, H, px, { alpha = false, quality = 80, preview = true } = {}) {
  const ch = alpha ? 4 : 3;
  const buf = Buffer.alloc(W * H * ch);
  for (let i = 0, j = 0; i < W * H; i++, j += ch) {
    buf[j] = clamp(Math.round(px[i * 4]), 0, 255);
    buf[j + 1] = clamp(Math.round(px[i * 4 + 1]), 0, 255);
    buf[j + 2] = clamp(Math.round(px[i * 4 + 2]), 0, 255);
    if (alpha) buf[j + 3] = clamp(Math.round(px[i * 4 + 3]), 0, 255);
  }
  const file = path.join(OUT, `${name}.webp`);
  await sharp(buf, { raw: { width: W, height: H, channels: ch } })
    .webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true })
    .toFile(file);
  const kb = Math.round(fs.statSync(file).size / 1024);
  made.push(`${name}.webp ${W}×${H} ${kb} KB`);
  console.log(`  ✓ ${name}.webp  ${W}×${H}  ${kb} KB`);
  if (wantPreview && preview) {
    fs.mkdirSync(PREVIEW, { recursive: true });
    const cw = Math.min(W, 640);
    const chh = Math.min(H, 640);
    await sharp(buf, { raw: { width: W, height: H, channels: ch } })
      .extract({ left: 0, top: 0, width: cw, height: chh })
      .png()
      .toFile(path.join(PREVIEW, `${name}.png`));
    // tiled 2×2 at half size: seams would show as a cross in the middle
    await sharp(buf, { raw: { width: W, height: H, channels: ch } })
      .resize(Math.round(W / 2), Math.round(H / 2))
      .png()
      .toBuffer()
      .then((half) =>
        sharp({ create: { width: W, height: H, channels: ch, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
          .composite([
            { input: half, left: 0, top: 0 },
            { input: half, left: Math.round(W / 2), top: 0 },
            { input: half, left: 0, top: Math.round(H / 2) },
            { input: half, left: Math.round(W / 2), top: Math.round(H / 2) },
          ])
          .resize(Math.min(W, 800))
          .png()
          .toFile(path.join(PREVIEW, `${name}-tiled.png`)),
      );
  }
}

/** rgba float pixel buffer from a per-pixel colour function */
function pixels(W, H, fn) {
  const px = new Float32Array(W * H * 4);
  const c = [0, 0, 0, 255];
  for (let i = 0; i < W * H; i++) {
    c[3] = 255;
    fn(i, c);
    px[i * 4] = c[0];
    px[i * 4 + 1] = c[1];
    px[i * 4 + 2] = c[2];
    px[i * 4 + 3] = c[3];
  }
  return px;
}

/* ───────────────────────────── paper ───────────────────────────── */

/**
 * Luminance variation field for a sheet of paper (≈ 0 mean, small ±), seamless.
 *  tooth   – lit surface relief (the grain you see under raking light)
 *  mottle  – cloudy formation of the pulp
 *  fibres  – visible long fibres (light + dark)
 *  flecks  – dark inclusions (kraft, recycled board)
 */
function paperField(W, H, seed, o) {
  const rng = mulberry32(seed * 7919 + 13);
  const V = new Float32Array(W * H);
  if (o.tooth) {
    const h = fbmField(W, H, seed + 11, o.toothCells ?? 220, 3, 0.55);
    if (o.toothCells2) {
      const h2 = fbmField(W, H, seed + 12, o.toothCells2, 2, 0.5);
      for (let i = 0; i < W * H; i++) h[i] += h2[i] * (o.tooth2Mix ?? 0.6);
    }
    const s = shade(h, W, H, o.toothRelief ?? 3);
    for (let i = 0; i < W * H; i++) V[i] += (s[i] - 1) * o.tooth;
  }
  if (o.mottle) {
    const m = fbmField(W, H, seed + 21, o.mottleCells ?? 5, 5, 0.55);
    for (let i = 0; i < W * H; i++) V[i] += m[i] * o.mottle;
  }
  if (o.cloud) {
    // finer pulp "flocculation"
    const m = fbmField(W, H, seed + 22, o.cloudCells ?? 40, 3, 0.5);
    for (let i = 0; i < W * H; i++) V[i] += m[i] * o.cloud;
  }
  if (o.fibres) {
    const f = new Float32Array(W * H);
    fibres(f, W, H, rng, o.fibres);
    if (o.fibres2) fibres(f, W, H, rng, o.fibres2);
    for (let i = 0; i < W * H; i++) V[i] += f[i];
  }
  if (o.flecks) {
    const f = new Float32Array(W * H);
    for (let k = 0; k < o.flecks.count; k++) {
      const x = rng() * W;
      const y = rng() * H;
      const r = rr(rng, o.flecks.size);
      const a = -rr(rng, o.flecks.amp);
      const n = 1 + Math.floor(rng() * 3);
      for (let j = 0; j < n; j++) splat(f, W, H, x + (rng() - 0.5) * r * 2, y + (rng() - 0.5) * r * 2, r * (0.5 + rng() * 0.6), a);
    }
    for (let i = 0; i < W * H; i++) V[i] += f[i];
  }
  if (o.grain) {
    for (let i = 0; i < W * H; i++) V[i] += (rng() + rng() - 1) * o.grain;
  }
  return V;
}

/** colourise a variation field: rgb = base·(1+v) with an optional warm/cool drift in the mottling */
function paperPixels(W, H, V, base, o = {}) {
  const [r, g, b] = hex(base);
  const tint = o.tintField;
  const tintRGB = o.tint ?? [0, 0, 0];
  return pixels(W, H, (i, c) => {
    const v = 1 + V[i];
    const t = tint ? clamp(0.5 + tint[i] * 0.8) - 0.5 : 0; // warm ↔ neutral drift, never green
    c[0] = r * v + tintRGB[0] * t;
    c[1] = g * v + tintRGB[1] * t;
    c[2] = b * v + tintRGB[2] * t;
  });
}

const PAPER_PRESETS = {
  cream: {
    tooth: 0.05,
    toothCells: 200,
    toothCells2: 60,
    tooth2Mix: 0.5,
    toothRelief: 3.2,
    mottle: 0.018,
    cloud: 0.012,
    fibres: { count: 2600, len: [8, 46], width: [0.45, 0.9], amp: [0.012, 0.03], curve: 2.2, darkRatio: 0.45 },
    fibres2: { count: 260, len: [20, 70], width: [0.5, 0.8], amp: [0.02, 0.04], curve: 3, darkRatio: 0.7 },
    flecks: { count: 70, size: [0.5, 1.1], amp: [0.05, 0.14] },
    grain: 0.006,
  },
  rough: {
    tooth: 0.085,
    toothCells: 110,
    toothCells2: 34,
    tooth2Mix: 0.9,
    toothRelief: 3.6,
    mottle: 0.02,
    cloud: 0.012,
    fibres: { count: 1800, len: [8, 40], width: [0.45, 0.9], amp: [0.012, 0.028], curve: 2.2, darkRatio: 0.45 },
    flecks: { count: 50, size: [0.5, 1.0], amp: [0.04, 0.1] },
    grain: 0.006,
  },
  cool: {
    tooth: 0.032,
    toothCells: 240,
    toothRelief: 3,
    mottle: 0.01,
    cloud: 0.008,
    fibres: { count: 1600, len: [8, 36], width: [0.4, 0.8], amp: [0.008, 0.02], curve: 2, darkRatio: 0.4 },
    flecks: { count: 25, size: [0.4, 0.9], amp: [0.04, 0.1] },
    grain: 0.005,
  },
  kraft: {
    tooth: 0.05,
    toothCells: 200,
    toothRelief: 3,
    mottle: 0.05,
    mottleCells: 6,
    cloud: 0.035,
    cloudCells: 36,
    fibres: { count: 5200, len: [10, 60], width: [0.5, 1.1], amp: [0.03, 0.075], curve: 2.4, darkRatio: 0.55 },
    fibres2: { count: 700, len: [30, 110], width: [0.6, 1.0], amp: [0.04, 0.08], curve: 3, darkRatio: 0.35 },
    flecks: { count: 900, size: [0.5, 1.6], amp: [0.12, 0.38] },
    grain: 0.012,
  },
  newsprint: {
    tooth: 0.03,
    toothCells: 260,
    toothRelief: 3,
    mottle: 0.03,
    mottleCells: 4,
    cloud: 0.022,
    cloudCells: 50,
    fibres: { count: 4200, len: [6, 30], width: [0.4, 0.8], amp: [0.015, 0.04], curve: 2.5, darkRatio: 0.6 },
    flecks: { count: 380, size: [0.4, 1.0], amp: [0.06, 0.2] },
    grain: 0.012,
  },
  // dyed construction / text-weight stock: smooth, cloudy formation, visible fibres, little tooth
  stock: {
    tooth: 0.018,
    toothCells: 260,
    toothRelief: 3,
    mottle: 0.03,
    mottleCells: 5,
    cloud: 0.022,
    cloudCells: 34,
    fibres: { count: 3600, len: [8, 44], width: [0.45, 0.9], amp: [0.018, 0.045], curve: 2.3, darkRatio: 0.42 },
    fibres2: { count: 380, len: [20, 70], width: [0.5, 0.85], amp: [0.03, 0.05], curve: 3, darkRatio: 0.3 },
    flecks: { count: 60, size: [0.5, 1.0], amp: [0.06, 0.14] },
    grain: 0.008,
  },
  board: {
    tooth: 0.06,
    toothCells: 180,
    toothRelief: 3,
    mottle: 0.05,
    cloud: 0.05,
    cloudCells: 30,
    fibres: { count: 6000, len: [6, 40], width: [0.5, 1.2], amp: [0.04, 0.09], curve: 3, darkRatio: 0.5 },
    flecks: { count: 2600, size: [0.5, 1.8], amp: [0.08, 0.35] },
    grain: 0.016,
  },
};

async function paperTexture(name, base, preset, seed, o = {}) {
  const W = o.size ?? 1024;
  const H = o.size ?? 1024;
  const V = paperField(W, H, seed, PAPER_PRESETS[preset]);
  let tintField;
  if (o.tint) tintField = fbmField(W, H, seed + 99, 3, 4, 0.5);
  await save(name, W, H, paperPixels(W, H, V, base, { tintField, tint: o.tint }), { quality: o.quality ?? 80 });
}

/** neutral 50 % grey detail map — CSS `background-blend-mode: overlay` turns any colour into textured paper */
async function overlayTexture(name, preset, seed, gainLevels, o = {}) {
  const W = o.size ?? 1024;
  const V = paperField(W, W, seed, PAPER_PRESETS[preset]);
  const px = pixels(W, W, (i, c) => {
    const v = 128 + V[i] * gainLevels;
    c[0] = c[1] = c[2] = v;
  });
  await save(name, W, W, px, { quality: o.quality ?? 82 });
}

/* ───────────────────────────── crumpled ───────────────────────────── */

let crumpleCache = null;
/**
 * Height field of a crumpled-then-flattened sheet: hundreds of local folds (mountain/valley creases) at three
 * scales. Each fold is a sharp ridge along a segment whose influence fades out sideways and at its ends, which
 * gives the faceted look with crease networks of real crumpled paper. Not tileable (used with `cover`).
 */
function crumpleHeight(W, H, seed) {
  if (crumpleCache && crumpleCache.key === `${W}:${H}:${seed}`) return crumpleCache.h;
  const rng = mulberry32(seed);
  const h = new Float32Array(W * H);
  const scales = [
    { n: 10, len: [700, 1500], w: [140, 280], s: [0.05, 0.1], pow: 2.2 },
    { n: 140, len: [220, 640], w: [50, 120], s: [0.07, 0.17], pow: 1.6 },
    { n: 1000, len: [60, 220], w: [14, 40], s: [0.06, 0.18], pow: 1.4 },
    { n: 2600, len: [16, 70], w: [4, 11], s: [0.05, 0.14], pow: 1.35 },
  ];
  for (const sc of scales) {
    for (let k = 0; k < sc.n; k++) {
      const cx = rng() * W;
      const cy = rng() * H;
      const ang = rng() * Math.PI;
      const L = rr(rng, sc.len) / 2;
      const Wd = rr(rng, sc.w);
      const s = rr(rng, sc.s) * (rng() < 0.5 ? -1 : 1);
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const nx = -uy;
      const ny = ux;
      const hx = Math.abs(ux) * L + Math.abs(nx) * Wd;
      const hy = Math.abs(uy) * L + Math.abs(ny) * Wd;
      const x0 = Math.max(0, Math.floor(cx - hx));
      const x1 = Math.min(W - 1, Math.ceil(cx + hx));
      const y0 = Math.max(0, Math.floor(cy - hy));
      const y1 = Math.min(H - 1, Math.ceil(cy + hy));
      const endFade = L * 0.5;
      const pw = sc.pow;
      const norm = (s * Wd) / pw;
      for (let y = y0; y <= y1; y++) {
        const ry = y - cy;
        for (let x = x0; x <= x1; x++) {
          const rx = x - cx;
          const t = Math.abs(rx * ux + ry * uy);
          if (t > L) continue;
          const d = Math.abs(rx * nx + ry * ny);
          if (d > Wd) continue;
          const wa = t < L - endFade ? 1 : smooth(0, 1, (L - t) / endFade);
          h[y * W + x] += norm * wa * Math.pow(1 - d / Wd, pw);
        }
      }
    }
  }
  // soft overall undulation so it doesn't read as perfectly flat between folds
  const und = fbmField(W, H, seed + 5, 3, 4, 0.5);
  for (let i = 0; i < W * H; i++) h[i] += und[i] * 10;
  // bend every crease a little: resample through a smooth displacement field (real folds are never ruler-straight)
  const wx = fbmField(W, H, seed + 6, 7, 3, 0.5);
  const wy = fbmField(W, H, seed + 7, 7, 3, 0.5);
  const hw = new Float32Array(W * H);
  const A = 16;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const sx = clamp(x + wx[i] * A, 0, W - 1.001);
      const sy = clamp(y + wy[i] * A, 0, H - 1.001);
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const j = y0 * W + x0;
      const a = h[j] + (h[j + 1] - h[j]) * fx;
      const b = h[j + W] + (h[j + W + 1] - h[j + W]) * fx;
      hw[i] = a + (b - a) * fy;
    }
  crumpleCache = { key: `${W}:${H}:${seed}`, h: hw };
  return hw;
}

/** key light from the upper-left plus a weaker fill from the upper-right, so folds in every direction read */
function shade2(h, W, H, strength) {
  const a = shade(h, W, H, strength, false);
  const [lx, ly, lz] = [0.55, -0.5, 0.67].map((c, _i, v) => c / Math.hypot(...v));
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const dx = ((h[i + 1] - h[i - 1]) / 2) * strength;
      const dy = ((h[i + W] - h[i - W]) / 2) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const b = Math.max(0, (-dx * lx - dy * ly + lz) * inv) / lz;
      a[i] = a[i] * 0.72 + b * 0.28;
    }
  return a;
}

/** curvature (laplacian) — positive in valleys, negative on ridges */
function laplacian(h, W, H) {
  const out = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      out[i] = h[i - 1] + h[i + 1] + h[i - W] + h[i + W] - 4 * h[i];
    }
  return out;
}

async function crumpledTexture(name, base, o) {
  const W = 1536;
  const H = 1536;
  const h0 = crumpleHeight(W, H, 4242);
  // fine paper tooth on top of the folds so it reads as paper, not satin
  const tooth = fbmField(W, H, 4243, 260, 2, 0.5);
  const h = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) h[i] = h0[i] + tooth[i] * 0.22;
  const s = shade2(h, W, H, o.relief ?? 1.0);
  const lap = laplacian(h, W, H);
  const fineRng = mulberry32(77);
  const V = paperField(W, H, 31, {
    fibres: { count: 3000, len: [6, 30], width: [0.4, 0.8], amp: [0.02, 0.05], curve: 2, darkRatio: 0.4, wrap: false },
    cloud: 0.03,
    cloudCells: 30,
    grain: 0.01,
  });
  const crackN = fbmField(W, H, 61, 24, 3, 0.5);
  const [r, g, b] = hex(base);
  const [hr, hg, hb] = hex(o.sheen);
  const [cr, cg, cb] = hex(o.crack ?? o.sheen);
  const px = pixels(W, H, (i, c) => {
    const sh = s[i];
    // ambient + diffuse — darker colours need more contrast to read creases
    const amb = o.ambient ?? 0.45;
    const d = amb + (1 - amb) * sh;
    let R = r * d;
    let G = g * d;
    let B = b * d;
    // waxy sheen on facets that face the light
    const sp = Math.pow(clamp((sh - 1.05) / 0.6), 1.6) * (o.sheenAmt ?? 0.35);
    R = lerp(R, hr, sp);
    G = lerp(G, hg, sp);
    B = lerp(B, hb, sp);
    // micro-cracks of the coloured surface on sharp ridges (lighter core shows through)
    const ridge = clamp((-lap[i] - (o.crackThreshold ?? 0.9)) / 2.5) * clamp(0.4 + crackN[i] * 1.6);
    const ck = ridge * (o.crackAmt ?? 0.35);
    R = lerp(R, cr, ck);
    G = lerp(G, cg, ck);
    B = lerp(B, cb, ck);
    const v = 1 + V[i] + (fineRng() - 0.5) * 0.015;
    c[0] = R * v;
    c[1] = G * v;
    c[2] = B * v;
  });
  await save(name, W, H, px, { quality: o.quality ?? 82 });
}

/* ───────────────────────────── printed sheets ───────────────────────────── */

/** grid paper tile: 16 cells of 64 px; set CSS background-size to (cell·16) */
async function gridTexture() {
  const W = 1024;
  const V = paperField(W, W, 501, PAPER_PRESETS.cool);
  const n = fbmField(W, W, 502, 32, 3, 0.5);
  const [lr, lg, lb] = [96, 128, 146];
  const [r, g, b] = hex('#f5f3ee');
  const px = pixels(W, W, (i, c) => {
    const x = i % W;
    const y = (i / W) | 0;
    const dx = Math.abs(((x + 0.5) % 64) - 0.5);
    const dy = Math.abs(((y + 0.5) % 64) - 0.5);
    const dd = Math.min(Math.min(dx, 64 - dx), Math.min(dy, 64 - dy));
    const line = clamp(1.25 - dd) * (0.42 + n[i] * 0.12);
    const v = 1 + V[i];
    c[0] = lerp(r * v, lr, line);
    c[1] = lerp(g * v, lg, line);
    c[2] = lerp(b * v, lb, line);
  });
  await save('grid', W, W, px, { quality: 84 });
}

/**
 * a whole ruled notebook sheet, 1024×1536: 36 blue rules every 38 px (first at y=152), red margin at x=150.
 * `lined-holes` has three punched holes (true alpha) for ring binders.
 */
async function linedTextures() {
  const W = 1024;
  const H = 1536;
  const V = paperField(W, H, 601, { ...PAPER_PRESETS.cool, fibres: { ...PAPER_PRESETS.cool.fibres, wrap: false } });
  const n = fbmField(W, H, 602, 40, 3, 0.5);
  const [r, g, b] = hex('#f7f6f1');
  const blue = [120, 160, 212];
  const red = [214, 92, 100];
  const holes = [0.165, 0.5, 0.835].map((f) => [58, Math.round(H * f)]);
  for (const variant of ['lined', 'lined-holes']) {
    const px = pixels(W, H, (i, c) => {
      const x = i % W;
      const y = (i / W) | 0;
      const v = 1 + V[i];
      let R = r * v;
      let G = g * v;
      let B = b * v;
      if (y > 130) {
        const ly = (y - 152 + 3800) % 38;
        const dd = Math.min(ly, 38 - ly);
        const k = clamp(1.3 - dd) * (0.62 + n[i] * 0.15);
        R = lerp(R, blue[0], k);
        G = lerp(G, blue[1], k);
        B = lerp(B, blue[2], k);
      }
      const dm = Math.abs(x - 150);
      const km = clamp(1.4 - dm) * (0.75 + n[i] * 0.12);
      R = lerp(R, red[0], km);
      G = lerp(G, red[1], km);
      B = lerp(B, red[2], km);
      c[0] = R;
      c[1] = G;
      c[2] = B;
      if (variant === 'lined-holes') {
        for (const [hx, hy] of holes) {
          const d = Math.hypot(x - hx, y - hy);
          if (d < 19) c[3] = 255 * clamp(d - 18);
          else if (d < 24) {
            // compressed, slightly grey ring around the punched hole
            const k = (1 - (d - 19) / 5) * 0.07;
            c[0] *= 1 - k;
            c[1] *= 1 - k;
            c[2] *= 1 - k;
          }
        }
      }
    });
    await save(variant, W, H, px, { alpha: variant === 'lined-holes', quality: 84 });
  }
}

/* ───────────────────────────── textiles ───────────────────────────── */

/** plain-weave thread shading: (u along thread 0..1 within float, v across thread 0..1) */
const threadShade = (u, v) => (0.8 + 0.2 * Math.sin(Math.PI * v)) * (0.86 + 0.14 * Math.sin(Math.PI * u));

async function ginghamTexture(name, dark, light, seed) {
  const W = 512;
  const P = 64; // check period → 8 checks per tile
  const T = 4; // thread pitch
  const D = hex(dark);
  const L = hex(light);
  const rng = mulberry32(seed);
  const warpVar = Array.from({ length: W / T }, () => 1 + (rng() - 0.5) * 0.08);
  const weftVar = Array.from({ length: W / T }, () => 1 + (rng() - 0.5) * 0.08);
  const fuzz = fbmField(W, W, seed + 1, 64, 3, 0.5);
  const lum = new Float32Array(W * W * 3);
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const wi = Math.floor(x / T);
      const fi = Math.floor(y / T);
      const warpRed = x % P < P / 2;
      const weftRed = y % P < P / 2;
      const warpTop = (wi + fi) % 2 === 0;
      const col = warpTop ? (warpRed ? D : L) : weftRed ? D : L;
      const sh = warpTop
        ? threadShade((y % T) / T, (x % T) / T) * warpVar[wi]
        : threadShade((x % T) / T, (y % T) / T) * weftVar[fi];
      const k = (y * W + x) * 3;
      const f = 1 + fuzz[y * W + x] * 0.05;
      lum[k] = col[0] * sh * f;
      lum[k + 1] = col[1] * sh * f;
      lum[k + 2] = col[2] * sh * f;
    }
  // slight softening so the weave doesn't moiré when scaled down
  const chans = [0, 1, 2].map((c) => {
    const b = new Float32Array(W * W);
    for (let i = 0; i < W * W; i++) b[i] = lum[i * 3 + c];
    const bl = blur(b, W, W, 1, 1);
    for (let i = 0; i < W * W; i++) b[i] = b[i] * 0.55 + bl[i] * 0.45;
    return b;
  });
  const px = pixels(W, W, (i, c) => {
    c[0] = chans[0][i];
    c[1] = chans[1][i];
    c[2] = chans[2][i];
  });
  await save(name, W, W, px, { quality: 84 });
}

async function denimTexture() {
  const W = 1024;
  const T = 3;
  const nThreads = W / T;
  const rng = mulberry32(808);
  const noise = makePerlin(812);
  const threadOff = Array.from({ length: Math.ceil(nThreads) + 1 }, () => rng() * 100);
  const threadVar = Array.from({ length: Math.ceil(nThreads) + 1 }, () => 0.85 + rng() * 0.3);
  const wash = fbmField(W, W, 809, 3, 5, 0.55); // stone-wash fading
  const fuzz = new Float32Array(W * W);
  fibres(fuzz, W, W, rng, { count: 14000, len: [3, 12], width: [0.4, 0.7], amp: [0.06, 0.16], curve: 2, darkRatio: 0.15 });
  const fz = blur(fuzz, W, W, 1, 1);
  const indigo = hex('#2a4677');
  const deep = hex('#182c52');
  const pale = hex('#7d97bd');
  const weft = hex('#d6d6cf');
  const lum = new Float32Array(W * W * 3);
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const wi = Math.floor(x / T);
      const fi = Math.floor(y / T);
      const warpTop = (((wi - fi) % 4) + 4) % 4 !== 0; // 3/1 right-hand twill
      // per-thread slub: brightness wanders slowly along each warp thread (periodic in y)
      const sl = noise(threadOff[wi % threadOff.length], (y / W) * 24, 4096, 24) * 0.5 + 0.5;
      const ws = clamp(0.35 + wash[i] * 1.1);
      let c;
      let sh;
      if (warpTop) {
        const t = clamp(sl * threadVar[wi % threadVar.length]);
        c = [lerp(deep[0], indigo[0], t), lerp(deep[1], indigo[1], t), lerp(deep[2], indigo[2], t)];
        c = c.map((v, k) => lerp(v, pale[k], ws * 0.55 + Math.pow(sl, 4) * 0.25));
        sh = threadShade(((y % (T * 3)) / (T * 3)) % 1, (x % T) / T);
      } else {
        c = weft.map((v, k) => lerp(v, indigo[k], 0.32 - ws * 0.12));
        sh = threadShade((x % T) / T, (y % T) / T) * 0.96;
      }
      const f = 1 + fz[i] * 1.4;
      lum[i * 3] = c[0] * sh * f;
      lum[i * 3 + 1] = c[1] * sh * f;
      lum[i * 3 + 2] = c[2] * sh * f;
    }
  const px = pixels(W, W, (i, c) => {
    c[0] = lum[i * 3];
    c[1] = lum[i * 3 + 1];
    c[2] = lum[i * 3 + 2];
  });
  await save('denim', W, W, px, { quality: 70 });
}

/** bandhani (tie-dye) — rings of resist dots on deep red cotton */
async function bandhaniTexture() {
  const W = 1024;
  const rng = mulberry32(909);
  const base = hex('#9b1820');
  const dark = hex('#6d0f16');
  const cream = hex('#f1e2c2');
  const yellow = hex('#e3ac3e');
  const weave = fbmField(W, W, 910, 300, 2, 0.5);
  const mott = fbmField(W, W, 911, 6, 4, 0.55);
  const dots = new Float32Array(W * W); // resist amount 0..1
  const dotCol = new Float32Array(W * W); // 0 cream … 1 yellow
  const halo = new Float32Array(W * W); // dye pooled around each dot
  const C = 64;
  const putDot = (cx, cy, rad, yel) => {
    const R = Math.ceil(rad * 2.2);
    const wob = Array.from({ length: 8 }, () => 0.8 + rng() * 0.4);
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const x = ((Math.round(cx) + dx) % W + W) % W;
        const y = ((Math.round(cy) + dy) % W + W) % W;
        const a = Math.atan2(dy, dx);
        const sector = ((a + Math.PI) / (Math.PI * 2)) * 8;
        const s0 = Math.floor(sector) % 8;
        const w = lerp(wob[s0], wob[(s0 + 1) % 8], sector - Math.floor(sector));
        const d = Math.hypot(dx, dy) / (rad * w);
        const i = y * W + x;
        const core = clamp(1.25 - d * 1.1);
        if (core > dots[i]) {
          dots[i] = core;
          dotCol[i] = yel;
        }
        halo[i] = Math.max(halo[i], clamp(1 - Math.abs(d - 1.35) / 0.45) * 0.55);
      }
  };
  for (let gy = 0; gy < W / C; gy++)
    for (let gx = 0; gx < W / C; gx++) {
      const ox = gx * C + (gy % 2 ? C / 2 : 0) + C / 2;
      const oy = gy * C + C / 2;
      const yel = (gx + gy) % 3 === 0 ? 1 : 0;
      const big = (gx + gy * 3) % 4 === 0;
      if (big) {
        // a flower: centre + ring of eight
        putDot(ox + (rng() - 0.5) * 2, oy + (rng() - 0.5) * 2, 3.4, 1 - yel);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + 0.2;
          putDot(ox + Math.cos(a) * 12 + (rng() - 0.5) * 2, oy + Math.sin(a) * 12 + (rng() - 0.5) * 2, 3, yel);
        }
      } else {
        // the classic four-dot 'ekdali' cluster
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          putDot(ox + Math.cos(a) * 5.5 + (rng() - 0.5) * 1.5, oy + Math.sin(a) * 5.5 + (rng() - 0.5) * 1.5, 2.6, 0);
        }
      }
    }
  const px = pixels(W, W, (i, c) => {
    const m = clamp(0.5 + mott[i]);
    let R = lerp(dark[0], base[0], m);
    let G = lerp(dark[1], base[1], m);
    let B = lerp(dark[2], base[2], m);
    const hk = halo[i] * (1 - dots[i]);
    R = lerp(R, dark[0] * 0.8, hk);
    G = lerp(G, dark[1] * 0.8, hk);
    B = lerp(B, dark[2] * 0.8, hk);
    const dc = [lerp(cream[0], yellow[0], dotCol[i]), lerp(cream[1], yellow[1], dotCol[i]), lerp(cream[2], yellow[2], dotCol[i])];
    const dk = dots[i];
    R = lerp(R, dc[0], dk);
    G = lerp(G, dc[1], dk);
    B = lerp(B, dc[2], dk);
    const v = 1 + weave[i] * 0.07;
    c[0] = R * v;
    c[1] = G * v;
    c[2] = B * v;
  });
  await save('bandhani', W, W, px, { quality: 84 });
}

/** book-cloth linen: fine plain weave with slubs and a little wear */
async function linenTexture(name, baseHex, seed) {
  const W = 1024;
  const T = 3;
  const rng = mulberry32(seed);
  const base = hex(baseHex);
  const warpVar = Array.from({ length: W / T + 1 }, () => 1 + (rng() - 0.5) * 0.16);
  const weftVar = Array.from({ length: W / T + 1 }, () => 1 + (rng() - 0.5) * 0.16);
  const slubX = fbmField(W, W, seed + 1, 200, 2, 0.5);
  const wear = fbmField(W, W, seed + 2, 5, 5, 0.55);
  const fz = new Float32Array(W * W);
  fibres(fz, W, W, rng, { count: 5000, len: [5, 22], width: [0.4, 0.7], amp: [0.04, 0.1], curve: 2, darkRatio: 0.3 });
  const px = pixels(W, W, (i, c) => {
    const x = i % W;
    const y = (i / W) | 0;
    const wi = Math.floor(x / T);
    const fi = Math.floor(y / T);
    const warpTop = (wi + fi) % 2 === 0;
    const sh = warpTop
      ? threadShade((y % T) / T, (x % T) / T) * warpVar[wi % (W / T)]
      : threadShade((x % T) / T, (y % T) / T) * weftVar[fi % (W / T)];
    const s = 1 + slubX[i] * 0.1;
    const w = clamp(wear[i] * 1.4 + 0.1) * 0.12;
    const v = sh * s * (1 + fz[i]) * (1 + w);
    c[0] = base[0] * v + w * 60;
    c[1] = base[1] * v + w * 30;
    c[2] = base[2] * v + w * 28;
  });
  await save(name, W, W, px, { quality: 82 });
}

/** felt / chenille — dense matted fibres with a soft lit nap */
async function feltTexture(name, baseHex, seed) {
  const W = 512;
  const rng = mulberry32(seed);
  const f = new Float32Array(W * W);
  fibres(f, W, W, rng, { count: 26000, len: [3, 12], width: [0.45, 0.8], amp: [0.1, 0.22], curve: 3, darkRatio: 0.5 });
  const nap = fbmField(W, W, seed + 1, 90, 3, 0.55);
  const lit = shade(nap, W, W, 5);
  const blot = fbmField(W, W, seed + 2, 4, 4, 0.5);
  const fs2 = blur(f, W, W, 1, 1);
  const base = hex(baseHex);
  const px = pixels(W, W, (i, c) => {
    const v = (1 + fs2[i] * 0.9 + f[i] * 0.3) * (0.82 + 0.18 * lit[i]) * (1 + blot[i] * 0.06);
    c[0] = base[0] * v;
    c[1] = base[1] * v;
    c[2] = base[2] * v;
  });
  await save(name, W, W, px, { quality: 82 });
}

/** masking-tape crepe: fine irregular crinkles running across the tape (vertical in the tile) */
async function crepeTexture() {
  const W = 512;
  const warp = fbmField(W, W, 1201, 6, 3, 0.5);
  const fine = fbmField(W, W, 1202, 180, 2, 0.5);
  const px = pixels(W, W, (i, c) => {
    const x = i % W;
    const u = (x + warp[i] * 30) / 6.4; // ≈ 80 crinkles per tile
    const cr = Math.sin(u * Math.PI * 2) * 0.6 + Math.sin(u * Math.PI * 4.1 + 1.3) * 0.25;
    const v = 128 + cr * 9 + fine[i] * 10;
    c[0] = c[1] = c[2] = v;
  });
  await save('crepe', W, W, px, { quality: 82 });
}

/** photographic film grain (neutral 50 % grey, for overlay / soft-light) */
async function grainTexture() {
  const W = 512;
  const rng = mulberry32(1301);
  const g = new Float32Array(W * W);
  for (let i = 0; i < W * W; i++) g[i] = rng() + rng() + rng() - 1.5;
  const gb = blur(g, W, W, 1, 1);
  const px = pixels(W, W, (i, c) => {
    const v = 128 + (g[i] * 0.55 + gb[i] * 1.6) * 52;
    c[0] = c[1] = c[2] = v;
  });
  await save('grain', W, W, px, { quality: 78 });
}


/* ───────────────────────────── flora (cut-outs with alpha) ───────────────────────────── */

/** RGBA float canvas helpers */
function canvas(W, H) {
  return { W, H, c: new Float32Array(W * H * 3), a: new Float32Array(W * H) };
}
/** composite a premultiplied-ish sample over the canvas: colour rgb (0..255), alpha a */
function over(cv, i, r, g, b, a) {
  if (a <= 0) return;
  const k = i * 3;
  const da = cv.a[i];
  const oa = a + da * (1 - a);
  cv.c[k] = (r * a + cv.c[k] * da * (1 - a)) / oa;
  cv.c[k + 1] = (g * a + cv.c[k + 1] * da * (1 - a)) / oa;
  cv.c[k + 2] = (b * a + cv.c[k + 2] * da * (1 - a)) / oa;
  cv.a[i] = oa;
}
async function saveCutout(name, cv0, shadowBlur = 6) {
  // trim to the alpha bounding box (+ room for the shadow) so the component's box hugs the object
  let x0 = cv0.W;
  let y0 = cv0.H;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < cv0.H; y++)
    for (let x = 0; x < cv0.W; x++)
      if (cv0.a[y * cv0.W + x] > 0.01) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const m = shadowBlur * 3 + 4;
  x0 = Math.max(0, x0 - m);
  y0 = Math.max(0, y0 - m);
  x1 = Math.min(cv0.W - 1, x1 + m);
  y1 = Math.min(cv0.H - 1, y1 + m);
  const W = x1 - x0 + 1;
  const H = y1 - y0 + 1;
  const cv = canvas(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const si = (y + y0) * cv0.W + (x + x0);
      const di = y * W + x;
      cv.a[di] = cv0.a[si];
      cv.c[di * 3] = cv0.c[si * 3];
      cv.c[di * 3 + 1] = cv0.c[si * 3 + 1];
      cv.c[di * 3 + 2] = cv0.c[si * 3 + 2];
    }
  const px = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    px[i * 4] = cv.c[i * 3];
    px[i * 4 + 1] = cv.c[i * 3 + 1];
    px[i * 4 + 2] = cv.c[i * 3 + 2];
    px[i * 4 + 3] = cv.a[i] * 255;
  }
  await save(name, W, H, px, { alpha: true, quality: 88 });
  // soft silhouette for a filter-free drop shadow (the component offsets it in page space)
  const sa = blur(Float32Array.from(cv.a), W, H, shadowBlur, 3, false);
  const sp = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    sp[i * 4] = 38;
    sp[i * 4 + 1] = 26;
    sp[i * 4 + 2] = 18;
    sp[i * 4 + 3] = clamp(sa[i] * 1.15) * 255;
  }
  await save(`${name}-shadow`, W, H, sp, { alpha: true, quality: 70, preview: false });
  console.log(`    cut-out ${name}: ${W}×${H} (aspect h/w ${(H / W).toFixed(4)})`);
}

/** pressed cosmos: eight translucent crimson petals with notched tips and fine veins, dark stamen centre */
async function cosmosFlower() {
  const W = 1024;
  const cv = canvas(W, W);
  const rng = mulberry32(2024);
  const C = W / 2;
  const nz = makePerlin(2025);
  const nz2 = makePerlin(2027);
  const petals = Array.from({ length: 8 }, (_, i) => ({
    a: (i / 8) * Math.PI * 2 + 0.3 + (rng() - 0.5) * 0.14,
    L: 445 * (0.86 + rng() * 0.14),
    Wd: 122 * (0.9 + rng() * 0.18),
    bend: (rng() - 0.5) * 0.14,
    nV: 8 + Math.floor(rng() * 3),
    ph: rng() * 10,
    tone: 0.92 + rng() * 0.14,
    o: rng() * 100,
  }));
  const order = [0, 2, 4, 6, 1, 3, 5, 7];
  const deep = [66, 7, 18];
  const mid = [134, 18, 36];
  const tipC = [158, 34, 52];
  for (const pi of order) {
    const P = petals[pi];
    const ca = Math.cos(P.a);
    const sa = Math.sin(P.a);
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const dx = x + 0.5 - C;
        const dy = y + 0.5 - C;
        const u = dx * ca + dy * sa;
        if (u < -10 || u > P.L + 4) continue;
        let v = -dx * sa + dy * ca;
        v -= (P.bend * u * u) / P.L;
        const t = clamp(u / P.L);
        const halfW = P.Wd * (0.1 + 0.9 * Math.pow(Math.sin((Math.PI / 2) * Math.min(1, t / 0.8)), 0.95));
        const av = Math.abs(v);
        if (av > halfW + 2) continue;
        const vn = clamp(v / halfW, -1, 1);
        // rounded tip with three shallow notches
        const notch = Math.pow(Math.abs(Math.sin((vn + 1) * 1.5 * Math.PI)), 2.2);
        const tip = P.L * (1 - 0.13 * vn * vn - 0.032 * notch);
        const dEdge = Math.min(halfW - av, tip - u);
        if (dEdge < -1.5) continue;
        const i = y * W + x;
        let alpha = clamp((dEdge + 0.8) / 1.6) * 0.93;
        const k1 = smooth(0.02, 0.45, t);
        const k2 = smooth(0.6, 1, t) * 0.5;
        let r = lerp(deep[0], mid[0], k1);
        let g = lerp(deep[1], mid[1], k1);
        let b = lerp(deep[2], mid[2], k1);
        r = lerp(r, tipC[0], k2);
        g = lerp(g, tipC[1], k2);
        b = lerp(b, tipC[2], k2);
        // pressed-petal crinkle: streaks running along the petal
        const wr = nz(u / 70 + P.o, v / 16, 4096, 4096) * 0.6 + nz(u / 24 + P.o, v / 7, 4096, 4096) * 0.4;
        const blotch = nz2(u / 140 + P.o, v / 90, 4096, 4096);
        const phase = (vn * 0.5 + 0.5) * P.nV + wr * 0.35 + P.ph;
        const fr = phase - Math.floor(phase);
        const vein = Math.exp(-((fr - 0.5) * (fr - 0.5)) / 0.006) * (0.2 + 0.8 * t);
        const edgeK = clamp(1 - dEdge / 9);
        const rimK = clamp(1 - dEdge / 2);
        const L = (1 + wr * 0.09 + blotch * 0.08) * P.tone * (1 - vein * 0.14);
        r = r * L * (1 + edgeK * 0.16) * (1 - rimK * 0.22);
        g = g * L * (1 + edgeK * 0.1) * (1 - rimK * 0.22);
        b = b * L * (1 + edgeK * 0.1) * (1 - rimK * 0.22);
        alpha *= 1 - edgeK * 0.18;
        const ov = cv.a[i];
        if (ov > 0) {
          r *= 1 - ov * 0.2;
          g *= 1 - ov * 0.3;
          b *= 1 - ov * 0.26;
        }
        over(cv, i, r, g, b, alpha);
      }
  }
  // stamen centre: dark dome, then filaments / anthers
  const Rc = 70;
  const fine = fbmField(W, W, 2026, 160, 2, 0.5);
  for (let y = C - Rc - 4; y < C + Rc + 4; y++)
    for (let x = C - Rc - 4; x < C + Rc + 4; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
      const rr = Rc * (0.9 + 0.1 * fine[y * W + x]);
      if (d > rr + 1) continue;
      const i = y * W + x;
      const a = clamp(rr + 1 - d) * (d < rr * 0.6 ? 1 : 0.82);
      const dome = 1 - Math.pow(d / rr, 2);
      const hl = clamp(((C - x) * 0.6 + (C - y) * 0.8) / rr) * dome;
      over(cv, i, 46 + hl * 36, 7 + hl * 9, 12 + hl * 8, a * 0.95);
    }
  for (let k = 0; k < 360; k++) {
    const ang = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * Rc * 0.92;
    const x = C + Math.cos(ang) * d;
    const y = C + Math.sin(ang) * d;
    const rad = 2 + rng() * 3;
    const tone = rng();
    for (let yy = Math.floor(y - rad - 1); yy <= y + rad + 1; yy++)
      for (let xx = Math.floor(x - rad - 1); xx <= x + rad + 1; xx++) {
        const dd = Math.hypot(xx + 0.5 - x, yy + 0.5 - y);
        if (dd > rad) continue;
        const sh2 = 1 - dd / rad;
        over(cv, yy * W + xx, lerp(56, 120, tone) * (0.7 + sh2 * 0.5), lerp(10, 34, tone) * (0.7 + sh2 * 0.4), lerp(14, 26, tone), 0.9);
      }
  }
  await saveCutout('flower-cosmos', cv, 7);
}

/** distance from p to a polyline, with the segment parameter */
function polyNearest(pts, x, y) {
  let best = Infinity;
  let bs = 0;
  let side = 0;
  let acc = 0;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const vx = bx - ax;
    const vy = by - ay;
    const l2 = vx * vx + vy * vy;
    const t = clamp(((x - ax) * vx + (y - ay) * vy) / l2);
    const px = ax + vx * t;
    const py = ay + vy * t;
    const d = Math.hypot(x - px, y - py);
    const len = Math.sqrt(l2);
    if (d < best) {
      best = d;
      bs = (acc + t * len) / total;
      side = Math.sign(vx * (y - ay) - vy * (x - ax));
    }
    acc += len;
  }
  return { d: best, s: bs, side };
}

const bez = (p0, p1, p2, p3, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  });

/** dried rosebud on its stem with two curled leaves (like the pin's letter page) */
async function driedRose() {
  const W = 620;
  const H = 1400;
  const cv = canvas(W, H);
  const rng = mulberry32(77);
  const nz = makePerlin(78);
  const fine = fbmField(W, H, 79, 140, 2, 0.5);
  const stem = bez([318, 318], [350, 640], [288, 980], [350, 1385], 160);
  const [lx, ly, lz] = LIGHT;

  /* leaves (behind the stem): dried, curled along the midrib, irregular brown edges */
  const leaves = [
    { s: 0.3, ang: -2.45, L: 150, Wd: 44, curl: 0.55, seed: 1 },
    { s: 0.47, ang: -0.62, L: 134, Wd: 40, curl: -0.5, seed: 2 },
  ];
  for (const lf of leaves) {
    const bi = Math.round(lf.s * (stem.length - 1));
    const [bx, by] = stem[bi];
    const pet = 22;
    const ca = Math.cos(lf.ang);
    const sa = Math.sin(lf.ang);
    const ox = bx + ca * pet;
    const oy = by + sa * pet;
    for (let k = 0; k <= pet + 6; k++) {
      const x = bx + ca * k;
      const y = by + sa * k;
      for (let yy = Math.floor(y - 3); yy <= y + 3; yy++)
        for (let xx = Math.floor(x - 3); xx <= x + 3; xx++) {
          const dd = Math.hypot(xx + 0.5 - x, yy + 0.5 - y);
          if (dd < 2.2) over(cv, yy * W + xx, 96, 84, 50, clamp(2.2 - dd));
        }
    }
    const R = lf.L + lf.Wd + 6;
    for (let y = Math.max(0, Math.floor(oy - R)); y < Math.min(H, oy + R); y++)
      for (let x = Math.max(0, Math.floor(ox - R)); x < Math.min(W, ox + R); x++) {
        const dx = x + 0.5 - ox;
        const dy = y + 0.5 - oy;
        const a = dx * ca + dy * sa;
        const b0 = -dx * sa + dy * ca;
        if (a < 0 || a > lf.L) continue;
        const t = a / lf.L;
        const bow = lf.Wd * 0.35 * Math.sin(Math.PI * t) * Math.sign(lf.curl);
        const b = b0 - bow;
        const edgeN = nz(a / 9 + lf.seed * 50, lf.seed, 4096, 4096) * 0.16 + nz(a / 3 + lf.seed * 9, 3, 4096, 4096) * 0.06;
        // curled: the far half is foreshortened
        const far = Math.sign(b) === Math.sign(lf.curl);
        const hw = lf.Wd * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9) * (1 + edgeN) * (far ? 1 - Math.abs(lf.curl) * 0.55 : 1);
        const ab = Math.abs(b);
        const dE = hw - ab;
        if (dE < -1) continue;
        const i = y * W + x;
        const bn = b / Math.max(1, hw);
        // normal of a leaf folded along its midrib
        const tilt = (far ? -1 : 1) * Math.abs(lf.curl) * 0.9 * Math.sign(bn);
        const ny = clamp(-bn * 0.4 + tilt * 0.6, -1, 1);
        const nxL = -sa * ny;
        const nyL = ca * ny;
        const nzL = Math.sqrt(Math.max(0.05, 1 - ny * ny));
        const lam = clamp(nxL * lx + nyL * ly + nzL * lz);
        const wr = nz(a / 14 + lf.seed * 30, b / 5, 4096, 4096);
        const brownEdge = clamp(1 - dE / 9) * 0.75 + smooth(0.75, 1, t) * 0.45 + clamp(nz(a / 30, b / 30 + lf.seed * 7, 4096, 4096) * 2 - 0.6) * 0.4;
        let r = lerp(124, 126, brownEdge);
        let g = lerp(122, 94, brownEdge);
        let bb = lerp(80, 58, brownEdge);
        const mid = Math.exp(-(b * b) / 4);
        const sideV = Math.exp(-Math.pow(((t * 6.5 - Math.abs(bn) * 1.4) % 1) - 0.5, 2) / 0.008) * (1 - Math.abs(bn)) * 0.35;
        const L = (0.55 + 0.6 * lam) * (1 + wr * 0.16) * (1 - sideV * 0.2);
        r = lerp(r * L, 168, mid * 0.4);
        g = lerp(g * L, 160, mid * 0.4);
        bb = lerp(bb * L, 112, mid * 0.4);
        over(cv, i, r, g, bb, clamp(dE + 0.8) * 0.97);
      }
  }

  /* stem: cylinder shading, a slight sheen, thorns */
  for (let y = 290; y < H; y++)
    for (let x = 240; x < 420; x++) {
      const { d, s, side } = polyNearest(stem, x + 0.5, y + 0.5);
      const hw = lerp(7, 4.6, s);
      if (d > hw + 1) continue;
      const i = y * W + x;
      const n = (d / hw) * side;
      const L = 0.5 + 0.42 * Math.sqrt(Math.max(0, 1 - n * n)) - n * 0.2;
      const r = lerp(112, 82, s) * L;
      const g = lerp(102, 72, s) * L;
      const b = lerp(60, 42, s) * L;
      over(cv, i, r * (1 + fine[i] * 0.1), g * (1 + fine[i] * 0.1), b, clamp(hw + 0.8 - d));
    }
  for (const ts of [0.2, 0.4, 0.61, 0.8]) {
    const bi = Math.round(ts * (stem.length - 1));
    const [x, y] = stem[bi];
    const dir = rng() < 0.5 ? -1 : 1;
    for (let k = 0; k < 13; k++) {
      const hw = (1 - k / 13) * 3.6;
      const cx = x + dir * (4 + k * 0.85);
      const cy = y - k * 0.75;
      for (let yy = Math.floor(cy - hw - 1); yy <= cy + hw + 1; yy++)
        for (let xx = Math.floor(cx - hw - 1); xx <= cx + hw + 1; xx++) {
          const dd = Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy);
          if (dd < hw) over(cv, yy * W + xx, 108, 58, 40, clamp(hw - dd));
        }
    }
  }

  /* sepals curling down from the bud: smooth tapered blades */
  const bx0 = 318;
  const by0 = 296;
  for (let k = 0; k < 5; k++) {
    const side = (k - 2) / 2;
    const len = 58 + rng() * 26;
    const p0 = [bx0 + side * 26, by0];
    const pts = bez(p0, [p0[0] + side * 30, p0[1] + 4], [p0[0] + side * 56, p0[1] + len * 0.3], [p0[0] + side * 62 + (rng() - 0.5) * 10, p0[1] + len * 0.8], 30);
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys) - 10); y < Math.max(...ys) + 10; y++)
      for (let x = Math.floor(Math.min(...xs) - 10); x < Math.max(...xs) + 10; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const { d, s: t, side: sd } = polyNearest(pts, x + 0.5, y + 0.5);
        const hw = 7.5 * Math.pow(1 - t, 1.1) + 0.4;
        if (d > hw + 1) continue;
        const n = (d / hw) * sd;
        const L = 0.62 + 0.3 * Math.sqrt(Math.max(0, 1 - n * n)) - n * 0.12;
        over(cv, y * W + x, 104 * L, 98 * L, 58 * L, clamp(hw + 0.6 - d) * 0.95);
      }
  }

  /* the bud: overlapping ellipsoidal petals, lit from the upper left, crinkled, with dried lighter rims and
     occlusion where a petal tucks over another */
  const petals = [
    { cx: 318, cy: 226, rx: 58, ry: 80, base: [96, 14, 26], rim: 0, edge: null },
    { cx: 300, cy: 196, rx: 34, ry: 44, base: [138, 30, 44], rim: 3.5, edge: null },
    { cx: 336, cy: 200, rx: 32, ry: 42, base: [124, 24, 38], rim: 3.5, edge: null },
    { cx: 288, cy: 250, rx: 54, ry: 84, base: [124, 22, 36], rim: 4, edge: (x, y) => x - (326 + 10 * Math.sin((y - 210) / 26)) },
    { cx: 350, cy: 254, rx: 50, ry: 82, base: [104, 16, 30], rim: 4, edge: (x, y) => 302 + 8 * Math.sin((y - 200) / 30) - x },
    { cx: 318, cy: 290, rx: 60, ry: 52, base: [128, 22, 36], rim: 4.5, edge: (x, y) => 258 + 9 * Math.sin((x - 280) / 18) - y },
  ];
  for (const P of petals) {
    // occlusion ring cast onto what is already drawn
    for (let y = Math.floor(P.cy - P.ry - 10); y < P.cy + P.ry + 10; y++)
      for (let x = Math.floor(P.cx - P.rx - 10); x < P.cx + P.rx + 10; x++) {
        const nx = (x + 0.5 - P.cx) / P.rx;
        const ny = (y + 0.5 - P.cy) / P.ry;
        const rr = Math.hypot(nx, ny);
        const e = P.edge ? P.edge(x + 0.5, y + 0.5) : -99;
        const inside = rr <= 1 && e <= 0;
        if (inside) continue;
        const dOut = Math.max((rr - 1) * Math.min(P.rx, P.ry), P.edge ? e : 0);
        if (dOut > 8 || dOut < 0) continue;
        const i = y * W + x;
        if (cv.a[i] <= 0) continue;
        const k = (1 - dOut / 8) * 0.35;
        cv.c[i * 3] *= 1 - k;
        cv.c[i * 3 + 1] *= 1 - k;
        cv.c[i * 3 + 2] *= 1 - k;
      }
    for (let y = Math.floor(P.cy - P.ry - 2); y < P.cy + P.ry + 2; y++)
      for (let x = Math.floor(P.cx - P.rx - 2); x < P.cx + P.rx + 2; x++) {
        const nx = (x + 0.5 - P.cx) / P.rx;
        const ny = (y + 0.5 - P.cy) / P.ry;
        // scalloped top of each petal
        const top = ny < -0.35 ? 0.06 * Math.sin(Math.atan2(ny, nx) * 7 + P.cx) : 0;
        const rr = Math.hypot(nx, ny) * (1 - top);
        if (rr > 1.02) continue;
        const e = P.edge ? P.edge(x + 0.5, y + 0.5) : -99;
        if (e > 1) continue;
        const i = y * W + x;
        const dEdge = Math.min((1 - rr) * Math.min(P.rx, P.ry), P.edge ? -e : 99);
        const al = clamp(dEdge + 0.7);
        // ellipsoid normal + crinkle
        const nzz = Math.sqrt(Math.max(0, 1 - rr * rr));
        const cr = nz((x + 0.5) / 9, (y + 0.5) / 5, 4096, 4096) * 0.35 + nz((x + 0.5) / 3.5, (y + 0.5) / 2.2, 4096, 4096) * 0.15;
        let Nx = nx * 0.9 + cr;
        let Ny = ny * 0.9 + cr * 0.6;
        let Nz = nzz + 0.15;
        const l = Math.hypot(Nx, Ny, Nz);
        Nx /= l;
        Ny /= l;
        Nz /= l;
        const lam = clamp(Nx * lx + Ny * ly + Nz * lz);
        const spec = Math.pow(clamp(Nx * lx + Ny * ly + Nz * lz), 18) * 0.25;
        // deep in shadow stays saturated (dried petals are dense pigment)
        const L = 0.42 + 0.8 * lam;
        let r = P.base[0] * L + spec * 120;
        let g = P.base[1] * L * 0.95 + spec * 70;
        let b = P.base[2] * L + spec * 70;
        // the dried, lighter, slightly translucent rim of each petal
        const rimK = P.rim ? clamp(1 - dEdge / P.rim) : 0;
        r = lerp(r, 186, rimK * 0.55);
        g = lerp(g, 96, rimK * 0.55);
        b = lerp(b, 88, rimK * 0.5);
        over(cv, i, r, g, b, al);
      }
  }
  await saveCutout('rose-dried', cv, 6);
}


/**
 * Ribbon bow, rendered as shading maps so any colour works: `bow-<material>-d` (diffuse, multiply over the
 * colour) and `bow-<material>-s` (specular / sheen, screen), plus `bow-shadow`. Puffy loops with gathers
 * radiating from the knot, dark loop openings, a wrapped knot, two twisting tails with V-cut ends.
 */
async function bowMaps() {
  const W = 640;
  const H = 560;
  const K = [320, 196];
  const nz = makePerlin(3131);
  // ----- geometry: each part returns { a (coverage), h (height), n?: explicit normal, alb (albedo) } or null
  const loop = (x, y, dir) => {
    const ang = dir < 0 ? Math.PI + 0.32 : -0.32; // pointing left-up / right-up
    const L = 262;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const dx = x - K[0];
    const dy = y - K[1];
    let u = (dx * ca + dy * sa) / L;
    let v = -dx * sa + dy * ca;
    v += dir * 0.0 + 18 * Math.sin(u * Math.PI) * -1; // axis bows upward
    if (u < 0.02 || u > 1.02) return null;
    const Wl = 104;
    const hw = u < 0.72 ? Wl * Math.pow(Math.sin((Math.PI / 2) * (u / 0.72)), 0.62) : Wl * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.72) / 0.3, 2)));
    const d = hw - Math.abs(v);
    if (d < -1.2) return null;
    const vn = v / Math.max(1, hw);
    let h = 24 * Math.pow(Math.max(0, 1 - vn * vn), 0.7) * Math.min(1, u * 5);
    // gathers fanning out of the knot, soft folds further out
    const fan = Math.atan2(v, Math.max(1, u * L));
    h += 6 * Math.cos(fan * 9 + 0.6) * Math.exp(-u / 0.38) + 2.6 * Math.cos(fan * 17 + 1.1) * Math.exp(-u / 0.24);
    h += 3.2 * Math.sin(vn * 5.5 + u * 4 + (dir > 0 ? 1.3 : 0)) * u * (1 - u) * 2;
    h += nz(x / 46, y / 46, 4096, 4096) * 2.2;
    // the loop's opening near its far end
    let alb = 1;
    const ou = (u - 0.55) / 0.4;
    const ov = vn / 0.45;
    const open = 1 - (ou * ou + ov * ov);
    if (open > 0) {
      alb *= 1 - clamp(open * 2.4) * 0.55;
      h -= open * 9;
    }
    return { a: clamp(d + 0.6), h, alb };
  };
  const tails = [
    { p0: [306, 226], p1: [252, 330], p2: [178, 470], w: 74, tw: 1.1, ph: 0.3 },
    { p0: [336, 228], p1: [392, 340], p2: [476, 486], w: 70, tw: 1.3, ph: 2.1 },
  ];
  const tailFn = (T) => {
    // the centreline runs 15 % past the cut so the V end is not rounded off by the distance field
    const pts = Array.from({ length: 47 }, (_, i) => {
      const t = i / 40;
      const u = 1 - t;
      return [u * u * T.p0[0] + 2 * u * t * T.p1[0] + t * t * T.p2[0], u * u * T.p0[1] + 2 * u * t * T.p1[1] + t * t * T.p2[1]];
    });
    return (x, y) => {
      const q = polyNearest(pts, x, y);
      const { d, side } = q;
      const s = q.s * (46 / 40);
      // across coordinate −1..1 and V-cut end
      const hw = T.w / 2 * (1 - s * 0.12);
      const tt = (d / hw) * side;
      if (Math.abs(tt) > 1.08) return null;
      const sEnd = 1 - 0.1 * (1 - Math.abs(tt));
      if (s > sEnd + 0.004) return null;
      // twist: the ribbon surface tilts across its width as it falls
      const phi = Math.sin(s * Math.PI * T.tw + T.ph) * 0.95;
      const i0 = Math.max(1, Math.min(pts.length - 1, Math.round(s * (pts.length - 1))));
      const tx = pts[i0][0] - pts[i0 - 1][0];
      const ty = pts[i0][1] - pts[i0 - 1][1];
      const tl = Math.hypot(tx, ty) || 1;
      const ax = -ty / tl;
      const ay = tx / tl;
      const fold = nz(s * 4 + T.ph, tt * 0.8, 4096, 4096) * 0.18;
      const nx = ax * Math.sin(phi + fold) * 0.9;
      const ny = ay * Math.sin(phi + fold) * 0.9;
      const nzz = Math.cos(phi + fold);
      const edge = Math.min(1 - Math.abs(tt), (sEnd - s) * 40);
      return { a: clamp(edge * hw * 0.5 + 0.5), n: [nx, ny, Math.max(0.15, nzz)], alb: 1 - s * 0.15 };
    };
  };
  const knot = (x, y) => {
    const rx = 40;
    const ry = 58;
    const nx = (x - K[0]) / rx;
    const ny = (y - K[1] - 6) / ry;
    const r = nx * nx + ny * ny;
    if (r > 1.05) return null;
    let h = 26 * Math.sqrt(Math.max(0, 1 - r)) + 40;
    h += 1.2 * Math.sin(ny * 9 + nx * 3) * (1 - r) + 1.6 * Math.sin(nx * 7 - ny * 2) * (1 - r);
    return { a: clamp((1 - Math.sqrt(r)) * Math.min(rx, ry) + 0.6), h, alb: 0.92 };
  };
  const parts = [...tails.map(tailFn), (x, y) => loop(x, y, -1), (x, y) => loop(x, y, 1), knot];
  const L = LIGHT;
  const Hh = [L[0], L[1], L[2] + 1].map((c, _i, v) => c / Math.hypot(...v));
  const out = {
    satinD: new Float32Array(W * H),
    satinS: new Float32Array(W * H),
    velD: new Float32Array(W * H),
    velS: new Float32Array(W * H),
    a: new Float32Array(W * H),
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      for (const part of parts) {
        const g = part(x + 0.5, y + 0.5);
        if (!g || g.a <= 0) continue;
        let n = g.n;
        if (!n) {
          const hx = (part(x + 1.5, y + 0.5)?.h ?? g.h) - (part(x - 0.5, y + 0.5)?.h ?? g.h);
          const hy = (part(x + 0.5, y + 1.5)?.h ?? g.h) - (part(x + 0.5, y - 0.5)?.h ?? g.h);
          const l = Math.hypot(hx / 2, hy / 2, 1);
          n = [-hx / 2 / l, -hy / 2 / l, 1 / l];
        }
        const ndl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
        const ndh = Math.max(0, n[0] * Hh[0] + n[1] * Hh[1] + n[2] * Hh[2]);
        const satinD = (0.3 + 0.75 * Math.max(0, ndl)) * g.alb;
        const satinS = (Math.pow(ndh, 70) * 0.85 + Math.pow(ndh, 9) * 0.22) * g.alb;
        const wrap = clamp((ndl + 0.45) / 1.45);
        const rim = Math.pow(1 - clamp(n[2]), 1.6) * 0.55;
        const velD = (0.28 + 0.62 * wrap) * g.alb * (1 - rim * 0.2);
        const velS = rim * g.alb * 0.8 + Math.pow(ndh, 6) * 0.05;
        // composite this part over what's below
        const a = g.a;
        out.satinD[i] = lerp(out.satinD[i], satinD, a);
        out.satinS[i] = lerp(out.satinS[i], satinS, a);
        out.velD[i] = lerp(out.velD[i], velD, a);
        out.velS[i] = lerp(out.velS[i], velS, a);
        out.a[i] = a + out.a[i] * (1 - a);
      }
    }
  // contact darkening where a part tucks under another is implied by the layering; add a soft AO from coverage
  const ao = blur(Float32Array.from(out.a), W, H, 6, 2, false);
  const save2 = async (name, D, sp) => {
    const px = new Float32Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const v = clamp(D[i] * (0.82 + 0.18 * ao[i]), 0, 1) * 255;
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
      px[i * 4 + 3] = out.a[i] * 255;
    }
    await save(`${name}-d`, W, H, px, { alpha: true, quality: 86 });
    const ps = new Float32Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const v = clamp(sp[i]) * 255;
      ps[i * 4] = ps[i * 4 + 1] = ps[i * 4 + 2] = v;
      ps[i * 4 + 3] = out.a[i] * 255;
    }
    await save(`${name}-s`, W, H, ps, { alpha: true, quality: 86 });
  };
  await save2('bow-satin', out.satinD, out.satinS);
  await save2('bow-velvet', out.velD, out.velS);
  const sa = blur(Float32Array.from(out.a), W, H, 7, 3, false);
  const sp = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    sp[i * 4] = 38;
    sp[i * 4 + 1] = 26;
    sp[i * 4 + 2] = 18;
    sp[i * 4 + 3] = clamp(sa[i] * 1.1) * 255;
  }
  await save('bow-shadow', W, H, sp, { alpha: true, quality: 70, preview: false });
}

/* ───────────────────────────── jobs ───────────────────────────── */

const jobs = {
  'paper-cream': () => paperTexture('paper-cream', '#f4efe8', 'cream', 101, { tint: [6, 2, -6] }),
  'paper-rough': () => paperTexture('paper-rough', '#f3eee6', 'rough', 102, { tint: [5, 2, -5] }),
  'paper-cool': () => paperTexture('paper-cool', '#f6f6f4', 'cool', 103),
  kraft: () => paperTexture('kraft', '#c4a679', 'kraft', 104, { tint: [12, 4, -10] }),
  newsprint: () => paperTexture('newsprint', '#e8e1d0', 'newsprint', 105, { tint: [8, 5, -10] }),
  cardboard: () => paperTexture('cardboard', '#ad9473', 'board', 106, { tint: [8, 3, -6] }),
  'paper-fibre': () => overlayTexture('paper-fibre', 'stock', 107, 760),
  'crumpled-wine': () =>
    crumpledTexture('crumpled-wine', '#581218', { relief: 1.9, ambient: 0.62, sheen: '#9c4a50', sheenAmt: 0.32, crack: '#c98a8e', crackAmt: 0.16 }),
  'crumpled-white': () =>
    crumpledTexture('crumpled-white', '#f2ede6', { relief: 1.0, ambient: 0.74, sheen: '#ffffff', sheenAmt: 0.25, crack: '#ffffff', crackAmt: 0.1 }),
  'crumpled-black': () =>
    crumpledTexture('crumpled-black', '#262323', { relief: 1.25, ambient: 0.5, sheen: '#8d8987', sheenAmt: 0.28, crack: '#bdb8b2', crackAmt: 0.22 }),
  'crumpled-kraft': () =>
    crumpledTexture('crumpled-kraft', '#bda276', { relief: 1.05, ambient: 0.64, sheen: '#f0dcb8', sheenAmt: 0.25, crack: '#efe2c8', crackAmt: 0.12 }),
  grid: gridTexture,
  lined: linedTextures,
  'gingham-red': () => ginghamTexture('gingham-red', '#b3262d', '#f4efe6', 1001),
  'gingham-navy': () => ginghamTexture('gingham-navy', '#283463', '#f3f1ea', 1002),
  denim: denimTexture,
  bandhani: bandhaniTexture,
  'linen-red': () => linenTexture('linen-red', '#5e1218', 1101),
  'felt-navy': () => feltTexture('felt-navy', '#1f2648', 1401),
  'felt-bottle': () => feltTexture('felt-bottle', '#243a2c', 1402),
  'felt-wine': () => feltTexture('felt-wine', '#5a1218', 1403),
  'felt-cream': () => feltTexture('felt-cream', '#f1ebdf', 1404),
  crepe: crepeTexture,
  grain: grainTexture,
  'flower-cosmos': cosmosFlower,
  'rose-dried': driedRose,
  bow: bowMaps,
};

const t0 = Date.now();
for (const [name, fn] of Object.entries(jobs)) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  const t = Date.now();
  await fn();
  console.log(`    (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s → ${path.relative(process.cwd(), OUT)}`);
