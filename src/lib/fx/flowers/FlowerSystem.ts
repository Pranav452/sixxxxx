import * as THREE from 'three';

import { FlutterPool, type FlutterParams } from '../core/flutter';
import { clamp, rand, weighted } from '../core/random';
import type { FxCommonOptions, FxQuality, FxSystem } from '../core/types';
import { buildPressedAtlas, type AtlasCell, type InkName } from './pressed';

/**
 * Pressed petals & flowers (the scrapbook's botanicals) bursting gently and fluttering down.
 * Every flake is a flat, very slightly curled card textured from one canvas atlas
 * (src/lib/fx/flowers/pressed.ts — the same art the envelope intro uses), matte and a little
 * translucent, with leaf-like plate aerodynamics from FlutterPool. Nothing at rest: no wreath,
 * no ambient drift — petals only exist after a burst.
 */

/** the pin palette (sRGB) — kept for callers that tint things to match the petals */
export const FLOWER_COLORS = {
  cherry: new THREE.Color('#8b1a1f'),
  wine: new THREE.Color('#551116'),
  rosewood: new THREE.Color('#64272a'),
  cream: new THREE.Color('#f4efea'),
};

const INK_WEIGHTS: [InkName, number][] = [
  ['cherry', 34],
  ['wine', 26],
  ['rosewood', 14],
  ['cream', 26],
];

const COUNTS: Record<FxQuality, { petals: number; flowers: number }> = {
  high: { petals: 105, flowers: 10 },
  medium: { petals: 78, flowers: 8 },
  low: { petals: 46, flowers: 5 },
};

const PETAL_PARAMS: FlutterParams = { gravity: 5.4, kN: 10, kT: 2.1, align: 5.5, spinDamp: 1.0, rampTime: 0.5, wind: 0.34, blastDrag: 1.25 };
const FLOWER_PARAMS: FlutterParams = { gravity: 5.4, kN: 8.5, kT: 2.3, align: 4, spinDamp: 1.25, rampTime: 0.5, wind: 0.24, blastDrag: 1.2 };

interface CellPool {
  cell: AtlasCell;
  pool: FlutterPool;
}

/**
 * A flat card for one atlas cell, curled a hair (dried petals never lie perfectly flat).
 * `tilt` rotates the drawn card relative to the physics plate: a falling leaf settles broadside
 * (horizontal), which a front camera sees edge-on — tilting the visual ~60° toward the viewer keeps
 * the faces readable while the flutter still rocks and flips them.
 */
function cellGeometry(cell: AtlasCell, curl: number, tilt: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 4, 4);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const [u0, v0, u1, v1] = cell.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, curl * (x * x - 0.08) + curl * 0.35 * y * y);
    uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  }
  g.rotateX(tilt);
  g.computeVertexNormals();
  return g;
}

const _c = new THREE.Color();

export class FlowerSystem implements FxSystem {
  readonly object3d = new THREE.Group();

  private quality: FxQuality;
  private sizeUnit: number;
  private reduced: boolean;
  private texture: THREE.CanvasTexture;
  private material: THREE.MeshStandardMaterial;
  private geos: THREE.BufferGeometry[] = [];
  private petals: CellPool[] = [];
  private flowers: CellPool[] = [];
  /** world-space visible bounds at z = 0 (set by the host) */
  view = { halfW: 7.2, halfH: 4.5, camZ: 17 };

