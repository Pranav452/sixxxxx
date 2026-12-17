#!/usr/bin/env node
/**
 * Bakes the intro's paper textures (seamless tiles, deterministic) into this folder:
 *   envelope.webp — cream wove envelope stock (soft mottling, fine tooth, fibres)
 *   card.webp     — heavy cotton card (cold-press tooth, fibres)
 *   liner.webp    — deep wine-red liner paper (fibres, faint grain)
 *
 *   node src/components/intro/tex/make-textures.mjs
 *
 * Height field = mottling + tooth + fibres, lit from the top-left (same key light as the app's book),
 * so the paper has real relief instead of flat noise. Every octave and every fibre wraps around the
 * tile edges, so the tiles repeat without seams.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const OUT = path.dirname(fileURLToPath(import.meta.url));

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

/** periodic gradient noise with `P` lattice cells across the tile; sample with u,v in [0,1) */
function periodicNoise(seed, P) {
  const r = mulberry32(seed);
  const gx = new Float32Array(P * P);
  const gy = new Float32Array(P * P);
  for (let i = 0; i < P * P; i++) {
    const a = r() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (u, v) => {
    const x = u * P;
    const y = v * P;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const ix0 = ((x0 % P) + P) % P;
    const iy0 = ((y0 % P) + P) % P;
    const ix1 = (ix0 + 1) % P;
    const iy1 = (iy0 + 1) % P;
    const d = (ix, iy, dx, dy) => gx[iy * P + ix] * dx + gy[iy * P + ix] * dy;
    const n00 = d(ix0, iy0, fx, fy);
    const n10 = d(ix1, iy0, fx - 1, fy);
    const n01 = d(ix0, iy1, fx, fy - 1);
    const n11 = d(ix1, iy1, fx - 1, fy - 1);
    const sx = fade(fx);
    const sy = fade(fy);
    return (n00 + (n10 - n00) * sx + (n01 - n00) * sy + (n00 - n10 - n01 + n11) * sx * sy) * 1.4;
  };
}

function fbm(seed, periods, weights) {
  const ns = periods.map((p, i) => periodicNoise(seed * 31 + i * 7, p));
  return (u, v) => {
    let s = 0;
    for (let i = 0; i < ns.length; i++) s += ns[i](u, v) * weights[i];
    return s;
  };
}

/** splat soft strands (quadratic Béziers) into a wrapped float buffer */
function fibres(N, seed, count, { len = [6, 28], width = 0.55, amp = [-1, 1], curve = 0.35 } = {}) {
  const buf = new Float32Array(N * N);
  const r = mulberry32(seed);
  for (let f = 0; f < count; f++) {
    const x0 = r() * N;
    const y0 = r() * N;
    const L = len[0] + Math.pow(r(), 1.8) * (len[1] - len[0]);
    const a = r() * Math.PI * 2;
    const bend = (r() - 0.5) * curve * L;
    const x2 = x0 + Math.cos(a) * L;
    const y2 = y0 + Math.sin(a) * L;
    const cx = (x0 + x2) / 2 - Math.sin(a) * bend;
    const cy = (y0 + y2) / 2 + Math.cos(a) * bend;
    const h = amp[0] + r() * (amp[1] - amp[0]);
    const w = width * (0.6 + r() * 0.8);
    const steps = Math.ceil(L * 3);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const it = 1 - t;
      const px = it * it * x0 + 2 * it * t * cx + t * t * x2;
      const py = it * it * y0 + 2 * it * t * cy + t * t * y2;
      // taper both ends
      const taper = Math.sin(Math.PI * t);
      const hh = (h * taper) / 3;
      const ix = Math.floor(px);
      const iy = Math.floor(py);
      for (let dy = -1; dy <= 2; dy++) {
        for (let dx = -1; dx <= 2; dx++) {
          const qx = ix + dx;
          const qy = iy + dy;
          const ddx = qx + 0.5 - px;
          const ddy = qy + 0.5 - py;
          const g = Math.exp(-(ddx * ddx + ddy * ddy) / (2 * w * w));
          const wx = ((qx % N) + N) % N;
          const wy = ((qy % N) + N) % N;
          buf[wy * N + wx] += hh * g;
        }
      }
    }
  }
  return buf;
}

const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linToSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const hex = (h) => [1, 3, 5].map((i) => srgbToLin(parseInt(h.slice(i, i + 2), 16) / 255));

