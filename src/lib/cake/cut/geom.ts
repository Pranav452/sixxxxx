import * as THREE from 'three';

/* ────────────────────────────────────────────────────────────────────────────
   Low-level geometry helpers for the cutter: vertex welding (numeric hashing),
   a fast half-edge map compatible with three-bvh-csg, connected-component
   splitting and the knife "ribbon" brush.
   ──────────────────────────────────────────────────────────────────────────── */

export type IndexLike = ArrayLike<number>;

/** Triangle count honoured the same way three-bvh-csg does (index count / 3). */
export function triCountOf(g: THREE.BufferGeometry): number {
  const n = g.index ? g.index.count : g.attributes.position.count;
  return Math.floor(n / 3);
}

function indexArray(g: THREE.BufferGeometry): IndexLike | null {
  return g.index ? (g.index.array as IndexLike) : null;
}

/**
 * Weld vertices by quantised position with an open-addressing hash table.
 * Returns, per vertex, the id of its welded representative.
 */
export function weldPositions(pos: IndexLike, count: number, quant: number): { ids: Int32Array; n: number } {
  let cap = 16;
  while (cap < count * 2) cap <<= 1;
  const mask = cap - 1;
  const table = new Int32Array(cap).fill(-1);
  const keys = new Int32Array(Math.max(3, count * 3));
  const ids = new Int32Array(count);
  let n = 0;
  for (let i = 0; i < count; i++) {
    const x = Math.round(pos[3 * i] * quant) | 0;
    const y = Math.round(pos[3 * i + 1] * quant) | 0;
    const z = Math.round(pos[3 * i + 2] * quant) | 0;
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;
    for (;;) {
      const w = table[h];
      if (w === -1) {
        table[h] = n;
        keys[3 * n] = x;
        keys[3 * n + 1] = y;
        keys[3 * n + 2] = z;
        ids[i] = n++;
        break;
      }
      if (keys[3 * w] === x && keys[3 * w + 1] === y && keys[3 * w + 2] === z) {
        ids[i] = w;
        break;
      }
      h = (h + 1) & mask;
    }
  }
  return { ids, n };
}

/**
 * Drop-in replacement for three-bvh-csg's HalfEdgeMap (only the methods the evaluator uses),
 * using numeric hashing instead of string keys — ~10× faster on dense cake meshes.
 */
export class FastHalfEdgeMap {
  data: Int32Array = new Int32Array(0);
  matchedEdges = 0;
  unmatchedEdges = 0;

  getSiblingTriangleIndex(triIndex: number, edgeIndex: number): number {
    const o = this.data[triIndex * 3 + edgeIndex];
    return o === -1 ? -1 : (o / 3) | 0;
  }

  getSiblingEdgeIndex(triIndex: number, edgeIndex: number): number {
    const o = this.data[triIndex * 3 + edgeIndex];
    return o === -1 ? -1 : o % 3;
  }

  isFullyConnected(): boolean {
    return this.unmatchedEdges === 0;
  }

  updateFrom(geometry: THREE.BufferGeometry): void {
    const pos = geometry.attributes.position;
    const idx = indexArray(geometry);
    const triCount = triCountOf(geometry);
    const { ids, n } = weldPositions(pos.array as IndexLike, pos.count, 1e6);
    const data = new Int32Array(triCount * 3).fill(-1);
    const map = new Map<number, number>();
    let matched = 0;
    for (let t = 0; t < triCount; t++) {
      const b = t * 3;
      const v0 = ids[idx ? idx[b] : b];
      const v1 = ids[idx ? idx[b + 1] : b + 1];
      const v2 = ids[idx ? idx[b + 2] : b + 2];
      for (let e = 0; e < 3; e++) {
        const a = e === 0 ? v0 : e === 1 ? v1 : v2;
        const c = e === 0 ? v1 : e === 1 ? v2 : v0;
        const rev = c * n + a;
        const other = map.get(rev);
        if (other !== undefined) {
          data[b + e] = other;
          data[other] = b + e;
          map.delete(rev);
          matched += 2;
        } else {
          map.set(a * n + c, b + e);
        }
      }
    }
    this.data = data;
    this.matchedEdges = matched;
    this.unmatchedEdges = map.size;
  }
}

