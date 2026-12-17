import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { EDGE, H, R } from '../dims';
import { smooth, sweep } from './sweep';

interface ProfPt {
  r: number;
  y: number;
  nr: number;
  ny: number;
}

/** lathe with explicit normals; profile points with identical position but different normals make hard edges */
function lathe(profile: ProfPt[], segments: number): THREE.BufferGeometry {
  const cols = segments + 1;
  const rows = profile.length;
  const pos = new Float32Array(cols * rows * 3);
  const nrm = new Float32Array(cols * rows * 3);
  for (let j = 0; j < rows; j++) {
    const p = profile[j];
    for (let i = 0; i < cols; i++) {
      const a = (i / segments) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = (j * cols + i) * 3;
      pos[k] = c * p.r;
      pos[k + 1] = p.y;
      pos[k + 2] = s * p.r;
      nrm[k] = c * p.nr;
      nrm[k + 1] = p.ny;
      nrm[k + 2] = s * p.nr;
    }
  }
  // sector-major index order (all rows of segment 0, then segment 1, …), written twice so that any
  // angular range — even one that wraps past 0 — is a single contiguous draw range (see bodySector)
  const pairs: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    const p0 = profile[j];
    const p1 = profile[j + 1];
    if (!(p0.r === p1.r && p0.y === p1.y)) pairs.push(j); // skip hard-edge duplicates
  }
  const perSeg = pairs.length * 6;
  const idx = new Uint32Array(segments * perSeg * 2);
  let n = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < segments; i++) {
      for (const j of pairs) {
        const a = j * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        // profile goes from the axis outward / downward; this winding faces outward
        idx[n++] = a;
        idx[n++] = b;
        idx[n++] = c;
        idx[n++] = b;
        idx[n++] = d;
        idx[n++] = c;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setDrawRange(0, segments * perSeg);
  g.userData = { segments, perSeg };
  return g;
}

/**
 * A view of the body lathe limited to the angular range [a0, a1] (radians): shares the GPU buffers of `base`
 * (never dispose it — that would free the shared buffers), so a slice only rasterises its own sector.
 */
export function bodySector(base: THREE.BufferGeometry, a0: number, a1: number): THREE.BufferGeometry {
  const { segments, perSeg } = base.userData as { segments: number; perSeg: number };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('normal', base.getAttribute('normal'));
  g.setIndex(base.getIndex());
  const step = (Math.PI * 2) / segments;
  const span = a1 - a0;
  if (span >= Math.PI * 2 - step * 2) {
    g.setDrawRange(0, segments * perSeg);
  } else {
    let start = Math.floor((((a0 % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / step) - 1;
    if (start < 0) start += segments;
    const count = Math.min(segments, Math.ceil(span / step) + 3);
    g.setDrawRange(start * perSeg, count * perSeg);
  }
  g.boundingSphere = base.boundingSphere ?? (base.computeBoundingSphere(), base.boundingSphere);
  return g;
}

/** the frosted cake body: flat top → rounded edge → straight side → closed bottom (all analytic, see dims.ts) */
export function bodyGeometry(segments = 256): THREE.BufferGeometry {
  const prof: ProfPt[] = [];
  const top = [0, 0.35, 0.75, R - EDGE];
  for (const r of top) prof.push({ r, y: H, nr: 0, ny: 1 });
  const arcN = 8;
  for (let k = 1; k <= arcN; k++) {
    const a = (Math.PI / 2) * (1 - k / arcN);
    prof.push({ r: R - EDGE + EDGE * Math.cos(a), y: H - EDGE + EDGE * Math.sin(a), nr: Math.cos(a), ny: Math.sin(a) });
  }
  const sideN = 3;
  for (let k = 1; k <= sideN; k++) prof.push({ r: R, y: (H - EDGE) * (1 - k / sideN), nr: 1, ny: 0 });
  // bottom (hard edge), facing down
  prof.push({ r: R, y: 0, nr: 0, ny: -1 });
  prof.push({ r: 0.5, y: 0, nr: 0, ny: -1 });
  prof.push({ r: 0, y: 0, nr: 0, ny: -1 });
  return lathe(prof, segments);
}

/** a dark sweet cherry: slightly heart-shaped, flattened top with a stem dimple, a faint suture; `seed` = its own lumps */
export function cherryGeometry(r: number, seed = 0) {
  const g = new THREE.SphereGeometry(r, 32, 22);
  g.deleteAttribute('uv');
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const s1 = seed * 1.7;
  const s2 = seed * 2.9 + 1.1;
  const sutA = 0.3 + seed * 0.8;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ny = v.y / r;
    const polar = Math.acos(Math.max(-1, Math.min(1, ny))); // 0 at the top
    // dimple at the stem
    const dimple = Math.exp(-Math.pow(polar / 0.32, 2)) * 0.2 * r;
    // flattened shoulders, slightly pointed bottom
    const flat = ny > 0 ? 0.9 : 0.97;
    const az = Math.atan2(v.z, v.x);
    const suture = Math.exp(-Math.pow((((az - sutA + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / 0.09, 2)) * 0.035 * r * Math.sin(polar);
    // no fruit is a sphere: two soft lobes + a gentle lean
    const lobe = 1 + Math.sin(polar) * (0.028 * Math.sin(2 * az + s1) + 0.018 * Math.sin(3 * az + s2));
    const len = v.length();
    v.multiplyScalar(((len - suture) / len) * lobe);
    v.y = v.y * flat - dimple;
    v.x += v.y * 0.04 * Math.sin(s1);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const ao = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) ao[i] = 0.55 + 0.45 * smooth(-0.9 * r, 0.1 * r, p.getY(i));
  g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  return g;
}

/** a curved cherry stem rising from the origin, round ends */
export function stemGeometry(len: number, rad: number, bend: number, seed = 0) {
  const w = Math.sin(seed * 3.3) * 0.012;
  const pts = [
    new THREE.Vector3(0, -0.01, 0),
    new THREE.Vector3(0.006 * bend, len * 0.35, 0.002 + w * 0.3),
    new THREE.Vector3(0.05 * bend, len * 0.72, 0.012 + w),
    new THREE.Vector3(0.11 * bend, len * 0.95, 0.03 + w * 1.6),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  return sweep({
    segs: 24,
    sides: 8,
    path: (t, o) => o.copy(curve.getPoint(t)),
    up: (_t, o) => o.set(0, 0, 1),
    // thicker where it was snapped off the branch, a woody knob at the tip
    radius: (t) => rad * (1 - 0.35 * t + 0.35 * smooth(0.9, 0.99, t)) * Math.sqrt(smooth(0, 0.05, t) * smooth(1, 0.97, t)) + 0.00005,
    ao: (p) => 0.6 + 0.4 * smooth(0, 0.05, p.y),
  });
}

/**
 * A slim taper candle with soft twisted flutes, a melted, uneven cup at the top and a few wax drips running
 * down from the rim (`seed` places them). Candle-local: the base reaches 0.05 below y = 0 (sunk into the cake), top at y = h.
 */
export function candleGeometry(rad: number, h: number, seed = 0) {
  const radial = 24;
  const rows = 26;
  const pos: number[] = [];
  const idx: number[] = [];
  const flutes = 6;
  const twist = 7.5;
  const rAt = (y: number, a: number) => {
    const flute = 1 + 0.06 * Math.cos(flutes * a + y * twist);
    const taper = 1 - 0.1 * (y / h);
    return rad * flute * taper;
  };
  // drips: where they leave the rim, how long they run
  const rnd = (k: number) => {
    const x = Math.sin(seed * 91.7 + k * 47.3) * 43758.5453;
    return x - Math.floor(x);
  };
  const nDrips = 2 + Math.floor(rnd(1) * 2.2);
  const drips = Array.from({ length: nDrips }, (_, k) => ({
    a: rnd(k + 2) * Math.PI * 2,
    len: 0.022 + rnd(k + 7) * 0.055,
    w: 0.0026 + rnd(k + 13) * 0.0012,
  }));
  // the rim is lower (melted away) where a drip ran over it
  const rimDy = (a: number) => {
    let d = 0.0006 * Math.sin(2 * a + seed) + 0.0004 * Math.sin(5 * a + seed * 2.0);
    for (const dr of drips) {
      const da = Math.atan2(Math.sin(a - dr.a), Math.cos(a - dr.a));
      d -= 0.0022 * Math.exp(-(da * da) / 0.06);
    }
    return d;
  };
  // side rows (y from -0.05 to h - 0.006), then a rounded, uneven lip and the dished cup
  const ys: number[] = [];
  for (let j = 0; j <= rows; j++) ys.push(-0.05 + (h - 0.006 + 0.05) * Math.pow(j / rows, 0.85));
  for (let j = 0; j < ys.length; j++) {
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      const r = rAt(ys[j], a);
      pos.push(Math.cos(a) * r, ys[j], Math.sin(a) * r);
    }
  }
  const lip = [
    { s: 0.985, dy: 0.0026, k: 0.6 },
    { s: 0.93, dy: 0.0048, k: 1 },
    { s: 0.8, dy: 0.0042, k: 1 },
    { s: 0.6, dy: 0.0016, k: 0.6 },
    { s: 0.32, dy: 0.0004, k: 0.3 },
    { s: 0.0, dy: 0.0002, k: 0 },
  ];
  for (const l of lip) {
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      const r = rAt(h, a) * l.s;
      pos.push(Math.cos(a) * r, h - 0.006 + l.dy + rimDy(a) * l.k, Math.sin(a) * r);
    }
  }
  const total = ys.length + lip.length;
  const cols = radial + 1;
  for (let j = 0; j < total - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  const vc = pos.length / 3;
  const ao = new Float32Array(vc);
  for (let i = 0; i < vc; i++) ao[i] = 0.72 + 0.28 * smooth(-0.012, 0.07, pos[i * 3 + 1]);
  body.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  const parts: THREE.BufferGeometry[] = [body];
  for (const dr of drips) {
    const y0 = h - 0.0045;
    const wander = (rnd(dr.a * 3) - 0.5) * 0.25;
    parts.push(
      sweep({
        segs: 16,
        sides: 8,
        path: (t, o) => {
          const y = y0 - dr.len * t;
          const a = dr.a + wander * t * t;
          const rr = rAt(y, a) + dr.w * 0.32;
          o.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        },
        up: (t, o) => {
          const a = dr.a + wander * t * t;
          o.set(Math.cos(a), 0, Math.sin(a));
        },
        // thin where it leaves the rim, a fat bead where it stopped
        radius: (t) => dr.w * (0.75 + 0.25 * t + 0.55 * Math.exp(-Math.pow((t - 0.86) / 0.09, 2))) * Math.sqrt(smooth(0, 0.04, t) * smooth(1, 0.95, t)) + 0.00003,
        aspect: () => [1.3, 0.62],
        ao: () => 1,
      }),
    );
  }
  return mergeGeometries(parts)!;
}

/** a cotton wick: stands up out of the cup, then curls over into a charred bead (`seed` → its own curl) */
export function wickGeometry(len: number, rad: number, seed = 0) {
  const c = 0.75 + 0.5 * ((Math.sin(seed * 17.3) + 1) / 2);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.004, 0),
    new THREE.Vector3(0.0004, len * 0.42, 0),
    new THREE.Vector3(0.0018 * c, len * 0.72, 0.0004),
    new THREE.Vector3(0.0055 * c, len * 0.9, 0.001),
    new THREE.Vector3(0.0105 * c, len * 0.97, 0.0018),
    new THREE.Vector3(0.0145 * c, len * 0.9, 0.0024),
  ]);
  return sweep({
    segs: 18,
    sides: 7,
    path: (t, o) => o.copy(curve.getPoint(t)),
    up: (_t, o) => o.set(0, 0, 1),
    radius: (t) => rad * (1 - 0.25 * t + 0.35 * Math.exp(-Math.pow((t - 0.93) / 0.06, 2))) * Math.sqrt(smooth(0, 0.06, t) * smooth(1, 0.97, t)) + 0.00002,
    ao: (p) => 0.55 + 0.45 * smooth(-0.004, 0.012, p.y),
  });
}

/** small white porcelain dessert plate with a foot ring and a rolled rim (closed solid) */
export function plateGeometry(radius: number) {
  const s = radius;
  const top: [number, number][] = [
    [0, 0.034],
    [0.3, 0.034],
    [0.55, 0.036],
    [0.62, 0.044],
    [0.7, 0.062],
    [0.8, 0.078],
    [0.9, 0.088],
    [0.965, 0.093],
    [0.99, 0.091],
    [1.0, 0.085],
  ];
  const bottom: [number, number][] = [
    [0.995, 0.074],
    [0.96, 0.069],
    [0.82, 0.056],
    [0.66, 0.03],
    [0.6, 0.02],
    [0.58, 0.0],
    [0.53, 0.0],
    [0.51, 0.012],
    [0.3, 0.014],
    [0, 0.014],
  ];
  // three's LatheGeometry normal = (dy, −dx) of the profile: walk bottom-centre → rim → top-centre so they face out
  const pts = [...top, ...bottom].reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r * s), y * s * 0.9));
  const g = new THREE.LatheGeometry(pts, 128);
  g.computeVertexNormals();
  return g;
}

