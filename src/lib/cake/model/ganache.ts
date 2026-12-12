import * as THREE from 'three';

import { DIM } from './config';
import { clamp, lerp, mulberry32, range, smin, smoothstep } from './rng';

/**
 * Ganache drip field on the side of a tier, as an analytic 2D SDF in (theta, v),
 * v = depth below the top of the side wall (where the top fillet starts).
 * The SAME parameters drive (a) geometry displacement (TS, here) and (b) the shading mask/normal (GLSL,
 * uniforms below), so geometry and shading always agree.
 */
export const MAX_DRIPS = 40;

export interface DripField {
  R: number;
  count: number;
  /** theta, L (bulb centre depth), wn (neck half-width), wt (top half-width) */
  drips: THREE.Vector4[];
  bulb: number[];
  bandBase: number;
  bandA: THREE.Vector4;
  bandP: THREE.Vector4;
}

const TAU = Math.PI * 2;

export function makeDripField(R: number, count: number, seed: number, scale = 1): DripField {
  const rng = mulberry32(seed);
  const cell = TAU / count;
  const drips: THREE.Vector4[] = [];
  const bulb: number[] = [];
  // pleasing irregular rhythm: lengths from a shuffled set of short / medium / long
  for (let i = 0; i < count; i++) {
    const theta = (i + 0.5 + range(rng, -0.28, 0.28)) * cell;
    const kind = rng();
    let L: number;
    if (kind < 0.3) L = range(rng, 0.075, 0.13);
    else if (kind < 0.72) L = range(rng, 0.14, 0.26);
    else L = range(rng, 0.27, 0.4);
    // neighbours rarely share the same length
    if (i > 0 && Math.abs(L - drips[i - 1].y) < 0.03) L += L > 0.2 ? -0.05 : 0.06;
    const wn = range(rng, 0.019, 0.027) * scale;
    const wt = range(rng, 0.034, 0.048) * scale;
    const b = Math.max(wn * 1.25, range(rng, 0.026, 0.034) * scale);
    drips.push(new THREE.Vector4(theta, L * scale, wn, wt));
    bulb.push(b);
  }
  while (drips.length < MAX_DRIPS) {
    drips.push(new THREE.Vector4(0, 0.1, 0.01, 0.01));
    bulb.push(0.01);
  }
  return {
    R,
    count,
    drips,
    bulb,
    bandBase: 0.058 * scale,
    bandA: new THREE.Vector4(range(rng, 0.004, 0.008), range(rng, 0.004, 0.008), range(rng, 0.003, 0.006), range(rng, 0.002, 0.004)).multiplyScalar(scale),
    bandP: new THREE.Vector4(rng() * TAU, rng() * TAU, rng() * TAU, rng() * TAU),
  };
}

function wrapAngle(a: number) {
  return a - TAU * Math.floor((a + Math.PI) / TAU);
}

function unevenCapsule(px: number, py: number, r1: number, r2: number, h: number) {
  px = Math.abs(px);
  const b = (r1 - r2) / h;
  const a = Math.sqrt(Math.max(0, 1 - b * b));
  const k = -b * px + a * py;
  if (k < 0) return Math.hypot(px, py) - r1;
  if (k > a * h) return Math.hypot(px, py - h) - r2;
  return a * px + b * py - r1;
}

export function bandDepth(f: DripField, th: number) {
  const { bandBase, bandA: A, bandP: P } = f;
  return (
    bandBase + A.x * Math.sin(th + P.x) + A.y * Math.sin(2 * th + P.y) + A.z * Math.sin(3 * th + P.z) + A.w * Math.sin(5 * th + P.w)
  );
}

/** signed distance (<0 = covered by ganache) and bulb weight at (theta, v) */
export function dripSDF(f: DripField, theta: number, v: number): { sd: number; bulb: number } {
  let sd = v - bandDepth(f, theta);
  let bulb = 0;
  const th = ((theta % TAU) + TAU) % TAU;
  const cell = TAU / f.count;
  const ci = Math.floor(th / cell);
  for (let k = -1; k <= 1; k++) {
    const i = (((ci + k) % f.count) + f.count) % f.count;
    const d = f.drips[i];
    const du = wrapAngle(th - d.x) * f.R;
    const dn = unevenCapsule(du, d.y - v, d.z, d.w, d.y);
    const bd = Math.hypot(du, v - d.y);
    const bl = bd - f.bulb[i];
    const di = smin(dn, bl, 0.012);
    sd = smin(sd, di, 0.014);
    bulb = Math.max(bulb, 1 - smoothstep(0, f.bulb[i] * 1.35, bd));
  }
  return { sd, bulb };
}

