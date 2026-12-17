import * as THREE from 'three';

import { sfx } from '@/lib/audio/sfx';

import { chance, clamp, pick, rand, randInt, randomUnit, weighted } from '../core/random';
import type { FxCommonOptions, FxQuality, FxSystem } from '../core/types';
import { smokeFragment, smokeVertex, sparkFragment, sparkVertex } from './shaders';

export type ShellType = 'peony' | 'chrysanthemum' | 'willow' | 'heart' | 'ring' | 'crossette' | 'crackle';

export interface LaunchSite {
  /** launch point (local space) */
  x: number;
  yLaunch: number;
  /** burst point */
  yBurst: number;
  z: number;
  /** burst radius (local units) */
  radius: number;
  /** -1..1 stereo position */
  pan?: number;
  /** 0 near … 1 far (sound) */
  distance?: number;
}

export interface FireworksOptions extends FxCommonOptions {
  capacity?: number;
  sound?: boolean;
  /** where rockets go; default = a box in front of the default FX camera */
  sampleSite?: () => LaunchSite;
  /** the direction hearts / rings face (toward the camera) */
  faceDir?: THREE.Vector3;
}

type Rgb = [number, number, number];
/** additive light colours: warm white, gold, champagne, cherry red (+ a soft rose-red) — no pinks */
const C: Record<string, Rgb> = {
  warm: [1.0, 0.9, 0.76],
  white: [1.0, 0.95, 0.9],
  gold: [1.0, 0.7, 0.32],
  champagne: [1.0, 0.84, 0.62],
  cherry: [1.0, 0.15, 0.17],
  rose: [1.0, 0.4, 0.38],
};
const PALETTES: [Rgb, Rgb][] = [
  [C.warm, C.gold],
  [C.gold, C.cherry],
  [C.cherry, C.warm],
  [C.champagne, C.gold],
  [C.cherry, C.gold],
  [C.white, C.cherry],
  [C.rose, C.champagne],
  [C.gold, C.warm],
];

const MODE = { star: 0, spark: 1, glow: 2, flash: 3, rocket: 4 } as const;
const QF: Record<FxQuality, number> = { high: 1, medium: 0.7, low: 0.42 };
const GRAVITY = 3.6;

interface P {
  x: number; y: number; z: number; t: number;
  vx: number; vy: number; vz: number; life: number;
  k: number; gs: number; size: number; mode: number;
  r: number; g: number; b: number; seed: number;
  strobe: number; twinkle: number; streak: number; ember: number;
}

class GpuParticles {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.InstancedBufferGeometry;
  readonly cap: number;
  private head = 0;
  private dirtyStart = -1;
  private dirtyCount = 0;
  private arr: Float32Array[];
  private attrs: THREE.InstancedBufferAttribute[];
  lastDeath = 0;

  constructor(cap: number, material: THREE.ShaderMaterial) {
    this.cap = cap;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.arr = [0, 1, 2, 3, 4].map(() => new Float32Array(cap * 4));
    // park everything in the past so nothing draws
    for (let i = 0; i < cap; i++) this.arr[0][i * 4 + 3] = -1e6;
    const names = ['aP0T', 'aV0L', 'aPhys', 'aCol', 'aFx'];
    this.attrs = this.arr.map((a, i) => {
      const at = new THREE.InstancedBufferAttribute(a, 4);
      at.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(names[i], at);
      return at;
    });
    g.instanceCount = cap;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.geometry = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }

  spawn(p: P) {
    const i = this.head;
    this.head = (this.head + 1) % this.cap;
    if (this.dirtyStart < 0) this.dirtyStart = i;
    this.dirtyCount = Math.min(this.cap, this.dirtyCount + 1);
    const o = i * 4;
    const [a0, a1, a2, a3, a4] = this.arr;
    a0[o] = p.x; a0[o + 1] = p.y; a0[o + 2] = p.z; a0[o + 3] = p.t;
    a1[o] = p.vx; a1[o + 1] = p.vy; a1[o + 2] = p.vz; a1[o + 3] = p.life;
    a2[o] = p.k; a2[o + 1] = p.gs; a2[o + 2] = p.size; a2[o + 3] = p.mode;
    a3[o] = p.r; a3[o + 1] = p.g; a3[o + 2] = p.b; a3[o + 3] = p.seed;
    a4[o] = p.strobe; a4[o + 1] = p.twinkle; a4[o + 2] = p.streak; a4[o + 3] = p.ember;
    if (p.t + p.life > this.lastDeath) this.lastDeath = p.t + p.life;
  }

