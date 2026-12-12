import type * as THREE from 'three';

export interface MeshCheck {
  name: string;
  triangles: number;
  weldedVertices: number;
  boundaryEdges: number;
  nonManifoldEdges: number;
  flippedEdges: number;
  attributes: string[];
  ok: boolean;
}

/**
 * Watertightness check, equivalent to mergeVertices(position only) + edge census:
 * every undirected edge must be shared by exactly 2 triangles, traversed in opposite directions.
 */
export function checkClosed(name: string, geo: THREE.BufferGeometry): MeshCheck {
  const pos = geo.attributes.position;
  const index = geo.index;
  const remap = new Int32Array(pos.count);
  const keyToId = new Map<string, number>();
  const q = 1e5;
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * q)},${Math.round(pos.getY(i) * q)},${Math.round(pos.getZ(i) * q)}`;
    let id = keyToId.get(key);
    if (id === undefined) {
      id = keyToId.size;
      keyToId.set(key, id);
    }
    remap[i] = id;
  }
  const n = keyToId.size;
  const undirected = new Map<number, number>();
  const directed = new Map<number, number>();
  const triCount = (index ? index.count : pos.count) / 3;
  let degenerate = 0;
  for (let t = 0; t < triCount; t++) {
    const ids = [0, 1, 2].map((k) => remap[index ? index.getX(t * 3 + k) : t * 3 + k]);
    if (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]) {
      degenerate++;
      continue;
    }
    for (let e = 0; e < 3; e++) {
      const a = ids[e];
      const b = ids[(e + 1) % 3];
      const ku = a < b ? a * n + b : b * n + a;
      undirected.set(ku, (undirected.get(ku) ?? 0) + 1);
      const kd = a * n + b;
      directed.set(kd, (directed.get(kd) ?? 0) + 1);
    }
  }
  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  undirected.forEach((c) => {
    if (c === 1) boundaryEdges++;
    else if (c > 2) nonManifoldEdges++;
  });
  let flippedEdges = 0;
  directed.forEach((c) => {
    if (c > 1) flippedEdges++;
  });
  const attributes = Object.keys(geo.attributes);
  const ok =
    boundaryEdges === 0 &&
    nonManifoldEdges === 0 &&
    flippedEdges === 0 &&
    attributes.length === 2 &&
    attributes.includes('position') &&
    attributes.includes('normal');
  void degenerate;
  return { name, triangles: triCount, weldedVertices: n, boundaryEdges, nonManifoldEdges, flippedEdges, attributes, ok };
}
