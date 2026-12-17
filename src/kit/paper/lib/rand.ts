/**
 * Deterministic randomness for the paper kit. Everything (tear lines, jitter, texture offsets) is a pure
 * function of a `seed`, so server and client render identical markup and a piece never "re-tears".
 */

export type Seed = number | string;

/** string | number → 32-bit int */
export function seedOf(seed: Seed = 1): number {
  if (typeof seed === 'number') return Math.floor(seed * 9973) | 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

/** integer hash → [0, 1) */
export function hash01(i: number, seed: number): number {
  let h = Math.imul(i | 0, 374761393) + Math.imul(seed | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** small fast PRNG */
export function rng(seed: Seed): () => number {
  let a = seedOf(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** 1D value noise, smooth, [0, 1] */
export function noise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  return hash01(i, seed) + (hash01(i + 1, seed) - hash01(i, seed)) * smoothstep(f);
}

/** 1D fractal noise, [0, 1] (mean ≈ .5) */
export function fbm1(x: number, seed: number, octaves = 4, gain = 0.5): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += noise1(x * f, seed + o * 1013) * amp;
    norm += amp;
    amp *= gain;
    f *= 2.03;
  }
  return sum / norm;
}

/** periodic version of fbm1 over [0, period) — for closed outlines (circles, hearts) */
export function fbm1Loop(x: number, period: number, seed: number, octaves = 4, gain = 0.5): number {
  const t = ((x % period) + period) % period;
  const a = fbm1(t, seed, octaves, gain);
  const b = fbm1(t - period, seed, octaves, gain);
  return a + (b - a) * (t / period);
}

/** symmetric jitter in [-amp, amp] for index i */
export const jitter = (i: number, seed: number, amp: number) => (hash01(i, seed) * 2 - 1) * amp;

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** compact number for SVG/CSS paths */
export const n1 = (v: number) => {
  const r = Math.round(v * 10) / 10;
  return Object.is(r, -0) ? '0' : String(r);
};
