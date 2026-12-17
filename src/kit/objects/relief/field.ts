/**
 * Scalar fields (height maps, masks) for the relief renderer. Drawing happens on an offscreen 2D canvas,
 * blurring is a separable 3-pass box blur (≈ gaussian) in plain JS — works everywhere, incl. iOS Safari
 * (which has no ctx.filter).
 */

export class Field {
  readonly w: number;
  readonly h: number;
  readonly d: Float32Array;

  constructor(w: number, h: number, d?: Float32Array) {
    this.w = w;
    this.h = h;
    this.d = d ?? new Float32Array(w * h);
  }

  /**
   * Draw with Canvas2D (use white / opaque paint) and read coverage back.
   * channel 'a' = alpha coverage, 'l' = luminance × alpha (for grey-level drawings).
   */
  static draw(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void, channel: 'a' | 'l' = 'a'): Field {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    paint(ctx);
    const img = ctx.getImageData(0, 0, w, h).data;
    const f = new Field(w, h);
    const d = f.d;
    if (channel === 'a') for (let i = 0; i < w * h; i++) d[i] = img[i * 4 + 3] / 255;
    else for (let i = 0; i < w * h; i++) d[i] = ((img[i * 4] * 0.2126 + img[i * 4 + 1] * 0.7152 + img[i * 4 + 2] * 0.0722) / 255) * (img[i * 4 + 3] / 255);
    return f;
  }

  static fill(w: number, h: number, fn: (x: number, y: number, i: number) => number): Field {
    const f = new Field(w, h);
    let i = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, i++) f.d[i] = fn(x, y, i);
    return f;
  }

  clone(): Field {
    return new Field(this.w, this.h, new Float32Array(this.d));
  }

  /** gaussian-ish blur, returns a new field */
  blur(sigma: number): Field {
    if (sigma <= 0.3) return this.clone();
    const { w, h } = this;
    const boxes = boxesForGauss(sigma, 3);
    const a = new Float32Array(this.d);
    const b = new Float32Array(w * h);
    for (const size of boxes) {
      const r = (size - 1) >> 1;
      blurH(a, b, w, h, r);
      blurV(b, a, w, h, r);
    }
    return new Field(w, h, a);
  }

  /** same as blur(), but yields to the browser between passes (use inside relief builds) */
  async blurAsync(sigma: number, yieldFn: () => Promise<void>): Promise<Field> {
    if (sigma <= 0.3) return this.clone();
    const { w, h } = this;
    const boxes = boxesForGauss(sigma, 3);
    const a = new Float32Array(this.d);
    const b = new Float32Array(w * h);
    for (const size of boxes) {
      const r = (size - 1) >> 1;
      blurH(a, b, w, h, r);
      await yieldFn();
      blurV(b, a, w, h, r);
      await yieldFn();
    }
    return new Field(w, h, a);
  }

  map(fn: (v: number, i: number) => number): Field {
    const out = new Field(this.w, this.h);
    for (let i = 0; i < this.d.length; i++) out.d[i] = fn(this.d[i], i);
    return out;
  }

  /** in-place: this = fn(this, other) */
  combine(other: Field, fn: (a: number, b: number, i: number) => number): this {
    const d = this.d;
    const o = other.d;
    for (let i = 0; i < d.length; i++) d[i] = fn(d[i], o[i], i);
    return this;
  }

  add(other: Field, k = 1): this {
    const d = this.d;
    const o = other.d;
    for (let i = 0; i < d.length; i++) d[i] += o[i] * k;
    return this;
  }

  /** bilinear sample with clamping */
  sample(x: number, y: number): number {
    const { w, h, d } = this;
    x = Math.max(0, Math.min(w - 1.001, x));
    y = Math.max(0, Math.min(h - 1.001, y));
    const xi = x | 0;
    const yi = y | 0;
    const fx = x - xi;
    const fy = y - yi;
    const i = yi * w + xi;
    const a = d[i];
    const b = d[i + 1];
    const c = d[i + w];
    const e = d[i + w + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  }
}

function boxesForGauss(sigma: number, n: number): number[] {
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let wl = Math.floor(wIdeal);
  if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const mIdeal = (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4);
  const m = Math.round(mIdeal);
  const sizes: number[] = [];
  for (let i = 0; i < n; i++) sizes.push(i < m ? wl : wu);
  return sizes;
}

function blurH(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const inv = 1 / (r + r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      dst[row + x] = acc * inv;
      acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
}

function blurV(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const inv = 1 / (r + r + 1);
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = acc * inv;
      acc += src[Math.min(h - 1, y + r + 1) * w + x] - src[Math.max(0, y - r) * w + x];
    }
  }
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
