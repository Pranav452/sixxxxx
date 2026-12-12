import * as THREE from 'three';

import { mulberry32, range } from '../rng';
import { starShaped } from './sphere';

/**
 * Berry template in its LOCAL frame: base (stem end) at y = 0, tip at y = H, axis +Y.
 * Body = tapered ellipsoid core + drupelet spheres, fused with a soft-max along rays from the centre
 * (star-shaped => closed and never self-intersecting).
 */
export interface BerryTemplate {
  geometry: THREE.BufferGeometry;
  /** drupelet centres + radius in the local frame (for the shader) */
  drupes: THREE.Vector4[];
  H: number;
  R: number;
  centre: THREE.Vector3;
}

export const MAX_DRUPES = 96;

export function buildBerryTemplate(opts: {
  kind: 'raspberry' | 'blackberry';
  freq: number;
  seed: number;
}): BerryTemplate {
  const rng = mulberry32(opts.seed);
  const rasp = opts.kind === 'raspberry';
  const H = rasp ? range(rng, 0.19, 0.21) : range(rng, 0.19, 0.21);
  const R = rasp ? range(rng, 0.088, 0.096) : range(rng, 0.078, 0.084);
  const centre = new THREE.Vector3(0, H * 0.46, 0);
  const taper = rasp ? 0.2 : 0.1;
  // implicit core: (x²+z²)/Rr(y)² + ((y-yc)/hy)² <= 1
  const hy = H * 0.5;
  const yc = H * 0.5;
  const Rr = (y: number) => R * (1 - taper * ((y - yc) / hy));
  const inside = (p: THREE.Vector3) => (p.x * p.x + p.z * p.z) / (Rr(p.y) ** 2) + ((p.y - yc) / hy) ** 2 <= 1;
  const tmp = new THREE.Vector3();
  const coreDist = (d: THREE.Vector3) => {
    let lo = 0;
    let hi = H * 1.2;
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2;
      tmp.copy(centre).addScaledVector(d, m);
      if (inside(tmp)) lo = m;
      else hi = m;
    }
    return lo;
  };

  // drupelets on a Fibonacci spiral (a raspberry's drupelets really are phyllotactic)
  const nD = rasp ? 78 : 92;
  const rd = rasp ? 0.0235 : 0.02;
  const drupes: THREE.Vector4[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < nD * 1.25 && drupes.length < nD; i++) {
    const y = 1 - (i / (nD * 1.25 - 1)) * 2;
    if (y < (rasp ? -0.62 : -0.8)) continue; // open receptacle end at the base
    const rr = Math.sqrt(1 - y * y);
    const th = golden * i + range(rng, -0.08, 0.08);
    const d = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr).normalize();
    const dist = coreDist(d) - rd * 0.42;
    const c = centre.clone().addScaledVector(d, dist);
    const r = rd * range(rng, 0.9, 1.1);
    drupes.push(new THREE.Vector4(c.x, c.y, c.z, r));
  }
  const k = 0.0042;
  const radius = (d: THREE.Vector3) => {
    const core = coreDist(d) - rd * 0.5;
    let sum = Math.exp(core / k - 60);
    let any = false;
    for (const s of drupes) {
      const ox = s.x - centre.x;
      const oy = s.y - centre.y;
      const oz = s.z - centre.z;
      const b = d.x * ox + d.y * oy + d.z * oz;
      if (b <= 0) continue;
      const c2 = ox * ox + oy * oy + oz * oz - s.w * s.w;
      const disc = b * b - c2;
      if (disc <= 0) continue;
      const t = b + Math.sqrt(disc);
      sum += Math.exp(t / k - 60);
      any = true;
    }
    void any;
    return Math.max(core, k * (Math.log(sum) + 60));
  };
  const geometry = starShaped(opts.freq, centre, radius);
  while (drupes.length < MAX_DRUPES) drupes.push(new THREE.Vector4(0, -10, 0, 0.0001));
  return { geometry, drupes, H, R, centre };
}