/* ───────────────────────────── components ───────────────────────────── */

export interface Component {
  geometry: THREE.BufferGeometry;
  tris: number;
  volume: number;
  bbox: THREE.Box3;
  /** vertex-average centre (rest space) */
  center: THREE.Vector3;
  /** area-weighted XZ normal sum of interior (cut) faces, for serving orientation */
  cutArea: number;
}

/**
 * Split an indexed geometry (position + normal, groups whose material kind is resolved by
 * `kindOf(materialIndex)` → 0 exterior / 1 interior) into connected components.
 * Vertices are welded at 1e-4 for connectivity only — original vertex data (and normal
 * creases) are kept untouched. Output geometries carry groups [exterior, interior].
 */
export function splitComponents(
  src: THREE.BufferGeometry,
  kindOf: (materialIndex: number) => 0 | 1,
): Component[] {
  const posAttr = src.attributes.position;
  const nrmAttr = src.attributes.normal;
  const pos = posAttr.array as IndexLike;
  const nrm = nrmAttr ? (nrmAttr.array as IndexLike) : null;
  const idx = indexArray(src);
  const triCount = triCountOf(src);
  const vCount = posAttr.count;

  // per-triangle material kind (255 = not drawn)
  const kind = new Uint8Array(triCount);
  if (src.groups.length) {
    kind.fill(255);
    for (const g of src.groups) {
      const k = kindOf(g.materialIndex ?? 0);
      const t0 = Math.floor(g.start / 3);
      const t1 = Math.min(triCount, Math.floor((g.start + g.count) / 3));
      for (let t = t0; t < t1; t++) kind[t] = k;
    }
  }

  const { ids, n } = weldPositions(pos, vCount, 1e4);
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a: number) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a: number, b: number) => {
    a = find(a);
    b = find(b);
    if (a !== b) parent[a < b ? b : a] = a < b ? a : b;
  };
  const vi = (k: number) => (idx ? idx[k] : k);
  for (let t = 0; t < triCount; t++) {
    if (kind[t] === 255) continue;
    const a = ids[vi(3 * t)];
    union(a, ids[vi(3 * t + 1)]);
    union(a, ids[vi(3 * t + 2)]);
  }

  // component ids
  const compOfRoot = new Int32Array(n).fill(-1);
  const triComp = new Int32Array(triCount).fill(-1);
  let compCount = 0;
  for (let t = 0; t < triCount; t++) {
    if (kind[t] === 255) continue;
    const r = find(ids[vi(3 * t)]);
    let c = compOfRoot[r];
    if (c === -1) c = compOfRoot[r] = compCount++;
    triComp[t] = c;
  }
  if (compCount === 0) return [];

  // counts per component and kind
  const extCount = new Int32Array(compCount);
  const intCount = new Int32Array(compCount);
  for (let t = 0; t < triCount; t++) {
    const c = triComp[t];
    if (c < 0) continue;
    if (kind[t] === 1) intCount[c]++;
    else extCount[c]++;
  }

  // vertex remap: each original vertex belongs to exactly one component
  const newIndex = new Int32Array(vCount).fill(-1);
  const vertCount = new Int32Array(compCount);
  const outIdx: Uint32Array[] = [];
  const fillExt = new Int32Array(compCount);
  const fillInt = new Int32Array(compCount);
  for (let c = 0; c < compCount; c++) outIdx.push(new Uint32Array((extCount[c] + intCount[c]) * 3));
  for (let t = 0; t < triCount; t++) {
    const c = triComp[t];
    if (c < 0) continue;
    const isInt = kind[t] === 1;
    let w = isInt ? (extCount[c] + fillInt[c]++) * 3 : fillExt[c]++ * 3;
    const arr = outIdx[c];
    for (let k = 0; k < 3; k++) {
      const v = vi(3 * t + k);
      let ni = newIndex[v];
      if (ni === -1) ni = newIndex[v] = vertCount[c]++;
      arr[w++] = ni;
    }
  }
  const outPos: Float32Array[] = [];
  const outNrm: Float32Array[] = [];
  for (let c = 0; c < compCount; c++) {
    outPos.push(new Float32Array(vertCount[c] * 3));
    outNrm.push(new Float32Array(vertCount[c] * 3));
  }
  // need the component of each vertex: derive from welded root
  for (let v = 0; v < vCount; v++) {
    const ni = newIndex[v];
    if (ni === -1) continue;
    const c = compOfRoot[find(ids[v])];
    const p = outPos[c];
    const q = outNrm[c];
    p[3 * ni] = pos[3 * v];
    p[3 * ni + 1] = pos[3 * v + 1];
    p[3 * ni + 2] = pos[3 * v + 2];
    if (nrm) {
      q[3 * ni] = nrm[3 * v];
      q[3 * ni + 1] = nrm[3 * v + 1];
      q[3 * ni + 2] = nrm[3 * v + 2];
    }
  }

  const out: Component[] = [];
  for (let c = 0; c < compCount; c++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(outPos[c], 3));
    g.setAttribute('normal', new THREE.BufferAttribute(outNrm[c], 3));
    g.setIndex(new THREE.BufferAttribute(outIdx[c], 1));
    if (extCount[c]) g.addGroup(0, extCount[c] * 3, 0);
    if (intCount[c]) g.addGroup(extCount[c] * 3, intCount[c] * 3, 1);
    const stats = meshStats(outPos[c], outIdx[c], extCount[c]);
    g.boundingBox = stats.bbox.clone();
    out.push({
      geometry: g,
      tris: extCount[c] + intCount[c],
      volume: stats.volume,
      bbox: stats.bbox,
      center: stats.center,
      cutArea: stats.cutArea,
    });
  }
  return out;
}

