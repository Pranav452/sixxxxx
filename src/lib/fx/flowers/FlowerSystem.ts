import * as THREE from 'three';

import { FlutterPool, type FlutterParams } from '../core/flutter';
import { chance, clamp, rand, randomQuat, smoothstep, weighted } from '../core/random';
import type { FxCommonOptions, FxQuality, FxSystem } from '../core/types';
import { buildBlossom, buildLoosePetal, buildPeony, buildRose, DETAIL, normalizeFlower } from './geometry';

/** sRGB hex → shared Color instances (converted to linear by three's colour management) */
export const FLOWER_COLORS = {
  blush: new THREE.Color('#ffd2e2'),
  petal: new THREE.Color('#f7a3c4'),
  rose: new THREE.Color('#ff6aa6'),
  hotpink: new THREE.Color('#ff2f86'),
  magenta: new THREE.Color('#b70f5b'),
  wine: new THREE.Color('#7a0c35'),
  baccara: new THREE.Color('#2b040e'),
  cream: new THREE.Color('#fff0f2'),
};

type ColorKey = keyof typeof FLOWER_COLORS;

const FLY_COLORS: [ColorKey, number][] = [
  ['petal', 20], ['blush', 16], ['rose', 18], ['hotpink', 14], ['magenta', 12], ['wine', 5], ['baccara', 9], ['cream', 6],
];
const WREATH_COLORS: [ColorKey, number][] = [
  ['petal', 22], ['blush', 20], ['rose', 18], ['hotpink', 10], ['magenta', 10], ['baccara', 12], ['cream', 8],
];
const PETAL_COLORS: [ColorKey, number][] = [
  ['petal', 26], ['blush', 20], ['rose', 20], ['hotpink', 14], ['magenta', 10], ['baccara', 4], ['cream', 6],
];

/** kinds: 0 bud rose · 1 half-open rose · 2 open rose · 3 full-blown rose · 4 peony · 5 blossom */
const KIND_SIZE = [0.62, 0.82, 0.95, 1.05, 1.15, 0.6];
const FLY_KINDS: [number, number][] = [[0, 10], [1, 22], [2, 22], [3, 12], [4, 16], [5, 18]];

export interface WreathFrame {
  /** wreath-local (page-anchored) world coords of the title block centre and half extents */
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  /** viewport half-width at z = 0 (to keep flowers on screen) */
  viewHalfW: number;
}

interface Flyer {
  kind: number;
  idx: number;
  wreath: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  q: THREE.Quaternion;
  w: THREE.Vector3;
  scale: number;
  age: number;
  delay: number;
  target: THREE.Vector3 | null;
  targetQ: THREE.Quaternion | null;
  released: boolean;
  phase: number;
}

interface Slot {
  pos: THREE.Vector3;
  q: THREE.Quaternion;
  kind: number;
  scale: number;
  color: ColorKey;
}

const COUNTS: Record<FxQuality, { flowers: number; petals: number; ambient: number }> = {
  high: { flowers: 190, petals: 720, ambient: 34 },
  medium: { flowers: 120, petals: 440, ambient: 24 },
  low: { flowers: 70, petals: 220, ambient: 14 },
};

const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

export class FlowerSystem implements FxSystem {
  readonly object3d = new THREE.Group();
  /** page-anchored group: the director sets its y from scrollY */
  readonly wreathGroup = new THREE.Group();

  private quality: FxQuality;
  private sizeUnit: number;
  private reduced: boolean;
  private geos: THREE.BufferGeometry[] = [];
  private heroGeos: THREE.BufferGeometry[] = [];
  private petalGeos: THREE.BufferGeometry[] = [];
  private material: THREE.MeshPhysicalMaterial;
  private wreathMaterial: THREE.MeshPhysicalMaterial;
  private flyMeshes: THREE.InstancedMesh[] = [];
  private wreathMeshes: THREE.InstancedMesh[] = [];
  private flyFree: number[][] = [];
  private wreathFree: number[][] = [];
  private flyers: Flyer[] = [];
  private petals: FlutterPool[] = [];
  private ambient: FlutterPool[] = [];
  private frame: WreathFrame | null = null;
  private slots: Slot[] = [];
  private wreathOpacity = 1;
  private time = 0;
  private rain: { at: number; n: number }[] = [];
  /** world-space visible bounds at z = 0 (set by the host) */
  view = { halfW: 7.2, halfH: 4.5, camZ: 17 };

