import { FACE_COUNT, LEAF_COUNT, type BookMode } from './faces';

/**
 * Page poses as a continuous function of the book position — so a drag can follow the finger 1:1
 * and any release can snap from wherever it is.
 *
 * Measured from the pin's video (.ref/pin-video.mp4): an open spread is a shallow V (each page's outer
 * edge ≈ 30° toward the viewer), seen through a long lens (perspective ≈ 10 page widths). Upcoming
 * pages fan out to the right like an accordion — each one hinged a little further out and turned a
 * little further away — previous pages mirror that on the left. A turn is a real leaf flip about the
 * spine; the next page arrives early from the fan, the old left page tucks into the pile late.
 *
 * Coordinates: book space in px, origin on the screen's book centre (also the perspective origin),
 * x → right, z → toward the viewer. A pose places a face's LEFT edge at (x, z) and turns the face so
 * it runs along (cos rot, sin rot) from there — i.e. `translate3d(x,−H/2,z) rotateY(−rot)` with
 * transform-origin at the left-centre.
 */

/** perspective distance in page widths */
export const PERSP = 10;
/** an open spread's V: outer edges toward the viewer (deg) */
export const TILT = 30;

/** fan slots (page widths / deg): hinge offset from the spine and rotation (+ toward the viewer) */
const SLOT_H = [0, 0.148, 0.457, 0.928, 1.193, 1.382];
const SLOT_R = [TILT, 0, -30, -58, -70, -78];
const LAST = SLOT_H.length - 1;
/** closed book: pages squared up under the cover, a hair apart (page widths per page) */
const COLLAPSED_STEP = 0.0045;

export interface Pose {
  x: number;
  z: number;
  /** deg */
  rot: number;
  zi: number;
  /** 0 … 1 darkening */
  shade: number;
  /** 0 … 1 */
  op: number;
  vis: boolean;
}

export const makePoses = (n: number): Pose[] =>
  Array.from({ length: n }, () => ({ x: 0, z: 0, rot: 0, zi: 0, shade: 0, op: 1, vis: false }));

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const D2R = Math.PI / 180;

/** next page out of the fan: arrives early (done by ~70 % of the turn) */
export const advance = (t: number) => {
  const u = clamp(t / 0.7, 0, 1);
  return 1 - (1 - u) * (1 - u);
};
/** previous left page tucks into the pile late */
export const tuck = (t: number) => {
  const u = clamp((t - 0.35) / 0.65, 0, 1);
  return u * u * (3 - 2 * u);
};

/** pose parameters of fan slot r (≥ 0) at openness o; slot 0 is the flat page (tilted by `tilt0`) */
function slot(r: number, o: number, tilt0: number) {
  const rr = r < 0 ? 0 : r;
  let h: number;
  let rho: number;
  if (rr >= LAST) {
    h = SLOT_H[LAST];
    rho = SLOT_R[LAST];
  } else {
    const i = Math.floor(rr);
    const f = rr - i;
    h = lerp(SLOT_H[i], SLOT_H[i + 1], f);
    rho = lerp(i === 0 ? tilt0 : SLOT_R[i], SLOT_R[i + 1], f);
  }
  const opOpen = clamp(LAST + 1 - rr, 0, 1);
  const opClosed = clamp(5 - rr, 0, 1);
  return {
    h: lerp(COLLAPSED_STEP * rr, h, o),
    rho: lerp(0, rho, o),
    op: lerp(opClosed, opOpen, o),
  };
}

const shadeOf = (rot: number) => 0.17 * (1 - Math.cos(rot * D2R));

function put(p: Pose, x: number, z: number, rot: number, zi: number, op: number) {
  p.x = x;
  p.z = z;
  p.rot = rot;
  p.zi = zi;
  p.op = op;
  p.shade = shadeOf(rot);
  p.vis = op > 0.001;
}

const hide = (p: Pose) => {
  p.vis = false;
};

/** horizontal shift of the spine that keeps a closed book centred */
export const spreadShift = (pos: number, W: number) =>
  -0.5 * W * (1 - clamp(pos, 0, 1)) + 0.5 * W * clamp(pos - (LEAF_COUNT - 1), 0, 1);

/** openness: 0 on either closed cover, 1 once a spread is showing */
export const opennessSpread = (pos: number) => clamp(pos, 0, 1) * clamp(LEAF_COUNT - pos, 0, 1);
export const opennessSingle = (q: number) => clamp(q, 0, 1) * clamp(FACE_COUNT - 1 - q, 0, 1);

