import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { capGeometry, inside, lineToPlane, regionPolygon, type Line } from './cutgeo';
import { CANDLE_R, CANDLES, CHERRIES, H, R, SWAG_COUNT, SWAG_SAG, SWAG_TOP_Y } from './dims';
import { bodyGeometry, bodySector, candleGeometry, cherryGeometry, stemGeometry, wickGeometry } from './geo/objects';
import { bowGeometry, shellGeometry, starDropGeometry, swagGeometry } from './geo/piping';
import { makeMaterial, setClipPlanes, type SharedUniforms } from './materials';
import { rng } from './noise';

/**
 * The cake's parts, built once ("the kit"), and the slices ("pieces") that draw them.
 *
 * Every decoration is baked, with its own shape, into ONE merged mesh per material class (red piping, cream
 * piping, cherries, stems, candles+wicks). Each element owns a contiguous range of that mesh's index buffer and
 * the convex hull(s) of its footprint. A slice draws a class with at most three calls that all share the kit's
 * vertex buffers, only with their own index lists:
 *   - elements wholly inside the slice: one shared, unclipped, front-faced material (cheap: no discard)
 *   - elements a cut passes through: the slice's clipped material, front faces first ...
 *   - ... then their back faces (renderOrder after every front), drawn as the solid cross-section (see the
 *     back-face trick in materials.ts). Drawn second, they are depth-rejected wherever a front face covers them.
 */

export type DecoName = 'red' | 'cream' | 'cherry' | 'stem' | 'candle';

interface Item {
  /** first index (into the class geometry's index buffer) */
  start: number;
  /** index count */
  count: number;
  /** convex hulls of the element's footprint (cake-local xz pairs) */
  hulls: Float32Array[];
  /** candles: which one (never cut; a candle follows the slice that holds its base) */
  candle?: number;
}

interface DecoClass {
  name: DecoName;
  geo: THREE.BufferGeometry;
  items: Item[];
  cut: boolean;
  /** unclipped material shared by every slice (elements wholly inside a slice) */
  inner: THREE.MeshStandardMaterial;
  /** per-slice clipped variant */
  make: ((side: THREE.Side) => THREE.MeshStandardMaterial) | null;
}

export interface CakeKit {
  body: THREE.BufferGeometry;
  classes: DecoClass[];
  candles: { tip: THREE.Vector3; x: number; z: number; seed: number }[];
  capMat: THREE.MeshStandardMaterial;
  shared: SharedUniforms;
  preview: boolean;
  dispose(): void;
}

/* ───────────────────────────── merging ───────────────────────────── */

/** convex hull (monotone chain) of flat [x0, z0, x1, z1, …] */
function hull2(pts: ArrayLike<number>, ids: number[]): Float32Array {
  const order = ids.slice().sort((a, b) => pts[2 * a] - pts[2 * b] || pts[2 * a + 1] - pts[2 * b + 1]);
  const cross = (o: number, a: number, b: number) =>
    (pts[2 * a] - pts[2 * o]) * (pts[2 * b + 1] - pts[2 * o + 1]) - (pts[2 * a + 1] - pts[2 * o + 1]) * (pts[2 * b] - pts[2 * o]);
  const lower: number[] = [];
  for (const i of order) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], i) <= 0) lower.pop();
    lower.push(i);
  }
  const upper: number[] = [];
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], i) <= 0) upper.pop();
    upper.push(i);
  }
  upper.pop();
  lower.pop();
  const h = lower.concat(upper);
  const out = new Float32Array(h.length * 2);
  h.forEach((i, k) => {
    out[2 * k] = pts[2 * i];
    out[2 * k + 1] = pts[2 * i + 1];
  });
  return out;
}