  constructor(opts: FxCommonOptions = {}) {
    this.quality = opts.quality ?? 'high';
    this.sizeUnit = opts.sizeUnit ?? 1;
    this.reduced = !!opts.reducedMotion;
    const flyD = DETAIL[this.quality === 'high' ? 'medium' : 'low'];
    const heroD = DETAIL[this.quality === 'high' ? 'hero' : this.quality === 'medium' ? 'high' : 'medium'];
    const makeSet = (d: (typeof DETAIL)['high']) => [
      normalizeFlower(buildRose(0.15, 13, 11, d)),
      normalizeFlower(buildRose(0.5, 20, 23, d)),
      normalizeFlower(buildRose(0.78, 24, 37, d)),
      normalizeFlower(buildRose(1.0, 26, 41, d)),
      normalizeFlower(buildPeony(53, d)),
      normalizeFlower(buildBlossom(67, d)),
    ];
    this.geos = makeSet(flyD);
    this.heroGeos = makeSet(heroD);
    this.petalGeos = [buildLoosePetal('rose', 5, flyD), buildLoosePetal('blossom', 9, flyD), buildLoosePetal('rose', 21, flyD)];

    const matParams: THREE.MeshPhysicalMaterialParameters = {
      vertexColors: true,
      roughness: 0.62,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#ffc2d8'),
      side: THREE.DoubleSide,
      envMapIntensity: 0.45,
    };
    this.material = new THREE.MeshPhysicalMaterial(matParams);
    this.wreathMaterial = new THREE.MeshPhysicalMaterial({ ...matParams, transparent: true, depthWrite: true });
    addPetalGlow(this.material);
    addPetalGlow(this.wreathMaterial);

    const counts = COUNTS[this.quality];
    const perKind = Math.ceil(counts.flowers * 0.42) + 8;
    this.geos.forEach((g, gi) => {
      const fm = new THREE.InstancedMesh(g, this.material, perKind);
      const wm = new THREE.InstancedMesh(this.heroGeos[gi], this.wreathMaterial, 24);
      for (const m of [fm, wm]) {
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.count = 0;
        m.setColorAt(0, FLOWER_COLORS.petal);
        for (let i = 0; i < m.instanceMatrix.count; i++) m.setMatrixAt(i, ZERO);
      }
      this.flyMeshes.push(fm);
      this.wreathMeshes.push(wm);
      this.flyFree.push(Array.from({ length: perKind }, (_, i) => perKind - 1 - i));
      this.wreathFree.push(Array.from({ length: 24 }, (_, i) => 23 - i));
      this.object3d.add(fm);
      this.wreathGroup.add(wm);
    });
    this.object3d.add(this.wreathGroup);

    const burstParams: FlutterParams = { gravity: 6.5, kN: 9, kT: 2.2, align: 6, spinDamp: 0.9, rampTime: 0.6, wind: 0.4, blastDrag: 1.6 };
    const ambientParams: FlutterParams = { gravity: 9.8, kN: 14, kT: 1.2, align: 3.2, spinDamp: 1.1, rampTime: 0.1, wind: 0.45 };
    const perPool = Math.ceil(counts.petals / this.petalGeos.length) + 40;
    this.petalGeos.forEach((g) => {
      const p = new FlutterPool(g, this.material, perPool, burstParams);
      p.growIn = 0.08;
      this.petals.push(p);
      this.object3d.add(p.mesh);
      const a = new FlutterPool(g, this.material, Math.ceil(counts.ambient / 2) + 4, ambientParams);
      a.growIn = 1.2;
      this.ambient.push(a);
      this.object3d.add(a.mesh);
    });
  }

  get ambientTarget() {
    return this.reduced ? 0 : COUNTS[this.quality].ambient;
  }

  setView(halfW: number, halfH: number, camZ: number) {
    this.view = { halfW, halfH, camZ };
    const kill = -halfH * 1.5 - 2;
    this.petals.forEach((p) => (p.killY = kill));
    this.ambient.forEach((p) => (p.killY = kill));
  }

  setSizeUnit(u: number) {
    this.sizeUnit = u;
  }

  /** frame = the hero title block (page-anchored, world units) */
  setWreathFrame(f: WreathFrame | null) {
    this.frame = f;
    this.slots = f ? layoutWreath(f, this.sizeUnit) : [];
    // re-target settled wreath flowers
    let si = 0;
    for (const fl of this.flyers) {
      if (!fl.wreath || fl.released) continue;
      const s = this.slots[si++];
      if (!s) break;
      fl.target = s.pos.clone();
      fl.targetQ = s.q.clone();
      fl.scale = s.scale;
    }
  }