/** Spread mode: `out` has one pose per face (22). pos ∈ [0, 11] = leaves turned. */
export function posesSpread(pos: number, W: number, out: Pose[]) {
  const L = LEAF_COUNT;
  pos = clamp(pos, 0, L);
  const P = PERSP * W;
  const o = opennessSpread(pos);
  const tilt = TILT * o;
  const shift = spreadShift(pos, W);
  const n = Math.floor(pos);
  const t = pos - n;
  const a = advance(t);
  const b = tuck(t);

  for (let j = 0; j < L; j++) {
    const recto = out[2 * j];
    const verso = out[2 * j + 1];
    if (j > n || (j === n && t === 0)) {
      // still on the right: recto up
      const r = j === n ? 0 : j - n - a;
      const s = slot(r, o, TILT);
      put(recto, shift + s.h * W, 0, s.rho, 500 - Math.round(r * 10), s.op);
      hide(verso);
    } else if (j < n) {
      // turned: verso up on the left (mirror of the fan)
      const l = n - 1 - j + b;
      const s = slot(l, o, TILT);
      put(verso, shift - s.h * W - W * Math.cos(s.rho * D2R), W * Math.sin(s.rho * D2R), -s.rho, 500 - Math.round(l * 10), s.op);
      hide(recto);
    } else {
      // turning about the spine; edge-on where the leaf's plane contains the eye
      const alpha = lerp(tilt, 180 - tilt, t);
      const beta = Math.atan2(P, -shift) / D2R;
      if (alpha < beta) {
        put(recto, shift, 0, alpha, 900, 1);
        hide(verso);
      } else {
        put(verso, shift + W * Math.cos(alpha * D2R), W * Math.sin(alpha * D2R), alpha - 180, 900, 1);
        hide(recto);
      }
    }
  }
}

/** Single-page mode: one pose per face. q ∈ [0, 21] = the face in the middle. */
export function posesSingle(q: number, W: number, out: Pose[]) {
  const F = FACE_COUNT;
  q = clamp(q, 0, F - 1);
  const P = PERSP * W;
  const o = opennessSingle(q);
  const x0 = -0.5 * W; // left edge of the page in the middle
  const n = Math.floor(q);
  const t = q - n;
  const a = advance(t);
  const b = tuck(t);

  // the page lifting off toward the left pile: about its left edge up to edge-on, then back down behind
  const xm = x0 - 0.06 * W;
  const betaM = Math.atan2(P, -xm) / D2R;
  const s1 = slot(1, o, 0);
  const x1 = -x0 - s1.h * W - W * Math.cos(s1.rho * D2R);
  const z1 = W * Math.sin(s1.rho * D2R);

  for (let f = 0; f < F; f++) {
    const p = out[f];
    if (f > n || (f === n && t === 0)) {
      const r = f === n ? 0 : f - n - a;
      const s = slot(r, o, 0);
      put(p, x0 + s.h * W, 0, s.rho, 1000 - Math.round(r * 20) + 1, s.op);
    } else if (f < n) {
      const l = n - f + b;
      const s = slot(l, o, 0);
      put(p, -x0 - s.h * W - W * Math.cos(s.rho * D2R), W * Math.sin(s.rho * D2R), -s.rho, 1000 - Math.round(l * 20), s.op);
    } else if (t < 0.5) {
      const u = t / 0.5;
      put(p, lerp(x0, xm, u), 0, betaM * u, 2000, 1);
    } else {
      // past edge-on it swaps hinges: now pivoting on its RIGHT edge, it sinks back behind the new
      // page (never nearer than it, so it never looks bigger while hidden) into the left pile
      const u = (t - 0.5) / 0.5;
      const rot1 = -s1.rho;
      const hx = lerp(xm, x1 + W * Math.cos(rot1 * D2R), u);
      const hz = lerp(0, z1 + W * Math.sin(rot1 * D2R), u);
      const rot = lerp(betaM, rot1, u);
      put(p, hx - W * Math.cos(rot * D2R), hz - W * Math.sin(rot * D2R), rot, 1000 - Math.round((1 + t) * 10), 1);
    }
  }
}

export function poses(mode: BookMode, pos: number, W: number, out: Pose[]) {
  if (mode === 'spread') posesSpread(pos, W, out);
  else posesSingle(pos, W, out);
}

/**
 * Pointer travel (px) per unit of position at `pos`, so the grabbed point of the page being turned
 * follows the finger. `grab` = how far out the page was grabbed (0 … 1 of its width), `dir` = +1 forward.
 */
export function turnSpeed(mode: BookMode, pos: number, dir: 1 | -1, W: number, grab: number): number {
  let t = pos - Math.floor(pos);
  if (dir < 0 && t < 1e-6) t = 1;
  let rate: number; // d(angle)/dt in radians
  let ang: number; // current angle (deg)
  if (mode === 'spread') {
    const o = opennessSpread(dir > 0 ? Math.floor(pos) + 0.5 : Math.ceil(pos) - 0.5);
    const tilt = TILT * Math.max(o, 0.5);
    rate = ((180 - 2 * tilt) * D2R) as number;
    ang = lerp(tilt, 180 - tilt, t);
  } else {
    const beta = 87;
    rate = 2 * beta * D2R;
    ang = t < 0.5 ? beta * (t / 0.5) : beta * (1 - (t - 0.5) / 0.5);
  }
  return rate * grab * W * Math.max(Math.sin(ang * D2R), 0.42);
}
