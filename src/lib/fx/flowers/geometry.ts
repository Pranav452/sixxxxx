import * as THREE from 'three';

import { mulberry32 } from '../core/random';

/**
 * Procedural flowers. Every petal is a curved, cupped, edge-curled parametric surface;
 * roses place them by the golden angle with growing size and openness.
 * Flower axis = local +Y (the bloom faces +Y). Radius of a full rose ≈ 1.
 * Attributes: position, normal, color (grey-scale shading multiplier — base darker).
 */

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

interface PetalParams {
  theta: number;
  r0: number;
  y0: number;
  length: number;
  halfWidth: number;
  /** angle from vertical at the base (0 = upright, π/2 = flat) */
  open0: number;
  /** extra angle reached at the tip (outward bend) */
  bend: number;
  /** half-width wrap angle of the cross-section (cupping) */
  cup: number;
  /** reflexed edges 0..1 */
  curl: number;
  /** edge waviness (fraction of width) */
  ruffle: number;
  ruffleFreq: number;
  /** heart-shaped notch at the tip (blossoms) */
  notch: number;
  /** slight pointed tip (roses) */
  point: number;
  /** how far the widest point sits (0..1) */
  widest: number;
  shade: number;
  baseShade: number;
  seed: number;
  /** tint at base (multiplied into the vertex colour) */
  baseTint?: [number, number, number];
}

class Builder {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];
}

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function addPetal(b: Builder, p: PetalParams, segU: number, segV: number) {
  const rnd = mulberry32(p.seed);
  const N = 40;
  const rho = new Float32Array(N + 1);
  const hh = new Float32Array(N + 1);
  const ang = new Float32Array(N + 1);
  rho[0] = p.r0;
  hh[0] = p.y0;
  const wobA = (rnd() - 0.5) * 0.12;
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    const a = p.open0 + p.bend * Math.pow(v, 1.7) + wobA * Math.sin(v * Math.PI);
    ang[i] = a;
    if (i < N) {
      const ds = p.length / N;
      rho[i + 1] = rho[i] + Math.sin(a) * ds;
      hh[i + 1] = hh[i] + Math.cos(a) * ds;
    }
  }
  const sample = (v: number): [number, number, number] => {
    const x = Math.min(Math.max(v, 0), 1) * N;
    const i = Math.min(Math.floor(x), N - 1);
    const f = x - i;
    return [rho[i] + (rho[i + 1] - rho[i]) * f, hh[i] + (hh[i + 1] - hh[i]) * f, ang[i] + (ang[i + 1] - ang[i]) * f];
  };

  const ct = Math.cos(p.theta);
  const st = Math.sin(p.theta);
  const ph1 = rnd() * Math.PI * 2;
  const ph2 = rnd() * Math.PI * 2;
  const asym = (rnd() - 0.5) * 0.16;
  const tone = 0.93 + rnd() * 0.1;
  const base = b.pos.length / 3;

  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * 2 - 1;
      const au = Math.abs(u);
      // rounded top (edges shorter), optional notch / point at the tip centre
      const round = 1 - 0.3 * Math.pow(au, 2.4);
      const tipC = Math.exp(-u * u * 18);
      const vv = v * round * (1 - p.notch * tipC * sstep(0.6, 1, v)) * (1 + p.point * tipC * sstep(0.7, 1, v));
      const [r, h, a] = sample(vv);
      // width profile: narrow claw at the base, widest near `widest`, rounded off at the top
      const wv = Math.min(1, vv / p.widest);
      let hw = p.halfWidth * (0.16 + 0.84 * Math.pow(Math.sin(wv * Math.PI * 0.5), 0.7));
      if (vv > p.widest) hw *= 1 - 0.25 * sstep(p.widest, 1.05, vv);
      // tangent & outward normal of the centreline in the radial plane
      const nr = Math.cos(a); // outward-normal radial component
      const nh = -Math.sin(a); // outward-normal height component
      const tr = Math.sin(a);
      const th = Math.cos(a);
      // cupped cross-section: circular arc in (lateral, inward)
      const cup = p.cup * (0.55 + 0.45 * sstep(0, 0.6, vv));
      const phi = (u + asym * (1 - au)) * cup;
      const lat = cup > 1e-3 ? (hw * Math.sin(phi)) / cup : hw * u;
      const inward = cup > 1e-3 ? (hw * (1 - Math.cos(phi))) / cup : 0;
      // reflexed edges (curl back/outward near the top corners) + tip roll
      const edge = Math.pow(sstep(0.45, 1, au), 1.3) * sstep(0.3, 1, vv);
      const tip = sstep(0.72, 1, vv) * (1 - au * 0.5);
      const curlOut = p.curl * hw * (0.75 * edge + 0.22 * tip);
      const curlDown = p.curl * hw * 0.35 * edge * vv;
      // ruffles
      const ruf =
        p.ruffle * hw * sstep(0.25, 1, vv) * (0.35 + 0.65 * au) *
        (Math.sin(u * p.ruffleFreq + ph1) * 0.7 + Math.sin(u * p.ruffleFreq * 2.3 + vv * 5 + ph2) * 0.3);
      const off = curlOut - inward + ruf;
      const R = r + nr * off - tr * curlDown;
      const H = h + nh * off - th * curlDown;
      // to 3D: radial = (cosθ, 0, sinθ), lateral = (-sinθ, 0, cosθ)
      b.pos.push(R * ct - lat * st, H, R * st + lat * ct);
      // shading: dark at the base, light toward the rim, slight edge highlight
      let s = p.baseShade + (1 - p.baseShade) * sstep(0.0, 0.62, vv);
      s *= p.shade * tone;
      s += 0.07 * sstep(0.75, 1, vv) * p.shade;
      s *= 1 - 0.12 * sstep(0.6, 1, au) * (1 - vv);
      s = Math.min(1, s);
      const bt = p.baseTint;
      const k = 1 - sstep(0.0, 0.35, vv);
      const cr = bt ? s * (1 + (bt[0] - 1) * k) : s;
      const cg = bt ? s * (1 + (bt[1] - 1) * k) : s;
      const cb = bt ? s * (1 + (bt[2] - 1) * k) : s;
      b.col.push(cr, cg, cb);
    }
  }
  const row = segU + 1;
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = base + j * row + i;
      const c = a + row;
      b.idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
}