  /** wreath scroll offset in world units (page scrollY / px-per-unit) and fade */
  setScroll(worldY: number, fade: number) {
    this.wreathGroup.position.y = worldY;
    this.wreathOpacity = fade;
  }

  /**
   * Flower explosion from a world-space point (z ≈ 0 plane).
   * ~24 of the flowers fly into the wreath around the hero title (if a frame is set).
   */
  burst(origin: THREE.Vector3, opts: { flowers?: number; petals?: number; wreath?: boolean } = {}) {
    const c = COUNTS[this.quality];
    const red = this.reduced ? 0.35 : 1;
    const nFlowers = Math.round((opts.flowers ?? c.flowers) * red);
    const nPetals = Math.round((opts.petals ?? c.petals) * red);
    const u = this.sizeUnit;
    const spread = clamp(this.view.halfW / 7, 0.6, 1.3);

    // release an existing wreath (replay)
    for (const f of this.flyers) {
      if (f.wreath && !f.released) {
        f.released = true;
        f.target = null;
        _v.set(rand(-1, 1), rand(0.2, 1), rand(0, 1)).normalize().multiplyScalar(rand(4, 8));
        f.vel.copy(_v);
        f.w.set(rand(-4, 4), rand(-4, 4), rand(-4, 4));
      }
    }

    // flying flowers
    for (let i = 0; i < nFlowers; i++) {
      const kind = weighted(FLY_KINDS);
      const idx = this.flyFree[kind].pop();
      if (idx === undefined) continue;
      const ang = Math.random() * Math.PI * 2;
      const sp = rand(4.5, 15) * spread * Math.sqrt(u);
      const vz = rand(-2.5, 7);
      const f: Flyer = {
        kind,
        idx,
        wreath: false,
        pos: origin.clone().add(_v.set(rand(-0.25, 0.25), rand(-0.15, 0.15), rand(0, 0.6))),
        vel: new THREE.Vector3(Math.cos(ang) * sp, Math.sin(ang) * sp * 0.85 + rand(1.5, 5), vz),
        q: randomQuat(new THREE.Quaternion()),
        w: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(1.5, 8)),
        scale: KIND_SIZE[kind] * rand(0.26, 0.4) * u,
        age: 0,
        delay: Math.pow(Math.random(), 1.6) * 0.38,
        target: null,
        targetQ: null,
        released: false,
        phase: Math.random() * 10,
      };
      this.flyMeshes[kind].setColorAt(idx, FLOWER_COLORS[weighted(FLY_COLORS)]);
      this.flyers.push(f);
    }
    this.flyMeshes.forEach((m) => m.instanceColor && (m.instanceColor.needsUpdate = true));

