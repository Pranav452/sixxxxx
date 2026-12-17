/** Deterministic randomness so every object looks the same on every render (SSR + client). */

export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngFrom(seed: number | string): () => number {
  return mulberry32(typeof seed === 'number' ? seed * 2654435761 : hashString(seed));
}

/** round to 2 decimals so SSR and client markup match byte-for-byte */
export const r2 = (n: number) => Math.round(n * 100) / 100;
