import * as THREE from 'three';

/**
 * Generic "piped icing" sweep: a cross-section (optionally a star-tip profile) swept along a path, with a
 * radius curve, an aspect (squash), a twist of the ridges and a baked occlusion term per vertex.
 * Both ends close to a point, so every sweep is watertight (needed for the cut back-face trick).
 */
export interface SweepSpec {
  /** samples along the path (≥ 3) */
  segs: number;
  /** vertices around the cross-section */
  sides: number;
  /** centre line at t ∈ [0, 1] */
  path: (t: number, out: THREE.Vector3) => void;
  /** reference up (normal of the surface the piping lies on) at t */
  up: (t: number, out: THREE.Vector3) => void;
  /** cross-section radius at t (should be ~0 at t = 0 and t = 1) */
  radius: (t: number) => number;
  /** [side-to-side, up] squash of the cross-section at t */
  aspect?: (t: number) => [number, number];
  /** radius multiplier around the section (star ridges); theta already includes the twist */
  profile?: (theta: number, t: number) => number;
  /** ridge twist in radians at t */
  twist?: (t: number) => number;
  /** sample distribution along t (default: identity) */
  remap?: (u: number) => number;
  /** occlusion per vertex (1 = open, 0 = fully occluded) */
  ao?: (p: THREE.Vector3, n: THREE.Vector3, t: number) => number;
}

const _P = new THREE.Vector3();
const _Pa = new THREE.Vector3();
const _Pb = new THREE.Vector3();
const _T = new THREE.Vector3();
const _U = new THREE.Vector3();
const _B = new THREE.Vector3();
const _N = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();

export function sweep(spec: SweepSpec): THREE.BufferGeometry {
  const { segs, sides } = spec;
  const remap = spec.remap ?? ((u: number) => u);
  const rings = segs - 1; // interior rings (t strictly inside (0, 1))
  const vCount = rings * sides + 2;
  const pos = new Float32Array(vCount * 3);
  const tArr = new Float32Array(vCount);
  const idx: number[] = [];

  // pole 0
  spec.path(remap(0), _P);
  pos.set([_P.x, _P.y, _P.z], 0);
  tArr[0] = 0;

  for (let i = 1; i <= rings; i++) {
    const t = remap(i / segs);
    const dt = 0.5 / segs;
    spec.path(t, _P);
    spec.path(Math.max(0, t - dt), _Pa);
    spec.path(Math.min(1, t + dt), _Pb);
    _T.subVectors(_Pb, _Pa).normalize();
    spec.up(t, _U);
    _B.crossVectors(_T, _U).normalize();
    _N.crossVectors(_B, _T).normalize();
    const r = spec.radius(t);
    const [ax, ay] = spec.aspect ? spec.aspect(t) : [1, 1];
    const tw = spec.twist ? spec.twist(t) : 0;
    for (let j = 0; j < sides; j++) {
      const th = (j / sides) * Math.PI * 2;
      const prof = spec.profile ? spec.profile(th - tw, t) : 1;
      const c = Math.cos(th) * ax * r * prof;
      const s = Math.sin(th) * ay * r * prof;
      _v.copy(_P).addScaledVector(_B, c).addScaledVector(_N, s);
      const k = 1 + (i - 1) * sides + j;
      pos[k * 3] = _v.x;
      pos[k * 3 + 1] = _v.y;
      pos[k * 3 + 2] = _v.z;
      tArr[k] = t;
    }
  }
  // pole 1
  spec.path(remap(1), _P);
  const last = vCount - 1;
  pos.set([_P.x, _P.y, _P.z], last * 3);
  tArr[last] = 1;

  // fan at the start
  for (let j = 0; j < sides; j++) {
    const a = 1 + j;
    const b = 1 + ((j + 1) % sides);
    idx.push(0, a, b);
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = 1 + i * sides + j;
      const b = 1 + i * sides + ((j + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      idx.push(a, d, b, a, c, d);
    }
  }
  const base = 1 + (rings - 1) * sides;
  for (let j = 0; j < sides; j++) {
    const a = base + j;
    const b = base + ((j + 1) % sides);
    idx.push(a, last, b);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();

  const ao = new Float32Array(vCount).fill(1);
  if (spec.ao) {
    const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let k = 0; k < vCount; k++) {
      _v.fromArray(pos, k * 3);
      _n.fromBufferAttribute(nrm, k);
      ao[k] = spec.ao(_v, _n, tArr[k]);
    }
  }
  g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  return g;
}

/** star-tip cross-section: `n` rounded ridges, `depth` = how deep the grooves are (0..1) */
export function starProfile(n: number, depth: number, sharp = 1.6) {
  return (th: number) => 1 - depth * Math.pow(0.5 - 0.5 * Math.cos(n * th), sharp);
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