  constructor(opts: FxCommonOptions & { antialias?: boolean } = {}) {
    this.quality = opts.quality ?? 'high';
    this.sizeUnit = opts.sizeUnit ?? 1;
    this.reduced = !!opts.reducedMotion;

    const atlas = buildPressedAtlas();
    this.texture = new THREE.CanvasTexture(atlas.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;

    this.material = new THREE.MeshStandardMaterial({
      map: this.texture,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0,
      envMapIntensity: 0.55,
    });
    this.material.alphaToCoverage = opts.antialias ?? this.quality !== 'low';
    addTranslucency(this.material);

    const c = COUNTS[this.quality];
    const petalCells = atlas.cells.filter((x) => x.kind === 'petal');
    const flowerCells = atlas.cells.filter((x) => x.kind === 'flower');
    const perPetal = Math.ceil((c.petals / petalCells.length) * 1.7) + 2;
    const perFlower = Math.ceil((c.flowers / flowerCells.length) * 1.8) + 1;
    for (const cell of petalCells) {
      const geo = cellGeometry(cell, 0.07, -1.05);
      this.geos.push(geo);
      const pool = new FlutterPool(geo, this.material, perPetal, { ...PETAL_PARAMS });
      pool.growIn = 0.12;
      this.petals.push({ cell, pool });
      this.object3d.add(pool.mesh);
    }
    for (const cell of flowerCells) {
      const geo = cellGeometry(cell, 0.04, -0.95);
      this.geos.push(geo);
      const pool = new FlutterPool(geo, this.material, perFlower, { ...FLOWER_PARAMS });
      pool.growIn = 0.16;
      this.flowers.push({ cell, pool });
      this.object3d.add(pool.mesh);
    }
  }

  setView(halfW: number, halfH: number, camZ: number) {
    this.view = { halfW, halfH, camZ };
    const kill = -halfH * 1.5 - 2;
    for (const p of [...this.petals, ...this.flowers]) p.pool.killY = kill;
  }

  setSizeUnit(u: number) {
    this.sizeUnit = u;
  }

  /**
   * A gentle fountain of pressed petals (and a few whole pressed flowers) from a world point,
   * mostly upward and outward, a few toward the viewer; then they flutter down like leaves.
   */
  burst(
    origin: THREE.Vector3,
    opts: { petals?: number; flowers?: number; power?: number; behind?: number; shape?: 'fountain' | 'halo' } = {},
  ) {
    const halo = opts.shape === 'halo';
    const c = COUNTS[this.quality];
    const red = this.reduced ? 0.3 : 1;
    const nPetals = Math.round((opts.petals ?? c.petals) * red);
    const nFlowers = Math.round((opts.flowers ?? c.flowers) * red);
    const u = this.sizeUnit;
    const spread = clamp(this.view.halfW / 7, 0.6, 1.25) * (opts.power ?? 1);
    /** share of petals launched behind the z = 0 plane (→ behind an occluder, smaller, further) */
    const behind = opts.behind ?? 0.35;

    const emit = (cp: CellPool, flower: boolean) => {
      // fountain: an upward fan (±70°); halo: all round, out past the edges of whatever hides the origin
      const ang = halo ? Math.random() * Math.PI * 2 : Math.PI / 2 + rand(-1, 1) * (flower ? 1.0 : 1.22);
      const sp = halo
        ? (flower ? rand(6.5, 10) : rand(6.5, 13.5)) * spread * Math.sqrt(u)
        : (flower ? rand(4, 8.5) : rand(4, 12)) * spread * Math.sqrt(u) * (0.55 + 0.45 * Math.sqrt(Math.random()));
      _c.setScalar(rand(0.84, 1.02));
      const back = Math.random() < behind;
      cp.pool.spawn({
        x: origin.x + rand(-0.35, 0.35),
        y: origin.y + rand(-0.12, 0.12),
        z: origin.z + (back ? rand(-0.9, -0.25) : rand(0.05, 0.5)),
        vx: Math.cos(ang) * sp * (halo ? 1.25 : 1.05),
        vy: Math.sin(ang) * sp * (halo ? 0.85 : 1) + rand(0.5, 2),
        vz: back ? rand(-2.6, -0.3) : rand(0.3, flower ? 2.6 : 4),
        size: (flower ? rand(0.5, 0.74) : rand(0.24, 0.38)) * u,
        color: _c,
        life: flower ? rand(9, 13) : rand(7, 12),
        spin: flower ? rand(1.5, 4.5) : rand(3, 9),
        rampTime: rand(0.35, 0.65),
      });
    };

    for (let i = 0; i < nPetals; i++) {
      const ink = weighted(INK_WEIGHTS);
      const cands = this.petals.filter((p) => p.cell.ink === ink);
      emit(cands[Math.floor(Math.random() * cands.length)], false);
    }
    for (let i = 0; i < nFlowers; i++) emit(this.flowers[i % this.flowers.length], true);
  }

  update(dt: number, t: number) {
    for (const p of this.petals) p.pool.update(dt, t);
    for (const p of this.flowers) p.pool.update(dt, t);
  }

  stats() {
    let petals = 0;
    let flowers = 0;
    for (const p of this.petals) petals += p.pool.count;
    for (const p of this.flowers) flowers += p.pool.count;
    return { petals, flowers };
  }

  get active() {
    for (const p of this.petals) if (p.pool.count > 0) return true;
    for (const p of this.flowers) if (p.pool.count > 0) return true;
    return false;
  }

  clear() {
    for (const p of [...this.petals, ...this.flowers]) p.pool.clear();
  }

  dispose() {
    for (const p of [...this.petals, ...this.flowers]) p.pool.dispose();
    this.geos.forEach((g) => g.dispose());
    this.material.dispose();
    this.texture.dispose();
  }

  /** QA gallery (lab ?preview=flowers): every atlas cell laid out flat, facing the camera */
  buildSpecimens(): THREE.Group {
    const g = new THREE.Group();
    const cells = [...this.petals, ...this.flowers];
    cells.forEach((cp, i) => {
      const m = new THREE.Mesh(cp.pool.mesh.geometry, this.material);
      const flower = cp.cell.kind === 'flower';
      const col = flower ? i - this.petals.length : i % 8;
      const row = flower ? 2 : Math.floor(i / 8);
      m.position.set((col - (flower ? 1.5 : 3.5)) * (flower ? 1.6 : 0.9), (1 - row) * 1.1 - (flower ? 0.4 : 0), 0);
      m.scale.setScalar(flower ? 1.4 : 0.8);
      g.add(m);
    });
    return g;
  }
}

/**
 * Pressed petals are thin tissue: they never go black when turned from the light, and they glow
 * a little when the light is behind them. A cheap emissive term added in the fragment shader.
 */
function addTranslucency(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
      {
        vec3 vdir = normalize(vViewPosition);
        float facing = abs(dot(normalize(normal), vdir));
        totalEmissiveRadiance += diffuseColor.rgb * (0.3 + 0.16 * (1.0 - facing));
      }`,
    );
  };
  mat.customProgramCacheKey = () => 'pressed-petal-v1';
}
