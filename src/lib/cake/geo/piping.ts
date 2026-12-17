import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { smooth, starProfile, sweep } from './sweep';

/**
 * Piped buttercream pieces, each built in its own local frame and baked into the cake by a matrix.
 * Every call takes its own shape parameters, so no two shells / swags / bows / drops are identical —
 * that irregularity is what makes a border read as hand-piped rather than modelled.
 * Local convention: the surface the piping is piped onto is the plane y = 0 (normal +y), unless noted.
 */

const UP = (_t: number, o: THREE.Vector3) => o.set(0, 1, 0);

/** smooth deterministic wobble in [-1, 1] along t (a few seeded sines) */
function wobble(seed: number) {
  const a = 1.3 + (seed * 7.13) % 1.7;
  const b = 3.1 + (seed * 3.77) % 2.3;
  const p = seed * 12.9898;
  return (t: number) => 0.6 * Math.sin(t * a * Math.PI * 2 + p) + 0.4 * Math.sin(t * b * Math.PI * 2 + p * 1.7);
}

export interface ShellOpts {
  length: number;
  radius: number;
  ridges?: number;
  segs?: number;
  sides?: number;
  /** total twist of the star ridges from head to tail (rad) */
  twist?: number;
  /** rotation of the star tip (rad) */
  phase?: number;
  /** groove depth of the star ridges (0..1) */
  depth?: number;
  /** where the head ends (fraction of the length) */
  headAt?: number;
  /** bluntness of the head (higher = rounder, fuller) */
  headExp?: number;
  /** how quickly the tail thins out */
  tailExp?: number;
  /** pressure wave along the tail */
  wave?: number;
  /** tail droop (× radius) */
  sag?: number;
  /** sideways curl of the tail (× radius) */
  bend?: number;
  /** how high the head stands (× radius) */
  lift?: number;
}

/** a star-tip shell: round head at x = 0, tail toward +x; ~1/3 sunk into the surface */
export function shellGeometry(o: ShellOpts) {
  const { length: L, radius: r0 } = o;
  const tH = o.headAt ?? 0.36;
  const hx = o.headExp ?? 2.4;
  const tx = o.tailExp ?? 1.55;
  const wv = o.wave ?? 0.18;
  const rad = (t: number) => {
    if (t < tH) {
      const u = t / tH;
      // blunt, bulbous nose
      return r0 * Math.pow(Math.max(0, 1 - Math.pow(1 - u, hx)), 0.5);
    }
    const v = (t - tH) / (1 - tH);
    return r0 * Math.pow(Math.max(0, 1 - v), tx) * (1 + wv * Math.sin(v * Math.PI * 0.9));
  };
  const ay = 0.86;
  const sag = (o.sag ?? 0) * r0;
  const bend = (o.bend ?? 0) * r0;
  const liftK = o.lift ?? 0.12;
  const tw = o.twist ?? 1.1;
  const ph = o.phase ?? 0;
  return sweep({
    segs: o.segs ?? 20,
    sides: o.sides ?? 28,
    remap: (u) => Math.pow(u, 1.25),
    path: (t, out) => {
      const r = rad(t);
      // the head sits high and slightly forward; the tail drags flat along the surface
      const lift = r * ay * 0.5 + liftK * r0 * Math.exp(-Math.pow((t - tH) / 0.25, 2));
      const k = Math.max(0, t - tH) / (1 - tH);
      out.set(t * L, lift - sag * k * k, bend * k * k);
    },
    up: UP,
    radius: rad,
    aspect: () => [1, ay],
    profile: starProfile(o.ridges ?? 8, o.depth ?? 0.26, 1.35),
    twist: (t) => ph + tw * t,
    ao: (p, n) => {
      const h = smooth(-0.2 * r0, 1.05 * r0, p.y);
      return (0.34 + 0.66 * h) * (0.7 + 0.3 * (n.y * 0.5 + 0.5));
    },
  });
}

/** a twisted-rope swag hanging on the cake side between two angles; built directly in cake space */
export function swagGeometry(o: { R: number; phi0: number; phi1: number; yTop: number; sag: number; radius: number; turns?: number; seed?: number; segs?: number; sides?: number }) {
  const { R, phi0, phi1, yTop, sag, radius: r0 } = o;
  const wb = wobble(o.seed ?? 1);
  const wb2 = wobble((o.seed ?? 1) * 1.93 + 0.4);
  const rad = (t: number) => {
    const body = 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * t), 0.7);
    const ends = Math.sqrt(smooth(0, 0.07, t) * smooth(1, 0.93, t));
    // hand pressure is never constant
    return r0 * body * ends * (1 + 0.07 * wb(t));
  };
  const ay = 0.85;
  return sweep({
    segs: o.segs ?? 64,
    sides: o.sides ?? 14,
    path: (t, out) => {
      const phi = phi0 + (phi1 - phi0) * t;
      const y = yTop - sag * Math.pow(Math.sin(Math.PI * t), 1.1) + 0.0035 * wb2(t) * Math.sin(Math.PI * t);
      const rr = R + rad(t) * ay * 0.38;
      out.set(Math.cos(phi) * rr, y, Math.sin(phi) * rr);
    },
    up: (t, out) => {
      const phi = phi0 + (phi1 - phi0) * t;
      out.set(Math.cos(phi), 0, Math.sin(phi));
    },
    radius: rad,
    aspect: () => [1, ay],
    profile: starProfile(6, 0.34, 1.3),
    twist: (t) => Math.PI * 2 * (o.turns ?? 7) * t + (o.seed ?? 0) * 2.1,
    ao: (p, n) => {
      const d = Math.hypot(p.x, p.z) - R;
      const h = smooth(-0.2 * r0, 0.9 * r0, d);
      const out = n.x * p.x + n.z * p.z;
      return (0.4 + 0.6 * h) * (0.75 + 0.25 * smooth(-0.3, 0.6, out / Math.hypot(p.x, p.z)));
    },
  });
}

