import * as THREE from 'three';
import { Brush } from 'three-bvh-csg';
import { MeshBVH } from 'three-mesh-bvh';

import { FastHalfEdgeMap, triCountOf } from './geom';

/** Extra caches three-bvh-csg hangs off a geometry. */
export type CsgGeometry = THREE.BufferGeometry & {
  boundsTree?: MeshBVH;
  halfEdges?: FastHalfEdgeMap;
  groupIndices?: Uint16Array;
};

/** Build only the BVH (enough for raycasts / closest point / intersection tests). */
export function ensureBVH(g: THREE.BufferGeometry): MeshBVH {
  const cg = g as CsgGeometry;
  if (!cg.boundsTree) cg.boundsTree = new MeshBVH(g, { targetLeafSize: 3, indirect: true, verbose: false });
  return cg.boundsTree;
}

export function isPrepared(g: THREE.BufferGeometry): boolean {
  const cg = g as CsgGeometry;
  return !!(cg.boundsTree && cg.halfEdges && cg.groupIndices);
}

/** Everything the evaluator needs: BVH (indirect, like three-bvh-csg), half-edges, group indices. */
export function prepareCsgGeometry(g: THREE.BufferGeometry): void {
  const cg = g as CsgGeometry;
  ensureBVH(g);
  if (!cg.halfEdges) {
    const h = new FastHalfEdgeMap();
    h.updateFrom(g);
    cg.halfEdges = h;
  }
  if (!cg.groupIndices) {
    const triCount = triCountOf(g);
    const arr = new Uint16Array(triCount);
    const groups = g.groups;
    for (let i = 0; i < groups.length; i++) {
      const { start, count } = groups[i];
      for (let t = start / 3, e = (start + count) / 3; t < e; t++) arr[t] = i;
    }
    cg.groupIndices = arr;
  }
}

/**
 * A Brush whose preparation is cached on the geometry itself (geometries are immutable once a
 * fragment exists), skips SharedArrayBuffer conversion and uses the fast half-edge map.
 */
export class CakeBrush extends Brush {
  prepareGeometry(): void {
    prepareCsgGeometry(this.geometry);
  }

  disposeCacheData(): void {
    const cg = this.geometry as CsgGeometry;
    cg.boundsTree = undefined;
    cg.halfEdges = undefined;
    cg.groupIndices = undefined;
  }
}