/**
 * @param {object} o
 *  base: hex colour · mottle: fbm amplitude on colour · warm: hex the mottling drifts toward
 *  relief: light strength · tooth: fbm spec for bumps · fib: fibre options (height + colour)
 */
async function bake(name, N, o) {
  const mott = fbm(o.seed, [3, 5, 9, 17], [0.55, 0.3, 0.18, 0.1]);
  const tooth = fbm(o.seed + 100, o.tooth.periods, o.tooth.weights);
  const fibH = fibres(N, o.seed + 7, o.fib.count, o.fib);
  const fibC = o.fib.colour ? fibres(N, o.seed + 13, o.fib.colour.count, o.fib.colour) : null;
  const H = new Float32Array(N * N);
  const M = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const i = y * N + x;
      M[i] = mott(u, v);
      H[i] = tooth(u, v) * o.tooth.amp + fibH[i] * o.fib.height + M[i] * (o.mottleRelief ?? 0);
    }
  }
  const base = hex(o.base);
  const warm = hex(o.warm ?? o.base);
  // light from the top-left, fairly high
  const L = [-0.52, -0.56, 0.64];
  const Ll = Math.hypot(...L);
  const lx = L[0] / Ll;
  const ly = L[1] / Ll;
  const lz = L[2] / Ll;
  const out = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const xl = y * N + ((x - 1 + N) % N);
      const xr = y * N + ((x + 1) % N);
      const yu = ((y - 1 + N) % N) * N + x;
      const yd = ((y + 1) % N) * N + x;
      const dx = (H[xr] - H[xl]) * 0.5;
      const dy = (H[yd] - H[yu]) * 0.5;
      let nx = -dx * o.relief;
      let ny = -dy * o.relief;
      let nz = 1;
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const lambert = Math.max(0, nx * lx + ny * ly + nz * lz) / lz;
      const shade = 1 + (lambert - 1) * 0.9;
      const m = M[i] * o.mottle;
      const fc = fibC ? fibC[i] * o.fib.colour.amount : 0;
      for (let c = 0; c < 3; c++) {
        const tint = base[c] + (warm[c] - base[c]) * Math.max(0, Math.min(1, 0.5 - M[i] * 1.6));
        let val = tint * shade * (1 + m) * (1 + fc);
        val = Math.max(0, Math.min(1, linToSrgb(val)));
        out[i * 3 + c] = Math.round(val * 255);
      }
    }
  }
  const file = path.join(OUT, `${name}.webp`);
  await sharp(out, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: o.quality ?? 86, effort: 6 }).toFile(file);
  console.log('wrote', path.relative(process.cwd(), file));
}

await bake('envelope', 512, {
  seed: 11,
  base: '#f4ede2',
  warm: '#efe4d2',
  mottle: 0.02,
  relief: 1.8,
  tooth: { periods: [64, 128, 256], weights: [0.32, 0.45, 0.3], amp: 0.17 },
  fib: {
    count: 220,
    height: 0.13,
    len: [14, 50],
    width: 0.65,
    amp: [0.1, 1],
    curve: 0.5,
    colour: { count: 200, len: [14, 54], width: 0.75, amp: [-0.3, 1], amount: 0.01, curve: 0.5 },
  },
});

await bake('card', 512, {
  seed: 23,
  base: '#f6f1e8',
  warm: '#efe5d3',
  mottle: 0.022,
  mottleRelief: 0.25,
  relief: 2.1,
  tooth: { periods: [14, 28, 56, 112], weights: [0.5, 0.36, 0.22, 0.12], amp: 0.85 },
  fib: {
    count: 200,
    height: 0.3,
    len: [12, 44],
    width: 0.6,
    amp: [0.1, 1],
    curve: 0.5,
    colour: { count: 160, len: [12, 46], width: 0.7, amp: [-0.3, 1], amount: 0.012, curve: 0.5 },
  },
});

await bake('liner', 256, {
  seed: 37,
  base: '#5c1219',
  warm: '#4d0e14',
  mottle: 0.06,
  relief: 1.4,
  tooth: { periods: [32, 64, 128], weights: [0.3, 0.4, 0.3], amp: 0.32 },
  fib: {
    count: 240,
    height: 0.4,
    len: [6, 26],
    width: 0.55,
    amp: [0.1, 1],
    curve: 0.5,
    colour: { count: 260, len: [6, 28], width: 0.6, amp: [0, 1], amount: 0.09, curve: 0.5 },
  },
});
