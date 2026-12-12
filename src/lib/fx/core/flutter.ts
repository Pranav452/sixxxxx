import * as THREE from 'three';

/**
 * Instanced pool of thin rigid flakes (confetti, petals) with plate aerodynamics:
 * quadratic drag that depends on orientation (broadside ≫ edge-on), an aligning torque that
 * makes flakes swing like falling leaves, and an early "clumped" ballistic phase.
 * Local +Z of the instance geometry is the flake's face normal.
 */
export interface FlutterParams {
  gravity: number;
  /** broadside drag coefficient */
  kN: number;
  /** edge-on drag coefficient */
  kT: number;
  /** aligning torque gain */
  align: number;
  /** angular damping (1/s) */
  spinDamp: number;
  /** seconds of low-drag ballistic flight right after spawn */
  rampTime: number;
  /** horizontal gust amplitude (units/s) */
  wind: number;
  /** linear drag (1/s) during the ballistic "clumped" phase: the blast carries its own air */
  blastDrag?: number;
}

export interface FlutterSpawn {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number;
  color: THREE.Color;
  life?: number;
  spin?: number;
  /** 0..1 per-flake variation of drag (heavier → falls faster) */
  weight?: number;
  /** skip the ballistic phase (ambient drifting) */
  noRamp?: boolean;
  /** per-flake ballistic phase length (s); defaults to params.rampTime */
  rampTime?: number;
  quat?: THREE.Quaternion;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class FlutterPool {
  readonly mesh: THREE.InstancedMesh;
  readonly capacity: number;
  params: FlutterParams;
  /** world-space kill height (below the view) */
  killY = -12;
  /** optional fade-in/out scale near birth / death */
  growIn = 0.12;

  private P: Float32Array;
  private V: Float32Array;
  private Q: Float32Array;
  private W: Float32Array;
  private A: Float32Array; // age
  private L: Float32Array; // life
  private S: Float32Array; // size
  private K: Float32Array; // weight, ramp, seed, alive
  private free: number[] = [];
  private hi = 0;
  private alive = 0;
  private colorDirty = false;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, params: FlutterParams) {
    this.capacity = capacity;
    this.params = params;
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.P = new Float32Array(capacity * 3);
    this.V = new Float32Array(capacity * 3);
    this.Q = new Float32Array(capacity * 4);
    this.W = new Float32Array(capacity * 3);
    this.A = new Float32Array(capacity);
    this.L = new Float32Array(capacity);
    this.S = new Float32Array(capacity);
    this.K = new Float32Array(capacity * 4);
    for (let i = capacity - 1; i >= 0; i--) this.free.push(i);
    for (let i = 0; i < capacity; i++) this.mesh.setMatrixAt(i, ZERO);
  }

  get count() {
    return this.alive;
  }

  spawn(o: FlutterSpawn): number {
    let i = this.free.pop();
    if (i === undefined) {
      // recycle the oldest
      let best = 0, bestAge = -1;
      for (let j = 0; j < this.hi; j++) if (this.K[j * 4 + 3] > 0 && this.A[j] > bestAge) { bestAge = this.A[j]; best = j; }
      i = best;
      this.alive--;
    }
    const i3 = i * 3, i4 = i * 4;
    this.P[i3] = o.x; this.P[i3 + 1] = o.y; this.P[i3 + 2] = o.z;
    this.V[i3] = o.vx; this.V[i3 + 1] = o.vy; this.V[i3 + 2] = o.vz;
    const q = o.quat ?? randQuat(_q);
    this.Q[i4] = q.x; this.Q[i4 + 1] = q.y; this.Q[i4 + 2] = q.z; this.Q[i4 + 3] = q.w;
    const spin = o.spin ?? 6;
    // random axis spin
    let ax = Math.random() * 2 - 1, ay = Math.random() * 2 - 1, az = Math.random() * 2 - 1;
    const il = 1 / Math.max(1e-4, Math.hypot(ax, ay, az));
    ax *= il; ay *= il; az *= il;
    const sp = spin * (0.4 + Math.random() * 0.8);
    this.W[i3] = ax * sp; this.W[i3 + 1] = ay * sp; this.W[i3 + 2] = az * sp;
    this.A[i] = 0;
    this.L[i] = o.life ?? 14;
    this.S[i] = o.size;
    this.K[i4] = o.weight ?? Math.random();
    this.K[i4 + 1] = o.noRamp ? 0 : Math.max(0.05, o.rampTime ?? this.params.rampTime);
    this.K[i4 + 2] = Math.random() * 100;
    this.K[i4 + 3] = 1;
    this.mesh.setColorAt(i, o.color);
    this.colorDirty = true;
    if (i + 1 > this.hi) this.hi = i + 1;
    this.alive++;
    return i;
  }

  clear() {
    for (let i = 0; i < this.hi; i++) if (this.K[i * 4 + 3] > 0) this.kill(i);
  }

  private kill(i: number) {
    this.K[i * 4 + 3] = 0;
    this.mesh.setMatrixAt(i, ZERO);
    this.free.push(i);
    this.alive--;
  }