/** Signed volume, bbox, vertex centre and cut-face area of an indexed triangle soup. */
export function meshStats(pos: IndexLike, idx: IndexLike, firstInteriorTri = Infinity) {
  const bbox = new THREE.Box3();
  const center = new THREE.Vector3();
  const vc = Math.floor(pos.length / 3);
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let sx = 0, sy = 0, sz = 0;
  for (let i = 0; i < vc; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
    sx += x;
    sy += y;
    sz += z;
  }
  if (vc) {
    bbox.min.set(minX, minY, minZ);
    bbox.max.set(maxX, maxY, maxZ);
    center.set(sx / vc, sy / vc, sz / vc);
  }
  let vol = 0;
  let cutArea = 0;
  const tc = Math.floor(idx.length / 3);
  for (let t = 0; t < tc; t++) {
    const a = idx[3 * t] * 3, b = idx[3 * t + 1] * 3, c = idx[3 * t + 2] * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
    const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    if (t >= firstInteriorTri) {
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      cutArea += 0.5 * Math.sqrt(nx * nx + ny * ny + nz * nz);
    }
  }
  return { bbox, center, volume: vol / 6, cutArea };
}

/** Area-weighted horizontal normal histogram of a geometry's interior faces → dominant cut direction (XZ). */
export function dominantCutDirection(g: THREE.BufferGeometry, interiorGroupMat = 1): THREE.Vector2 | null {
  const pos = g.attributes.position.array as IndexLike;
  const idx = indexArray(g);
  const bins = new Float64Array(72);
  const binX = new Float64Array(72);
  const binZ = new Float64Array(72);
  let any = false;
  for (const grp of g.groups) {
    if ((grp.materialIndex ?? 0) !== interiorGroupMat) continue;
    for (let k = grp.start; k < grp.start + grp.count; k += 3) {
      const a = (idx ? idx[k] : k) * 3, b = (idx ? idx[k + 1] : k + 1) * 3, c = (idx ? idx[k + 2] : k + 2) * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const h = Math.hypot(nx, nz);
      if (h < 1e-12 || Math.abs(ny) > h) continue;
      const ang = Math.atan2(nx, nz);
      const bi = ((Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 72) % 72) + 72) % 72;
      bins[bi] += h * 0.5;
      binX[bi] += nx * 0.5;
      binZ[bi] += nz * 0.5;
      any = true;
    }
  }
  if (!any) return null;
  let best = 0;
  let bestW = -1;
  for (let i = 0; i < 72; i++) {
    const w = bins[(i + 71) % 72] * 0.5 + bins[i] + bins[(i + 1) % 72] * 0.5;
    if (w > bestW) {
      bestW = w;
      best = i;
    }
  }
  let x = 0, z = 0;
  for (let d = -1; d <= 1; d++) {
    const i = (best + d + 72) % 72;
    x += binX[i];
    z += binZ[i];
  }
  const v = new THREE.Vector2(x, z);
  return v.lengthSq() > 0 ? v.normalize() : null;
}