    // wreath flowers
    if ((opts.wreath ?? true) && this.slots.length) {
      const local = origin.clone().sub(this.wreathGroup.position);
      this.slots.forEach((s, si) => {
        const idx = this.wreathFree[s.kind].pop();
        if (idx === undefined) return;
        const dir = s.pos.clone().sub(local);
        const dist = dir.length();
        dir.normalize();
        const f: Flyer = {
          kind: s.kind,
          idx,
          wreath: true,
          pos: local.clone().add(_v.set(rand(-0.2, 0.2), rand(-0.1, 0.1), 0.4)),
          // fling roughly toward the slot, overshooting, with sideways scatter
          vel: dir
            .clone()
            .multiplyScalar(dist * rand(1.6, 2.4))
            .add(_v.set(rand(-3, 3), rand(0, 4), rand(1, 4))),
          q: randomQuat(new THREE.Quaternion()),
          w: new THREE.Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)),
          scale: s.scale,
          age: 0,
          delay: 0.05 + si * 0.012 + Math.random() * 0.12,
          target: s.pos.clone(),
          targetQ: s.q.clone(),
          released: false,
          phase: Math.random() * 10,
        };
        this.wreathMeshes[s.kind].setColorAt(idx, FLOWER_COLORS[s.color]);
        this.flyers.push(f);
      });
      this.wreathMeshes.forEach((m) => m.instanceColor && (m.instanceColor.needsUpdate = true));
    }

    // petals
    const pc = new THREE.Color();
    for (let i = 0; i < nPetals; i++) {
      const pool = this.petals[i % this.petals.length];
      const ang = Math.random() * Math.PI * 2;
      const sp = rand(2.5, 16) * spread * Math.sqrt(u) * Math.pow(Math.random(), 0.35);
      pc.copy(FLOWER_COLORS[weighted(PETAL_COLORS)]).multiplyScalar(rand(0.8, 1.05));
      pool.spawn({
        x: origin.x + rand(-0.3, 0.3),
        y: origin.y + rand(-0.2, 0.2),
        z: origin.z + rand(-0.2, 0.6),
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp * 0.9 + rand(1, 4.5),
        vz: rand(-3, 6),
        size: rand(0.11, 0.22) * u,
        color: pc,
        life: rand(7, 14),
        spin: rand(4, 14),
      });
    }

    // a soft petal rain for a few seconds after the burst
    if (!this.reduced) this.rain.push({ at: this.time + 0.9, n: Math.round(nPetals * 0.22) });
  }

  private spawnAmbient(pool: FlutterPool, fromTop: boolean, n = 1) {
    const { halfW, halfH, camZ } = this.view;
    const pc = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const z = rand(-6, 3);
      const k = (camZ - z) / camZ;
      pc.copy(FLOWER_COLORS[weighted(PETAL_COLORS)]).multiplyScalar(rand(0.75, 1));
      pool.spawn({
        x: rand(-halfW, halfW) * k * 1.1,
        y: fromTop ? halfH * k + rand(0.3, 1.5) : rand(-halfH, halfH) * k,
        z,
        vx: rand(-0.2, 0.2),
        vy: rand(-0.5, -0.2),
        vz: 0,
        size: rand(0.12, 0.2) * this.sizeUnit,
        color: pc,
        life: 60,
        spin: rand(1, 3),
        noRamp: true,
      });
    }
  }

  update(dt: number, t: number) {
    this.time += dt;
    const g = 6.2;

    // petal rain
    for (let r = this.rain.length - 1; r >= 0; r--) {
      const job = this.rain[r];
      if (this.time < job.at) continue;
      const n = Math.min(job.n, Math.ceil(dt * 60));
      job.n -= n;
      for (let i = 0; i < n; i++) this.spawnAmbientInto(this.petals[i % this.petals.length]);
      if (job.n <= 0) this.rain.splice(r, 1);
    }

    // ambient
    const target = this.ambientTarget;
    let have = 0;
    this.ambient.forEach((p) => (have += p.count));
    if (have < target) {
      const pool = this.ambient[have % this.ambient.length];
      this.spawnAmbient(pool, this.time > 1.5);
    }

    const dirty = new Set<THREE.InstancedMesh>();
    const { halfW, halfH, camZ } = this.view;
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      const mesh = f.wreath ? this.wreathMeshes[f.kind] : this.flyMeshes[f.kind];
      dirty.add(mesh);
      if (f.delay > 0) {
        f.delay -= dt;
        mesh.setMatrixAt(f.idx, ZERO);
        if (f.idx + 1 > mesh.count) mesh.count = f.idx + 1;
        continue;
      }
      f.age += dt;
      if (f.target && f.targetQ && !f.released) {
        // spring into the wreath slot
        const k = smoothstep(0.12, 0.85, f.age);
        const om = 4.6;
        const z = 0.58;
        const tx = f.target.x;
        const ty = f.target.y + Math.sin(t * 0.85 + f.phase) * 0.022 * k;
        const tz = f.target.z + Math.sin(t * 0.6 + f.phase * 1.3) * 0.03 * k;
        const ax = (-(om * om) * (f.pos.x - tx) - 2 * z * om * f.vel.x) * k + -1.2 * f.vel.x * (1 - k);
        const ay = (-(om * om) * (f.pos.y - ty) - 2 * z * om * f.vel.y) * k + (-g - 1.2 * f.vel.y) * (1 - k);
        const az = (-(om * om) * (f.pos.z - tz) - 2 * z * om * f.vel.z) * k + -1.2 * f.vel.z * (1 - k);
        f.vel.x += ax * dt;
        f.vel.y += ay * dt;
        f.vel.z += az * dt;
        f.pos.addScaledVector(f.vel, dt);
        // tumble, then settle facing the viewer with a gentle sway
        if (k < 1) {
          spin(f.q, f.w, dt * (1 - k));
        }
        f.w.multiplyScalar(Math.exp(-dt * 1.5));
        _e.set(Math.sin(t * 0.7 + f.phase) * 0.05 * k, 0, Math.sin(t * 0.55 + f.phase * 2) * 0.05 * k);
        _q2.setFromEuler(_e).premultiply(f.targetQ);
        f.q.slerp(_q2, 1 - Math.exp(-dt * 6 * k));
      } else {
        // ballistic tumble with drag
        const drag = Math.exp(-1.05 * dt);
        f.vel.x *= drag;
        f.vel.z *= drag;
        f.vel.y = f.vel.y * drag - g * dt;
        f.pos.addScaledVector(f.vel, dt);
        spin(f.q, f.w, dt);
        f.w.multiplyScalar(Math.exp(-dt * 0.25));
        // off-screen → free
        const pz = f.wreath ? f.pos.z : f.pos.z;
        const py = f.wreath ? f.pos.y + this.wreathGroup.position.y : f.pos.y;
        const kk = (camZ - pz) / camZ;
        if (py < -halfH * kk - 1.5 || Math.abs(f.pos.x) > halfW * kk + 2 || pz > camZ - 2.2 || f.age > 14) {
          mesh.setMatrixAt(f.idx, ZERO);
          (f.wreath ? this.wreathFree : this.flyFree)[f.kind].push(f.idx);
          this.flyers.splice(i, 1);
          continue;
        }
      }
      const grow = Math.min(1, f.age / 0.18);
      const sc = f.scale * (0.35 + 0.65 * grow);
      _s.set(sc, sc, sc);
      _m.compose(f.pos, f.q, _s);
      mesh.setMatrixAt(f.idx, _m);
      if (f.idx + 1 > mesh.count) mesh.count = f.idx + 1;
    }
    dirty.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    // shrink counts when meshes empty out
    if (this.flyers.length === 0) {
      this.flyMeshes.forEach((m) => (m.count = 0));
      this.wreathMeshes.forEach((m) => (m.count = 0));
    }

    this.wreathMaterial.opacity = this.wreathOpacity;
    this.wreathGroup.visible = this.wreathOpacity > 0.01;

    this.petals.forEach((p) => p.update(dt, t));
    this.ambient.forEach((p) => p.update(dt, t));
  }

  private spawnAmbientInto(pool: FlutterPool) {
    const { halfW, halfH, camZ } = this.view;
    const z = rand(-4, 3);
    const k = (camZ - z) / camZ;
    const pc = new THREE.Color().copy(FLOWER_COLORS[weighted(PETAL_COLORS)]).multiplyScalar(rand(0.8, 1.05));
    pool.spawn({
      x: rand(-halfW, halfW) * k,
      y: halfH * k + rand(0.2, 2),
      z,
      vx: rand(-0.3, 0.3),
      vy: rand(-1.2, -0.4),
      vz: 0,
      size: rand(0.12, 0.21) * this.sizeUnit,
      color: pc,
      life: 16,
      spin: rand(2, 6),
      noRamp: true,
    });
  }

  /** for QA: number of live things */
  stats() {
    let petals = 0;
    this.petals.forEach((p) => (petals += p.count));
    let ambient = 0;
    this.ambient.forEach((p) => (ambient += p.count));
    return {
      flowers: this.flyers.filter((f) => !f.wreath).length,
      wreath: this.flyers.filter((f) => f.wreath && !f.released).length,
      petals,
      ambient,
    };
  }

  get active() {
    if (this.flyers.length > 0) return true;
    for (const p of this.petals) if (p.count > 0) return true;
    for (const p of this.ambient) if (p.count > 0) return true;
    return false;
  }

  clear() {
    this.flyers.forEach((f) => {
      const mesh = f.wreath ? this.wreathMeshes[f.kind] : this.flyMeshes[f.kind];
      mesh.setMatrixAt(f.idx, ZERO);
      (f.wreath ? this.wreathFree : this.flyFree)[f.kind].push(f.idx);
    });
    this.flyers = [];
    this.petals.forEach((p) => p.clear());
  }

  dispose() {
    this.geos.forEach((g) => g.dispose());
    this.heroGeos.forEach((g) => g.dispose());
    this.petalGeos.forEach((g) => g.dispose());
    this.material.dispose();
    this.wreathMaterial.dispose();
    this.flyMeshes.forEach((m) => m.dispose());
    this.wreathMeshes.forEach((m) => m.dispose());
    this.petals.forEach((p) => p.dispose());
    this.ambient.forEach((p) => p.dispose());
  }

  /** geometry gallery for QA (lab ?preview=flowers) */
  buildSpecimens(tilt = 0.55): THREE.Group {
    const g = new THREE.Group();
    const cols: ColorKey[] = ['rose', 'petal', 'hotpink', 'baccara', 'blush', 'cream'];
    this.heroGeos.forEach((geo, i) => {
      const mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true, roughness: 0.62, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color('#ffc2d8'),
        side: THREE.DoubleSide, envMapIntensity: 0.55, color: FLOWER_COLORS[cols[i]],
      });
      addPetalGlow(mat);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(((i % 3) - 1) * 2.5, (i < 3 ? 1 : -1) * 1.25, 0);
      m.rotation.x = tilt;
      g.add(m);
    });
    return g;
  }
}

