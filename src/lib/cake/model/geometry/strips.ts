import * as THREE from 'three';

/**
 * A "strip" is a sequence of rings (each `seg` vertices, closed around the axis/loop),
 * optionally capped by a single pole vertex at either end. Strips that touch must
 * share identical boundary ring positions (they weld by position: watertight for CSG,
 * while keeping separate normals for crisp creases).
 */
export interface Strip {
  startPole?: THREE.Vector3;
  rings: Float32Array[];
  endPole?: THREE.Vector3;
  /** wrap the ring sequence (torus-like surfaces): last ring connects to the first */
  closedLoop?: boolean;
}

export function buildStrips(strips: Strip[], seg: number): THREE.BufferGeometry {
  let vCount = 0;
  let tCount = 0;
  for (const s of strips) {
    vCount += s.rings.length * seg + (s.startPole ? 1 : 0) + (s.endPole ? 1 : 0);
    const quads = s.closedLoop ? s.rings.length : s.rings.length - 1;
    tCount += quads * seg * 2 + (s.startPole ? seg : 0) + (s.endPole ? seg : 0);
  }
  const pos = new Float32Array(vCount * 3);
  const idx = vCount > 65535 ? new Uint32Array(tCount * 3) : new Uint16Array(tCount * 3);
  let v = 0;
  let t = 0;
  for (const s of strips) {
    let startPole = -1;
    if (s.startPole) {
      pos.set([s.startPole.x, s.startPole.y, s.startPole.z], v * 3);
      startPole = v++;
    }
    const ringStart: number[] = [];
    for (const ring of s.rings) {
      pos.set(ring, v * 3);
      ringStart.push(v);
      v += seg;
    }
    let endPole = -1;
    if (s.endPole) {
      pos.set([s.endPole.x, s.endPole.y, s.endPole.z], v * 3);
      endPole = v++;
    }
    if (startPole >= 0) {
      const r1 = ringStart[0];
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        idx[t++] = startPole;
        idx[t++] = r1 + j;
        idx[t++] = r1 + j1;
      }
    }
    const n = s.rings.length;
    const quads = s.closedLoop ? n : n - 1;
    for (let k = 0; k < quads; k++) {
      const ra = ringStart[k];
      const rb = ringStart[(k + 1) % n];
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        const a = ra + j;
        const b = ra + j1;
        const c = rb + j1;
        const d = rb + j;
        idx[t++] = a;
        idx[t++] = d;
        idx[t++] = c;
        idx[t++] = a;
        idx[t++] = c;
        idx[t++] = b;
      }
    }
    if (endPole >= 0) {
      const rk = ringStart[n - 1];
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        idx[t++] = rk + j;
        idx[t++] = endPole;
        idx[t++] = rk + j1;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  orientOutward(geo);
  geo.computeVertexNormals();
  return geo;
}

/** signed volume of a closed indexed mesh (positive = outward-facing triangles) */
export function signedVolume(geo: THREE.BufferGeometry) {
  const p = geo.attributes.position.array as ArrayLike<number>;
  const index = geo.index;
  let vol = 0;
  const n = index ? index.count : p.length / 3;
  for (let i = 0; i < n; i += 3) {
    const a = (index ? index.getX(i) : i) * 3;
    const b = (index ? index.getX(i + 1) : i + 1) * 3;
    const c = (index ? index.getX(i + 2) : i + 2) * 3;
    vol +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
      p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return vol / 6;
}

export function orientOutward(geo: THREE.BufferGeometry) {
  if (signedVolume(geo) >= 0) return;
  const index = geo.index;
  if (!index) return;
  const arr = index.array as Uint16Array | Uint32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const tmp = arr[i + 1];
    arr[i + 1] = arr[i + 2];
    arr[i + 2] = tmp;
  }
  index.needsUpdate = true;
}