/** footprint hulls; long elements that bend around the cake (swags) are split into angular bins */
function footprintHulls(xz: number[], bins: number): Float32Array[] {
  const n = xz.length / 2;
  const all = Array.from({ length: n }, (_, i) => i);
  if (bins <= 1) return [hull2(xz, all)];
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(xz[2 * i], xz[2 * i + 1]) || 1;
    sx += xz[2 * i] / l;
    sz += xz[2 * i + 1] / l;
  }
  const ac = Math.atan2(sz, sx);
  const d = all.map((i) => {
    const a = Math.atan2(xz[2 * i + 1], xz[2 * i]) - ac;
    return Math.atan2(Math.sin(a), Math.cos(a));
  });
  const lo = Math.min(...d);
  const hi = Math.max(...d);
  const w = (hi - lo) / bins;
  const out: Float32Array[] = [];
  for (let b = 0; b < bins; b++) {
    const a0 = lo + b * w - w * 0.08;
    const a1 = lo + (b + 1) * w + w * 0.08;
    const ids = all.filter((i) => d[i] >= a0 && d[i] <= a1);
    if (ids.length >= 3) out.push(hull2(xz, ids));
  }
  return out;
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();

class Merger {
  private pos: number[] = [];
  private nrm: number[] = [];
  private ao: number[] = [];
  private loc: number[] | null;
  private kind: number[] | null;
  private idx: number[] = [];
  readonly items: Item[] = [];

  constructor(o: { loc?: boolean; kind?: boolean } = {}) {
    this.loc = o.loc ? [] : null;
    this.kind = o.kind ? [] : null;
  }

  /** bake `g` (placed by `m`) into the merged mesh; pass `into` to extend the previous element instead */
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, o: { bins?: number; kind?: number; candle?: number; into?: Item } = {}): Item {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const a = g.getAttribute('aAO');
    const base = this.pos.length / 3;
    _nm.getNormalMatrix(m);
    const xz: number[] = [];
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i);
      this.loc?.push(_v.x, _v.y, _v.z);
      _v.applyMatrix4(m);
      this.pos.push(_v.x, _v.y, _v.z);
      xz.push(_v.x, _v.z);
      _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize();
      this.nrm.push(_n.x, _n.y, _n.z);
      this.ao.push(a ? a.getX(i) : 1);
      this.kind?.push(o.kind ?? 0);
    }
    const start = this.idx.length;
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    g.dispose();
    const hulls = footprintHulls(xz, o.bins ?? 1);
    if (o.into) {
      o.into.count += this.idx.length - start;
      o.into.hulls.push(...hulls);
      return o.into;
    }
    const it: Item = { start, count: this.idx.length - start, hulls, candle: o.candle };
    this.items.push(it);
    return it;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aAO', new THREE.Float32BufferAttribute(this.ao, 1));
    if (this.loc) g.setAttribute('aLoc', new THREE.Float32BufferAttribute(this.loc, 3));
    if (this.kind) g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** 0 = outside the slice, 1 = wholly inside, 2 = a cut passes through it */
function classify(it: Item, lines: Line[]): 0 | 1 | 2 {
  if (!lines.length) return 1;
  const eps = 0.0015;
  let anyIn = false;
  let allIn = true;
  for (const h of it.hulls) {
    let out = false;
    let full = true;
    for (const l of lines) {
      let mn = Infinity;
      let mx = -Infinity;
      for (let k = 0; k < h.length; k += 2) {
        const d = l.nx * h[k] + l.nz * h[k + 1] + l.c;
        if (d < mn) mn = d;
        if (d > mx) mx = d;
      }
      if (mx < -eps) {
        out = true;
        break;
      }
      if (mn < eps) full = false;
    }
    if (!out) anyIn = true;
    if (out || !full) allIn = false;
  }
  if (!anyIn) return 0;
  return allIn ? 1 : 2;
}