/**
 * Cheap baked cavity occlusion, seen from above (flowers mostly face the viewer):
 * a vertex is darkened by how far it sits below the tallest geometry around and outside it.
 */
function bakeCavityAO(b: Builder, strength = 0.7, depthScale = 0.32) {
  const P = b.pos;
  const n = P.length / 3;
  const RB = 28, TB = 20;
  let maxR = 1e-3;
  for (let i = 0; i < n; i++) maxR = Math.max(maxR, Math.hypot(P[i * 3], P[i * 3 + 2]));
  const maxH = new Float32Array(RB * TB).fill(-1e9);
  const binOf = (i: number) => {
    const x = P[i * 3], z = P[i * 3 + 2];
    const r = Math.min(RB - 1, Math.floor((Math.hypot(x, z) / maxR) * RB));
    const t = Math.floor(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * TB) % TB;
    return [r, t] as const;
  };
  for (let i = 0; i < n; i++) {
    const [r, t] = binOf(i);
    const k = r * TB + t;
    if (P[i * 3 + 1] > maxH[k]) maxH[k] = P[i * 3 + 1];
  }
  // outer horizon: max height of everything at a larger radius (±1 angular bin)
  const outer = new Float32Array(RB * TB).fill(-1e9);
  for (let t = 0; t < TB; t++) {
    let m = -1e9;
    for (let r = RB - 1; r >= 0; r--) {
      outer[r * TB + t] = m;
      for (const dt of [-1, 0, 1]) m = Math.max(m, maxH[r * TB + ((t + dt + TB) % TB)]);
    }
  }
  for (let i = 0; i < n; i++) {
    const [r, t] = binOf(i);
    const depth = outer[r * TB + t] - P[i * 3 + 1];
    const ao = 1 - strength * Math.min(1, Math.max(0, depth / (depthScale * maxR)));
    b.col[i * 3] *= ao;
    b.col[i * 3 + 1] *= ao;
    b.col[i * 3 + 2] *= ao;
  }
}