  update(dt: number, t: number) {
    if (this.alive <= 0 && this.hi === 0) return;
    const { gravity, kN, kT, align, spinDamp, wind } = this.params;
    const blast = this.params.blastDrag ?? 1.2;
    const P = this.P, V = this.V, Q = this.Q, W = this.W;
    const damp = Math.exp(-spinDamp * dt);
    let newHi = 0;
    for (let i = 0; i < this.hi; i++) {
      const i3 = i * 3, i4 = i * 4;
      if (this.K[i4 + 3] <= 0) continue;
      const age = (this.A[i] += dt);
      if (age > this.L[i] || P[i3 + 1] < this.killY) {
        this.kill(i);
        continue;
      }
      newHi = i + 1;
      const qx = Q[i4], qy = Q[i4 + 1], qz = Q[i4 + 2], qw = Q[i4 + 3];
      // face normal = q * (0,0,1)
      const nx = 2 * (qx * qz + qw * qy);
      const ny = 2 * (qy * qz - qw * qx);
      const nz = 1 - 2 * (qx * qx + qy * qy);
      const seed = this.K[i4 + 2];
      const weight = this.K[i4];
      // gentle gusts
      const gx = wind * (Math.sin(t * 0.43 + seed) * 0.7 + Math.sin(t * 1.13 + seed * 1.7 + P[i3 + 1] * 0.4) * 0.3);
      const gz = wind * 0.4 * Math.sin(t * 0.31 + seed * 2.3);
      let vx = V[i3], vy = V[i3 + 1], vz = V[i3 + 2];
      const rx = vx - gx, ry = vy, rz = vz - gz;
      const sp = Math.sqrt(rx * rx + ry * ry + rz * rz);
      // ballistic phase: almost no plate drag, mild linear drag; then a smooth hand-over to flutter
      const rt = this.K[i4 + 1];
      let ramp = 1;
      if (rt > 0 && age < rt) {
        const x = Math.max(0, (age - 0.62 * rt) / (0.38 * rt));
        ramp = 0.004 + 0.996 * x * x * (3 - 2 * x);
      }
      const wf = 0.75 + weight * 0.5;
      const cn = (kN / wf) * ramp * sp * dt;
      const ct = (kT / wf) * ramp * sp * dt;
      // implicit split drag: normal & tangential components
      const vn = rx * nx + ry * ny + rz * nz;
      const tnx = rx - vn * nx, tny = ry - vn * ny, tnz = rz - vn * nz;
      const lin = ramp < 1 ? Math.exp(-blast * (1 - ramp) * dt) : 1;
      const vn2 = (vn / (1 + cn)) * lin;
      const f = lin / (1 + ct);
      vx = gx + vn2 * nx + tnx * f;
      vy = vn2 * ny + tny * f - gravity * dt;
      vz = gz + vn2 * nz + tnz * f;
      V[i3] = vx; V[i3 + 1] = vy; V[i3 + 2] = vz;
      P[i3] += vx * dt; P[i3 + 1] += vy * dt; P[i3 + 2] += vz * dt;

      // aligning torque (turn broadside to the flow) → pendulum flutter
      let wx = W[i3], wy = W[i3 + 1], wz = W[i3 + 2];
      if (sp > 0.05) {
        const s = (vn >= 0 ? 1 : -1) / sp;
        const ax = (ny * rz - nz * ry) * s, ay = (nz * rx - nx * rz) * s, az = (nx * ry - ny * rx) * s;
        const k = align * ramp * Math.min(sp, 6) * dt;
        wx += ax * k; wy += ay * k; wz += az * k;
      }
      wx *= damp; wy *= damp; wz *= damp;
      W[i3] = wx; W[i3 + 1] = wy; W[i3 + 2] = wz;
      // integrate orientation: q += 0.5 * (w ⊗ q) dt
      const h = 0.5 * dt;
      let nqx = qx + h * (wx * qw + wy * qz - wz * qy);
      let nqy = qy + h * (wy * qw + wz * qx - wx * qz);
      let nqz = qz + h * (wz * qw + wx * qy - wy * qx);
      let nqw = qw + h * (-wx * qx - wy * qy - wz * qz);
      const ql = 1 / Math.sqrt(nqx * nqx + nqy * nqy + nqz * nqz + nqw * nqw);
      nqx *= ql; nqy *= ql; nqz *= ql; nqw *= ql;
      Q[i4] = nqx; Q[i4 + 1] = nqy; Q[i4 + 2] = nqz; Q[i4 + 3] = nqw;

      const grow = this.growIn > 0 ? Math.min(1, age / this.growIn) : 1;
      const life = this.L[i];
      const shrink = life - age < 0.6 ? Math.max(0, (life - age) / 0.6) : 1;
      const sc = this.S[i] * grow * shrink;
      _p.set(P[i3], P[i3 + 1], P[i3 + 2]);
      _q.set(nqx, nqy, nqz, nqw);
      _s.set(sc, sc, sc);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.hi = newHi;
    this.mesh.count = newHi;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.colorDirty && this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
      this.colorDirty = false;
    }
  }

  dispose() {
    this.mesh.dispose();
  }
}

function randQuat(out: THREE.Quaternion) {
  const u1 = Math.random(), u2 = Math.random() * Math.PI * 2, u3 = Math.random() * Math.PI * 2;
  const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
  return out.set(a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3));
}
