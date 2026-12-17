import * as THREE from 'three';

import { FlutterPool, type FlutterParams } from '../core/flutter';
import { clamp, rand, weighted } from '../core/random';
import type { FxCommonOptions, FxQuality, FxSystem } from '../core/types';

/**
 * Instanced paper confetti in the scrapbook palette: matte paper rectangles, punched dots,
 * little paper hearts and a few curled streamers, plus a pinch of gold foil. Two-sided shading,
 * tumbling flutter with orientation-dependent drag.
 */

/** matte paper: cream, cherry, kraft, a deeper wine and a dark navy (reads against the navy screen) */
const PAPER: [string, number][] = [
  ['#f4efea', 26], ['#8b1a1f', 24], ['#c2a97d', 18], ['#551116', 10], ['#2a2f4d', 9], ['#e9dcc8', 8],
];
/** foil: gold leaf only */
const FOIL: [string, number][] = [['#c9a45c', 60], ['#e2c98f', 28], ['#a9813f', 12]];
const FOIL_SHARE = 0.18;

type Shape = 'rect' | 'circle' | 'heart' | 'streamer';
const SHAPES: [Shape, number][] = [['rect', 58], ['circle', 18], ['heart', 16], ['streamer', 5]];

const CAP: Record<FxQuality, number> = { high: 2600, medium: 1600, low: 800 };

function bentPlane(w: number, h: number, bend: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 4, 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w * 0.5);
    p.setZ(i, bend * w * 0.5 * (x * x - 0.33));
  }
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  return g;
}

function heartGeo(size: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const k = size / 32;
  s.moveTo(0, -14 * k);
  s.bezierCurveTo(-4 * k, -10 * k, -16 * k, -3 * k, -16 * k, 5 * k);
  s.bezierCurveTo(-16 * k, 12 * k, -10 * k, 16 * k, -5 * k, 16 * k);
  s.bezierCurveTo(-2 * k, 16 * k, 0, 13 * k, 0, 10 * k);
  s.bezierCurveTo(0, 13 * k, 2 * k, 16 * k, 5 * k, 16 * k);
  s.bezierCurveTo(10 * k, 16 * k, 16 * k, 12 * k, 16 * k, 5 * k);
  s.bezierCurveTo(16 * k, -3 * k, 4 * k, -10 * k, 0, -14 * k);
  const g = new THREE.ShapeGeometry(s, 6);
  g.deleteAttribute('uv');
  // slight dome so light rolls across it
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / size, y = p.getY(i) / size;
    p.setZ(i, -0.12 * size * (x * x + y * y));
  }
  g.computeVertexNormals();
  return g;
}

function circleGeo(r: number): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(r, 14);
  g.deleteAttribute('uv');
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r;
    p.setZ(i, 0.18 * r * (x * x));
  }
  g.computeVertexNormals();
  return g;
}