  flush() {
    if (this.dirtyStart < 0) return;
    const s = this.dirtyStart, n = this.dirtyCount;
    for (const at of this.attrs) {
      at.clearUpdateRanges();
      if (s + n <= this.cap) at.addUpdateRange(s * 4, n * 4);
      else {
        at.addUpdateRange(s * 4, (this.cap - s) * 4);
        at.addUpdateRange(0, (s + n - this.cap) * 4);
      }
      at.needsUpdate = true;
    }
    this.dirtyStart = -1;
    this.dirtyCount = 0;
  }

  dispose() {
    this.geometry.dispose();
  }
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();

export class FireworksSystem implements FxSystem {
  readonly object3d = new THREE.Group();
  private sparks: GpuParticles;
  private smoke: GpuParticles;
  private sparkMat: THREE.ShaderMaterial;
  private smokeMat: THREE.ShaderMaterial;
  private time = 0;
  private queue: { at: number; fn: () => void }[] = [];
  private qf: number;
  private sound: boolean;
  private reduced: boolean;
  private faceDir: THREE.Vector3;
  private shellCount = 0;
  sampleSite: () => LaunchSite;
  private p: P = {
    x: 0, y: 0, z: 0, t: 0, vx: 0, vy: 0, vz: 0, life: 1, k: 1, gs: 1, size: 0.1, mode: 0,
    r: 1, g: 1, b: 1, seed: 0, strobe: 0, twinkle: 0, streak: 1, ember: 0,
  };

  constructor(opts: FireworksOptions = {}) {
    const q = opts.quality ?? 'high';
    this.qf = QF[q];
    this.sound = opts.sound ?? true;
    this.reduced = !!opts.reducedMotion;
    this.faceDir = (opts.faceDir ?? new THREE.Vector3(0, 0, 1)).clone().normalize();
    const cap = opts.capacity ?? (q === 'high' ? 26000 : q === 'medium' ? 16000 : 8000);
    this.sampleSite =
      opts.sampleSite ??
      (() => ({ x: rand(-6, 6), yLaunch: -6, yBurst: rand(0.5, 3.5), z: rand(-12, -6), radius: rand(3.2, 4.6) }));

    const uniforms = {
      uTime: { value: 0 },
      uGravity: { value: GRAVITY },
      uStreak: { value: 0.07 },
      uPxView: { value: 2 * Math.tan((35 * Math.PI) / 360) / 900 },
      uSizeScale: { value: 1 },
    };
    this.sparkMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: sparkVertex,
      fragmentShader: sparkFragment,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.smokeMat = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uGravity: uniforms.uGravity, uSizeScale: uniforms.uSizeScale },
      vertexShader: smokeVertex,
      fragmentShader: smokeFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.smoke = new GpuParticles(q === 'low' ? 200 : 600, this.smokeMat);
    this.sparks = new GpuParticles(cap, this.sparkMat);
    this.smoke.mesh.renderOrder = -20;
    this.sparks.mesh.renderOrder = -10;
    this.object3d.add(this.smoke.mesh, this.sparks.mesh);
  }

  /** view-space units per pixel at depth 1 (for the min-size clamp) */
  setViewport(heightPx: number, fovDeg: number) {
    this.sparkMat.uniforms.uPxView.value = (2 * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, heightPx);
  }

  setSizeScale(s: number) {
    this.sparkMat.uniforms.uSizeScale.value = s;
  }

  get active() {
    return this.queue.length > 0 || this.time < this.sparks.lastDeath || this.time < this.smoke.lastDeath;
  }

  private at(delay: number, fn: () => void) {
    this.queue.push({ at: this.time + delay, fn });
  }

