#!/usr/bin/env node
/**
 * KIT-B material textures → public/props/tex/*.png (deterministic, seamless/tileable).
 * Run from the project root:  node src/kit/objects/bake/make-prop-textures.mjs
 *
 * Overlay textures are "signed": light texels are white with alpha, dark texels are black with alpha, so a plain
 * (normal-blend) overlay modulates any colour underneath both ways — no blend modes or CSS filters needed.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve('public/props/tex');
fs.mkdirSync(OUT, { recursive: true });

/* ── deterministic random ─────────────────────────────────────────────── */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** periodic value noise lattice (period p cells) */
function lattice(p, rnd) {
  const g = new Float32Array(p * p);
  for (let i = 0; i < g.length; i++) g[i] = rnd() * 2 - 1;
  return g;
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
/** tileable fbm over a w×h image; base period in cells across the width */
function fbm(w, h, { seed = 1, period = 8, octaves = 5, gain = 0.5, aspect = 1 } = {}) {
  const rnd = mulberry32(seed);
  const out = new Float32Array(w * h);
  let amp = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const px = period << o;
    const py = Math.max(1, Math.round((period << o) * aspect));
    const gx = lattice(Math.max(px, py), rnd);
    const P = Math.max(px, py);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // map into the lattice so the image wraps exactly at P cells (use px across width, py down height)
        const u = (x / w) * px;
        const v = (y / h) * py;
        out[y * w + x] += amp * sampleLatticeRect(gx, P, px, py, u, v);
      }
    }
    norm += amp;
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}
function sampleLatticeRect(g, P, px, py, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = fade(x - xi), fy = fade(y - yi);
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
  const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const a = g[y0 * P + x0], b = g[y0 * P + x1], c = g[y1 * P + x0], d = g[y1 * P + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** signed field (≈ −1..1) → RGBA overlay buffer (white/black with alpha) */
function signedToRGBA(field, w, h, { gain = 1, maxAlpha = 255, bias = 0 } = {}) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(-1, Math.min(1, (field[i] + bias) * gain));
    const c = v >= 0 ? 255 : 0;
    buf[i * 4] = buf[i * 4 + 1] = buf[i * 4 + 2] = c;
    buf[i * 4 + 3] = Math.round(Math.abs(v) * maxAlpha);
  }
  return buf;
}
async function savePng(name, buf, w, h, channels = 4) {
  await sharp(buf, { raw: { width: w, height: h, channels } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, name));
  console.log('wrote', name);
}

/* 1. grain — fine film/plastic grain (per-texel white noise, softly clustered) */
{
  const w = 256, h = 256, rnd = mulberry32(11);
  const f = new Float32Array(w * h);
  for (let i = 0; i < f.length; i++) f[i] = (rnd() + rnd() + rnd() - 1.5) / 1.5;
  // tiny tileable smoothing so grain is not pure pixel noise
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const k = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
          s += k * f[((y + dy + h) % h) * w + ((x + dx + w) % w)];
        }
      g[y * w + x] = s / 16;
    }
  await savePng('grain.png', signedToRGBA(g, w, h, { gain: 2.6 }), w, h);
}

/* 2. mottle — low-frequency blotches (plastic moulding, clay, cardboard) */
{
  const w = 512, h = 512;
  const f = fbm(w, h, { seed: 21, period: 4, octaves: 6, gain: 0.55 });
  await savePng('mottle.png', signedToRGBA(f, w, h, { gain: 2.2 }), w, h);
}

/* 3. fibre — paper fibres: short, soft, low-contrast strokes over a gentle mottle (subtle at any scale) */
{
  const w = 512, h = 512, rnd = mulberry32(31);
  const acc = new Float32Array(w * h);
  const base = fbm(w, h, { seed: 32, period: 8, octaves: 5, gain: 0.5 });
  for (let i = 0; i < acc.length; i++) acc[i] = base[i] * 0.16;
  const N = 1500;
  for (let n = 0; n < N; n++) {
    let x = rnd() * w, y = rnd() * h;
    let ang = rnd() * Math.PI * 2;
    const len = 4 + rnd() * 14;
    const sign = rnd() < 0.6 ? 1 : -1;
    const str = (0.12 + rnd() * 0.22) * sign;
    const curl = (rnd() - 0.5) * 0.2;
    for (let s = 0; s < len; s += 0.5) {
      ang += curl * 0.5;
      x += Math.cos(ang) * 0.5;
      y += Math.sin(ang) * 0.5;
      const xi = ((Math.round(x) % w) + w) % w, yi = ((Math.round(y) % h) + h) % h;
      acc[yi * w + xi] += str * 0.5;
    }
  }
  // soften: 3×3 tileable blur so fibres are hair-thin but not aliased
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += acc[((y + dy + h) % h) * w + ((x + dx + w) % w)] * (dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1);
      out[y * w + x] = sum / 16;
    }
  await savePng('fibre.png', signedToRGBA(out, w, h, { gain: 1.1 }), w, h);
}

