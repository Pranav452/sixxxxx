import * as THREE from 'three';

import { DIM } from '../config';
import { type DripField, dripDensity, dripThickness } from '../ganache';
import { makeNoise3 } from '../rng';
import { buildStrips, type Strip } from './strips';

interface ProfilePoint {
  r: number;
  y: number;
  nr: number;
  ny: number;
  kind: 'bottom' | 'side' | 'fillet' | 'top';
}

export interface TierGeometryOptions {
  R: number;
  y0: number;
  y1: number;
  fillet: number;
  seg: number;
  /** vertical spacing in the drip zone (top tier) */
  dripStep: number;
  drips?: DripField;
  seed: number;
}

/** Closed, watertight surface of revolution: flat bottom, straight side, filleted top edge, flat top.
 * With `drips`, a ganache coat (pool on top + analytic drips) is displaced along the profile normal. */
export function buildTierGeometry(o: TierGeometryOptions): THREE.BufferGeometry {
  const { R, y0, y1, fillet: f, seg } = o;
  const yS = y1 - f; // top of the straight side wall
  const noise = makeNoise3(o.seed);

  // ── profile ───────────────────────────────────────────────────────────
  const bottom: ProfilePoint[] = [];
  const nBottom = 6;
  for (let k = 1; k <= nBottom; k++) bottom.push({ r: (R * k) / nBottom, y: y0, nr: 0, ny: -1, kind: 'bottom' });

  const main: ProfilePoint[] = [];
  // side: dense in the drip zone
  const sideYs: number[] = [];
  if (o.drips) {
    const dripZone = 0.47;
    const yDrip = yS - dripZone;
    const nLow = Math.max(3, Math.ceil((yDrip - y0) / 0.06));
    for (let k = 0; k < nLow; k++) sideYs.push(y0 + ((yDrip - y0) * k) / nLow);
    const nHigh = Math.ceil(dripZone / o.dripStep);
    for (let k = 0; k < nHigh; k++) sideYs.push(yDrip + (dripZone * k) / nHigh);
  } else {
    const n = 14;
    for (let k = 0; k < n; k++) sideYs.push(y0 + ((yS - y0) * k) / n);
  }
  for (const y of sideYs) main.push({ r: R, y, nr: 1, ny: 0, kind: 'side' });
  const nFillet = o.drips ? 12 : 9;
  for (let k = 0; k <= nFillet; k++) {
    const a = (k / nFillet) * (Math.PI / 2);
    main.push({ r: R - f + f * Math.cos(a), y: yS + f * Math.sin(a), nr: Math.cos(a), ny: Math.sin(a), kind: 'fillet' });
  }
  const nTop = o.drips ? 16 : 12;
  for (let k = 1; k < nTop; k++) {
    const t = k / nTop;
    // denser near the rim
    const r = (R - f) * (1 - Math.pow(t, 1.35));
    main.push({ r, y: y1, nr: 0, ny: 1, kind: 'top' });
  }

  // ── angular samples (adaptive around drips) ─────────────────────────
  const thetas = new Float64Array(seg);
  if (o.drips) {
    const fine = 8192;
    const cdf = new Float64Array(fine + 1);
    for (let i = 0; i < fine; i++) cdf[i + 1] = cdf[i] + dripDensity(o.drips, ((i + 0.5) / fine) * Math.PI * 2);
    const total = cdf[fine];
    let i = 0;
    for (let j = 0; j < seg; j++) {
      const target = (j / seg) * total;
      while (i < fine && cdf[i + 1] < target) i++;
      const frac = (target - cdf[i]) / Math.max(1e-9, cdf[i + 1] - cdf[i]);
      thetas[j] = ((i + frac) / fine) * Math.PI * 2;
    }
  } else {
    for (let j = 0; j < seg; j++) thetas[j] = (j / seg) * Math.PI * 2;
  }

  // ── displacement ─────────────────────────────────────────────────────
  // subtle low-frequency wobble so the coat isn't a perfect CG cylinder
  const wobble = (th: number, y: number) =>
    0.0012 * noise(Math.cos(th) * 1.6 + 3.1, Math.sin(th) * 1.6, y * 3.2) + 0.0006 * noise(Math.cos(th) * 5 + 9, Math.sin(th) * 5, y * 9);

  const g = DIM.ganache;
  const thickness = (th: number, p: ProfilePoint) => {
    if (!o.drips) return 0;
    if (p.kind === 'top') return g.pool + 0.0014 * noise(p.r * Math.cos(th) * 3.2, p.r * Math.sin(th) * 3.2, 7.7);
    if (p.kind === 'fillet') {
      // blend pool thickness into the side band thickness
      const ripple = 0.0014 * noise(p.r * Math.cos(th) * 3.2, p.r * Math.sin(th) * 3.2, 7.7);
      return g.pool + ripple * p.ny;
    }
    if (p.kind === 'side') return dripThickness(o.drips, th, yS - p.y);
    return 0;
  };

  const ringOf = (p: ProfilePoint): Float32Array => {
    const ring = new Float32Array(seg * 3);
    for (let j = 0; j < seg; j++) {
      const th = thetas[j];
      const c = Math.cos(th);
      const s = Math.sin(th);
      const t = thickness(th, p);
      // wobble only on the cream coat's side & bottom rim (bottom ring scaled so the shared corner matches)
      let w = 0;
      if (p.kind === 'side') w = wobble(th, p.y);
      else if (p.kind === 'bottom') w = (p.r / R) * wobble(th, y0);
      else if (p.kind === 'fillet') w = wobble(th, p.y) * p.nr;
      const r = p.r + p.nr * t + w;
      ring[j * 3] = r * c;
      ring[j * 3 + 1] = p.y + p.ny * t;
      ring[j * 3 + 2] = r * s;
    }
    return ring;
  };

  const bottomPole = new THREE.Vector3(0, y0, 0);
  const topT = o.drips ? g.pool + 0.0014 * noise(0, 0, 7.7) : 0;
  const topPole = new THREE.Vector3(0, y1 + topT, 0);

  // the bottom edge ring is duplicated (bottom strip end / main strip start) for a crisp corner:
  // identical floats, so it welds by position.
  const strips: Strip[] = [
    { startPole: bottomPole, rings: bottom.map(ringOf) },
    { rings: main.map(ringOf), endPole: topPole },
  ];
  // the main strip's first ring must equal the bottom strip's last ring exactly
  strips[1].rings.unshift(strips[0].rings[strips[0].rings.length - 1].slice());
  // and its "side" attributes start at y0, so drop the duplicate original first side ring
  strips[1].rings.splice(1, 1);

  return buildStrips(strips, seg);
}
