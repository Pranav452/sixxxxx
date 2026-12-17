import * as THREE from 'three';

import { EDGE, R, topY } from './dims';

/**
 * Cutting maths, all in cake-local xz. A piece = disk(R) ∩ { p : n·p + c ≥ 0 } for each of its lines.
 * No CSG anywhere: pieces are drawn by clipping the shared cake meshes, and each cut edge gets an analytic cap.
 */
export interface Line {
  nx: number;
  nz: number;
  c: number;
}

export const flip = (l: Line): Line => ({ nx: -l.nx, nz: -l.nz, c: -l.c });

/** line through two points; the kept side is to the left of a → b */
export function lineThrough(ax: number, az: number, bx: number, bz: number): Line | null {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return null;
  const nx = -dz / len;
  const nz = dx / len;
  return { nx, nz, c: -(nx * ax + nz * az) };
}

/** least-squares (orthogonal) line fit through stroke points */
export function fitLine(pts: [number, number][]): { line: Line; dir: [number, number]; mid: [number, number] } | null {
  if (pts.length < 2) return null;
  let mx = 0;
  let mz = 0;
  for (const [x, z] of pts) {
    mx += x;
    mz += z;
  }
  mx /= pts.length;
  mz /= pts.length;
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const [x, z] of pts) {
    sxx += (x - mx) * (x - mx);
    szz += (z - mz) * (z - mz);
    sxz += (x - mx) * (z - mz);
  }
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  let dx = Math.cos(ang);
  let dz = Math.sin(ang);
  // orient along the stroke (start → end)
  const [x0, z0] = pts[0];
  const [x1, z1] = pts[pts.length - 1];
  if ((x1 - x0) * dx + (z1 - z0) * dz < 0) {
    dx = -dx;
    dz = -dz;
  }
  const line = lineThrough(mx, mz, mx + dx, mz + dz);
  if (!line) return null;
  return { line, dir: [dx, dz], mid: [mx, mz] };
}

/** the part [t0, t1] of `l` (param p = p0 + t·d, d = (−nz, nx)) that lies inside disk(rad) ∩ other lines */
export function segmentIn(l: Line, others: Line[], rad = R): { t0: number; t1: number; p0: [number, number]; d: [number, number] } | null {
  const p0: [number, number] = [-l.c * l.nx, -l.c * l.nz];
  const d: [number, number] = [-l.nz, l.nx];
  const disc = rad * rad - l.c * l.c;
  if (disc <= 0) return null;
  let t0 = -Math.sqrt(disc);
  let t1 = Math.sqrt(disc);
  for (const o of others) {
    const nd = o.nx * d[0] + o.nz * d[1];
    const v = o.nx * p0[0] + o.nz * p0[1] + o.c;
    if (Math.abs(nd) < 1e-9) {
      if (v < 0) return null;
      continue;
    }
    const t = -v / nd;
    if (nd > 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t1 - t0 <= 1e-6) return null;
  }
  return { t0, t1, p0, d };
}

/** drop lines that no longer touch the region */
export function prune(lines: Line[]): Line[] {
  return lines.filter((l, i) => {
    const others = lines.filter((_, j) => j !== i);
    const s = segmentIn(l, others);
    return !!s && s.t1 - s.t0 > 1e-4;
  });
}

/** region polygon (disk approximated by a fine polygon, clipped by the half-planes) */
export function regionPolygon(lines: Line[], rad = R, n = 96): [number, number][] {
  let poly: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    poly.push([Math.cos(a) * rad, Math.sin(a) * rad]);
  }
  for (const l of lines) {
    const out: [number, number][] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const da = l.nx * a[0] + l.nz * a[1] + l.c;
      const db = l.nx * b[0] + l.nz * b[1] + l.c;
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    poly = out;
    if (poly.length < 3) return [];
  }
  return poly;
}

export function polyArea(poly: [number, number][]) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

export function polyCentroid(poly: [number, number][]): [number, number] {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const cr = p[0] * q[1] - q[0] * p[1];
    a += cr;
    cx += (p[0] + q[0]) * cr;
    cz += (p[1] + q[1]) * cr;
  }
  if (Math.abs(a) < 1e-9) return [0, 0];
  return [cx / (3 * a), cz / (3 * a)];
}

export const inside = (lines: Line[], x: number, z: number, margin = 0) => lines.every((l) => l.nx * x + l.nz * z + l.c >= -margin);

/**
 * Analytic cap for one cut edge: a vertical strip on the line from the base to the cake's exact top profile
 * (rounded edge included), facing out of the piece (−n). Dense sampling where the profile curves.
 */