/**
 * A small piped bow. Local frame: x along the cake's circumference, y up, z out of the cake surface.
 * The surface is the plane z = 0. `seed` makes the two loops and tails a little different, like real ones.
 */
export function bowGeometry(o: { width: number; height: number; tube: number; seed?: number }) {
  const A = o.width / 2;
  const B = o.height / 2;
  const r0 = o.tube;
  const s = o.seed ?? 0;
  const j = (k: number) => Math.sin(s * 12.9898 + k * 78.233) * 0.5; // [-0.5, 0.5]
  const OUT = (_t: number, v: THREE.Vector3) => v.set(0, 0, 1);
  const aoFn = (p: THREE.Vector3, n: THREE.Vector3) => (0.45 + 0.55 * smooth(-0.2 * r0, 1.3 * r0, p.z)) * (0.8 + 0.2 * (n.z * 0.5 + 0.5));
  const prof = starProfile(5, 0.14, 1.5);
  const loop = (side: 1 | -1) => {
    const a = A * (1 + 0.12 * j(side + 1));
    const b = B * (1 + 0.14 * j(side + 4));
    const tilt = 0.12 * j(side + 7);
    return sweep({
      segs: 28,
      sides: 10,
      path: (t, v) => {
        const sn = Math.sin(Math.PI * t);
        const x = side * a * Math.pow(sn, 0.85) * (1 + 0.1 * Math.sin(2 * Math.PI * t));
        const y = b * Math.sin(2 * Math.PI * t) * 0.62 + b * 0.08 * sn + x * tilt;
        v.set(x, y, r0 * 0.55 + r0 * 0.5 * sn);
      },
      up: OUT,
      radius: (t) => r0 * (0.75 + 0.25 * Math.sin(Math.PI * t)) * Math.sqrt(smooth(0, 0.06, t) * smooth(1, 0.94, t)),
      aspect: () => [1, 0.85],
      profile: prof,
      twist: (t) => 2 * t + j(side + 9) * 2,
      ao: aoFn,
    });
  };
  const tail = (side: 1 | -1) => {
    const len = 1.35 * (1 + 0.18 * j(side + 11));
    const fl = 0.55 * (1 + 0.25 * j(side + 13));
    return sweep({
      segs: 12,
      sides: 8,
      path: (t, v) => v.set(side * (A * fl * t + 0.02 * Math.sin(t * Math.PI)), -B * len * t, r0 * 0.6 + r0 * 0.25 * (1 - t)),
      up: OUT,
      radius: (t) => r0 * 0.85 * Math.sqrt(smooth(0, 0.08, t)) * (1 - 0.55 * t) * Math.sqrt(smooth(1, 0.9, t) + 0.0001),
      aspect: () => [1.25, 0.7],
      profile: prof,
      ao: aoFn,
    });
  };
  const knot = sweep({
    segs: 12,
    sides: 12,
    path: (t, v) => v.set((t - 0.5) * r0 * 2.2, 0, r0 * 0.9),
    up: OUT,
    radius: (t) => r0 * (1.25 + 0.1 * j(17)) * Math.sqrt(Math.max(0, Math.sin(Math.PI * t))),
    aspect: () => [1, 0.9],
    ao: aoFn,
  });
  const g = mergeGeometries([loop(1), loop(-1), tail(1), tail(-1), knot])!;
  return g;
}

/** a single squeeze of a star tip: a ridged dome that twists up to a soft point (sits on y = 0) */
export function starDropGeometry(o: { radius: number; height: number; ridges?: number; twist?: number; phase?: number; lean?: number; segs?: number; sides?: number }) {
  const r0 = o.radius;
  const h = o.height;
  const lean = o.lean ?? 0;
  const tw = o.twist ?? 1.1;
  const ph = o.phase ?? 0;
  return sweep({
    segs: o.segs ?? 22,
    sides: o.sides ?? 32,
    path: (t, v) => v.set(lean * h * t * t, -0.004 + t * h, 0),
    up: (_t, v) => v.set(1, 0, 0),
    radius: (t) => {
      // full at the base, bulging shoulder, soft tip
      const dome = Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.6)));
      const base = Math.pow(smooth(0, 0.08, t), 0.4);
      return r0 * dome * (0.82 + 0.18 * base) * (1 + 0.1 * Math.sin(t * Math.PI));
    },
    profile: starProfile(o.ridges ?? 8, 0.32, 1.2),
    twist: (t) => ph + tw * t,
    ao: (p) => 0.45 + 0.55 * smooth(-0.002, h * 0.55, p.y),
  });
}

/** a small round bead / dot of icing */
export function beadGeometry(r: number) {
  return sweep({
    segs: 10,
    sides: 12,
    path: (t, v) => v.set((t - 0.5) * r * 2, r * 0.45 * Math.sin(Math.PI * t), 0),
    up: UP,
    radius: (t) => r * Math.sqrt(Math.max(0, Math.sin(Math.PI * t))),
    aspect: () => [1, 0.85],
    ao: (p) => 0.45 + 0.55 * smooth(-0.2 * r, r, p.y),
  });
}
