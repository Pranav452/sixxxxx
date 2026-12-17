import * as THREE from 'three';

import { sfx } from '@/lib/audio/sfx';

import { chance, clamp, rand, weighted } from '../core/random';
import type { FxCommonOptions, FxQuality, FxSystem } from '../core/types';
import { buildFoilSix, buildLatexBalloon, buildShred, makeCrinkleNormalMap, makeGlowTexture } from './geometry';

type Kind = 'cream' | 'cherry' | 'navy' | 'gold' | 'clear' | 'six';

export interface PopInfo {
  /** local-space position of the pop */
  position: THREE.Vector3;
  color: THREE.Color;
  kind: Kind;
  /** clear balloons are stuffed with confetti → bigger puff */
  confetti: boolean;
}

export interface BalloonOptions extends FxCommonOptions {
  onPop?: (info: PopInfo) => void;
  sound?: boolean;
}

interface Ribbon {
  n: number;
  seg: number;
  p: Float32Array;
  o: Float32Array;
  attached: boolean;
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshBasicMaterial;
  fade: number;
  curl: number;
  color: THREE.Color;
}

interface Balloon {
  kind: Kind;
  group: THREE.Group;
  body: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  radius: number;
  knot: THREE.Vector3; // local offset of the knot (unscaled)
  rise: number;
  phase: number;
  phase2: number;
  yaw: number;
  yawSpeed: number;
  age: number;
  delay: number;
  autoPopAt: number;
  ribbon: Ribbon;
  color: THREE.Color;
  alive: boolean;
}

interface Shred {
  i: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  q: THREE.Quaternion;
  w: THREE.Vector3;
  s: THREE.Vector3;
  age: number;
  life: number;
}