export function capGeometry(l: Line, others: Line[]): THREE.BufferGeometry | null {
  const s = segmentIn(l, others);
  if (!s) return null;
  const { t0, t1, p0, d } = s;
  const ts: number[] = [];
  const N = 36;
  for (let i = 0; i <= N; i++) ts.push(t0 + (t1 - t0) * (i / N));
  // extra samples inside the rounded-edge band (r between R − EDGE and R)
  const rIn = R - EDGE * 1.05;
  for (const end of [t0, t1]) {
    const px = p0[0] + d[0] * end;
    const pz = p0[1] + d[1] * end;
    if (Math.hypot(px, pz) < R - 1e-4) continue;
    // find t where r = rIn along the segment, then sample densely between it and the end
    const c2 = l.c * l.c;
    const tin = Math.sqrt(Math.max(0, rIn * rIn - c2)) * Math.sign(end);
    const lo = Math.max(t0, Math.min(tin, end));
    const hi = Math.min(t1, Math.max(tin, end));
    if (hi - lo < 1e-5) continue;
    for (let k = 1; k < 16; k++) ts.push(lo + (hi - lo) * (k / 16));
  }
  ts.sort((a, b) => a - b);
  const cols = ts.length;
  const pos = new Float32Array(cols * 2 * 3);
  const nrm = new Float32Array(cols * 2 * 3);
  for (let i = 0; i < cols; i++) {
    const x = p0[0] + d[0] * ts[i];
    const z = p0[1] + d[1] * ts[i];
    const y = topY(Math.min(R, Math.hypot(x, z)));
    pos.set([x, 0, z, x, y, z], i * 6);
    nrm.set([-l.nx, 0, -l.nz, -l.nx, 0, -l.nz], i * 6);
  }
  const idx: number[] = [];
  for (let i = 0; i < cols - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const e = a + 3;
    idx.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx);
  // make sure the winding faces −n
  const a = new THREE.Vector3().fromArray(pos, 0);
  const b = new THREE.Vector3().fromArray(pos, 3);
  const c = new THREE.Vector3().fromArray(pos, 6);
  const fn = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(b, a));
  if (fn.x * -l.nx + fn.z * -l.nz < 0) {
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
    g.setIndex(idx);
  }
  g.computeBoundingSphere();
  return g;
}

/** local line (piece space) → three.js Plane in the same space (kept side positive) */
export function lineToPlane(l: Line, out = new THREE.Plane()) {
  return out.set(new THREE.Vector3(l.nx, 0, l.nz), l.c);
}

/** world-space line → piece-local line, given the piece's position (x, z) and Y rotation */
export function worldToLocal(l: Line, px: number, pz: number, rotY: number): Line {
  const cs = Math.cos(rotY);
  const sn = Math.sin(rotY);
  // three's Y rotation: x' = x cos + z sin ; z' = −x sin + z cos  → local normal = Rᵀ n
  const nx = l.nx * cs - l.nz * sn;
  const nz = l.nx * sn + l.nz * cs;
  return { nx, nz, c: l.c + l.nx * px + l.nz * pz };
}

/** smallest circle enclosing the points (Welzl, iterative; fine for ≤ a few hundred points) */
export function enclosingCircle(pts: [number, number][]): { x: number; z: number; r: number } {
  const P = pts.slice();
  // deterministic shuffle so the expected time stays linear
  for (let i = P.length - 1; i > 0; i--) {
    const j = (i * 7919 + 13) % (i + 1);
    [P[i], P[j]] = [P[j], P[i]];
  }
  const inC = (c: { x: number; z: number; r: number }, p: [number, number]) => Math.hypot(p[0] - c.x, p[1] - c.z) <= c.r + 1e-7;
  const two = (a: [number, number], b: [number, number]) => ({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r: Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 });
  const three = (a: [number, number], b: [number, number], c: [number, number]) => {
    const bx = b[0] - a[0];
    const bz = b[1] - a[1];
    const cx = c[0] - a[0];
    const cz = c[1] - a[1];
    const d = 2 * (bx * cz - bz * cx);
    if (Math.abs(d) < 1e-12) {
      // collinear: the widest pair
      const cs = [two(a, b), two(a, c), two(b, c)];
      return cs.reduce((m, q) => (q.r > m.r ? q : m));
    }
    const ux = (cz * (bx * bx + bz * bz) - bz * (cx * cx + cz * cz)) / d;
    const uz = (bx * (cx * cx + cz * cz) - cx * (bx * bx + bz * bz)) / d;
    return { x: ux + a[0], z: uz + a[1], r: Math.hypot(ux, uz) };
  };
  if (!P.length) return { x: 0, z: 0, r: 0 };
  let c = { x: P[0][0], z: P[0][1], r: 0 };
  for (let i = 1; i < P.length; i++) {
    if (inC(c, P[i])) continue;
    c = { x: P[i][0], z: P[i][1], r: 0 };
    for (let j = 0; j < i; j++) {
      if (inC(c, P[j])) continue;
      c = two(P[i], P[j]);
      for (let k = 0; k < j; k++) if (!inC(c, P[k])) c = three(P[i], P[j], P[k]);
    }
  }
  return c;
}

/**
 * The "tip" of a slice: the corner where two of its cut faces meet inside the cake (the sharpest one if there
 * are several), or null for a slice with a single cut face.
 */
export function sliceTip(lines: Line[]): { x: number; z: number; angle: number } | null {
  let best: { x: number; z: number; angle: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i];
      const b = lines[j];
      const det = a.nx * b.nz - a.nz * b.nx;
      if (Math.abs(det) < 1e-6) continue;
      const x = (-a.c * b.nz + b.c * a.nz) / det;
      const z = (-b.c * a.nx + a.c * b.nx) / det;
      if (x * x + z * z > R * R) continue;
      if (!inside(lines, x, z, 1e-5)) continue;
      // interior angle of the wedge between the two kept half-planes
      const angle = Math.PI - Math.acos(Math.max(-1, Math.min(1, a.nx * b.nx + a.nz * b.nz)));
      if (!best || angle < best.angle) best = { x, z, angle };
    }
  }
  return best;
}