function spin(q: THREE.Quaternion, w: THREE.Vector3, dt: number) {
  const a = w.length() * dt;
  if (a < 1e-6) return;
  _v.copy(w).normalize();
  _q.setFromAxisAngle(_v, a);
  q.premultiply(_q).normalize();
}

/**
 * Asymmetric floral frame (the way a florist dresses an invitation): a generous crescent
 * sweeping over the upper-left of the title and a smaller one cradling the lower-right.
 */
function layoutWreath(f: WreathFrame, u: number): Slot[] {
  const slots: Slot[] = [];
  const rx = Math.min(f.hw * 1.12 + 0.35 * u, f.viewHalfW - 0.45 * u);
  const ry = f.hh * 1.12 + 0.25 * u;
  const arcs = [
    { a0: 196, a1: 92, n: 9, fill: 5, focal: 0.42, big: 0.56 },
    { a0: 282, a1: 352, n: 6, fill: 4, focal: 0.5, big: 0.48 },
  ];
  const kindFor = (rank: number) => {
    if (rank > 0.8) return chance(0.5) ? 3 : 4;
    if (rank > 0.55) return weighted([[2, 4], [1, 3], [4, 2]] as [number, number][]);
    if (rank > 0.3) return weighted([[1, 4], [0, 2], [5, 2]] as [number, number][]);
    return weighted([[5, 4], [0, 3]] as [number, number][]);
  };
  const colorFor = (kind: number): ColorKey => {
    if (kind === 5) return weighted([['blush', 3], ['cream', 2], ['petal', 2]] as [ColorKey, number][]);
    return weighted(WREATH_COLORS);
  };
  for (const arc of arcs) {
    const total = arc.n + arc.fill;
    for (let i = 0; i < total; i++) {
      const filler = i >= arc.n;
      const s = filler ? (i - arc.n + 0.5) / arc.fill : i / (arc.n - 1);
      const sj = clamp(s + (filler ? rand(-0.08, 0.08) : rand(-0.025, 0.025)), 0, 1);
      const a = ((arc.a0 + (arc.a1 - arc.a0) * sj) * Math.PI) / 180;
      // bell-shaped size along the arc, focal point at `focal`
      const bell = Math.exp(-Math.pow((sj - arc.focal) / 0.32, 2));
      const rank = filler ? bell * 0.45 : bell;
      const kind = kindFor(rank);
      const rowOut = filler ? rand(0.12, 0.22) * (chance(0.5) ? 1 : -1) : rand(-0.04, 0.04);
      const ex = Math.cos(a) * (1 + rowOut);
      const ey = Math.sin(a) * (1 + rowOut);
      const pos = new THREE.Vector3(f.cx + ex * rx, f.cy + ey * ry, (filler ? -0.25 : 0.15) + bell * 0.35);
      pos.x = clamp(pos.x, -f.viewHalfW + 0.35 * u, f.viewHalfW - 0.35 * u);
      const scale = (0.2 + arc.big * (0.25 + 0.75 * rank)) * u * (KIND_SIZE[kind] > 1 ? 0.92 : 1);
      // face the viewer, tilted outward along the arc normal, random twist
      const out = new THREE.Vector3(ex, ey, 0).normalize();
      const tilt = rand(0.3, 0.75);
      const dir = new THREE.Vector3(0, 0, 1).multiplyScalar(Math.cos(tilt)).addScaledVector(out, Math.sin(tilt)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, rand(0, Math.PI * 2)));
      slots.push({ pos, q, kind, scale, color: colorFor(kind) });
    }
  }
  return slots;
}

/**
 * Fake translucency for petals: thin petal tissue glows a little when it faces away from the
 * light, and rims pick up a soft pink scatter. Cheap emissive term added in the fragment shader.
 */
function addPetalGlow(mat: THREE.MeshPhysicalMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
      {
        vec3 vdir = normalize(vViewPosition);
        float facing = abs(dot(normalize(normal), vdir));
        float rim = pow(1.0 - facing, 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * (0.035 + 0.16 * rim);
      }`,
    );
  };
  mat.customProgramCacheKey = () => 'petal-glow-v1';
}