/** ganache thickness on the side wall (0 where uncovered) */
export function dripThickness(f: DripField, theta: number, v: number) {
  const { sd, bulb } = dripSDF(f, theta, v);
  if (sd >= 0) return 0;
  const g = DIM.ganache;
  const T = lerp(g.side, g.sideLow, smoothstep(0, 0.14, v)) + g.bulb * bulb;
  const x = clamp(-sd / g.edge, 0, 1);
  return T * (1 - (1 - x) * (1 - x));
}

/** angular sample density for adaptive tier meshing: denser across drips */
export function dripDensity(f: DripField, theta: number) {
  let d = 1;
  for (let i = 0; i < f.count; i++) {
    const dr = f.drips[i];
    const du = Math.abs(wrapAngle(theta - dr.x)) * f.R;
    const w = dr.w * 1.6 + 0.01;
    if (du < w) d += 2.2 * (1 - smoothstep(w * 0.6, w, du));
  }
  return d;
}

export function dripUniforms(f: DripField) {
  return {
    uDrip: { value: f.drips },
    uDripBulb: { value: f.bulb },
    uDripCount: { value: f.count },
    uDripR: { value: f.R },
    uBandBase: { value: f.bandBase },
    uBandA: { value: f.bandA },
    uBandP: { value: f.bandP },
  };
}

/** GLSL mirror of dripSDF / dripThickness (requires NOISE_GLSL for ck_smin) */
export const DRIP_GLSL = /* glsl */ `
#define CK_MAX_DRIPS ${MAX_DRIPS}
uniform vec4 uDrip[CK_MAX_DRIPS];
uniform float uDripBulb[CK_MAX_DRIPS];
uniform int uDripCount;
uniform float uDripR;
uniform float uBandBase;
uniform vec4 uBandA;
uniform vec4 uBandP;

float ck_wrapAngle(float a) { return a - 6.28318530718 * floor((a + 3.14159265359) / 6.28318530718); }
float ck_unevenCapsule(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h;
  float a = sqrt(max(0.0, 1.0 - b * b));
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}
float ck_band(float th) {
  return uBandBase + uBandA.x * sin(th + uBandP.x) + uBandA.y * sin(2.0 * th + uBandP.y)
       + uBandA.z * sin(3.0 * th + uBandP.z) + uBandA.w * sin(5.0 * th + uBandP.w);
}
float ck_dripSDF(float theta, float v, out float bulb) {
  float sd = v - ck_band(theta);
  bulb = 0.0;
  float th = mod(theta, 6.28318530718);
  float cell = 6.28318530718 / float(uDripCount);
  int ci = int(floor(th / cell));
  for (int k = -1; k <= 1; k++) {
    int i = ci + k;
    if (i < 0) i += uDripCount;
    if (i >= uDripCount) i -= uDripCount;
    vec4 d = uDrip[i];
    float du = ck_wrapAngle(th - d.x) * uDripR;
    float dn = ck_unevenCapsule(vec2(du, d.y - v), d.z, d.w, d.y);
    float bd = length(vec2(du, v - d.y));
    float bl = bd - uDripBulb[i];
    float di = ck_smin(dn, bl, 0.012);
    sd = ck_smin(sd, di, 0.014);
    bulb = max(bulb, 1.0 - smoothstep(0.0, uDripBulb[i] * 1.35, bd));
  }
  return sd;
}
float ck_dripThickness(float theta, float v) {
  float bulb;
  float sd = ck_dripSDF(theta, v, bulb);
  if (sd >= 0.0) return 0.0;
  float T = mix(${DIM.ganache.side.toFixed(4)}, ${DIM.ganache.sideLow.toFixed(4)}, smoothstep(0.0, 0.14, v)) + ${DIM.ganache.bulb.toFixed(4)} * bulb;
  float x = clamp(-sd / ${DIM.ganache.edge.toFixed(4)}, 0.0, 1.0);
  return T * (1.0 - (1.0 - x) * (1.0 - x));
}
`;