/** a view of `cls.geo` holding only the given elements (shares the kit's vertex buffers) */
function subset(cls: DecoClass, list: Item[]): THREE.BufferGeometry {
  let n = 0;
  for (const it of list) n += it.count;
  const src = cls.geo.index!.array as Uint32Array;
  const dst = new Uint32Array(n);
  let o = 0;
  for (const it of list) {
    dst.set(src.subarray(it.start, it.start + it.count), o);
    o += it.count;
  }
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(cls.geo.attributes)) g.setAttribute(k, cls.geo.attributes[k]);
  g.setIndex(new THREE.BufferAttribute(dst, 1));
  g.boundingSphere = cls.geo.boundingSphere;
  return g;
}

/** dispose a geometry that shares buffers with the kit: only its own index (if `ownIndex`) and VAO go */
function disposeView(g: THREE.BufferGeometry, ownIndex: boolean) {
  for (const k of Object.keys(g.attributes)) g.deleteAttribute(k);
  if (!ownIndex) g.setIndex(null);
  g.dispose();
}

/* ───────────────────────────── the kit ───────────────────────────── */

export function buildKit(shared: SharedUniforms, quality: 'high' | 'low', preview: boolean): CakeKit {
  const hi = quality === 'high';
  const rand = rng(1206);
  const rr = (a: number, b: number) => a + (b - a) * rand();
  const cutLine = !preview;

  const red = new Merger();
  const cream = new Merger();
  const cherry = new Merger();
  const stem = new Merger({ loc: true });
  const candle = new Merger({ loc: true, kind: true });

  const shellRing = (n: number, ringR: number, y: number, radius: number, phase0: number) => {
    const step = (Math.PI * 2) / n;
    const L = ringR * step * 1.75;
    for (let i = 0; i < n; i++) {
      // a hand never spaces, sizes or angles two shells the same
      const a = i * step + phase0 + rr(-0.07, 0.07) * step;
      const geo = shellGeometry({
        length: L * rr(0.93, 1.07),
        radius: radius * rr(0.94, 1.06),
        ridges: 7,
        segs: hi ? 16 : 11,
        sides: hi ? 28 : 16,
        twist: rr(0.45, 1.8),
        phase: rand() * Math.PI,
        depth: rr(0.21, 0.31),
        headAt: rr(0.32, 0.4),
        headExp: rr(2.0, 2.9),
        tailExp: rr(1.35, 1.8),
        wave: rr(0.1, 0.26),
        sag: rr(0, 0.28),
        bend: rr(-0.35, 0.35),
        lift: rr(0.07, 0.17),
      });
      const tan = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
      const up = new THREE.Vector3(0, 1, 0);
      const out = new THREE.Vector3().crossVectors(tan, up);
      const m = new THREE.Matrix4().makeBasis(tan, up, out);
      // roll about the tangent, a little head-up / head-down, a little yaw
      m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rr(-0.07, 0.07), rr(-0.05, 0.05), rr(-0.04, 0.04))));
      m.scale(new THREE.Vector3().setScalar(rr(0.95, 1.05)));
      m.setPosition(Math.cos(a) * ringR, y + rr(-0.0018, 0.0018), Math.sin(a) * ringR);
      red.add(geo, m);
    }
  };
  // ── top shell border (on the rim) and bottom shell border (on the doily, against the side)
  shellRing(46, R - 0.032, H - 0.006, 0.052, 0);
  shellRing(50, R + 0.026, 0.004, 0.06, 0.03);

  // ── swags (twisted rope garlands) between the bows
  {
    const D = (Math.PI * 2) / SWAG_COUNT;
    for (let k = 0; k < SWAG_COUNT; k++) {
      const geo = swagGeometry({
        R,
        phi0: 0.04 + rr(-0.008, 0.008),
        phi1: D - 0.04 + rr(-0.008, 0.008),
        yTop: SWAG_TOP_Y + rr(-0.004, 0.004),
        sag: SWAG_SAG * rr(0.93, 1.06),
        radius: 0.034 * rr(0.95, 1.05),
        turns: rr(6.5, 7.5),
        seed: k + 1.3,
        segs: hi ? 64 : 44,
        sides: hi ? 14 : 10,
      });
      red.add(geo, new THREE.Matrix4().makeRotationY(-k * D), { bins: 4 });
    }
  }
  // ── bows at the swag junctions
  {
    const D = (Math.PI * 2) / SWAG_COUNT;
    for (let k = 0; k < SWAG_COUNT; k++) {
      const a = k * D + rr(-0.006, 0.006);
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const x = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
      const up = new THREE.Vector3(0, 1, 0);
      const m = new THREE.Matrix4().makeBasis(x, up, out);
      m.multiply(new THREE.Matrix4().makeRotationZ(rr(-0.09, 0.09)));
      m.scale(new THREE.Vector3().setScalar(rr(0.94, 1.05)));
      m.setPosition(out.x * (R + 0.006), SWAG_TOP_Y + 0.012 + rr(-0.004, 0.004), out.z * (R + 0.006));
      red.add(bowGeometry({ width: 0.21, height: 0.12, tube: 0.019, seed: k * 1.7 + 0.2 }), m);
    }
  }
  // ── star drops under every cherry and candle
  {
    const spots = [...CHERRIES.map((c) => ({ x: c.x, z: c.z })), ...CANDLES.map((c) => ({ x: c.x, z: c.z }))];
    for (const s of spots) {
      const geo = starDropGeometry({
        radius: 0.062 * rr(0.92, 1.08),
        height: 0.07 * rr(0.88, 1.14),
        twist: rr(0.6, 1.7),
        phase: rand() * Math.PI,
        lean: rr(-0.18, 0.18),
        segs: hi ? 22 : 14,
        sides: hi ? 32 : 20,
      });
      const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, H - 0.003, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0)), new THREE.Vector3(1, 1, 1));
      cream.add(geo, m);
    }
  }
  // ── cherries + stems
  {
    const cr = 0.082;
    CHERRIES.forEach((c, i) => {
      const sc = rr(0.93, 1.07);
      const cy = H + 0.045 + cr * 0.86 * sc;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, cy, c.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.125, 0.125), rand() * Math.PI * 2, rr(-0.125, 0.125))),
        new THREE.Vector3().setScalar(sc),
      );
      cherry.add(cherryGeometry(cr, i * 1.37 + 0.4), m);
      // stem leans outward-ish, random twist
      const outA = Math.atan2(c.z, c.x);
      const sm = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, cy + cr * 0.68 * sc, c.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.15, 0.15), -outA + rr(-0.7, 0.7), rr(-0.15, 0.15))),
        new THREE.Vector3().setScalar(rr(0.9, 1.1)),
      );
      stem.add(stemGeometry(0.17 * rr(0.9, 1.08), 0.0062, rr(1.2, 1.9), i + 0.5), sm);
    });
  }
  // ── candles + wicks (never cut: each belongs to the piece that holds its base)
  const candleH = 0.5;
  const candles = CANDLES.map((c, i) => {
    const lean = new THREE.Euler(c.lean * 0.05, 0, -c.lean * 0.04);
    const q = new THREE.Quaternion().setFromEuler(lean);
    const base = new THREE.Vector3(c.x, H - 0.004, c.z);
    const m = new THREE.Matrix4().compose(base, q, new THREE.Vector3(1, c.h / candleH, 1));
    const top = new THREE.Vector3(0, c.h - 0.0035, 0).applyQuaternion(q).add(base);
    const wq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.seed * 2.0, 0)));
    const wick = new THREE.Matrix4().compose(top, wq, new THREE.Vector3(1, 1, 1));
    const it = candle.add(candleGeometry(CANDLE_R, candleH, c.seed * 3.1 + i), m, { kind: 0, candle: i });
    candle.add(wickGeometry(0.038, 0.0036, c.seed + i * 0.7), wick, { kind: 1, into: it });
    const tip = new THREE.Vector3(0, 0.031, 0).applyQuaternion(q).add(top);
    return { tip, x: c.x, z: c.z, seed: c.seed };
  });

  const sh = shared;
  const pipe = (color: string, sss: string, rough: number) => (side: THREE.Side, clip: boolean) =>
    makeMaterial('piping', sh, { color, roughness: rough, envMapIntensity: 0.8, aao: true, side, clip, cutLine, defines: { PIPE_SSS: sss } });
  const kinds = {
    red: pipe('#7c141c', 'vec3(1.05, 0.42, 0.38)', 0.46),
    cream: pipe('#efe2c8', 'vec3(1.0, 0.82, 0.6)', 0.5),
    cherry: (side: THREE.Side, clip: boolean) =>
      makeMaterial('cherry', sh, { color: '#ffffff', roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.25, aao: true, side, clip, cutLine }),
    stem: (side: THREE.Side, clip: boolean) => makeMaterial('stem', sh, { roughness: 0.6, aao: true, loc: true, side, clip, cutLine }),
  };
  const cls = (name: Exclude<DecoName, 'candle'>, mg: Merger): DecoClass => ({
    name,
    geo: mg.build(),
    items: mg.items,
    cut: true,
    inner: kinds[name](THREE.FrontSide, false),
    make: (side) => kinds[name](side, true),
  });
  const classes: DecoClass[] = [
    cls('red', red),
    cls('cream', cream),
    cls('cherry', cherry),
    cls('stem', stem),
    {
      name: 'candle',
      geo: candle.build(),
      items: candle.items,
      cut: false,
      inner: makeMaterial('candle', sh, { color: '#efe6d2', roughness: 0.42, envMapIntensity: 0.8, aao: true, loc: true, kind: true, cutLine, defines: { CANDLE_TOP: candleH.toFixed(3) } }),
      make: null,
    },
  ];

  const capMat = makeMaterial('cap', shared, { roughness: 0.8, envMapIntensity: 0.7 });

  return {
    body: bodyGeometry(hi ? 200 : 128),
    classes,
    candles,
    capMat,
    shared,
    preview,
    dispose() {
      this.body.dispose();
      for (const c of classes) {
        c.geo.dispose();
        c.inner.dispose();
      }
      capMat.dispose();
    },
  };
}