const KINDS: [Kind, number][] = [['cream', 30], ['cherry', 28], ['navy', 16], ['gold', 14], ['clear', 12]];
const RIBBON_COLORS = ['#f4efea', '#c9a45c', '#8b1a1f', '#c2a97d', '#fbf7f0'];
const NODES = 16;
const SUB = 4;
const MAX: Record<FxQuality, number> = { high: 22, medium: 16, low: 10 };

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class BalloonSystem implements FxSystem {
  readonly object3d = new THREE.Group();
  private balloons: Balloon[] = [];
  private latex: { geometry: THREE.BufferGeometry; knotY: number; radius: number };
  private six: { geometry: THREE.BufferGeometry; knotY: number; knotX: number; radius: number };
  private mats: Record<Kind, THREE.MeshPhysicalMaterial>;
  private crinkle: THREE.DataTexture;
  private glowTex: THREE.Texture;
  private shredGeo: THREE.BufferGeometry;
  private shredMat: THREE.MeshPhysicalMaterial;
  private shredMesh: THREE.InstancedMesh;
  private shreds: Shred[] = [];
  private shredFree: number[] = [];
  private flashes: { sprite: THREE.Sprite; age: number; size: number }[] = [];
  private innerGeo: THREE.BufferGeometry;
  private innerMat: THREE.MeshStandardMaterial;
  private sizeUnit: number;
  private quality: FxQuality;
  private reduced: boolean;
  private sound: boolean;
  private onPop?: (info: PopInfo) => void;
  private lastAutoPop = 0;
  private time = 0;
  /** camera position in this system's local space (for ribbons facing the viewer) */
  readonly cameraLocal = new THREE.Vector3(0, 0, 17);
  view = { halfW: 7.2, halfH: 4.5, camZ: 17 };

  constructor(opts: BalloonOptions = {}) {
    this.quality = opts.quality ?? 'high';
    this.sizeUnit = opts.sizeUnit ?? 1;
    this.reduced = !!opts.reducedMotion;
    this.sound = opts.sound ?? true;
    this.onPop = opts.onPop;

    this.latex = buildLatexBalloon(this.quality === 'low' ? 32 : 48);
    this.six = buildFoilSix();
    this.crinkle = makeCrinkleNormalMap(128, 11);
    this.crinkle.repeat.set(14, 2);
    this.glowTex = makeGlowTexture();

    const latex = (hex: string, extra: THREE.MeshPhysicalMaterialParameters, trans: number) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex),
        roughness: 0.3,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        sheen: 0.3,
        sheenRoughness: 0.5,
        sheenColor: new THREE.Color('#fff1e2'),
        envMapIntensity: 1.1,
        ...extra,
      });
      addLatexGlow(m, trans);
      return m;
    };
    this.mats = {
      // ivory satin latex: soft pearly sheen, a little light through it
      cream: latex('#efe5d4', { roughness: 0.34, sheen: 0.8, sheenRoughness: 0.45, iridescence: 0.25, iridescenceIOR: 1.25, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 420 }, 0.32),
      // deep cherry latex: glows richer where it's thin
      cherry: latex('#8b1a1f', { roughness: 0.27 }, 0.6),
      // glossy navy latex, a shade darker than the screen so it reads
      navy: latex('#2a3568', { roughness: 0.2, clearcoatRoughness: 0.04, sheen: 0.2, sheenColor: new THREE.Color('#c9d2ff'), envMapIntensity: 1.2 }, 0.22),
      // chrome-gold latex
      gold: latex('#c9a45c', { metalness: 0.85, roughness: 0.24, sheen: 0, clearcoat: 0.8, envMapIntensity: 1.35 }, 0),
      clear: makeClearMaterial(),
      six: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#d6b26a'),
        metalness: 1,
        roughness: 0.14,
        clearcoat: 0.35,
        clearcoatRoughness: 0.1,
        normalMap: this.crinkle,
        normalScale: new THREE.Vector2(0.28, 0.28),
        envMapIntensity: 1.5,
      }),
    };

    this.shredGeo = buildShred(3);
    this.shredMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
    this.shredMesh = new THREE.InstancedMesh(this.shredGeo, this.shredMat, 240);
    this.shredMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shredMesh.frustumCulled = false;
    this.shredMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    for (let i = 0; i < 240; i++) {
      this.shredMesh.setMatrixAt(i, ZERO);
      this.shredFree.push(239 - i);
    }
    this.shredMesh.count = 240;
    this.object3d.add(this.shredMesh);

    // confetti stuck inside clear balloons
    this.innerGeo = new THREE.CircleGeometry(0.03, 8);
    this.innerMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });

    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
      );
      s.visible = false;
      this.object3d.add(s);
      this.flashes.push({ sprite: s, age: 99, size: 1 });
    }
  }

  setView(halfW: number, halfH: number, camZ: number) {
    this.view = { halfW, halfH, camZ };
  }

  /** throwaway objects using every material, so the host can precompile programs */
  warmupObjects(): THREE.Group {
    const g = new THREE.Group();
    (Object.keys(this.mats) as Kind[]).forEach((k) => {
      const m = new THREE.Mesh(k === 'six' ? this.six.geometry : this.latex.geometry, this.mats[k]);
      m.position.set(0, -1000, 0);
      g.add(m);
    });
    const inner = new THREE.InstancedMesh(this.innerGeo, this.innerMat, 1);
    inner.setColorAt(0, new THREE.Color(1, 1, 1));
    g.add(inner);
    const rib = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)).setAttribute('color', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)),
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true }),
    );
    g.add(rib);
    return g;
  }

  setSizeUnit(u: number) {
    this.sizeUnit = u;
  }

  get count() {
    return this.balloons.length;
  }

  get active() {
    return this.balloons.length > 0 || this.shreds.length > 0;
  }

  /** float `count` balloons up from below the view */
  release(count = 12) {
    const n = Math.round(clamp(count, 1, MAX[this.quality]) * (this.reduced ? 0.5 : 1));
    const room = MAX[this.quality] - this.balloons.length;
    const total = Math.max(0, Math.min(n, room));
    const hasSix = this.balloons.some((b) => b.kind === 'six');
    const sixAt = !hasSix && total >= 5 ? Math.floor(total * 0.45) : -1;
    // spread x evenly with jitter so they don't clump
    const slots = Array.from({ length: total }, (_, i) => (i + 0.5) / total).sort(() => Math.random() - 0.5);
    for (let i = 0; i < total; i++) {
      this.spawn(i === sixAt ? 'six' : weighted(KINDS), slots[i], 0.15 + i * rand(0.12, 0.28) + Math.random() * 0.3);
    }
  }

  private spawn(kind: Kind, xs: number, delay: number) {
    const u = this.sizeUnit;
    const { halfW, halfH, camZ } = this.view;
    const z = kind === 'six' ? rand(0.5, 1.5) : rand(-4.5, 2.5);
    const k = (camZ - z) / camZ;
    const scale = kind === 'six' ? 2.3 * u : rand(0.95, 1.25) * u;
    const geo = kind === 'six' ? this.six.geometry : this.latex.geometry;
    const body = new THREE.Mesh(geo, this.mats[kind]);
    const group = new THREE.Group();
    group.add(body);
    group.scale.setScalar(scale);
    if (kind === 'clear') {
      // a few dozen confetti dots clinging to the inside
      const n = 34;
      const inner = new THREE.InstancedMesh(this.innerGeo, this.innerMat, n);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2;
        const y = rand(-0.42, 0.1);
        const r = Math.sqrt(Math.max(0, 0.2 - y * y * 0.8)) * 0.96;
        _v.set(Math.cos(th) * r, y, Math.sin(th) * r);
        _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _v2.copy(_v).normalize());
        _m.compose(_v, _q, new THREE.Vector3(1, 1, 1).multiplyScalar(rand(0.7, 1.4)));
        inner.setMatrixAt(i, _m);
        inner.setColorAt(i, c.set(weighted([['#8b1a1f', 3], ['#c9a45c', 3], ['#f4efea', 2], ['#c2a97d', 2], ['#551116', 1]] as [string, number][])));
      }
      inner.renderOrder = 1;
      body.renderOrder = 2;
      group.add(inner);
    }
    this.object3d.add(group);
    const knot = kind === 'six' ? new THREE.Vector3(this.six.knotX, this.six.knotY, 0) : new THREE.Vector3(0, this.latex.knotY, 0);
    const x = (xs * 2 - 1) * halfW * k * 0.86 + rand(-0.3, 0.3);
    const y = -halfH * k - 1.2 * scale;
    const pos = new THREE.Vector3(x, y, z);
    const color =
      kind === 'six' ? new THREE.Color('#d6b26a') : kind === 'clear' ? new THREE.Color('#f6efe6') : this.mats[kind].color.clone();
    const ribbonColor = new THREE.Color(kind === 'navy' || kind === 'cherry' ? weighted([['#c9a45c', 3], ['#f4efea', 2]] as [string, number][]) : RIBBON_COLORS[Math.floor(Math.random() * RIBBON_COLORS.length)]);
    const b: Balloon = {
      kind,
      group,
      body,
      pos,
      vel: new THREE.Vector3(0, 0, 0),
      scale,
      radius: (kind === 'six' ? 0.42 : 0.5) * scale,
      knot,
      rise: (kind === 'six' ? rand(0.7, 0.85) : rand(0.8, 1.3)) * Math.sqrt(u) * (this.reduced ? 0.6 : 1),
      phase: Math.random() * 10,
      phase2: Math.random() * 10,
      yaw: rand(-0.6, 0.6),
      yawSpeed: rand(-0.25, 0.25),
      age: 0,
      delay,
      autoPopAt: chance(0.42) && kind !== 'six' ? rand(4.5, 11) : Infinity,
      ribbon: this.makeRibbon(pos, knot, scale, ribbonColor, kind === 'six' ? 3.4 : rand(2.2, 2.9)),
      color,
      alive: true,
    };
    group.visible = false;
    b.ribbon.mesh.visible = false;
    group.position.copy(pos);
    this.balloons.push(b);
  }

  private makeRibbon(pos: THREE.Vector3, knot: THREE.Vector3, scale: number, color: THREE.Color, lenK: number): Ribbon {
    const n = NODES;
    const len = lenK * scale * 0.95;
    const seg = len / (n - 1);
    const p = new Float32Array(n * 3);
    const o = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = o[i * 3] = pos.x + knot.x * scale;
      p[i * 3 + 1] = o[i * 3 + 1] = pos.y + knot.y * scale - i * seg;
      p[i * 3 + 2] = o[i * 3 + 2] = pos.z;
    }
    const m = (n - 1) * SUB + 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < m - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: true, toneMapped: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.object3d.add(mesh);
    return { n, seg, p, o, attached: true, mesh, geo, mat, fade: 1, curl: rand(30, 42) / Math.max(0.5, scale), color };
  }

  /** ray in this system's local space → pop the nearest balloon hit; returns true if popped */
  tryPop(ray: THREE.Ray): boolean {
    let best: Balloon | null = null;
    let bestT = Infinity;
    for (const b of this.balloons) {
      if (!b.alive || b.delay > 0) continue;
      // body centre (slightly above origin for latex), sphere test
      _v.set(0, b.kind === 'six' ? 0 : 0.02, 0).multiplyScalar(b.scale).add(b.pos);
      const r = b.radius * (b.kind === 'six' ? 1.05 : 1.08);
      const t = raySphere(ray, _v, r);
      if (t !== null && t < bestT) {
        bestT = t;
        best = b;
      }
    }
    if (best) {
      this.pop(best);
      return true;
    }
    return false;
  }

  /** pop by index (QA) */
  popAt(i: number) {
    const b = this.balloons.filter((x) => x.alive && x.delay <= 0)[i];
    if (b) this.pop(b);
  }

  private pop(b: Balloon) {
    if (!b.alive) return;
    b.alive = false;
    b.group.visible = false;
    b.ribbon.attached = false;
    const center = b.pos.clone();
    // shreds
    const n = b.kind === 'six' ? 14 : 18;
    for (let i = 0; i < n; i++) {
      const idx = this.shredFree.pop();
      if (idx === undefined) break;
      const dir = new THREE.Vector3(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize();
      const s = this.sizeUnit * rand(0.06, 0.13) * (b.kind === 'six' ? 1.6 : 1);
      this.shreds.push({
        i: idx,
        pos: center.clone().addScaledVector(dir, b.radius * 0.8),
        vel: dir.clone().multiplyScalar(rand(3, 8)),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6))),
        w: new THREE.Vector3(rand(-14, 14), rand(-14, 14), rand(-14, 14)),
        s: new THREE.Vector3(s, s * rand(0.6, 1.4), s),
        age: 0,
        life: rand(0.9, 1.6),
      });
      this.shredMesh.setColorAt(idx, b.kind === 'clear' ? _cl.set('#f6efe6') : b.color);
    }
    if (this.shredMesh.instanceColor) this.shredMesh.instanceColor.needsUpdate = true;
    this.shredMat.metalness = 0;
    // flash
    const f = this.flashes.find((x) => x.age > 0.3) ?? this.flashes[0];
    f.age = 0;
    f.size = b.radius * 3.2;
    f.sprite.position.copy(center).setZ(center.z + 0.2);
    f.sprite.visible = true;
    if (this.sound) {
      const pan = clamp(b.pos.x / Math.max(1, this.view.halfW), -1, 1) * 0.8;
      sfx.play('pop', { pan, volume: b.kind === 'six' ? 1 : 0.85, detune: b.kind === 'six' ? -500 : rand(-250, 250) });
    }
    this.onPop?.({ position: center, color: b.color, kind: b.kind, confetti: b.kind === 'clear' || b.kind === 'six' });
  }

  update(dt: number, t: number) {
    this.time += dt;
    const { halfH, camZ } = this.view;
    // auto-pop: now and then a balloon pops on its own
    for (const b of this.balloons) {
      if (!b.alive || b.delay > 0) continue;
      const k = (camZ - b.pos.z) / camZ;
      const onScreen = b.pos.y > -halfH * k * 0.6 && b.pos.y < halfH * k * 0.85;
      if (b.age > b.autoPopAt && onScreen && this.time - this.lastAutoPop > 1.6) {
        this.lastAutoPop = this.time;
        this.pop(b);
      }
    }

    for (let i = this.balloons.length - 1; i >= 0; i--) {
      const b = this.balloons[i];
      if (b.delay > 0) {
        b.delay -= dt;
        if (b.delay <= 0) {
          b.group.visible = true;
          b.ribbon.mesh.visible = true;
        }
        continue;
      }
      b.age += dt;
      if (b.alive) {
        // buoyancy toward a terminal rise speed, gusts sideways
        const target = b.rise * (0.92 + 0.08 * Math.sin(t * 0.7 + b.phase));
        b.vel.y += (target - b.vel.y) * (1 - Math.exp(-1.4 * dt));
        const gust = 0.32 * Math.sin(t * 0.33 + b.phase) + 0.16 * Math.sin(t * 0.91 + b.phase2) + 0.06 * Math.sin(t * 2.1 + b.phase * 3);
        b.vel.x += (gust - b.vel.x) * (1 - Math.exp(-0.9 * dt));
        b.vel.z += (0.08 * Math.sin(t * 0.4 + b.phase2) - b.vel.z) * (1 - Math.exp(-0.6 * dt));
        b.pos.addScaledVector(b.vel, dt);
        // lean with the drift, bob and turn slowly
        b.yaw += b.yawSpeed * dt;
        const lean = clamp(-b.vel.x * 0.32, -0.35, 0.35) + Math.sin(t * 0.8 + b.phase) * 0.05;
        _e.set(Math.sin(t * 0.55 + b.phase2) * 0.08, b.yaw, lean, 'YXZ');
        b.group.quaternion.setFromEuler(_e);
        b.group.position.copy(b.pos);
      }
      this.updateRibbon(b, dt);
      const k = (camZ - b.pos.z) / camZ;
      const ribbonTop = b.ribbon.p[(NODES - 1) * 3 + 1];
      const gone = b.alive ? ribbonTop > halfH * k + 0.6 : b.ribbon.fade <= 0;
      if (gone || b.age > 60) {
        this.object3d.remove(b.group);
        this.object3d.remove(b.ribbon.mesh);
        b.ribbon.geo.dispose();
        b.ribbon.mat.dispose();
        b.group.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose();
        });
        this.balloons.splice(i, 1);
      }
    }

    // separation so balloons don't interpenetrate
    for (let i = 0; i < this.balloons.length; i++) {
      const a = this.balloons[i];
      if (!a.alive || a.delay > 0) continue;
      for (let j = i + 1; j < this.balloons.length; j++) {
        const c = this.balloons[j];
        if (!c.alive || c.delay > 0) continue;
        _v.subVectors(c.pos, a.pos);
        const d = _v.length();
        const min = (a.radius + c.radius) * 1.02;
        if (d < min && d > 1e-4) {
          _v.multiplyScalar(((min - d) / d) * 0.5 * Math.min(1, dt * 6));
          c.pos.add(_v);
          a.pos.sub(_v);
        }
      }
    }

    // shreds
    for (let i = this.shreds.length - 1; i >= 0; i--) {
      const s = this.shreds[i];
      s.age += dt;
      if (s.age > s.life) {
        this.shredMesh.setMatrixAt(s.i, ZERO);
        this.shredFree.push(s.i);
        this.shreds.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-3.2 * dt);
      s.vel.multiplyScalar(drag);
      s.vel.y -= 7 * dt;
      s.pos.addScaledVector(s.vel, dt);
      const a = s.w.length() * dt;
      if (a > 0) s.q.premultiply(_q.setFromAxisAngle(_v.copy(s.w).normalize(), a));
      s.w.multiplyScalar(Math.exp(-1.5 * dt));
      const fade = Math.min(1, (s.life - s.age) / 0.3);
      _v2.copy(s.s).multiplyScalar(fade);
      _m.compose(s.pos, s.q, _v2);
      this.shredMesh.setMatrixAt(s.i, _m);
    }
    this.shredMesh.instanceMatrix.needsUpdate = true;
    this.shredMesh.visible = this.shreds.length > 0;

    // flashes
    for (const f of this.flashes) {
      if (!f.sprite.visible) continue;
      f.age += dt;
      const k = f.age / 0.16;
      if (k >= 1) {
        f.sprite.visible = false;
        continue;
      }
      const s = f.size * (0.45 + 0.75 * Math.sqrt(k));
      f.sprite.scale.set(s, s, 1);
      (f.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * (1 - k) * 0.9;
    }
  }

  private updateRibbon(b: Balloon, dt: number) {
    const r = b.ribbon;
    const { p, o, n, seg } = r;
    const g = 5.5 * b.scale;
    const damp = r.attached ? 0.982 : 0.99;
    const d2 = dt * dt;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      if (i === 0 && r.attached) continue;
      const vx = (p[i3] - o[i3]) * damp;
      const vy = (p[i3 + 1] - o[i3 + 1]) * damp;
      const vz = (p[i3 + 2] - o[i3 + 2]) * damp;
      o[i3] = p[i3];
      o[i3 + 1] = p[i3 + 1];
      o[i3 + 2] = p[i3 + 2];
      p[i3] += vx;
      p[i3 + 1] += vy - g * d2;
      p[i3 + 2] += vz;
    }
    if (r.attached) {
      // pin the first node to the knot (in world/local space)
      _v.copy(b.knot).multiplyScalar(b.scale).applyQuaternion(b.group.quaternion).add(b.pos);
      p[0] = o[0] = _v.x;
      p[1] = o[1] = _v.y;
      p[2] = o[2] = _v.z;
    } else {
      r.fade -= dt / 1.4;
    }
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < n - 1; i++) {
        const a = i * 3, c = a + 3;
        const dx = p[c] - p[a], dy = p[c + 1] - p[a + 1], dz = p[c + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const diff = (d - seg) / d;
        if (i === 0 && r.attached) {
          p[c] -= dx * diff;
          p[c + 1] -= dy * diff;
          p[c + 2] -= dz * diff;
        } else {
          p[a] += dx * diff * 0.5;
          p[a + 1] += dy * diff * 0.5;
          p[a + 2] += dz * diff * 0.5;
          p[c] -= dx * diff * 0.5;
          p[c + 1] -= dy * diff * 0.5;
          p[c + 2] -= dz * diff * 0.5;
        }
      }
    }
    this.buildRibbonMesh(b);
  }

  private buildRibbonMesh(b: Balloon) {
    const r = b.ribbon;
    const { p, n } = r;
    const pos = r.geo.getAttribute('position') as THREE.BufferAttribute;
    const col = r.geo.getAttribute('color') as THREE.BufferAttribute;
    const m = (n - 1) * SUB + 1;
    const width = 0.016 * Math.max(0.7, b.scale);
    const curlR = 0.045 * b.scale;
    const cam = this.cameraLocal;
    while (_pts.length < m) _pts.push(new THREE.Vector3());
    const pts = _pts;
    // catmull-rom through the verlet nodes + helix curl
    for (let s = 0; s < m; s++) {
      const f = s / SUB;
      const i = Math.min(Math.floor(f), n - 2);
      const t = f - i;
      const i0 = Math.max(0, i - 1), i1 = i, i2 = i + 1, i3 = Math.min(n - 1, i + 2);
      const out = pts[s];
      for (let c = 0; c < 3; c++) {
        const p0 = p[i0 * 3 + c], p1 = p[i1 * 3 + c], p2 = p[i2 * 3 + c], p3 = p[i3 * 3 + c];
        const t2 = t * t, t3 = t2 * t;
        const v = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        if (c === 0) out.x = v;
        else if (c === 1) out.y = v;
        else out.z = v;
      }
    }
    // tangent & helix offsets
    const len = (n - 1) * r.seg;
    for (let s = 0; s < m; s++) {
      const a = pts[Math.max(0, s - 1)], c = pts[Math.min(m - 1, s + 1)];
      _t.subVectors(c, a).normalize();
      _e1.crossVectors(_t, _z).normalize();
      if (_e1.lengthSq() < 1e-6) _e1.set(1, 0, 0);
      _e2.crossVectors(_t, _e1);
      const sl = (s / (m - 1)) * len;
      const ramp = Math.min(1, Math.max(0, (sl / len - 0.08) / 0.22));
      const ph = sl * r.curl;
      const rr = curlR * ramp * (0.8 + 0.2 * Math.sin(sl * 3.1));
      _hel[s] = _hel[s] ?? new THREE.Vector3();
      _hel[s].copy(pts[s]).addScaledVector(_e1, Math.cos(ph) * rr).addScaledVector(_e2, Math.sin(ph) * rr);
      _ph[s] = ph;
    }
    const fade = Math.max(0, r.fade);
    for (let s = 0; s < m; s++) {
      const a = _hel[Math.max(0, s - 1)], c = _hel[Math.min(m - 1, s + 1)];
      _t.subVectors(c, a).normalize();
      _v.subVectors(cam, _hel[s]).normalize();
      _w.crossVectors(_t, _v).normalize().multiplyScalar(width * 0.5);
      const h = _hel[s];
      pos.setXYZ(s * 2, h.x - _w.x, h.y - _w.y, h.z - _w.z);
      pos.setXYZ(s * 2 + 1, h.x + _w.x, h.y + _w.y, h.z + _w.z);
      // satin glints where the curl turns toward the light
      const gl = Math.pow(Math.max(0, Math.cos(_ph[s] - 0.9)), 6);
      const shade = (0.42 + 0.35 * Math.max(0, Math.cos(_ph[s] + 2.2)) + 0.9 * gl) * fade;
      col.setXYZ(s * 2, r.color.r * shade, r.color.g * shade, r.color.b * shade);
      col.setXYZ(s * 2 + 1, r.color.r * shade * 0.85, r.color.g * shade * 0.85, r.color.b * shade * 0.85);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    r.mat.opacity = fade;
  }

  clear() {
    for (const b of this.balloons) {
      this.object3d.remove(b.group);
      this.object3d.remove(b.ribbon.mesh);
      b.ribbon.geo.dispose();
      b.ribbon.mat.dispose();
    }
    this.balloons = [];
  }

  dispose() {
    this.clear();
    this.latex.geometry.dispose();
    this.six.geometry.dispose();
    Object.values(this.mats).forEach((m) => m.dispose());
    this.crinkle.dispose();
    this.glowTex.dispose();
    this.shredGeo.dispose();
    this.shredMat.dispose();
    this.shredMesh.dispose();
    this.innerGeo.dispose();
    this.innerMat.dispose();
    this.flashes.forEach((f) => (f.sprite.material as THREE.SpriteMaterial).dispose());
  }
}

