import * as THREE from 'three';

/**
 * Indexed geodesic unit sphere (icosahedron, each face subdivided into freq² triangles).
 * Shared vertices => closed & watertight. Returns unit directions + triangle indices.
 */
export function geodesic(freq: number): { dirs: Float32Array; index: Uint32Array } {
  const t = (1 + Math.sqrt(5)) / 2;
  const base = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const keyMap = new Map<string, number>();
  const dirs: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  const vid = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, i: number, j: number) => {
    // point with barycentric (i, j) on face (a, b, c): a + (b-a) i/f + (c-a) j/f
    v.copy(a)
      .addScaledVector(b.clone().sub(a), i / freq)
      .addScaledVector(c.clone().sub(a), j / freq)
      .normalize();
    const key = `${Math.round(v.x * 1e6)},${Math.round(v.y * 1e6)},${Math.round(v.z * 1e6)}`;
    let id = keyMap.get(key);
    if (id === undefined) {
      id = dirs.length / 3;
      dirs.push(v.x, v.y, v.z);
      keyMap.set(key, id);
    }
    return id;
  };
  for (const [ia, ib, ic] of faces) {
    const a = base[ia];
    const b = base[ib];
    const c = base[ic];
    for (let i = 0; i < freq; i++) {
      for (let j = 0; j < freq - i; j++) {
        const p0 = vid(a, b, c, i, j);
        const p1 = vid(a, b, c, i + 1, j);
        const p2 = vid(a, b, c, i, j + 1);
        index.push(p0, p1, p2);
        if (i + j < freq - 1) {
          const p3 = vid(a, b, c, i + 1, j + 1);
          index.push(p1, p3, p2);
        }
      }
    }
  }
  return { dirs: new Float32Array(dirs), index: new Uint32Array(index) };
}

/** star-shaped closed surface: vertex = centre + dir * radius(dir) */
export function starShaped(freq: number, centre: THREE.Vector3, radius: (d: THREE.Vector3) => number): THREE.BufferGeometry {
  const { dirs, index } = geodesic(freq);
  const n = dirs.length / 3;
  const pos = new Float32Array(n * 3);
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    d.set(dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]);
    const r = radius(d);
    pos[i * 3] = centre.x + d.x * r;
    pos[i * 3 + 1] = centre.y + d.y * r;
    pos[i * 3 + 2] = centre.z + d.z * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? index : new Uint16Array(index), 1));
  // icosahedron faces above are wound outward? make sure.
  let vol = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3;
    const b = index[i + 1] * 3;
    const c = index[i + 2] * 3;
    vol +=
      pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) -
      pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) +
      pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  if (vol < 0) {
    const arr = g.index!.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
  }
  g.computeVertexNormals();
  return g;
}