/* ───────────────────────────── pieces ───────────────────────────── */

/** the range of angles (around the cake axis) a slice covers; the whole circle if it holds the centre */
function angularSpan(poly: [number, number][], lines: Line[]): [number, number] {
  // the axis strictly inside the slice → the slice surrounds it: every angle
  if (!poly.length || !lines.length || lines.every((l) => l.c > 1e-4)) return [0, Math.PI * 2];
  // otherwise the axis is on (a wedge's tip) or outside the boundary: the angles of the polygon's corners
  // (all but a corner sitting exactly on the axis, whose angle is meaningless) bound the slice
  let cx = 0;
  let cz = 0;
  for (const [x, z] of poly) {
    cx += x;
    cz += z;
  }
  const ac = Math.atan2(cz, cx);
  let lo = 0;
  let hi = 0;
  for (const [x, z] of poly) {
    if (x * x + z * z < 1e-8) continue;
    let d = Math.atan2(z, x) - ac;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  return [ac + lo, ac + hi];
}

let nextId = 1;

export interface Home {
  x: number;
  z: number;
  rot: number;
}

export class Piece {
  readonly id = nextId++;
  readonly group = new THREE.Group();
  readonly lines: Line[];
  readonly poly: [number, number][];
  readonly local: THREE.Plane[];
  /** this slice's own (clipped) materials */
  readonly mats: THREE.MeshStandardMaterial[] = [];
  readonly caps: THREE.Mesh[] = [];
  readonly candleIdx: number[] = [];
  home: Home = { x: 0, z: 0, rot: 0 };
  served = false;
  footprint: THREE.Mesh | null = null;
  private world: THREE.Plane[];
  /** geometries this slice created: [geometry, owns its index buffer] */
  private views: [THREE.BufferGeometry, boolean][] = [];
  private own: THREE.BufferGeometry[] = [];

  /** `warm`: create every material variant a slice can ever need (shader warm-up) */
  constructor(kit: CakeKit, lines: Line[], warm = false) {
    this.lines = lines;
    this.poly = regionPolygon(lines, R);
    this.local = lines.map((l) => lineToPlane(l));
    this.world = this.local.map((p) => p.clone());
    const sh = kit.shared;
    const cutLine = !kit.preview;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, cast: boolean) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = order;
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };

    // the body: only the angular sector this slice covers is rasterised. Clipping means `discard`, which
    // switches off the GPU's hidden-surface removal — so the uncut cake stays unclipped.
    const bodyMat = makeMaterial('body', sh, { color: '#ffffff', roughness: 0.52, envMapIntensity: 0.75, clip: lines.length > 0, cutLine });
    this.mats.push(bodyMat);
    const [a0, a1] = angularSpan(this.poly, lines);
    const bodyG = bodySector(kit.body, a0, a1);
    this.views.push([bodyG, false]);
    add(bodyG, bodyMat, -1, true);

    // the cut faces: one merged mesh of analytic caps (they fit the slice exactly — no clipping needed)
    const capGs: THREE.BufferGeometry[] = [];
    lines.forEach((l, i) => {
      const g = capGeometry(
        l,
        lines.filter((_, j) => j !== i),
      );
      if (g) capGs.push(g);
    });
    if (capGs.length) {
      const g = capGs.length === 1 ? capGs[0] : mergeGeometries(capGs)!;
      if (capGs.length > 1) capGs.forEach((c) => c.dispose());
      this.own.push(g);
      // after every body and decoration: most cut faces end up hidden inside the cake, and drawn last
      // they are rejected by the depth test before their (expensive) crumb shader runs
      this.caps.push(add(g, kit.capMat, -0.75, true));
    }

    for (const cls of kit.classes) {
      const inner: Item[] = [];
      const edge: Item[] = [];
      for (const it of cls.items) {
        if (!cls.cut) {
          const c = CANDLES[it.candle!];
          if (inside(lines, c.x, c.z)) {
            inner.push(it);
            this.candleIdx.push(it.candle!);
          }
          continue;
        }
        const k = classify(it, lines);
        if (k === 1) inner.push(it);
        else if (k === 2) edge.push(it);
      }
      if (inner.length) {
        const whole = inner.length === cls.items.length;
        const g = whole ? cls.geo : subset(cls, inner);
        if (!whole) this.views.push([g, true]);
        add(g, cls.inner, -1, true);
      }
      if (cls.make && (edge.length || warm)) {
        const g = subset(cls, edge.length ? edge : [cls.items[0]]);
        this.views.push([g, true]);
        const front = cls.make(THREE.FrontSide);
        const back = cls.make(THREE.BackSide);
        this.mats.push(front, back);
        add(g, front, -1, true);
        add(g, back, -0.5, false);
      }
    }
  }

  area() {
    let a = 0;
    const p = this.poly;
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      a += p[i][0] * q[1] - q[0] * p[i][1];
    }
    return Math.abs(a) / 2;
  }

  /** push the piece's clip planes (local → world) into all its materials */
  updatePlanes() {
    this.group.updateMatrixWorld(true);
    for (let i = 0; i < this.local.length; i++) this.world[i].copy(this.local[i]).applyMatrix4(this.group.matrixWorld);
    for (const m of this.mats) setClipPlanes(m, this.world);
  }

  setTransform(x: number, y: number, z: number, rot: number) {
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, rot, 0);
    this.updatePlanes();
    if (this.footprint) {
      this.footprint.position.set(x, 0, z);
      this.footprint.rotation.set(0, rot, 0);
    }
  }

  dispose() {
    for (const m of this.mats) m.dispose();
    for (const [g, ownIndex] of this.views) disposeView(g, ownIndex);
    for (const g of this.own) g.dispose();
    this.views = [];
    this.own = [];
  }
}