/** curled ribbon: a strip wound on a loose helix */
function streamerGeo(len: number, width: number, turns: number, radius: number): THREE.BufferGeometry {
  const seg = 48;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = t * turns * Math.PI * 2;
    const y = (t - 0.5) * len;
    const r = radius * (0.7 + 0.3 * Math.sin(t * Math.PI));
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    // ribbon width along the helix axis-tangent normal
    const nx = Math.cos(a), nz = Math.sin(a);
    const tilt = 0.35;
    pos.push(cx - nz * width * tilt, y - width * 0.5, cz + nx * width * tilt);
    pos.push(cx + nz * width * tilt, y + width * 0.5, cz - nx * width * tilt);
    if (i < seg) {
      const b = i * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // lie the helix axis in the flake plane (XY) so +Z stays the broad side
  g.rotateZ(Math.PI / 2);
  return g;
}

interface Pool {
  shape: Shape;
  foil: boolean;
  pool: FlutterPool;
}

const _c = new THREE.Color();

export class ConfettiSystem implements FxSystem {
  readonly object3d = new THREE.Group();
  private pools: Pool[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private paperMat: THREE.MeshStandardMaterial;
  private foilMat: THREE.MeshPhysicalMaterial;
  private sizeUnit: number;
  private reduced: boolean;
  private quality: FxQuality;
  view = { halfW: 7.2, halfH: 4.5, camZ: 17 };

  constructor(opts: FxCommonOptions = {}) {
    this.quality = opts.quality ?? 'high';
    this.sizeUnit = opts.sizeUnit ?? 1;
    this.reduced = !!opts.reducedMotion;
    const cap = CAP[this.quality];

    this.paperMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.65 });
    this.foilMat = new THREE.MeshPhysicalMaterial({
      roughness: 0.3,
      metalness: 1,
      side: THREE.DoubleSide,
      clearcoat: 0.25,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.5,
    });

    const geo: Record<Shape, THREE.BufferGeometry> = {
      rect: bentPlane(1, 0.56, 0.18),
      circle: circleGeo(0.36),
      heart: heartGeo(0.8),
      streamer: streamerGeo(3.2, 0.2, 2.6, 0.32),
    };
    this.geos = Object.values(geo);

    // slow, dreamy hang: ~0.7 u/s broadside, ~1.6 u/s edge-on (1 u = 100 css px)
    const paperParams: FlutterParams = { gravity: 6.5, kN: 13, kT: 2.8, align: 9, spinDamp: 1.6, rampTime: 1, wind: 0.38, blastDrag: 0.8 };
    const foilParams: FlutterParams = { gravity: 6.5, kN: 11, kT: 2.4, align: 8, spinDamp: 1.4, rampTime: 1, wind: 0.34, blastDrag: 0.8 };
    const streamerParams: FlutterParams = { gravity: 6.5, kN: 7.5, kT: 3, align: 3, spinDamp: 0.9, rampTime: 1, wind: 0.4, blastDrag: 0.75 };

    const total = SHAPES.reduce((a, [, w]) => a + w, 0);
    for (const [shape, w] of SHAPES) {
      for (const foil of [false, true]) {
        const share = (w / total) * (foil ? FOIL_SHARE * 1.4 : 1 - FOIL_SHARE);
        const n = Math.max(24, Math.round(cap * share));
        const params = shape === 'streamer' ? streamerParams : foil ? foilParams : paperParams;
        const pool = new FlutterPool(geo[shape], foil ? this.foilMat : this.paperMat, n, { ...params });
        pool.growIn = 0.05;
        this.pools.push({ shape, foil, pool });
        this.object3d.add(pool.mesh);
      }
    }
  }

  setView(halfW: number, halfH: number, camZ: number) {
    this.view = { halfW, halfH, camZ };
    const kill = -halfH * 1.6 - 1.5;
    this.pools.forEach((p) => (p.pool.killY = kill));
  }

  setSizeUnit(u: number) {
    this.sizeUnit = u;
  }

  private emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, sizeMul = 1, life = 16, rampTime?: number) {
    const shape = weighted(SHAPES);
    const foil = shape !== 'heart' && Math.random() < FOIL_SHARE;
    const cands = this.pools.filter((p) => p.shape === shape && p.foil === foil);
    const p = cands[0];
    if (!p) return;
    _c.set(weighted(foil ? FOIL : PAPER));
    if (!foil) _c.multiplyScalar(rand(0.86, 1.04));
    const base = shape === 'streamer' ? 0.22 : shape === 'heart' ? 0.14 : shape === 'circle' ? 0.115 : 0.15;
    p.pool.spawn({
      x, y, z, vx, vy, vz,
      size: base * rand(0.75, 1.25) * this.sizeUnit * sizeMul,
      color: _c,
      life,
      rampTime,
      spin: shape === 'streamer' ? rand(2, 5) : rand(3, 10),
    });
  }

  /** two cannons from the bottom corners, aimed up and inward */
  cannons(opts: { count?: number; power?: number } = {}) {
    const { halfW, halfH } = this.view;
    const per = Math.round((opts.count ?? (this.quality === 'low' ? 160 : this.quality === 'medium' ? 240 : 340)) * (this.reduced ? 0.3 : 1));
    const power = (opts.power ?? 1) * clamp(Math.sqrt(halfH / 4.5), 0.8, 1.25);
    for (const side of [-1, 1]) {
      const ox = side * (halfW + 0.2);
      const oy = -halfH - 0.3;
      const aim = ((side < 0 ? 62 : 118) * Math.PI) / 180;
      for (let i = 0; i < per; i++) {
        const a = aim + rand(-0.22, 0.22) - side * rand(0, 0.1);
        const sp = rand(14.5, 24) * power * (0.55 + 0.45 * Math.sqrt(Math.random()));
        this.emit(
          ox + rand(-0.15, 0.15),
          oy + rand(-0.15, 0.15),
          rand(-2.5, 2),
          Math.cos(a) * sp,
          Math.sin(a) * sp,
          rand(-1.5, 2.5),
          1,
          18,
          rand(1.1, 1.6),
        );
      }
    }
  }

  /** radial puff at a world point */
  burst(x: number, y: number, z = 0, count = 90, power = 1) {
    const n = Math.round(count * (this.reduced ? 0.4 : 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(2.5, 7.5) * power * Math.pow(Math.random(), 0.4);
      this.emit(
        x + rand(-0.05, 0.05),
        y + rand(-0.05, 0.05),
        z + rand(-0.1, 0.1),
        Math.cos(a) * sp,
        Math.sin(a) * sp * 0.9 + rand(1.5, 4),
        rand(-2, 3),
        0.85,
        14,
        rand(0.35, 0.7),
      );
    }
  }

  /** gentle rain from the top edge (finale / celebration tail) */
  rain(count = 120) {
    const { halfW, halfH } = this.view;
    const n = Math.round(count * (this.reduced ? 0.3 : 1));
    for (let i = 0; i < n; i++) {
      this.emit(rand(-halfW, halfW), halfH + rand(0.2, 3.5), rand(-3, 2), rand(-0.3, 0.3), rand(-1, 0), 0);
    }
  }

  update(dt: number, t: number) {
    for (const p of this.pools) p.pool.update(dt, t);
  }

  get count() {
    let n = 0;
    for (const p of this.pools) n += p.pool.count;
    return n;
  }

  clear() {
    this.pools.forEach((p) => p.pool.clear());
  }

  dispose() {
    this.pools.forEach((p) => p.pool.dispose());
    this.geos.forEach((g) => g.dispose());
    this.paperMat.dispose();
    this.foilMat.dispose();
  }
}