  /** a full show: rockets with shells over `durationMs`, closing with a finale salvo */
  show(opts: { durationMs?: number; intensity?: number } = {}) {
    const dur = clamp((opts.durationMs ?? 9000) / 1000, 1.5, 60);
    const I = clamp(opts.intensity ?? 1, 0.2, 3) * (this.reduced ? 0.4 : 1);
    const plan: { at: number; type: ShellType }[] = [];
    let t = 0.05;
    let n = 0;
    const order: ShellType[] = ['peony', 'heart', 'chrysanthemum', 'willow', 'crackle', 'ring', 'crossette', 'heart'];
    while (t < dur - 1.8) {
      const salvo = chance(0.2 * I) ? randInt(2, 3) : 1;
      for (let s = 0; s < salvo; s++) {
        const type: ShellType =
          n < order.length && s === 0
            ? order[n]
            : weighted<ShellType>([
                ['peony', 18], ['chrysanthemum', 18], ['willow', 14], ['heart', 16], ['ring', 10], ['crossette', 11], ['crackle', 13],
              ]);
        plan.push({ at: t + s * rand(0.06, 0.3), type });
      }
      n++;
      t += rand(0.42, 1.05) / I;
    }
    const finale = Math.max(2, Math.round((3 + 2 * I) * (this.reduced ? 0.5 : 1)));
    for (let i = 0; i < finale; i++) {
      plan.push({ at: Math.max(0.1, dur - 1.8) + rand(0, 0.55), type: pick<ShellType>(['willow', 'crackle', 'heart', 'chrysanthemum', 'peony', 'willow']) });
    }
    for (const p of plan) this.at(p.at, () => this.launch(p.type));
  }

  /** launch one rocket at a sampled (or given) site */
  launch(type?: ShellType, site?: LaunchSite) {
    const s = site ?? this.sampleSite();
    const T = rand(1.0, 1.45);
    const kR = 0.55;
    const gs = 0.7;
    const t0 = this.time;
    const h = s.yBurst - s.yLaunch;
    const f = (1 - Math.exp(-kR * T)) / kR;
    const vy = (h + (GRAVITY * gs * (T - f)) / kR) / f;
    const x0 = s.x + rand(-0.6, 0.6);
    const vx = (s.x - x0) / f;
    const vz = 0;
    const p0 = new THREE.Vector3(x0, s.yLaunch, s.z);
    const v0 = new THREE.Vector3(vx, vy, vz);
    const P = this.p;
    const near = 1 - (s.distance ?? 0.5);
    // head
    Object.assign(P, {
      x: p0.x, y: p0.y, z: p0.z, t: t0, vx, vy, vz, life: T, k: kR, gs, size: 0.075, mode: MODE.rocket,
      r: 1, g: 0.8, b: 0.55, seed: Math.random(), strobe: 0, twinkle: 0, streak: 0.9, ember: 0,
    });
    this.sparks.spawn(P);
    // sparkling tail
    const nt = Math.round(70 * this.qf);
    for (let i = 0; i < nt; i++) {
      const tau = (i / nt) * T * 0.98;
      trajPos(_a, p0, v0, kR, gs, tau);
      trajVel(_b, v0, kR, gs, tau);
      Object.assign(P, {
        x: _a.x + rand(-0.02, 0.02), y: _a.y, z: _a.z, t: t0 + tau,
        vx: -_b.x * 0.06 + rand(-0.35, 0.35), vy: -_b.y * 0.08 + rand(-0.3, 0.2), vz: rand(-0.3, 0.3),
        life: rand(0.35, 0.85), k: 2.4, gs: 0.6, size: rand(0.032, 0.05), mode: MODE.spark,
        r: 1, g: 0.72, b: 0.4, seed: Math.random(), strobe: 0, twinkle: 0.55, streak: 0.5, ember: 1,
      });
      this.sparks.spawn(P);
    }
    if (this.sound) sfx.play('whoosh', { pan: s.pan ?? 0, volume: 0.22 + 0.2 * near, detune: rand(-200, 200) });
    const burstPos = new THREE.Vector3();
    trajPos(burstPos, p0, v0, kR, gs, T);
    this.at(T, () => this.burst(type ?? weighted<ShellType>([['peony', 2], ['chrysanthemum', 2], ['heart', 1], ['willow', 1]]), burstPos, s));
  }

