import * as THREE from 'three';

import { buildStrips, type Strip } from './strips';

/** piped star-tip cross-section radius: rounded ridges, narrow V grooves */
function starRadius(alpha: number, points: number, depth: number) {
  const g = Math.pow(0.5 - 0.5 * Math.cos(points * alpha), 2.2);
  return 1 - depth * (1 - g);
}

export interface RopeOptions {
  /** radius of the circular path */
  R: number;
  /** y of the tube centre */
  y: number;
  /** tube radius */
  rt: number;
  seg: number;
  ring: number;
  /** number of shell swells around the circle */
  shells: number;
  points?: number;
}

/**
 * Twisted rope / shell border: a star cross-section swept and twisted around a circle.
 * Torus topology (closed, no caps). Twist and shell counts are integers so the seam closes exactly.
 */
export function buildRope(o: RopeOptions): THREE.BufferGeometry {
  const points = o.points ?? 7;
  const rings: Float32Array[] = [];
  const twistTurns = o.shells; // the star rotates one point per shell: rope look
  for (let i = 0; i < o.seg; i++) {
    const phi = (i / o.seg) * Math.PI * 2;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const u = (i / o.seg) * o.shells;
    const f = u - Math.floor(u);
    // teardrop shell swell: fat head, thin tail
    const swell = 0.72 + 0.28 * Math.pow(Math.sin(Math.PI * Math.pow(f, 0.7)), 0.8);
    const twist = (phi * twistTurns * (2 * Math.PI)) / points / (2 * Math.PI);
    const ring = new Float32Array(o.ring * 3);
    for (let j = 0; j < o.ring; j++) {
      const a = (j / o.ring) * Math.PI * 2;
      const rr = o.rt * swell * starRadius(a + twist * 1.0 + f * 0.9, points, 0.2);
      // sit on the board: flatten the underside slightly
      const ca = Math.cos(a);
      let sa = Math.sin(a);
      if (sa < 0) sa *= 0.86;
      const radial = o.R + rr * ca;
      ring[j * 3] = radial * c;
      ring[j * 3 + 1] = o.y + rr * sa;
      ring[j * 3 + 2] = radial * s;
    }
    rings.push(ring);
  }
  // rings go around the path; ring vertices go around the tube
  const strip: Strip = { rings, closedLoop: true };
  return buildStrips([strip], o.ring);
}

export interface RosetteOptions {
  /** outer radius (dm) */
  Ro: number;
  seg: number;
  rings: number;
  seed: number;
  /** star points of the tip */
  points?: number;
}

/**
 * Piped open-star rosette (≈2.5 turns): a spiral of star-tube merged into a swirl, closed by a flat base.
 * Built as a generalised surface of revolution (profile varies with angle) so it can't self-intersect:
 * heightfield envelope of the spiral turns inside, explicit outer ring arc outside, flat bottom.
 * Local frame: base at y = 0, axis +Y.
 */