function finish(b: Builder, ao = true): THREE.BufferGeometry {
  if (ao) bakeCavityAO(b);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export interface Detail {
  segU: number;
  segV: number;
}

export const DETAIL: Record<'low' | 'medium' | 'high' | 'hero', Detail> = {
  low: { segU: 5, segV: 6 },
  medium: { segU: 7, segV: 8 },
  high: { segU: 8, segV: 10 },
  hero: { segU: 12, segV: 13 },
};

/** Rose: 0 = bud … 1 = fully open */
export function buildRose(openness: number, petals: number, seed: number, d: Detail): THREE.BufferGeometry {
  const b = new Builder();
  const rnd = mulberry32(seed);
  const o = openness;
  for (let k = 0; k < petals; k++) {
    const t = k / (petals - 1);
    addPetal(
      b,
      {
        theta: k * GOLDEN + (rnd() - 0.5) * 0.3,
        r0: 0.015 + 0.09 * t,
        y0: 0.03 * (1 - t) - 0.04 * t,
        length: (0.42 + 0.58 * Math.pow(t, 0.7)) * (0.92 + rnd() * 0.12),
        halfWidth: 0.22 + 0.3 * Math.pow(t, 0.8),
        open0: (0.04 + 0.55 * Math.pow(t, 1.7)) * (0.35 + 0.65 * o),
        bend: (0.08 + 0.85 * Math.pow(t, 1.5)) * (0.3 + 0.7 * o),
        cup: 2.7 - 1.45 * Math.pow(t, 0.9),
        curl: o * 0.75 * sstep(0.25, 1, t),
        ruffle: 0.02,
        ruffleFreq: 5,
        notch: 0,
        point: 0.05 * sstep(0.4, 1, t),
        widest: 0.7,
        shade: 0.4 + 0.6 * Math.pow(t, 0.5),
        baseShade: 0.28,
        seed: seed * 131 + k * 7,
        baseTint: [1.0, 0.9, 0.86],
      },
      d.segU,
      d.segV,
    );
  }
  return finish(b);
}

/** Peony: a dense bomb of ruffled inner petals held by broad cupped guard petals */
export function buildPeony(seed: number, d: Detail): THREE.BufferGeometry {
  const b = new Builder();
  const rnd = mulberry32(seed);
  const inner = 34;
  const outer = 9;
  for (let k = 0; k < inner; k++) {
    const t = k / (inner - 1);
    addPetal(
      b,
      {
        theta: k * GOLDEN + (rnd() - 0.5) * 0.5,
        r0: 0.02 + 0.12 * Math.sqrt(t),
        y0: 0.06 - 0.04 * t,
        length: 0.3 + 0.28 * t + rnd() * 0.06,
        halfWidth: 0.12 + 0.16 * t,
        open0: 0.1 + 0.55 * t,
        bend: 0.35 + 0.4 * t,
        cup: 1.9 - 0.5 * t,
        curl: 0.25,
        ruffle: 0.22,
        ruffleFreq: 8 + rnd() * 4,
        notch: 0.05,
        point: 0,
        widest: 0.8,
        shade: 0.62 + 0.35 * t,
        baseShade: 0.45,
        seed: seed * 97 + k * 13,
      },
      d.segU,
      d.segV,
    );
  }
  for (let k = 0; k < outer; k++) {
    const t = k / (outer - 1);
    addPetal(
      b,
      {
        theta: (k / outer) * Math.PI * 2 + (rnd() - 0.5) * 0.4,
        r0: 0.08,
        y0: -0.04,
        length: 0.78 + rnd() * 0.12,
        halfWidth: 0.5 + rnd() * 0.08,
        open0: 0.85 + 0.25 * t,
        bend: 0.55,
        cup: 1.45,
        curl: 0.25,
        ruffle: 0.12,
        ruffleFreq: 7,
        notch: 0.03,
        point: 0,
        widest: 0.75,
        shade: 1,
        baseShade: 0.42,
        seed: seed * 53 + k * 29 + 1000,
      },
      d.segU,
      d.segV,
    );
  }
  return finish(b);
}

/** Five-petal blossom (cherry/apple blossom) with a little crown of stamens */
export function buildBlossom(seed: number, d: Detail): THREE.BufferGeometry {
  const b = new Builder();
  const rnd = mulberry32(seed);
  const th0 = rnd() * Math.PI;
  for (let k = 0; k < 5; k++) {
    addPetal(
      b,
      {
        theta: th0 + (k / 5) * Math.PI * 2 + (rnd() - 0.5) * 0.12,
        r0: 0.05,
        y0: 0.02,
        length: 0.62 + rnd() * 0.06,
        halfWidth: 0.36,
        open0: 1.05,
        bend: 0.3,
        cup: 0.75,
        curl: 0.12,
        ruffle: 0.04,
        ruffleFreq: 6,
        notch: 0.16,
        point: 0,
        widest: 0.7,
        shade: 1,
        baseShade: 0.55,
        seed: seed * 17 + k * 31,
        baseTint: [1.0, 0.72, 0.8],
      },
      d.segU,
      Math.max(5, d.segV - 2),
    );
  }
  // stamens: thin upright slivers with a bright tip
  for (let k = 0; k < 12; k++) {
    addPetal(
      b,
      {
        theta: (k / 12) * Math.PI * 2 + rnd() * 0.3,
        r0: 0.02,
        y0: 0.02,
        length: 0.2 + rnd() * 0.06,
        halfWidth: 0.016,
        open0: 0.35 + rnd() * 0.25,
        bend: 0.2,
        cup: 0.2,
        curl: 0,
        ruffle: 0,
        ruffleFreq: 1,
        notch: 0,
        point: 0,
        widest: 0.9,
        shade: 1,
        baseShade: 0.4,
        seed: seed * 7 + k,
        baseTint: [1, 0.85, 0.6],
      },
      2,
      3,
    );
  }
  return finish(b);
}

/**
 * One loose petal, re-centred on its centroid and rotated so its face normal is +Z
 * (FlutterPool convention). Size ≈ 1 across.
 */
export function buildLoosePetal(kind: 'rose' | 'blossom', seed: number, d: Detail): THREE.BufferGeometry {
  const b = new Builder();
  addPetal(
    b,
    kind === 'rose'
      ? {
          theta: 0, r0: 0, y0: 0, length: 1, halfWidth: 0.55, open0: 0.35, bend: 0.8, cup: 1.25, curl: 0.55,
          ruffle: 0.03, ruffleFreq: 5, notch: 0, point: 0.04, widest: 0.7, shade: 1, baseShade: 0.5, seed,
        }
      : {
          theta: 0, r0: 0, y0: 0, length: 1, halfWidth: 0.55, open0: 0.5, bend: 0.4, cup: 0.8, curl: 0.15,
          ruffle: 0.04, ruffleFreq: 6, notch: 0.15, point: 0, widest: 0.68, shade: 1, baseShade: 0.62, seed,
          baseTint: [1, 0.8, 0.86],
        },
    d.segU,
    d.segV,
  );
  const g = finish(b, false);
  // centre
  g.computeBoundingBox();
  const c = new THREE.Vector3();
  g.boundingBox!.getCenter(c);
  g.translate(-c.x, -c.y, -c.z);
  // average normal → +Z
  const n = g.getAttribute('normal');
  const avg = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) avg.set(avg.x + n.getX(i), avg.y + n.getY(i), avg.z + n.getZ(i));
  avg.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(avg, new THREE.Vector3(0, 0, 1));
  g.applyQuaternion(q);
  g.computeBoundingSphere();
  const s = 1 / (g.boundingSphere!.radius * 2);
  g.scale(s, s, s);
  g.computeBoundingSphere();
  return g;
}

/** Normalise a flower so its outer radius ≈ 1 and its base sits at y ≈ 0. */
export function normalizeFlower(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const r = Math.max((bb.max.x - bb.min.x) * 0.5, (bb.max.z - bb.min.z) * 0.5, (bb.max.y - bb.min.y) * 0.62);
  const s = 1 / Math.max(1e-3, r);
  g.translate(0, -(bb.min.y + (bb.max.y - bb.min.y) * 0.35), 0);
  g.scale(s, s, s);
  g.computeBoundingSphere();
  return g;
}
