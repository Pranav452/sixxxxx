import * as THREE from 'three';

import { knifeGeometry } from './geo/objects';
import { makeMaterial, type SharedUniforms } from './materials';

/**
 * A real-scale cake knife (≈ 22 cm blade) that plunges in at one end of the cut, slices along the line in
 * ~0.45 s and lifts out. The blade lies exactly in the cut plane, so inside the cake it disappears into the
 * hairline between the two new pieces — only the spine and handle show above the top.
 */
export interface KnifeRun {
  p: THREE.Vector2; // a point on the line (world xz)
  d: THREE.Vector2; // unit direction of travel
  s0: number; // start / end params along d (outside the cake)
  s1: number;
  t: number;
  onSliced?: () => void;
  sliced: boolean;
}

const ANCHOR = new THREE.Vector3(1.98, -0.235, 0); // on the edge, near the tip (knife-local)
const PITCH = 0.42;
export const KNIFE_TIMES = { plunge: 0.2, slice: 0.45, lift: 0.22 };
const TOTAL = KNIFE_TIMES.plunge + KNIFE_TIMES.slice + KNIFE_TIMES.lift;

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeIn = (x: number) => x * x * x;
const easeSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;

export class Knife {
  readonly group = new THREE.Group();
  private run: KnifeRun | null = null;
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private _m = new THREE.Matrix4();
  private _q = new THREE.Quaternion();
  private _qp = new THREE.Quaternion();
  private _a = new THREE.Vector3();

  constructor(shared: SharedUniforms, chrome: THREE.Texture | null) {
    const g = knifeGeometry();
    const steel = makeMaterial('metal', shared, { color: '#e2e2de', metalness: 1, roughness: 0.2, physical: true, envMapIntensity: 1.0, envMap: chrome, defines: { KNIFE_BLADE: '' } });
    const bolsterSteel = makeMaterial('metal', shared, { color: '#d9d6cf', metalness: 1, roughness: 0.25, physical: true, envMapIntensity: 1.0, envMap: chrome });
    const handle = makeMaterial('ivory', shared, { color: '#efe5d2', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18, envMap: chrome, envMapIntensity: 0.6 });
    const blade = new THREE.Mesh(g.blade, steel);
    const bolster = new THREE.Mesh(g.metal, bolsterSteel);
    const hand = new THREE.Mesh(g.handle, handle);
    for (const m of [blade, bolster, hand]) {
      // the knife is a 0.9 s flourish: no shadow-map re-render for it (it only casts on the moving parts)
      m.castShadow = false;
      m.receiveShadow = true;
      this.group.add(m);
    }
    this.mats.push(steel, bolsterSteel, handle);
    this.geos.push(g.blade, g.metal, g.handle);
    this.group.visible = false;
  }

  get busy() {
    return !!this.run;
  }

  start(run: Omit<KnifeRun, 't' | 'sliced'>) {
    // finish a previous stroke instantly if a new one comes in
    if (this.run && !this.run.sliced) this.run.onSliced?.();
    this.run = { ...run, t: 0, sliced: false };
    this.group.visible = true;
    this.pose(0);
  }

  /** returns true while animating */
  update(dt: number): boolean {
    const r = this.run;
    if (!r) return false;
    r.t += dt;
    if (!r.sliced && r.t >= KNIFE_TIMES.plunge + KNIFE_TIMES.slice) {
      r.sliced = true;
      r.onSliced?.();
    }
    if (r.t >= TOTAL) {
      this.run = null;
      this.group.visible = false;
      return false;
    }
    this.pose(r.t);
    return true;
  }

  private pose(t: number) {
    const r = this.run!;
    const { plunge, slice } = KNIFE_TIMES;
    let s: number;
    let y: number;
    let pitch = PITCH;
    if (t < plunge) {
      const k = easeInOut(t / plunge);
      s = r.s0;
      y = THREE.MathUtils.lerp(2.3, 0.05, k);
      pitch = THREE.MathUtils.lerp(PITCH + 0.25, PITCH, k);
    } else if (t < plunge + slice) {
      const k = easeSine((t - plunge) / slice);
      s = THREE.MathUtils.lerp(r.s0, r.s1, k);
      y = 0.05;
    } else {
      const k = easeIn(Math.min(1, (t - plunge - slice) / KNIFE_TIMES.lift));
      s = r.s1 + 0.35 * k;
      y = THREE.MathUtils.lerp(0.05, 2.6, k);
      pitch = PITCH + 0.2 * k;
    }
    const d = new THREE.Vector3(r.d.x, 0, r.d.y);
    const up = new THREE.Vector3(0, 1, 0);
    const n = new THREE.Vector3().crossVectors(d, up);
    this._m.makeBasis(d, up, n);
    this._q.setFromRotationMatrix(this._m);
    this._qp.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -pitch);
    this._q.multiply(this._qp);
    this.group.quaternion.copy(this._q);
    const anchorW = new THREE.Vector3(r.p.x + r.d.x * s, y, r.p.y + r.d.y * s);
    this._a.copy(ANCHOR).applyQuaternion(this._q);
    this.group.position.copy(anchorW).sub(this._a);
  }

  dispose() {
    for (const m of this.mats) m.dispose();
    for (const g of this.geos) g.dispose();
  }
}
