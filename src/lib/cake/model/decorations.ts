import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { DECO_EXTERIOR_GLSL, DECO_INTERIOR_GLSL, DECO_KIND, MAX_CENTERS } from '../shaders/deco';
import { makeCakeMaterial } from '../shaders/patch';
import type { CakePart, CakeQuality } from '../types';
import { DIM, QUALITY } from './config';
import { type BerryTemplate, buildBerryTemplate, buildMacaron, MAX_DRUPES } from './geometry/fruit';
import { buildRope, buildRosette } from './geometry/piping';
import { starShaped } from './geometry/sphere';
import { buildGoldLeaf, buildSlab, circleOutline, shardOutline } from './geometry/solids';
import { buildStrips } from './geometry/strips';
import { mulberry32, range } from './rng';

export interface DecorationsResult {
  parts: CakePart[];
  update?: (dt: number, t: number) => void;
  dispose(): void;
}

const deg = THREE.MathUtils.degToRad;
const col = (hex: string) => new THREE.Color(hex);

const DUMMY_DRUPES = Array.from({ length: MAX_DRUPES }, () => new THREE.Vector4(0, -10, 0, 0.0001));
const DUMMY_CENTERS = Array.from({ length: MAX_CENTERS }, () => new THREE.Vector4(0, -10, 0, 0.001));

interface DecoUniformInit {
  kind: number;
  seed?: number;
  colA: string;
  colB?: string;
  inv?: THREE.Matrix4;
  size?: THREE.Vector4;
  drupes?: THREE.Vector4[];
  centers?: THREE.Vector4[];
  centerCount?: number;
}

function decoMaterials(u: DecoUniformInit, name: string) {
  const uniforms: Record<string, THREE.IUniform> = {
    uKind: { value: u.kind },
    uSeed: { value: u.seed ?? 0 },
    uColA: { value: col(u.colA) },
    uColB: { value: col(u.colB ?? u.colA) },
    uInv: { value: u.inv ?? new THREE.Matrix4() },
    uSize: { value: u.size ?? new THREE.Vector4() },
    uDrupe: { value: u.drupes ?? DUMMY_DRUPES },
    uCenters: { value: u.centers ?? DUMMY_CENTERS },
    uCenterCount: { value: u.centerCount ?? 0 },
  };
  const glossy = u.kind !== DECO_KIND.cream;
  const exterior = makeCakeMaterial({ key: 'deco-ext', uniforms, header: DECO_EXTERIOR_GLSL }, { clearcoat: true, sheen: !glossy || u.kind === DECO_KIND.macaron || true });
  exterior.name = `${name}-exterior`;
  const interior = makeCakeMaterial({ key: 'deco-int', uniforms, header: DECO_INTERIOR_GLSL }, { clearcoat: true, sheen: true });
  interior.name = `${name}-interior`;
  return { exterior, interior };
}

/** transform a template geometry: scale -> rotate -> place so its lowest point sits at `pos.y - sink` */
function placeGeometry(template: THREE.BufferGeometry, quat: THREE.Quaternion, scale: number, pos: THREE.Vector3, sink: number) {
  const g = template.clone();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(), quat, new THREE.Vector3(scale, scale, scale));
  g.applyMatrix4(m);
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  const t = new THREE.Vector3(pos.x - cx, pos.y - sink - bb.min.y, pos.z - cz);
  g.translate(t.x, t.y, t.z);
  const full = new THREE.Matrix4().makeTranslation(t.x, t.y, t.z).multiply(m);
  return { geometry: g, matrix: full };
}

const polar = (phiDeg: number, r: number, y: number) => new THREE.Vector3(Math.cos(deg(phiDeg)) * r, y, Math.sin(deg(phiDeg)) * r);

/** quaternion: local +Y -> `axis`, then spin about that axis */
function axisQuat(axis: THREE.Vector3, spin: number) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
}

