import * as THREE from 'three';

import { makeNoise3, mulberry32, range } from '../rng';
import { buildStrips, type Strip } from './strips';

/**
 * Closed slab from a star-shaped 2D outline (around the origin, in local XY), thickness along Z.
 * Caps are polar fans (rings toward the centre), sides are crisp. Optional bend/crumple of the whole slab.
 */
export function buildSlab(opts: {
  outline: [number, number][];
  thickness: number;
  capRings?: number;
  bend?: (x: number, y: number) => number;
  edgeRound?: number;
}): THREE.BufferGeometry {
  const { outline, thickness } = opts;
  const n = outline.length;
  const capRings = opts.capRings ?? 3;
  const bend = opts.bend ?? (() => 0);
  const h = thickness / 2;
  const er = opts.edgeRound ?? 0;
  const ringAt = (scale: number, z: number) => {
    const ring = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) {
      const x = outline[j][0] * scale;
      const y = outline[j][1] * scale;
      ring[j * 3] = x;
      ring[j * 3 + 1] = y;
      ring[j * 3 + 2] = z + bend(x, y);
    }
    return ring;
  };
  // front cap: centre -> outer edge at z = +h ; side: +h -> -h ; back cap: outer -> centre at z = -h
  const inset = er > 0 ? 1 - er : 1;
  const front: Strip = { startPole: new THREE.Vector3(0, 0, h + bend(0, 0)), rings: [] };
  for (let i = 1; i <= capRings; i++) front.rings.push(ringAt((i / capRings) * inset, h));
  const side: Strip = { rings: [front.rings[front.rings.length - 1].slice()] };
  if (er > 0) {
    side.rings.push(ringAt(1, h * 0.35));
    side.rings.push(ringAt(1, -h * 0.35));
  }
  side.rings.push(ringAt(inset, -h));
  const back: Strip = { rings: [side.rings[side.rings.length - 1].slice()], endPole: new THREE.Vector3(0, 0, -h + bend(0, 0)) };
  for (let i = capRings - 1; i >= 1; i--) back.rings.push(ringAt((i / capRings) * inset, -h));
  return buildStrips([front, side, back], n);
}

/** jagged shard outline (pointing up), star-shaped around the origin */
export function shardOutline(seed: number, w: number, hgt: number, nPts = 26): [number, number][] {
  const rng = mulberry32(seed);
  const pts: [number, number][] = [];
  // a tall irregular "sail": base corners at bottom, a leaning tip at the top
  const tipX = range(rng, -0.25, 0.3) * w;
  const corners: [number, number][] = [
    [-w * range(rng, 0.45, 0.55), -hgt * 0.3],
    [w * range(rng, 0.45, 0.6), -hgt * 0.32],
    [w * range(rng, 0.3, 0.45), hgt * range(rng, 0.15, 0.3)],
    [tipX, hgt * 0.7],
    [-w * range(rng, 0.3, 0.45), hgt * range(rng, 0.1, 0.35)],
  ];
  // sample the polygon by angle around the origin to keep it star-shaped, with small jaggedness
  const rayHit = (a: number) => {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let best = Infinity;
    for (let i = 0; i < corners.length; i++) {
      const [x1, y1] = corners[i];
      const [x2, y2] = corners[(i + 1) % corners.length];
      const ex = x2 - x1;
      const ey = y2 - y1;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = (x1 * ey - y1 * ex) / den;
      const u = (x1 * dy - y1 * dx) / den;
      if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t);
    }
    return best === Infinity ? 0.01 : best;
  };
  for (let i = 0; i < nPts; i++) {
    const a = (i / nPts) * Math.PI * 2 - Math.PI / 2;
    const r = rayHit(a) * (1 + range(rng, -0.035, 0.035));
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

export function circleOutline(r: number, n: number, wobble = 0, seed = 1): [number, number][] {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + (wobble ? range(rng, -wobble, wobble) : 0));
    return [Math.cos(a) * rr, Math.sin(a) * rr] as [number, number];
  });
}

/** crumpled gold-leaf flake (local XY plane, thin along Z) */
export function buildGoldLeaf(seed: number, size: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const noise = makeNoise3(seed + 99);
  const n = 14;
  const outline: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = size * range(rng, 0.45, 1.0) * (i % 2 ? 0.8 : 1);
    outline.push([Math.cos(a) * r, Math.sin(a) * r * range(rng, 0.6, 1)]);
  }
  return buildSlab({
    outline,
    thickness: 0.0024,
    capRings: 3,
    bend: (x, y) => size * 0.28 * noise(x / size * 2.3, y / size * 2.3, 0.5) + 0.12 * size * noise(x / size * 6, y / size * 6, 3.1),
  });
}