/**
 * Macaron (local frame: base at y = 0, axis +Y): two domed shells with ruffled "feet" and a filling,
 * as ONE generalised surface of revolution (single closed surface, no internal faces).
 * Returns the layer heights for the shader.
 */
export function buildMacaron(opts: { R: number; seg: number; seed: number }) {
  const { R, seg } = opts;
  const rng = mulberry32(opts.seed);
  const noisePh = Array.from({ length: 6 }, () => rng() * Math.PI * 2);
  const ruffle = (phi: number, y: number) =>
    0.5 + 0.5 * Math.sin(phi * 23 + noisePh[0] + y * 310) * Math.sin(phi * 9 + noisePh[1]) * 0.6 + 0.25 * Math.sin(phi * 41 + noisePh[2] + y * 120);
  const H = R * 0.86;
  const shellH = R * 0.3; // dome height of each shell
  const footH = R * 0.11;
  const fillH = H - 2 * (shellH + footH);
  const yFoot0 = shellH; // lower shell: dome 0..shellH, foot shellH..shellH+footH
  const yFill0 = shellH + footH;
  const yFill1 = yFill0 + fillH;
  const yTopFoot1 = yFill1 + footH;
  // profile points (r, y) from bottom pole to top pole; ruffled where 'foot'
  type P = { r: number; y: number; foot: number };
  const prof: P[] = [];
  const nDome = 9;
  // lower dome (upside down): from pole (0,0) to rim (R, shellH)
  for (let i = 1; i <= nDome; i++) {
    const a = (i / nDome) * (Math.PI / 2);
    prof.push({ r: R * Math.sin(a) * 0.98, y: shellH * (1 - Math.cos(a)) * 0.92, foot: 0 });
  }
  // lower foot: bulges out a little, ruffled
  const nFoot = 7;
  for (let i = 1; i <= nFoot; i++) {
    const t = i / nFoot;
    prof.push({ r: R * (1.0 + 0.035 * Math.sin(Math.PI * t)), y: yFoot0 + footH * t * 0.98, foot: Math.sin(Math.PI * t) });
  }
  // filling: recessed, slightly bulging
  const nFill = 6;
  for (let i = 0; i <= nFill; i++) {
    const t = i / nFill;
    prof.push({ r: R * (0.9 + 0.025 * Math.sin(Math.PI * t)), y: yFill0 + 0.002 + (fillH - 0.004) * t, foot: 0 });
  }
  // upper foot
  for (let i = 0; i < nFoot; i++) {
    const t = i / nFoot;
    prof.push({ r: R * (1.0 + 0.035 * Math.sin(Math.PI * t)), y: yFill1 + 0.002 + footH * t, foot: Math.sin(Math.PI * t) });
  }
  // upper dome: rim (R, yTopFoot1) to top pole
  for (let i = 0; i < nDome; i++) {
    const a = (i / nDome) * (Math.PI / 2);
    prof.push({ r: R * Math.cos(a) * 0.99, y: yTopFoot1 + shellH * Math.sin(a), foot: 0 });
  }
  const rings: Float32Array[] = prof.map((p) => {
    const ring = new Float32Array(seg * 3);
    for (let j = 0; j < seg; j++) {
      const phi = (j / seg) * Math.PI * 2;
      const r = p.r * (1 + p.foot * 0.045 * (ruffle(phi, p.y) - 0.5));
      ring[j * 3] = r * Math.cos(phi);
      ring[j * 3 + 1] = p.y;
      ring[j * 3 + 2] = r * Math.sin(phi);
    }
    return ring;
  });
  return {
    rings,
    seg,
    bottomPole: new THREE.Vector3(0, 0, 0),
    topPole: new THREE.Vector3(0, H, 0),
    layers: new THREE.Vector4(yFill0, yFill1, H, R),
  };
}