/** a classic cake knife: long straight blade with a rounded tip, bolster and an ivory handle. Blade in the XY plane, edge down (−y), tip at +x. */
export function knifeGeometry() {
  const bladeLen = 2.25;
  const w0 = 0.34;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(bladeLen * 0.82, 0.02);
  shape.quadraticCurveTo(bladeLen * 1.0, 0.06, bladeLen * 1.0, w0 * 0.5);
  shape.quadraticCurveTo(bladeLen * 0.99, w0 * 0.92, bladeLen * 0.88, w0 * 0.96);
  shape.lineTo(0, w0);
  shape.lineTo(0, 0);
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.012, bevelSegments: 2, curveSegments: 16 });
  blade.translate(0, -w0 * 0.72, -0.003);
  const bolster = new THREE.CylinderGeometry(0.06, 0.07, 0.12, 24);
  bolster.rotateZ(Math.PI / 2);
  bolster.translate(-0.06, -0.04, 0);
  const handle = new THREE.CapsuleGeometry(0.075, 0.95, 8, 24);
  handle.rotateZ(Math.PI / 2);
  handle.scale(1, 1, 0.78);
  handle.translate(-0.62, -0.03, 0);
  const strip = (g: THREE.BufferGeometry) => {
    const o = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k);
    return o;
  };
  return { blade: strip(blade), metal: strip(bolster), handle: strip(handle) };
}

/** rounded-rectangle slab (the page / props) with its top face at y = 0 */
export function slabGeometry(w: number, d: number, t: number, radius: number, bevel = 0.002) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + radius, y);
  s.lineTo(x + w - radius, y);
  s.quadraticCurveTo(x + w, y, x + w, y + radius);
  s.lineTo(x + w, y + d - radius);
  s.quadraticCurveTo(x + w, y + d, x + w - radius, y + d);
  s.lineTo(x + radius, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - radius);
  s.lineTo(x, y + radius);
  s.quadraticCurveTo(x, y, x + radius, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  g.rotateX(Math.PI / 2); // extrude goes along +z → now along −y
  g.translate(0, -bevel, 0);
  return g;
}

export function merge(gs: THREE.BufferGeometry[]) {
  return mergeGeometries(gs)!;
}
