import { Field, clamp01, smoothstep } from './field';
import { slice } from './useRelief';

/**
 * A tiny physically-flavoured renderer for top-down relief objects (wax seals, metal lockets, bottle caps…).
 * Input: a height field + coverage mask + material. Output: an RGBA canvas with the object lit by a
 * photo-studio environment (big warm softbox upper-left, cool strip right, the cream paper below) plus its
 * cast shadow on the paper. Linear-light maths, sRGB output.
 */

export type RGB = [number, number, number];

const s2l = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const l2s = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export function hexToLin(hex: string): RGB {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [s2l(((n >> 16) & 255) / 255), s2l(((n >> 8) & 255) / 255), s2l((n & 255) / 255)];
}

const norm3 = (x: number, y: number, z: number): RGB => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

export const KEY = norm3(-0.42, -0.62, 0.66);
const FILL = norm3(0.7, -0.08, 0.71);
const KEY_COL: RGB = [1.0, 0.965, 0.91];
const FILL_COL: RGB = [0.9, 0.95, 1.0];
const PAPER: RGB = [0.86, 0.8, 0.7];

/** studio environment radiance for reflected direction r (screen coords, z toward the viewer) */
function env(rx: number, ry: number, rz: number, rough: number, out: Float32Array, chrome = false) {
  if (chrome) {
    envChrome(rx, ry, rz, rough, out);
    return;
  }
  // room: dim, brighter overhead (the diffuser above the camera)
  const over = 0.07 + 0.3 * smoothstep(0.05, 1.0, rz);
  let r = over;
  let g = over;
  let b = over * 0.98;
  // the paper / table the object lies on, seen at steep slopes
  const tbl = smoothstep(0.2, -0.4, rz) * 0.4;
  r += tbl * PAPER[0];
  g += tbl * PAPER[1];
  b += tbl * PAPER[2];
  // key softbox
  const kd = rx * KEY[0] + ry * KEY[1] + rz * KEY[2];
  const kw = 0.1 + rough * 0.55;
  const key = smoothstep(Math.cos(0.5 + kw), Math.cos(Math.max(0.04, 0.5 - kw)), kd) * (2.6 - rough * 1.4);
  r += key * KEY_COL[0];
  g += key * KEY_COL[1];
  b += key * KEY_COL[2];
  // fill strip
  const fd = rx * FILL[0] + ry * FILL[1] + rz * FILL[2];
  const fw = 0.08 + rough * 0.5;
  const fill = smoothstep(Math.cos(0.28 + fw), Math.cos(Math.max(0.03, 0.28 - fw)), fd) * (1.0 - rough * 0.45);
  r += fill * FILL_COL[0];
  g += fill * FILL_COL[1];
  b += fill * FILL_COL[2];
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

/**
 * a contrastier "product shot of a chrome balloon" world: big white diffusion overhead, a dark ring of room at
 * mid elevation (the black contours chrome needs), bright paper at the horizon, a hot key and a cool strip
 */
function envChrome(rx: number, ry: number, rz: number, rough: number, out: Float32Array) {
  const soft = 0.06 + rough * 0.4;
  // overhead diffusion: brighter toward the key's side, greyer away from it → variation across the tops
  const hl = Math.hypot(rx, ry);
  const toward = hl > 1e-3 ? (rx * -0.55 + ry * -0.83) / hl : 0;
  const over = smoothstep(0.5 - soft, 0.93, rz) * (0.42 + 0.22 * toward) + smoothstep(0.86, 1.0, rz) * 0.12;
  const ring = 0.035 + 0.05 * smoothstep(0.2, 0.45, rz) * (1 - smoothstep(0.45, 0.6, rz));
  const tbl = smoothstep(0.3 + soft, 0.02 - soft, rz) * 0.7;
  let r = ring + over + tbl * PAPER[0];
  let g = ring + over + tbl * PAPER[1];
  let b = ring + over * 0.99 + tbl * PAPER[2];
  const kd = rx * KEY[0] + ry * KEY[1] + rz * KEY[2];
  const key = smoothstep(Math.cos(0.42 + soft), Math.cos(Math.max(0.03, 0.42 - soft)), kd) * 2.4;
  r += key * KEY_COL[0];
  g += key * KEY_COL[1];
  b += key * KEY_COL[2];
  const fd = rx * FILL[0] + ry * FILL[1] + rz * FILL[2];
  const fill = smoothstep(Math.cos(0.24 + soft), Math.cos(Math.max(0.02, 0.24 - soft)), fd) * 1.2;
  r += fill * FILL_COL[0];
  g += fill * FILL_COL[1];
  b += fill * FILL_COL[2];
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

export interface ReliefMaterial {
  /** single sRGB hex colour, or per-pixel LINEAR rgb (length 3·w·h) */
  color: string | Float32Array;
  /** 0 = dielectric (wax, paint, clay) … 1 = metal */
  metal?: number | Field;
  /** 0 = mirror … 1 = chalk */
  rough?: number | Field;
  /** diffuse wrap: 0 = Lambert, ~0.4 = waxy / subsurface */
  wrap?: number;
  /** clear glossy coat on top (0..1) */
  coat?: number;
  coatRough?: number;
  /** multiplier for diffuse light (≈ how bright a flat face is vs its albedo) */
  diffuseGain?: number;
  /** reflection world: 'studio' (default, soft) or 'chrome' (high-contrast, for mirror foil) */
  env?: 'studio' | 'chrome';
}

export interface CastShadow {
  dx: number;
  dy: number;
  blur: number;
  opacity: number;
}

export interface ShadeInput {
  height: Field;
  /** slope multiplier: px of relief per height unit */
  heightScale: number;
  mask: Field;
  material: ReliefMaterial;
  ao?: { radius: number; strength: number };
  shadows?: CastShadow[];
  shadowColor?: string;
  exposure?: number;
  /** optional per-pixel multiplier on the final colour (linear), e.g. grime in crevices */
  tint?: Field;
}

export async function shade(input: ShadeInput): Promise<HTMLCanvasElement> {
  const { height, mask, material, heightScale } = input;
  const { w, h } = height;
  const N = w * h;
  const hd = height.d;
  const md = mask.d;

  // albedo (linear)
  let albedo: Float32Array;
  if (typeof material.color === 'string') {
    const c = hexToLin(material.color);
    albedo = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      albedo[i * 3] = c[0];
      albedo[i * 3 + 1] = c[1];
      albedo[i * 3 + 2] = c[2];
    }
  } else albedo = material.color;

  const metalF = material.metal instanceof Field ? material.metal.d : null;
  const metalC = typeof material.metal === 'number' ? material.metal : 0;
  const roughF = material.rough instanceof Field ? material.rough.d : null;
  const roughC = typeof material.rough === 'number' ? material.rough : 0.4;
  const wrap = material.wrap ?? 0;
  const coat = material.coat ?? 0;
  const coatRough = material.coatRough ?? 0.12;
  const exposure = input.exposure ?? 1;
  const chromeEnv = material.env === 'chrome';

  // ambient occlusion from the height field
  let aoD: Float32Array | null = null;
  if (input.ao && input.ao.strength > 0) {
    const bl = (await height.blurAsync(input.ao.radius, slice)).d;
    aoD = new Float32Array(N);
    const k = input.ao.strength;
    for (let i = 0; i < N; i++) aoD[i] = clamp01(1 - Math.max(0, bl[i] - hd[i]) * k);
  }

  // flat-face diffuse normalisation so a flat face shows its albedo
  const flatKey = Math.max(0, (KEY[2] + wrap) / (1 + wrap));
  const flatFill = Math.max(0, (FILL[2] + wrap) / (1 + wrap));
  const flatAmb = 0.34;
  const diffNorm = (material.diffuseGain ?? 1) / (flatAmb + flatKey + 0.32 * flatFill);

  const out = new Uint8ClampedArray(N * 4);
  const e = new Float32Array(3);
  const ec = new Float32Array(3);
  const tint = input.tint?.d;

  // cast shadow (multi-layer, offset blurred mask)
  let shadowA: Float32Array | null = null;
  if (input.shadows && input.shadows.length) {
    shadowA = new Float32Array(N);
    shadowA.fill(1);
    for (const s of input.shadows) {
      const bl = await mask.blurAsync(s.blur, slice);
      for (let y = 0; y < h; y++) {
        if ((y & 15) === 0) await slice();
        for (let x = 0; x < w; x++) {
          const v = bl.sample(x - s.dx, y - s.dy) * s.opacity;
          shadowA[y * w + x] *= 1 - v;
        }
      }
    }
    for (let i = 0; i < N; i++) shadowA[i] = 1 - shadowA[i];
  }
  const sc = hexToLin(input.shadowColor ?? '#24160c');

  for (let y = 0; y < h; y++) {
    if ((y & 3) === 0) await slice();
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = md[i];
      const sA = shadowA ? shadowA[i] : 0;
      if (m <= 0.002) {
        if (sA > 0.002) {
          out[i * 4] = Math.round(l2s(sc[0]) * 255);
          out[i * 4 + 1] = Math.round(l2s(sc[1]) * 255);
          out[i * 4 + 2] = Math.round(l2s(sc[2]) * 255);
          out[i * 4 + 3] = Math.round(sA * 255);
        }
        continue;
      }
      const xl = x > 0 ? i - 1 : i;
      const xr = x < w - 1 ? i + 1 : i;
      const yu = y > 0 ? i - w : i;
      const yd = y < h - 1 ? i + w : i;
      const dx = ((hd[xr] - hd[xl]) * heightScale) / (xr - xl || 1);
      const dy = ((hd[yd] - hd[yu]) * heightScale) / ((yd - yu) / w || 1);
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl;
      ny /= nl;
      nz /= nl;

      const metal = metalF ? metalF[i] : metalC;
      const rough = roughF ? roughF[i] : roughC;
      const ar = albedo[i * 3];
      const ag = albedo[i * 3 + 1];
      const ab = albedo[i * 3 + 2];
      const ao = aoD ? aoD[i] : 1;

      // reflection vector of view (0,0,1)
      const rx = 2 * nz * nx;
      const ry = 2 * nz * ny;
      const rz = 2 * nz * nz - 1;
      env(rx, ry, rz, rough, e, chromeEnv);

      // reflection occlusion: grazing reflections that run into the object's own relief see the object
      // (dark, its own colour), not the room or the paper — march the height field along the ray
      let vis = 1;
      if (rz < 0.5) {
        const hl = Math.hypot(rx, ry) || 1;
        const sx = rx / hl;
        const sy = ry / hl;
        const slope = rz / hl;
        const h0 = hd[i] * heightScale;
        for (let k = 1; k <= 16; k++) {
          const t = k * 1.6;
          const qx = x + sx * t;
          const qy = y + sy * t;
          if (qx < 0 || qy < 0 || qx >= w - 1 || qy >= h - 1) break;
          const above = height.sample(qx, qy) * heightScale - (h0 + slope * t);
          if (above > 0.15) {
            vis = Math.min(vis, Math.max(0, 1 - above / 2.5));
            if (vis <= 0) break;
          }
        }
        if (vis < 1) {
          e[0] = e[0] * vis + ar * 0.3 * (1 - vis);
          e[1] = e[1] * vis + ag * 0.3 * (1 - vis);
          e[2] = e[2] * vis + ab * 0.3 * (1 - vis);
        }
      }

      const fres = Math.pow(1 - Math.max(0, nz), 5);

      // diffuse light
      const ndk = Math.max(0, (nx * KEY[0] + ny * KEY[1] + nz * KEY[2] + wrap) / (1 + wrap));
      const ndf = Math.max(0, (nx * FILL[0] + ny * FILL[1] + nz * FILL[2] + wrap) / (1 + wrap));
      const amb = flatAmb * (0.55 + 0.45 * nz);
      const dl = (amb + ndk + 0.32 * ndf) * diffNorm * ao;

      // dielectric
      const F0d = 0.04;
      const Fd = F0d + (1 - F0d) * fres;
      const so = ao * ao;
      let r = ar * (KEY_COL[0] * 0.5 + 0.5) * dl * (1 - Fd) + Fd * e[0] * (0.2 + 0.8 * so);
      let g = ag * (KEY_COL[1] * 0.5 + 0.5) * dl * (1 - Fd) + Fd * e[1] * (0.2 + 0.8 * so);
      let b = ab * (KEY_COL[2] * 0.5 + 0.5) * dl * (1 - Fd) + Fd * e[2] * (0.2 + 0.8 * so);

      if (metal > 0) {
        const mr = (ar + (1 - ar) * fres) * e[0] * (0.25 + 0.75 * ao) + ar * dl * 0.06;
        const mg = (ag + (1 - ag) * fres) * e[1] * (0.25 + 0.75 * ao) + ag * dl * 0.06;
        const mb = (ab + (1 - ab) * fres) * e[2] * (0.25 + 0.75 * ao) + ab * dl * 0.06;
        r = r + (mr - r) * metal;
        g = g + (mg - g) * metal;
        b = b + (mb - b) * metal;
      }

      if (coat > 0) {
        env(rx, ry, rz, coatRough, ec, chromeEnv);
        if (vis < 1) {
          ec[0] = ec[0] * vis + ar * 0.3 * (1 - vis);
          ec[1] = ec[1] * vis + ag * 0.3 * (1 - vis);
          ec[2] = ec[2] * vis + ab * 0.3 * (1 - vis);
        }
        const Fc = (0.04 + 0.96 * fres) * coat * (0.15 + 0.85 * so);
        r = r * (1 - Fc * 0.5) + ec[0] * Fc;
        g = g * (1 - Fc * 0.5) + ec[1] * Fc;
        b = b * (1 - Fc * 0.5) + ec[2] * Fc;
      }

      if (tint) {
        const t = tint[i];
        r *= t;
        g *= t;
        b *= t;
      }

      r = knee(r * exposure);
      g = knee(g * exposure);
      b = knee(b * exposure);

      // composite object over its own cast shadow
      const A = m + sA * (1 - m);
      const oR = (l2s(r) * m + l2s(sc[0]) * sA * (1 - m)) / A;
      const oG = (l2s(g) * m + l2s(sc[1]) * sA * (1 - m)) / A;
      const oB = (l2s(b) * m + l2s(sc[2]) * sA * (1 - m)) / A;
      out[i * 4] = Math.round(clamp01(oR) * 255);
      out[i * 4 + 1] = Math.round(clamp01(oG) * 255);
      out[i * 4 + 2] = Math.round(clamp01(oB) * 255);
      out[i * 4 + 3] = Math.round(A * 255);
    }
  }

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.putImageData(new ImageData(out, w, h), 0, 0);
  return c;
}

/** soft highlight shoulder: linear up to 0.8, then rolls off toward 1 */
function knee(v: number) {
  if (v <= 0.8) return Math.max(0, v);
  return 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2));
}
