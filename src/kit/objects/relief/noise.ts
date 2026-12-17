import { mulberry32 } from '../shared/rng';

/** Seeded 2D value noise + fbm (smooth, cheap). */
export function makeNoise(seed: number) {
  const rnd = mulberry32(seed);
  const perm = new Uint16Array(512);
  const vals = new Float32Array(256);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) vals[i] = rnd() * 2 - 1;

  const fade = (t: number) => t * t * (3 - 2 * t);
  const v = (x: number, y: number) => vals[perm[(perm[x & 255] + y) & 511] & 255];

  function n2(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = fade(x - xi);
    const fy = fade(y - yi);
    const a = v(xi, yi);
    const b = v(xi + 1, yi);
    const c = v(xi, yi + 1);
    const d = v(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  function fbm(x: number, y: number, oct = 4, gain = 0.5, lac = 2): number {
    let s = 0;
    let a = 1;
    let n = 0;
    for (let o = 0; o < oct; o++) {
      s += n2(x, y) * a;
      n += a;
      a *= gain;
      x *= lac;
      y *= lac;
    }
    return s / n;
  }

  return { n2, fbm };
}