  /** a shell bursting at `pos` (local space) */
  burst(type: ShellType, pos: THREE.Vector3, site: Pick<LaunchSite, 'radius' | 'pan' | 'distance'>) {
    const R = site.radius;
    const q = this.qf * (this.reduced ? 0.5 : 1);
    const [c1, c2] = type === 'willow' ? [C.gold, C.champagne] : type === 'heart' ? pick<[Rgb, Rgb]>([[C.cherry, C.warm], [C.rose, C.white], [C.cherry, C.gold]]) : pick(PALETTES);
    const t0 = this.time;
    const P = this.p;
    this.shellCount++;

    const star = (dir: THREE.Vector3, speed: number, k: number, life: number, gs: number, size: number, col: Rgb, extra: Partial<P> = {}) => {
      Object.assign(P, {
        x: pos.x, y: pos.y, z: pos.z, t: t0, vx: dir.x * speed, vy: dir.y * speed, vz: dir.z * speed,
        life, k, gs, size, mode: MODE.star, r: col[0], g: col[1], b: col[2], seed: Math.random(),
        strobe: 0, twinkle: 0, streak: 1, ember: 0.7,
      }, extra);
      this.sparks.spawn(P);
    };

    /** trailing glitter along a star's analytic path */
    const trail = (p0: THREE.Vector3, v0: THREE.Vector3, k: number, gs: number, life: number, n: number, tStart: number, col: Rgb, glitter = false) => {
      for (let j = 0; j < n; j++) {
        const tau = tStart + ((j + Math.random()) / n) * (life - tStart) * 0.9;
        trajPos(_a, p0, v0, k, gs, tau);
        trajVel(_b, v0, k, gs, tau);
        Object.assign(P, {
          x: _a.x, y: _a.y, z: _a.z, t: t0 + tau,
          vx: _b.x * 0.1 + rand(-0.12, 0.12), vy: _b.y * 0.1 + rand(-0.12, 0.06), vz: _b.z * 0.1,
          life: glitter ? rand(0.8, 1.6) : rand(0.4, 0.8), k: 2.6, gs: glitter ? 0.35 : 0.8,
          size: glitter ? rand(0.028, 0.042) : rand(0.03, 0.045), mode: MODE.spark,
          r: col[0], g: col[1], b: col[2], seed: Math.random(), strobe: 0,
          twinkle: glitter ? 0.85 : 0.4, streak: glitter ? 0.2 : 0.45, ember: glitter ? 0.35 : 0.9,
        });
        this.sparks.spawn(P);
      }
    };

    const sphereDirs = (n: number, cb: (d: THREE.Vector3, i: number) => void) => {
      // Fibonacci sphere + jitter → even, natural-looking shells
      for (let i = 0; i < n; i++) {
        const y = 1 - ((i + 0.5) / n) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = i * 2.399963 + Math.random() * 0.25;
        _d.set(Math.cos(th) * r, y, Math.sin(th) * r);
        _d.x += rand(-0.06, 0.06); _d.y += rand(-0.06, 0.06); _d.z += rand(-0.06, 0.06);
        _d.normalize();
        cb(_d, i);
      }
    };

    switch (type) {
      case 'peony': {
        const k = 1.5;
        sphereDirs(Math.round(170 * q), (d) => star(d, R * k * rand(0.92, 1.04), k, rand(1.5, 2.1), 0.4, rand(0.12, 0.15), c1));
        sphereDirs(Math.round(46 * q), (d) => star(d, R * 0.45 * k * rand(0.9, 1.05), k, rand(1.2, 1.6), 0.4, 0.09, c2, { ember: 0.3 }));
        break;
      }
      case 'chrysanthemum': {
        const k = 1.35;
        const n = Math.round(105 * q);
        const v0 = new THREE.Vector3();
        sphereDirs(n, (d) => {
          const sp = R * k * rand(0.94, 1.03);
          const life = rand(1.7, 2.2);
          star(d, sp, k, life, 0.45, 0.09, c1);
          v0.copy(d).multiplyScalar(sp);
          trail(pos, v0, k, 0.45, life, Math.max(3, Math.round(9 * q)), 0.05, mix(c1, C.champagne, 0.55));
        });
        break;
      }
      case 'willow': {
        const k = 2.5;
        const n = Math.round(78 * q);
        const v0 = new THREE.Vector3();
        sphereDirs(n, (d) => {
          const sp = R * 0.95 * k * rand(0.92, 1.04);
          const life = rand(3.4, 4.3);
          star(d, sp, k, life, 1.25, 0.08, C.gold, { ember: 0.15, twinkle: 0.25 });
          v0.copy(d).multiplyScalar(sp);
          trail(pos, v0, k, 1.25, life, Math.max(5, Math.round(17 * q)), 0.04, C.champagne, true);
        });
        if (this.sound) sfx.play('crackle', { volume: 0.18, pan: site.pan, delay: this.soundDelay(site) + 0.6, detune: -300 });
        break;
      }
      case 'heart': {
        const k = 1.6;
        const n = Math.round(110 * q);
        const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-0.25, 0.25), rand(-0.45, 0.45), rand(-0.22, 0.22)));
        const ex = new THREE.Vector3(1, 0, 0), ey = new THREE.Vector3(0, 1, 0);
        // orient to faceDir (default +Z toward the camera)
        const base = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.faceDir);
        ex.applyQuaternion(base).applyQuaternion(tilt);
        ey.applyQuaternion(base).applyQuaternion(tilt);
        const addHeart = (count: number, scale: number, col: Rgb, size: number) => {
          for (let i = 0; i < count; i++) {
            const t = (i / count) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) / 17;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.12;
            _d.set(0, 0, 0).addScaledVector(ex, hx).addScaledVector(ey, hy);
            const len = _d.length();
            _d.normalize();
            _d.x += rand(-0.015, 0.015); _d.y += rand(-0.015, 0.015);
            star(_d, R * k * scale * len * rand(0.97, 1.02), k, rand(2.0, 2.4), 0.22, size, col, { streak: 0.7, ember: 0.4 });
          }
        };
        addHeart(n, 1, c1, 0.11);
        addHeart(Math.round(n * 0.45), 0.52, c2, 0.085);
        break;
      }
      case 'ring': {
        const k = 1.5;
        const nrm = new THREE.Vector3(rand(-0.5, 0.5), rand(-0.2, 0.7), 1).normalize();
        const base = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.faceDir);
        nrm.applyQuaternion(base);
        const u = new THREE.Vector3().crossVectors(nrm, Math.abs(nrm.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
        const w = new THREE.Vector3().crossVectors(nrm, u).normalize();
        const n = Math.round(72 * q);
        for (let i = 0; i < n; i++) {
          const t = (i / n) * Math.PI * 2;
          _d.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t));
          star(_d, R * k * rand(0.97, 1.02), k, rand(1.8, 2.2), 0.3, 0.11, c1);
        }
        sphereDirs(Math.round(30 * q), (d) => star(d, R * 0.3 * k, k, 1.3, 0.3, 0.08, c2));
        break;
      }
      case 'crossette': {
        const k = 1.1;
        const n = Math.round(18 * Math.max(0.6, q));
        const v0 = new THREE.Vector3();
        const ps = new THREE.Vector3();
        const vs = new THREE.Vector3();
        sphereDirs(n, (d) => {
          const sp = R * 0.6 * k * rand(0.9, 1.05);
          const tS = rand(0.7, 0.95);
          star(d, sp, k, tS, 0.5, 0.11, C.champagne, { ember: 0 });
          v0.copy(d).multiplyScalar(sp);
          trail(pos, v0, k, 0.5, tS, Math.max(2, Math.round(6 * q)), 0.04, C.gold);
          trajPos(ps, pos, v0, k, 0.5, tS);
          trajVel(vs, v0, k, 0.5, tS);
          const a = new THREE.Vector3().crossVectors(vs, Math.abs(vs.y) < 0.9 * vs.length() ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
          const b = new THREE.Vector3().crossVectors(vs, a).normalize();
          const kids = [a, a.clone().negate(), b, b.clone().negate()];
          for (const kd of kids) {
            const cv = vs.clone().multiplyScalar(0.25).addScaledVector(kd, R * 0.42 * 1.5);
            Object.assign(P, {
              x: ps.x, y: ps.y, z: ps.z, t: t0 + tS, vx: cv.x, vy: cv.y, vz: cv.z,
              life: rand(1.0, 1.3), k: 1.5, gs: 0.6, size: 0.095, mode: MODE.star,
              r: c1[0], g: c1[1], b: c1[2], seed: Math.random(), strobe: 0, twinkle: 0, streak: 1, ember: 0.8,
            });
            this.sparks.spawn(P);
            const cp = ps.clone();
            this.trailFrom(cp, cv, 1.5, 0.6, 1.1, Math.max(2, Math.round(6 * q)), t0 + tS, mix(c1, C.champagne, 0.5));
          }
          // split pop
          Object.assign(P, {
            x: ps.x, y: ps.y, z: ps.z, t: t0 + tS, vx: 0, vy: 0, vz: 0, life: 0.12, k: 1, gs: 0, size: 0.32,
            mode: MODE.flash, r: 1, g: 0.9, b: 0.75, seed: Math.random(), strobe: 0, twinkle: 0, streak: 0, ember: 0,
          });
          this.sparks.spawn(P);
        });
        if (this.sound) sfx.play('crackle', { volume: 0.35, pan: site.pan, delay: this.soundDelay(site) + 0.75 });
        break;
      }
      case 'crackle': {
        const k = 1.6;
        const n = Math.round(120 * q);
        const lives: number[] = [];
        const vels: THREE.Vector3[] = [];
        sphereDirs(n, (d, i) => {
          const sp = R * 0.9 * k * rand(0.9, 1.04);
          const life = rand(1.05, 1.35);
          const strobe = i % 2 === 0 ? rand(11, 17) : 0;
          star(d, sp, k, life, 0.5, 0.095, i % 3 === 0 ? C.white : C.champagne, { strobe, ember: 0.2 });
          lives.push(life);
          vels.push(d.clone().multiplyScalar(sp));
        });
        const nf = Math.round(240 * q);
        for (let i = 0; i < nf; i++) {
          const j = randInt(0, n - 1);
          const tau = lives[j] * rand(0.75, 1.25);
          trajPos(_a, pos, vels[j], k, 0.5, tau);
          Object.assign(P, {
            x: _a.x + rand(-0.15, 0.15), y: _a.y + rand(-0.15, 0.15), z: _a.z + rand(-0.15, 0.15), t: t0 + tau,
            vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3), vz: 0, life: rand(0.05, 0.1), k: 1, gs: 0, size: rand(0.12, 0.2),
            mode: MODE.flash, r: 1, g: 0.93, b: 0.8, seed: Math.random(), strobe: 0, twinkle: 0, streak: 0, ember: 0,
          });
          this.sparks.spawn(P);
        }
        if (this.sound) sfx.play('crackle', { volume: 0.55, pan: site.pan, delay: this.soundDelay(site) + 0.95 });
        break;
      }
    }

    // sky glow + flash
    const gc = type === 'willow' ? C.gold : c1;
    Object.assign(P, {
      x: pos.x, y: pos.y, z: pos.z - 0.5, t: t0, vx: 0, vy: 0, vz: 0, life: 1.8, k: 1, gs: 0, size: R * 2.1,
      mode: MODE.glow, r: gc[0] * 0.16, g: gc[1] * 0.16, b: gc[2] * 0.16, seed: Math.random(), strobe: 0, twinkle: 0, streak: 0, ember: 0,
    });
    this.sparks.spawn(P);
    Object.assign(P, {
      x: pos.x, y: pos.y, z: pos.z, t: t0, vx: 0, vy: 0, vz: 0, life: 0.18, k: 1, gs: 0, size: R * 0.42,
      mode: MODE.flash, r: 0.36, g: 0.31, b: 0.26, seed: Math.random(), strobe: 0, twinkle: 0, streak: 0, ember: 0,
    });
    this.sparks.spawn(P);

    // faint lit smoke
    const ns = this.reduced ? 3 : 7;
    for (let i = 0; i < ns; i++) {
      randomUnit(_d).multiplyScalar(R * rand(0.1, 0.55));
      Object.assign(P, {
        x: pos.x + _d.x, y: pos.y + _d.y, z: pos.z + _d.z * 0.3 - 0.3, t: t0 + rand(0, 0.25),
        vx: rand(-0.12, 0.12), vy: rand(0.05, 0.2), vz: 0, life: rand(4.5, 7), k: 0.4, gs: -0.02,
        size: R * rand(0.45, 0.75), mode: 0, r: gc[0] * 0.55, g: gc[1] * 0.45, b: gc[2] * 0.5, seed: Math.random(),
        strobe: rand(0.07, 0.13), twinkle: rand(2.2, 3.5), streak: 0, ember: 0,
      });
      this.smoke.spawn(P);
    }

    if (this.sound) {
      sfx.play('boom', {
        pan: site.pan ?? 0,
        distance: site.distance ?? 0.5,
        delay: this.soundDelay(site),
        volume: type === 'willow' ? 0.8 : 1,
        detune: rand(-250, 150),
      });
    }
  }

  private trailFrom(p0: THREE.Vector3, v0: THREE.Vector3, k: number, gs: number, life: number, n: number, tb: number, col: Rgb) {
    const P = this.p;
    for (let j = 0; j < n; j++) {
      const tau = ((j + Math.random()) / n) * life * 0.85;
      trajPos(_a, p0, v0, k, gs, tau);
      trajVel(_b, v0, k, gs, tau);
      Object.assign(P, {
        x: _a.x, y: _a.y, z: _a.z, t: tb + tau, vx: _b.x * 0.1, vy: _b.y * 0.1, vz: _b.z * 0.1,
        life: rand(0.35, 0.6), k: 2.6, gs: 0.8, size: 0.035, mode: MODE.spark,
        r: col[0], g: col[1], b: col[2], seed: Math.random(), strobe: 0, twinkle: 0.4, streak: 0.45, ember: 0.9,
      });
      this.sparks.spawn(P);
    }
  }

  private soundDelay(site: Pick<LaunchSite, 'distance'>) {
    return 0.06 + (site.distance ?? 0.5) * 0.45;
  }

  update(dt: number) {
    this.time += dt;
    if (this.queue.length) {
      const due = this.queue.filter((e) => e.at <= this.time);
      if (due.length) {
        this.queue = this.queue.filter((e) => e.at > this.time);
        due.sort((a, b) => a.at - b.at).forEach((e) => e.fn());
      }
    }
    this.sparks.flush();
    this.smoke.flush();
    this.sparkMat.uniforms.uTime.value = this.time;
    const vis = this.active;
    this.sparks.mesh.visible = vis;
    this.smoke.mesh.visible = vis;
  }

  clear() {
    this.queue = [];
    this.time += 100;
    this.sparks.lastDeath = 0;
    this.smoke.lastDeath = 0;
  }

  stats() {
    return { shells: this.shellCount, queued: this.queue.length, active: this.active };
  }

  dispose() {
    this.queue = [];
    this.sparks.dispose();
    this.smoke.dispose();
    this.sparkMat.dispose();
    this.smokeMat.dispose();
  }
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function trajPos(out: THREE.Vector3, p0: THREE.Vector3, v0: THREE.Vector3, k: number, gs: number, t: number) {
  const e = Math.exp(-k * t);
  const f = (1 - e) / k;
  out.set(p0.x + v0.x * f, p0.y + v0.y * f - (GRAVITY * gs * (t - f)) / k, p0.z + v0.z * f);
  return out;
}

function trajVel(out: THREE.Vector3, v0: THREE.Vector3, k: number, gs: number, t: number) {
  const e = Math.exp(-k * t);
  const f = (1 - e) / k;
  out.set(v0.x * e, v0.y * e - GRAVITY * gs * f, v0.z * e);
  return out;
}