/* 4. brushed — horizontal brushed-metal streaks (tileable both ways) */
{
  const w = 512, h = 256, rnd = mulberry32(41);
  const f = new Float32Array(w * h);
  // per-row random walk streaks + long-period fbm
  const rows = new Float32Array(h);
  for (let y = 0; y < h; y++) rows[y] = rnd() * 2 - 1;
  const lo = fbm(w, h, { seed: 42, period: 2, octaves: 3, gain: 0.5, aspect: 4 });
  for (let y = 0; y < h; y++) {
    const r = rows[y] * 0.6 + rows[(y + 1) % h] * 0.25 + rows[(y + h - 1) % h] * 0.15;
    for (let x = 0; x < w; x++) {
      const streak = Math.sin((x / w) * Math.PI * 2 * (1 + (y % 3)) + rows[y] * 6) * 0.25;
      f[y * w + x] = r * (0.75 + streak) + lo[y * w + x] * 0.35;
    }
  }
  await savePng('brushed.png', signedToRGBA(f, w, h, { gain: 1.1 }), w, h);
}

/* 5. wood — dark walnut veneer, opaque colour, tileable */
{
  const w = 1024, h = 512;
  const warp = fbm(w, h, { seed: 51, period: 2, octaves: 4, gain: 0.5, aspect: 1 });
  const fine = fbm(w, h, { seed: 52, period: 16, octaves: 3, gain: 0.5, aspect: 0.25 });
  const pores = mulberry32(53);
  const buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // grain lines run horizontally; rings from warped y
      const t = (y / h) * 30 + warp[i] * 1.4;
      const ring = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
      const ringSharp = Math.pow(ring, 4);
      let v = 0.4 + 0.16 * ringSharp + fine[i] * 0.2;
      if (pores() < 0.012) v -= 0.12;
      v = Math.max(0, Math.min(1, v));
      // walnut ramp: dark chocolate → warm brown
      const r = 38 + v * 92, g = 24 + v * 58, b = 16 + v * 36;
      buf[i * 3] = r;
      buf[i * 3 + 1] = g;
      buf[i * 3 + 2] = b;
    }
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'wood.png'));
  console.log('wrote wood.png');
}

/* 6. speckle — masonite / cardboard: sparse dark+light specks over soft mottle */
{
  const w = 256, h = 256, rnd = mulberry32(61);
  const f = fbm(w, h, { seed: 62, period: 8, octaves: 4, gain: 0.5 });
  for (let i = 0; i < f.length; i++) f[i] *= 0.4;
  for (let n = 0; n < 900; n++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
    const s = rnd() < 0.7 ? -1 : 1;
    const r = rnd() < 0.85 ? 0 : 1;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) f[((y + dy + h) % h) * w + ((x + dx + w) % w)] += s * (0.5 + rnd() * 0.5);
  }
  await savePng('speckle.png', signedToRGBA(f, w, h, { gain: 1 }), w, h);
}

/* 7. dust — sparse dust motes + hairline scratches (for glass, plastic, vinyl) — light only */
{
  const w = 512, h = 512, rnd = mulberry32(71);
  const a = new Float32Array(w * h);
  for (let n = 0; n < 260; n++) {
    const x = rnd() * w, y = rnd() * h, r = 0.4 + rnd() * 1.4, s = 0.25 + rnd() * 0.6;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy) / r;
        if (d < 1.6) {
          const xi = ((Math.round(x + dx) % w) + w) % w, yi = ((Math.round(y + dy) % h) + h) % h;
          a[yi * w + xi] = Math.max(a[yi * w + xi], s * Math.max(0, 1 - d / 1.6));
        }
      }
  }
  for (let n = 0; n < 40; n++) {
    let x = rnd() * w, y = rnd() * h;
    const ang = rnd() * Math.PI * 2, len = 20 + rnd() * 120, s = 0.12 + rnd() * 0.25;
    for (let t = 0; t < len; t += 0.5) {
      x += Math.cos(ang) * 0.5;
      y += Math.sin(ang) * 0.5;
      const xi = ((Math.round(x) % w) + w) % w, yi = ((Math.round(y) % h) + h) % h;
      a[yi * w + xi] = Math.max(a[yi * w + xi], s * (0.6 + 0.4 * Math.sin(t * 0.3)));
    }
  }
  await savePng('dust.png', signedToRGBA(a, w, h, { gain: 1 }), w, h);
}

/* 8. grooves — record groove micro-texture (fine concentric-friendly horizontal noise), used in a conic mapping */
{
  const w = 64, h = 1024, rnd = mulberry32(81);
  const f = new Float32Array(w * h);
  const rows = new Float32Array(h);
  for (let y = 0; y < h; y++) rows[y] = rnd() * 2 - 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[y * w + x] = rows[y] * 0.8 + (rnd() * 2 - 1) * 0.2;
  await savePng('grooves.png', signedToRGBA(f, w, h, { gain: 1 }), w, h);
}