export function buildRosette(o: RosetteOptions): THREE.BufferGeometry {
  const points = o.points ?? 8;
  const rt = 0.31; // normalised tube radius (Ro = 1)
  const rcOut = 1 - rt;
  const T = 2.5; // turns
  const tSpiralEnd = Math.PI * 2 * 1.5;
  const tEnd = Math.PI * 2 * T;
  const lift = 0.62 * rt;
  const vs = 1.38; // piped cream stands taller than a round tube
  const twist = 0.32;
  const depth = 0.2;
  const phase0 = o.seed * 1.7;

  const rc = (t: number) => (t < tSpiralEnd ? rcOut * Math.pow(t / tSpiralEnd, 0.92) : rcOut);
  const yc = (t: number) => rt * 0.84 * vs + lift * Math.pow(1 - t / tEnd, 1.2);
  const sc = (t: number) => {
    let s = 1;
    if (t < 1.2) s *= 0.78 + 0.22 * (t / 1.2);
    if (t > tEnd - 0.6) s *= 1 - 0.32 * ((t - (tEnd - 0.6)) / 0.6);
    return s;
  };
  const rho = (t: number, beta: number) => rt * sc(t) * starRadius(beta + twist * t + phase0, points, depth);

  // upper envelope of all spiral turns at (r, phi)
  const envelope = (r: number, phi: number) => {
    let best = -1;
    for (let k = 0; k < 3; k++) {
      const t = phi + Math.PI * 2 * k;
      if (t > tEnd) break;
      const dr = r - rc(t);
      const r0 = rt * sc(t);
      if (Math.abs(dr) >= r0) continue;
      let beta = Math.acos(dr / r0);
      const r1 = rho(t, beta);
      if (Math.abs(dr) >= r1) continue;
      beta = Math.acos(dr / r1);
      const h = yc(t) + rho(t, beta) * Math.sin(beta) * vs;
      // smooth max so neighbouring turns fuse like real piped cream
      if (best < 0) best = h;
      else {
        const kk = 0.05;
        const hh = Math.max(0, kk - Math.abs(best - h)) / kk;
        best = Math.max(best, h) + hh * hh * kk * 0.25;
      }
    }
    return Math.max(best, 0.02);
  };

  const seg = o.seg;
  const phis = Array.from({ length: seg }, (_, j) => (j / seg) * Math.PI * 2);
  const ringT = (phi: number) => {
    // the outer ring (constant radius) covers t in [tSpiralEnd, tEnd)
    let t = phi + Math.PI * 2;
    while (t < tSpiralEnd) t += Math.PI * 2;
    return t;
  };

  const rings: Float32Array[] = [];
  const nA = o.rings;
  // A: heightfield from near the centre to the ring's crest (r = rcOut)
  for (let i = 1; i <= nA; i++) {
    const sigma = Math.sin(((i / nA) * Math.PI) / 2) ** 0.9;
    const r = rcOut * sigma;
    const ring = new Float32Array(seg * 3);
    for (let j = 0; j < seg; j++) {
      const phi = phis[j];
      const h = i === nA ? yc(ringT(phi)) + rho(ringT(phi), Math.PI / 2) * vs : envelope(r, phi);
      ring[j * 3] = r * Math.cos(phi);
      ring[j * 3 + 1] = h;
      ring[j * 3 + 2] = r * Math.sin(phi);
    }
    rings.push(ring);
  }
  // A2 + B: the outer ring's outside arc from the crest (beta = 90°) down to the base
  const nArc = Math.max(8, Math.round(o.rings * 0.55));
  const ringArc = (phi: number, beta: number): [number, number] => {
    const t = ringT(phi);
    const rr = rho(t, beta);
    return [rcOut + rr * Math.cos(beta), yc(t) + rr * Math.sin(beta) * vs];
  };
  const betaEnd = (phi: number) => {
    const t = ringT(phi);
    return -Math.asin(Math.min(0.98, yc(t) / (rho(t, -Math.PI / 4) * vs)));
  };
  for (let i = 1; i <= nArc; i++) {
    const ring = new Float32Array(seg * 3);
    for (let j = 0; j < seg; j++) {
      const phi = phis[j];
      const b1 = betaEnd(phi);
      const beta = Math.PI / 2 + ((b1 - Math.PI / 2) * i) / nArc;
      let [r, y] = ringArc(phi, beta);
      if (i === nArc) y = 0;
      ring[j * 3] = r * Math.cos(phi);
      ring[j * 3 + 1] = y;
      ring[j * 3 + 2] = r * Math.sin(phi);
    }
    rings.push(ring);
  }
  // centre pole: highest point of the first ring area
  let poleH = 0;
  for (let j = 0; j < seg; j++) poleH = Math.max(poleH, envelope(0.0001, phis[j]));
  const lastRing = rings[rings.length - 1];
  const top: Strip = { startPole: new THREE.Vector3(0, poleH * 0.985, 0), rings };
  // flat bottom (separate strip, crisp crease), from the outer edge to the centre
  const nBottom = 4;
  const bottomRings: Float32Array[] = [lastRing.slice()];
  for (let i = 1; i < nBottom; i++) {
    const k = 1 - i / nBottom;
    const ring = new Float32Array(seg * 3);
    for (let j = 0; j < seg; j++) {
      ring[j * 3] = lastRing[j * 3] * k;
      ring[j * 3 + 1] = 0;
      ring[j * 3 + 2] = lastRing[j * 3 + 2] * k;
    }
    bottomRings.push(ring);
  }
  const bottom: Strip = { rings: bottomRings, endPole: new THREE.Vector3(0, 0, 0) };
  const geo = buildStrips([top, bottom], seg);
  geo.scale(o.Ro, o.Ro, o.Ro);
  geo.computeVertexNormals();
  return geo;
}