/** Concatenate several [exterior, interior]-grouped geometries into one (groups merged by kind). */
export function mergeGrouped(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vTotal = 0;
  let ext = 0;
  let int = 0;
  for (const g of list) {
    vTotal += g.attributes.position.count;
    for (const gr of g.groups) {
      if ((gr.materialIndex ?? 0) === 1) int += gr.count;
      else ext += gr.count;
    }
    if (!g.groups.length) ext += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vTotal * 3);
  const nrm = new Float32Array(vTotal * 3);
  const index = new Uint32Array(ext + int);
  let vo = 0;
  let eo = 0;
  let io = ext;
  for (const g of list) {
    const p = g.attributes.position.array as Float32Array;
    const nAttr = g.attributes.normal;
    pos.set(p.subarray(0, g.attributes.position.count * 3), vo * 3);
    if (nAttr) nrm.set((nAttr.array as Float32Array).subarray(0, nAttr.count * 3), vo * 3);
    const idx = indexArray(g);
    const groups = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.length : g.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const isInt = (gr.materialIndex ?? 0) === 1;
      for (let k = gr.start; k < gr.start + gr.count; k++) {
        const v = (idx ? idx[k] : k) + vo;
        if (isInt) index[io++] = v;
        else index[eo++] = v;
      }
    }
    vo += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  if (ext) out.addGroup(0, ext, 0);
  if (int) out.addGroup(ext, int, 1);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/* ───────────────────────────── knife brush ───────────────────────────── */

/**
 * Closed, watertight vertical ribbon around an XZ polyline: kerf `2·half` wide, from y0 to y1.
 * Mitred joins; side walls carry smooth horizontal normals (so curved cuts shade smoothly),
 * caps carry flat normals. Every triangle is oriented outward.
 */
export function buildRibbonBrush(
  pts: { x: number; z: number }[],
  y0: number,
  y1: number,
  half: number,
  miterLimit = 2.5,
): THREE.BufferGeometry {
  const n = pts.length;
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  const M: [number, number][] = [];
  const segN = (i: number): [number, number] => {
    const dx = pts[i + 1].x - pts[i].x;
    const dz = pts[i + 1].z - pts[i].z;
    const l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  };
  for (let i = 0; i < n; i++) {
    let mx: number, mz: number, len: number;
    if (i === 0) {
      [mx, mz] = segN(0);
      len = half;
    } else if (i === n - 1) {
      [mx, mz] = segN(n - 2);
      len = half;
    } else {
      const a = segN(i - 1);
      const b = segN(i);
      mx = a[0] + b[0];
      mz = a[1] + b[1];
      const ml = Math.hypot(mx, mz);
      if (ml < 1e-6) {
        mx = b[0];
        mz = b[1];
        len = half;
      } else {
        mx /= ml;
        mz /= ml;
        const cos = mx * b[0] + mz * b[1];
        len = Math.min(half / Math.max(cos, 1e-3), half * miterLimit);
      }
    }
    M.push([mx, mz]);
    L.push([pts[i].x + mx * len, pts[i].z + mz * len]);
    R.push([pts[i].x - mx * len, pts[i].z - mz * len]);
  }

  const P: number[] = [];
  const N: number[] = [];
  const I: number[] = [];
  const v = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    P.push(x, y, z);
    N.push(nx, ny, nz);
    return P.length / 3 - 1;
  };
  // triangle with outward hint (ox, oy, oz) — flips winding when needed
  const tri = (a: number, b: number, c: number, ox: number, oy: number, oz: number) => {
    const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2];
    const ux = P[3 * b] - ax, uy = P[3 * b + 1] - ay, uz = P[3 * b + 2] - az;
    const wx = P[3 * c] - ax, wy = P[3 * c + 1] - ay, wz = P[3 * c + 2] - az;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * ox + ny * oy + nz * oz >= 0) I.push(a, b, c);
    else I.push(a, c, b);
  };

  // left wall (normal +M), right wall (normal −M)
  const lb: number[] = [], lt: number[] = [], rb: number[] = [], rt: number[] = [];
  for (let i = 0; i < n; i++) {
    lb.push(v(L[i][0], y0, L[i][1], M[i][0], 0, M[i][1]));
    lt.push(v(L[i][0], y1, L[i][1], M[i][0], 0, M[i][1]));
  }
  for (let i = 0; i < n; i++) {
    rb.push(v(R[i][0], y0, R[i][1], -M[i][0], 0, -M[i][1]));
    rt.push(v(R[i][0], y1, R[i][1], -M[i][0], 0, -M[i][1]));
  }
  for (let i = 0; i < n - 1; i++) {
    const s = segN(i);
    tri(lb[i], lb[i + 1], lt[i + 1], s[0], 0, s[1]);
    tri(lb[i], lt[i + 1], lt[i], s[0], 0, s[1]);
    tri(rb[i], rb[i + 1], rt[i + 1], -s[0], 0, -s[1]);
    tri(rb[i], rt[i + 1], rt[i], -s[0], 0, -s[1]);
  }
  // top and bottom caps
  const tl: number[] = [], tr: number[] = [], bl: number[] = [], br: number[] = [];
  for (let i = 0; i < n; i++) {
    tl.push(v(L[i][0], y1, L[i][1], 0, 1, 0));
    tr.push(v(R[i][0], y1, R[i][1], 0, 1, 0));
    bl.push(v(L[i][0], y0, L[i][1], 0, -1, 0));
    br.push(v(R[i][0], y0, R[i][1], 0, -1, 0));
  }
  for (let i = 0; i < n - 1; i++) {
    tri(tl[i], tl[i + 1], tr[i + 1], 0, 1, 0);
    tri(tl[i], tr[i + 1], tr[i], 0, 1, 0);
    tri(bl[i], bl[i + 1], br[i + 1], 0, -1, 0);
    tri(bl[i], br[i + 1], br[i], 0, -1, 0);
  }
  // end caps
  const capAt = (i: number, sx: number, sz: number) => {
    const a = v(L[i][0], y0, L[i][1], sx, 0, sz);
    const b = v(L[i][0], y1, L[i][1], sx, 0, sz);
    const c = v(R[i][0], y1, R[i][1], sx, 0, sz);
    const d = v(R[i][0], y0, R[i][1], sx, 0, sz);
    tri(a, b, c, sx, 0, sz);
    tri(a, c, d, sx, 0, sz);
  };
  {
    const dx = pts[1].x - pts[0].x, dz = pts[1].z - pts[0].z;
    const l = Math.hypot(dx, dz) || 1;
    capAt(0, -dx / l, -dz / l);
  }
  {
    const dx = pts[n - 1].x - pts[n - 2].x, dz = pts[n - 1].z - pts[n - 2].z;
    const l = Math.hypot(dx, dz) || 1;
    capAt(n - 1, dx / l, dz / l);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** 2D: does any segment of the polyline (thickened by `pad`) touch the XZ rectangle? */
export function polylineHitsRect(
  pts: { x: number; z: number }[],
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  pad: number,
): boolean {
  minX -= pad;
  minZ -= pad;
  maxX += pad;
  maxZ += pad;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    // Liang–Barsky clip
    let t0 = 0;
    let t1 = 1;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const p = [-dx, dx, -dz, dz];
    const q = [a.x - minX, maxX - a.x, a.z - minZ, maxZ - a.z];
    let ok = true;
    for (let k = 0; k < 4; k++) {
      if (p[k] === 0) {
        if (q[k] < 0) {
          ok = false;
          break;
        }
      } else {
        const r = q[k] / p[k];
        if (p[k] < 0) {
          if (r > t1) {
            ok = false;
            break;
          }
          if (r > t0) t0 = r;
        } else {
          if (r < t0) {
            ok = false;
            break;
          }
          if (r < t1) t1 = r;
        }
      }
    }
    if (ok) return true;
  }
  return false;
}