const _cl = new THREE.Color();
const _t = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _w = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, 1);
const _pts: THREE.Vector3[] = [];
const _hel: THREE.Vector3[] = [];
const _ph: number[] = [];

function raySphere(ray: THREE.Ray, c: THREE.Vector3, r: number): number | null {
  const ox = ray.origin.x - c.x, oy = ray.origin.y - c.y, oz = ray.origin.z - c.z;
  const b = ox * ray.direction.x + oy * ray.direction.y + oz * ray.direction.z;
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const h = b * b - cc;
  if (h < 0) return null;
  const t = -b - Math.sqrt(h);
  return t > 0 ? t : null;
}

/**
 * Faked backlit translucency: the side facing the viewer glows with a deeper, more saturated
 * version of the latex colour, as if lit from behind; thin rims stay darker.
 */
function addLatexGlow(m: THREE.MeshPhysicalMaterial, amount: number) {
  if (amount <= 0) return;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTrans = { value: amount };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTrans;')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          vec3 sat = pow(diffuseColor.rgb, vec3(1.6));
          totalEmissiveRadiance += sat * uTrans * (0.12 + 0.55 * pow(ndv, 2.5));
        }`,
      );
  };
  m.customProgramCacheKey = () => 'latex-glow-' + amount.toFixed(2);
}

/** clear latex: transparent body whose rims and highlights stay visible */
function makeClearMaterial(): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f8f2ea'),
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    envMapIntensity: 1.4,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      {
        float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
        float fres = pow(1.0 - ndv, 3.0);
        float lum = dot(outgoingLight, vec3(0.3, 0.59, 0.11));
        gl_FragColor = vec4(outgoingLight, clamp(diffuseColor.a + fres * 0.55 + lum * 0.55, 0.0, 1.0));
      }`,
    );
  };
  m.customProgramCacheKey = () => 'clear-latex-v1';
  return m;
}