export function buildDecorations(o: { quality: CakeQuality; topSurfaceY: number; ledgeY: number }): DecorationsResult {
  const Q = QUALITY[o.quality];
  const rng = mulberry32(612);
  const parts: CakePart[] = [];
  const disposables: { dispose(): void }[] = [];
  const addPart = (name: string, geometry: THREE.BufferGeometry, mats: { exterior: THREE.Material; interior: THREE.Material }) => {
    parts.push({ name, role: 'decoration', geometry, exterior: mats.exterior, interior: mats.interior });
    disposables.push(geometry, mats.exterior, mats.interior);
  };
  const yT = o.topSurfaceY;
  const yL = o.ledgeY;
  const bot = DIM.bottom;
  const top = DIM.top;

  // ── piped rope borders ─────────────────────────────────────────────────
  const rtB = 0.044;
  const ropeB = buildRope({ R: bot.R + rtB * 0.98, y: rtB, rt: rtB, seg: Q.ropeSeg, ring: Q.ropeRing, shells: 64, points: 7 });
  addPart('rope-bottom', ropeB, decoMaterials({ kind: DECO_KIND.cream, colA: '#f6cfda', seed: 1 }, 'rope-bottom'));
  const rtT = 0.034;
  const ropeT = buildRope({
    R: top.R + rtT * 0.98,
    y: yL + rtT,
    rt: rtT,
    seg: Math.round(Q.ropeSeg * 0.72),
    ring: Q.ropeRing,
    shells: 52,
    points: 7,
  });
  addPart('rope-top', ropeT, decoMaterials({ kind: DECO_KIND.cream, colA: '#f6cfda', seed: 2 }, 'rope-top'));

  // ── rosettes ───────────────────────────────────────────────────────────
  const rosA = buildRosette({ Ro: 1, seg: Q.rosetteSeg, rings: Q.rosetteRings, seed: 1 });
  const rosB = buildRosette({ Ro: 1, seg: Q.rosetteSeg, rings: Q.rosetteRings, seed: 2.3 });
  disposables.push(rosA, rosB);
  const ledgeRos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    const phi = 22.5 + 45 * k;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), range(rng, 0, Math.PI * 2));
    ledgeRos.push(placeGeometry(k % 2 ? rosA : rosB, q, 0.1, polar(phi, 0.866, yL), 0.003).geometry);
  }
  const ledgeRosGeo = mergeGeometries(ledgeRos)!;
  ledgeRos.forEach((g) => g.dispose());
  addPart('rosettes-ledge', ledgeRosGeo, decoMaterials({ kind: DECO_KIND.cream, colA: '#e58aa6', seed: 3 }, 'rosettes-ledge'));

  const topRosSpots: [number, number, number][] = [
    [-168, 0.535, 0.098],
    [-74, 0.555, 0.09],
    [8, 0.53, 0.096],
  ];
  const topRos = topRosSpots.map(([phi, r, s], i) =>
    placeGeometry(i % 2 ? rosB : rosA, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), phi), s, polar(phi, r, yT), 0.004).geometry,
  );
  const topRosGeo = mergeGeometries(topRos)!;
  topRos.forEach((g) => g.dispose());
  addPart('rosettes-top', topRosGeo, decoMaterials({ kind: DECO_KIND.cream, colA: '#f7cdd8', seed: 4 }, 'rosettes-top'));

  // ── berries ────────────────────────────────────────────────────────────
  const raspA = buildBerryTemplate({ kind: 'raspberry', freq: Q.berryFreq, seed: 21 });
  const raspB = buildBerryTemplate({ kind: 'raspberry', freq: Q.berryFreq, seed: 37 });
  const black = buildBerryTemplate({ kind: 'blackberry', freq: Q.berryFreq + 1, seed: 53 });
  disposables.push(raspA.geometry, raspB.geometry, black.geometry);

  const berries: { tpl: BerryTemplate; kind: 'raspberry' | 'blackberry'; pos: THREE.Vector3; axis: THREE.Vector3; scale: number; sink: number }[] = [];
  const addBerry = (kind: 'raspberry' | 'blackberry', phi: number, r: number, y: number, pose: 'up' | 'side' | 'tilt', scale = 1) => {
    const pos = polar(phi, r, y);
    const radial = new THREE.Vector3(Math.cos(deg(phi)), 0, Math.sin(deg(phi)));
    const tangent = new THREE.Vector3(-radial.z, 0, radial.x);
    let axis: THREE.Vector3;
    if (pose === 'up') axis = new THREE.Vector3(range(rng, -0.15, 0.15), 1, range(rng, -0.15, 0.15));
    else if (pose === 'side') axis = tangent.clone().multiplyScalar(rng() < 0.5 ? 1 : -1).add(new THREE.Vector3(0, range(rng, 0.05, 0.25), 0)).addScaledVector(radial, range(rng, -0.3, 0.3));
    else axis = radial.clone().multiplyScalar(-0.5).add(new THREE.Vector3(0, 1, 0)).add(tangent.clone().multiplyScalar(range(rng, -0.4, 0.4)));
    const tpl = kind === 'blackberry' ? black : rng() < 0.5 ? raspA : raspB;
    berries.push({ tpl, kind, pos, axis: axis.normalize(), scale: scale * range(rng, 0.93, 1.07), sink: pose === 'up' ? 0.012 : 0.008 });
  };
  // top crescent (back of the top tier)
  addBerry('raspberry', -150, 0.575, yT, 'side');
  addBerry('blackberry', -136, 0.44, yT, 'up');
  addBerry('raspberry', -112, 0.42, yT, 'tilt');
  addBerry('raspberry', -88, 0.585, yT, 'up');
  addBerry('blackberry', -56, 0.43, yT, 'tilt', 0.95);
  addBerry('blackberry', -30, 0.575, yT, 'side');
  addBerry('raspberry', -12, 0.43, yT, 'up', 0.92);
  addBerry('raspberry', 24, 0.565, yT, 'side', 0.95);
  addBerry('blackberry', -186, 0.47, yT, 'tilt', 0.9);
  // ledge
  for (let k = 0; k < 8; k++) addBerry(k % 2 ? 'blackberry' : 'raspberry', 45 * k, 0.866, yL, 'side', 0.92);

  berries.forEach((b, i) => {
    const q = axisQuat(b.axis, range(rng, 0, Math.PI * 2));
    const { geometry, matrix } = placeGeometry(b.tpl.geometry, q, b.scale, b.pos, b.sink);
    const inv = matrix.clone().invert();
    const isR = b.kind === 'raspberry';
    const mats = decoMaterials(
      {
        kind: isR ? DECO_KIND.raspberry : DECO_KIND.blackberry,
        seed: i * 1.37,
        colA: isR ? (rng() < 0.5 ? '#c4173f' : '#b5133b') : '#3a0d2a',
        colB: isR ? '#5c0418' : '#0d0209',
        inv,
        size: new THREE.Vector4(b.tpl.H, b.tpl.R, b.tpl.centre.y, 0),
        drupes: b.tpl.drupes,
      },
      `${b.kind}-${i}`,
    );
    addPart(`${b.kind}-${i}`, geometry, mats);
  });

  // ── macarons ───────────────────────────────────────────────────────────
  const macSpecs = [
    { phi: -101, r: 0.5, shell: '#f2a9c0', fill: '#2b130b', tilt: 62, yaw: -6 },
    { phi: -40, r: 0.505, shell: '#1a1416', fill: '#f2a2bb', tilt: 58, yaw: 14 },
  ];
  macSpecs.forEach((m, i) => {
    const mac = buildMacaron({ R: 0.145, seg: Q.macaronSeg, seed: 70 + i });
    const tpl = buildStrips([{ startPole: mac.bottomPole, rings: mac.rings, endPole: mac.topPole }], mac.seg);
    const radial = new THREE.Vector3(Math.cos(deg(m.phi)), 0, Math.sin(deg(m.phi)));
    // face the front of the cake (towards the default camera), leaning back
    const face = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), deg(m.yaw)).addScaledVector(radial, -0.25).normalize();
    const axis = face.clone().multiplyScalar(Math.sin(deg(m.tilt))).add(new THREE.Vector3(0, Math.cos(deg(m.tilt)), 0)).normalize();
    const q = axisQuat(axis, 0);
    const { geometry, matrix } = placeGeometry(tpl, q, 1, polar(m.phi, m.r, yT), 0.012);
    tpl.dispose();
    const mats = decoMaterials(
      { kind: DECO_KIND.macaron, seed: i + 0.5, colA: m.shell, colB: m.fill, inv: matrix.clone().invert(), size: mac.layers },
      `macaron-${i}`,
    );
    addPart(`macaron-${i}`, geometry, mats);
  });

  // ── dark chocolate shards & discs (one merged part) ─────────────────
  const choc: THREE.BufferGeometry[] = [];
  const shardSpecs = [
    { phi: -121, r: 0.575, w: 0.2, h: 0.34, yaw: 18, lean: 14, seed: 5 },
    { phi: -16, r: 0.585, w: 0.18, h: 0.3, yaw: -24, lean: 12, seed: 9 },
    { phi: -60, r: 0.6, w: 0.17, h: 0.26, yaw: 6, lean: 18, seed: 13 },
  ];
  for (const s of shardSpecs) {
    const g = buildSlab({ outline: shardOutline(s.seed, s.w, s.h), thickness: 0.013, capRings: 3, edgeRound: 0.04, bend: (x) => 0.18 * x * x });
    const radial = new THREE.Vector3(Math.cos(deg(s.phi)), 0, Math.sin(deg(s.phi)));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(-s.lean), deg(s.yaw) + Math.atan2(radial.x, radial.z) * 0.25, 0, 'YXZ'));
    choc.push(placeGeometry(g, q, 1, polar(s.phi, s.r, yT), 0.045).geometry);
    g.dispose();
  }
  const discSpecs = [
    { phi: -142, r: 0.585, rad: 0.085, yaw: 28, lean: 10 },
    { phi: 2, r: 0.43, rad: 0.07, yaw: -32, lean: 16 },
  ];
  for (const d of discSpecs) {
    const g = buildSlab({ outline: circleOutline(d.rad, 40, 0.012, Math.round(d.phi)), thickness: 0.011, capRings: 3, edgeRound: 0.05 });
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(-d.lean), deg(d.yaw), 0, 'YXZ'));
    choc.push(placeGeometry(g, q, 1, polar(d.phi, d.r, yT), 0.03).geometry);
    g.dispose();
  }
  const chocGeo = mergeGeometries(choc)!;
  choc.forEach((g) => g.dispose());
  addPart('chocolate', chocGeo, decoMaterials({ kind: DECO_KIND.chocolate, colA: '#160a06', colB: '#a8416a', seed: 7 }, 'chocolate'));

  // ── gold dragées (merged) ─────────────────────────────────────────────
  const drag: THREE.BufferGeometry[] = [];
  const centers: THREE.Vector4[] = [];
  const addDragee = (phi: number, r: number, y: number, rad: number) => {
    if (centers.length >= MAX_CENTERS) return;
    const c = polar(phi, r, y + rad * 0.82);
    drag.push(starShaped(Q.dragee, c, () => rad));
    centers.push(new THREE.Vector4(c.x, c.y, c.z, rad));
  };
  const topDragees: [number, number, number][] = [
    [-160, 0.43, 0.02],
    [-157, 0.39, 0.016],
    [-124, 0.45, 0.018],
    [-96, 0.4, 0.02],
    [-92, 0.365, 0.015],
    [-70, 0.43, 0.018],
    [-25, 0.44, 0.02],
    [-20, 0.48, 0.015],
    [14, 0.46, 0.018],
    [-178, 0.6, 0.017],
    [-46, 0.6, 0.016],
  ];
  topDragees.forEach(([phi, r, rad]) => addDragee(phi, r, yT, rad));
  for (let k = 0; k < 8; k++) {
    addDragee(45 * k - 12, 0.84, yL, 0.019);
    addDragee(45 * k + 12.5, 0.89, yL, 0.016);
  }
  const dragGeo = mergeGeometries(drag)!;
  drag.forEach((g) => g.dispose());
  while (centers.length < MAX_CENTERS) centers.push(new THREE.Vector4(0, -10, 0, 0.001));
  addPart(
    'dragees',
    dragGeo,
    decoMaterials({ kind: DECO_KIND.dragee, colA: '#ecc683', centers, centerCount: topDragees.length + 16 }, 'dragees'),
  );

  // ── gold leaf flakes (merged) ─────────────────────────────────────────
  const leaf: THREE.BufferGeometry[] = [];
  const leafSpots: [number, number, number, number][] = [
    [-101, 0.47, yT + 0.2, 0.03],
    [-40, 0.475, yT + 0.19, 0.026],
    [-88, 0.585, yT + 0.2, 0.022],
    [-121, 0.6, yT + 0.3, 0.024],
    [-136, 0.44, yT + 0.17, 0.02],
    [24, 0.57, yT + 0.13, 0.02],
    [90, 0.866, yL + 0.15, 0.02],
    [270, 0.866, yL + 0.15, 0.022],
  ];
  leafSpots.forEach(([phi, r, y, s], i) => {
    const g = buildGoldLeaf(300 + i, s);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(range(rng, -80, -40)), range(rng, 0, Math.PI * 2), deg(range(rng, -25, 25))));
    g.applyQuaternion(q);
    const p = polar(phi, r, y);
    g.translate(p.x, p.y, p.z);
    leaf.push(g);
  });
  const leafGeo = mergeGeometries(leaf)!;
  leaf.forEach((g) => g.dispose());
  addPart('gold-leaf', leafGeo, decoMaterials({ kind: DECO_KIND.gold, colA: '#f6cd78' }, 'gold-leaf'));

  return {
    parts,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
