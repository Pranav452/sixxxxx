'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { story } from '@/content/story';
import { sfx } from '@/lib/audio/sfx';
import { bus } from '@/lib/bus';
import type { CakeController } from '@/lib/cake/cut/controller';
import { CUT, type Vec2 } from '@/lib/cake/cut/config';
import type { CakeCutter, CutReport, Piece } from '@/lib/cake/cut/engine';
import { OrbitRig } from '@/lib/cake/cut/orbit';
import { extendEnd, pathLength, resample, simplifyStroke, splitStroke } from '@/lib/cake/cut/stroke';
import type { CakeModel } from '@/lib/cake/types';
import { useSite } from '@/lib/store';

import { createKnife, type KnifeModel } from './KnifeModel';

/* ────────────────────────────────────────────────────────────────────────────
   The interactive layer inside the cake <Canvas>: pieces, dessert plates, the 3D
   knife(s), guide lines, pointer/touch input (multi-pointer), damped orbit camera,
   and the `window.__cake` QA hook.
   ──────────────────────────────────────────────────────────────────────────── */

export interface RigCamera {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  /** optional tall-screen framing; interpolated by aspect ratio when present */
  portrait?: RigCamera;
}

/** framing for an aspect ratio (w/h): blends landscape → portrait specs when the stage provides both */
function cameraFor(cam: RigCamera, aspect: number): RigCamera & { scaled: boolean } {
  const P = cam.portrait;
  if (!P) {
    // no portrait spec: pull back on narrow screens ourselves
    const k = aspect >= 1.2 ? 1 : Math.min(2.25, 1 + (1.2 - aspect) * 1.55);
    const t = new THREE.Vector3(...cam.target);
    const pos = new THREE.Vector3(...cam.position).sub(t).multiplyScalar(k).add(t);
    return { position: pos.toArray() as [number, number, number], target: cam.target, fov: cam.fov, scaled: true };
  }
  const t = THREE.MathUtils.smoothstep(aspect, 0.62, 1.45);
  const mix = (a: number[], b: number[]) => a.map((v, i) => THREE.MathUtils.lerp(b[i], v, t)) as [number, number, number];
  return {
    position: mix(cam.position, P.position),
    target: mix(cam.target, P.target),
    fov: THREE.MathUtils.lerp(P.fov, cam.fov, t),
    scaled: false,
  };
}

interface Props {
  model: CakeModel;
  cutter: CakeCutter;
  controller: CakeController;
  cam: RigCamera;
  reducedMotion: boolean;
}

type Pose = { pos: THREE.Vector3; yaw: number; tilt: number; roll: number };

interface Sweep {
  pts: THREE.Vector3[];
  lens: number[];
  total: number;
  t: number;
  dur: number;
  from: Pose;
  done: boolean;
}

interface KnifeSlot {
  id: number;
  model: KnifeModel;
  pose: Pose;
  goal: Pose;
  opacity: number;
  goalOpacity: number;
  state: 'hover' | 'cut' | 'sweep' | 'away';
  sweep: Sweep | null;
  /** XZ travel direction of the current stroke (smoothed) */
  dir: THREE.Vector2;
  extra: boolean;
}

interface Stroke {
  pointerId: number;
  slot: KnifeSlot;
  rays: THREE.Ray[];
  sx: number[];
  sy: number[];
  hitCake: boolean[];
  H: number;
  /** highest top-surface (frosting top) height touched so far */
  topH: number | null;
  /** running sum / count of mid-heights of side-face hits (strokes drawn across a tier's side) */
  sideSum: number;
  sideN: number;
  touchedTier: boolean;
  pts: (Vec2 | null)[];
  movedPx: number;
  guide: Guide;
  synthetic?: boolean;
}

interface Guide {
  line: LineSegments2;
  geo: LineSegmentsGeometry;
  mat: LineMaterial;
  draped: (THREE.Vector3 | null)[];
  last: Vec2 | null;
  fade: number;
  fading: boolean;
}

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _ray = new THREE.Ray();

function angleLerp(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function poseQuat(p: Pose, out: THREE.Quaternion): THREE.Quaternion {
  _q1.setFromAxisAngle(UP, p.yaw);
  _q2.setFromEuler(_e.set(0, 0, -p.tilt));
  _q3.setFromEuler(_e.set(p.roll, 0, 0));
  return out.copy(_q1).multiply(_q2).multiply(_q3);
}

function makePlateGeometry(R: number): THREE.LatheGeometry {
  const s = R / 0.68;
  const prof: [number, number][] = [
    [0.0, 0.006],
    [0.34, 0.006],
    [0.36, 0.0],
    [0.41, 0.0],
    [0.43, 0.012],
    [0.55, 0.03],
    [0.64, 0.048],
    [0.676, 0.058],
    [0.684, 0.066],
    [0.676, 0.073],
    [0.655, 0.071],
    [0.6, 0.058],
    [0.5, 0.034],
    [0.45, 0.024],
    [0.42, 0.021],
    [0.0, 0.021],
  ];
  return new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r * s, y * s)),
    96,
  );
}

export default function KnifeRig({ model, cutter, controller, cam, reducedMotion }: Props) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);

  const orbit = useMemo(
    () => {
      const spec = cameraFor(cam, size.width / Math.max(1, size.height));
      camera.fov = spec.fov;
      camera.updateProjectionMatrix();
      return new OrbitRig(camera, new THREE.Vector3(...spec.position), new THREE.Vector3(...spec.target));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [camera],
  );

  /* ─────────── static scene objects (plates, knives, guides) ─────────── */
  const objs = useMemo(() => {
    const plates = new THREE.Group();
    plates.name = 'dessert-plates';
    const plateMat = new THREE.MeshPhysicalMaterial({
      color: '#0b090b',
      roughness: 0.16,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.1,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({ color: '#e8c48a', metalness: 1, roughness: 0.22, envMapIntensity: 1.4 });
    const R = 0.66;
    const plateGeo = makePlateGeometry(R);
    const rimGeo = new THREE.TorusGeometry(R * 0.985, 0.0045, 8, 128);
    rimGeo.rotateX(Math.PI / 2);
    const meshes: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(plateGeo, plateMat);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      const rim = new THREE.Mesh(rimGeo, goldMat);
      rim.position.y = 0.0688 * (R / 0.68);
      g.add(rim);
      meshes.push(m);
      plates.add(g);
    }
    const knives = new THREE.Group();
    knives.name = 'knives';
    const guides = new THREE.Group();
    guides.name = 'cut-guides';
    return { plates, plateMat, goldMat, plateGeo, rimGeo, knives, guides, R, meshes };
  }, []);

  useEffect(
    () => () => {
      objs.plateGeo.dispose();
      objs.rimGeo.dispose();
      objs.plateMat.dispose();
      objs.goldMat.dispose();
    },
    [objs],
  );

  // plate placement adapts to the aspect ratio (beside the stand on wide screens, in front on portrait)
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const y = model.dims.tableY;
    const sr = model.dims.standRadius;
    const spots: [number, number][] =
      aspect >= 1.05
        ? [
            [-(sr + objs.R + 0.42), 0.55],
            [sr + objs.R + 0.42, 0.55],
          ]
        : [
            [-0.78, sr + objs.R + 0.35],
            [0.78, sr + objs.R + 0.35],
          ];
    objs.plates.children.forEach((g, i) => g.position.set(spots[i][0], y, spots[i][1]));
    cutter.plates = spots.map(([x, z]) => ({
      pos: new THREE.Vector3(x, y, z),
      top: y + 0.021 * (objs.R / 0.68),
      radius: objs.R,
    }));
    // framing for this aspect ratio (keeps the user's orbit angles)
    const spec = cameraFor(cam, aspect);
    const tgt = new THREE.Vector3(...spec.target);
    orbit.setBase(new THREE.Vector3(...spec.position).distanceTo(tgt), tgt);
    if (Math.abs(camera.fov - spec.fov) > 1e-3) {
      camera.fov = spec.fov;
      camera.updateProjectionMatrix();
    }
  }, [size.width, size.height, model, cutter, objs, orbit, cam, camera]);

  /* ─────────── knives ─────────── */
  const knivesRef = useRef<KnifeSlot[]>([]);
  // private studio reflections for the steel (crisp strip highlights in any stage lighting)
  const knifeEnv = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, 0.035);
    room.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    pmrem.dispose();
    return rt;
  }, [gl]);
  useEffect(() => () => knifeEnv.dispose(), [knifeEnv]);

  const makeSlot = (extra: boolean): KnifeSlot => {
    const m = createKnife();
    m.object.scale.setScalar(0.72); // sized to the cake, not to the camera (origin = tip, so the cut point is unchanged)
    m.setEnvMap(knifeEnv.texture, 0.75);
    m.object.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
      }
    });
    objs.knives.add(m.object);
    const pose = { pos: new THREE.Vector3(0, 3, 0), yaw: 0, tilt: 0.4, roll: 0 };
    const slot: KnifeSlot = {
      id: knivesRef.current.length,
      model: m,
      pose,
      goal: { ...pose, pos: pose.pos.clone() },
      opacity: 0,
      goalOpacity: 0,
      state: 'away',
      sweep: null,
      dir: new THREE.Vector2(1, 0),
      extra,
    };
    m.setOpacity(0);
    knivesRef.current.push(slot);
    return slot;
  };

  /** appear in place: when a hidden knife is summoned, drop it in from just above its goal */
  const summon = (s: KnifeSlot) => {
    if (s.opacity < 0.08) {
      s.pose.pos.copy(s.goal.pos).add(new THREE.Vector3(0, 0.35, 0));
      s.pose.yaw = s.goal.yaw;
      s.pose.tilt = s.goal.tilt + 0.15;
      s.pose.roll = 0;
    }
    s.goalOpacity = 1;
  };

  useEffect(() => {
    if (!knivesRef.current.length) makeSlot(false);
    const list = knivesRef.current;
    return () => {
      for (const s of list) {
        objs.knives.remove(s.model.object);
        s.model.dispose();
      }
      list.length = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objs, knifeEnv]);

  const freeSlot = (): KnifeSlot => {
    const primary = knivesRef.current[0] ?? makeSlot(false);
    if (primary.state !== 'cut' && primary.state !== 'sweep') return primary;
    const free = knivesRef.current.find((s) => s.extra && (s.state === 'away' || s.state === 'hover'));
    return free ?? makeSlot(true);
  };

  /* ─────────── helpers ─────────── */
  const raycaster = useMemo(() => {
    const r = new THREE.Raycaster();
    (r as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
    return r;
  }, []);

  const rectRef = useRef<DOMRect | null>(null);
  const screenRay = (clientX: number, clientY: number): THREE.Ray => {
    const rect = rectRef.current ?? gl.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.clone();
  };

  const projectH = (ray: THREE.Ray, H: number): Vec2 | null => {
    if (ray.direction.y > -0.02) return null;
    const t = (H - ray.origin.y) / ray.direction.y;
    if (t <= 0) return null;
    const x = ray.origin.x + ray.direction.x * t;
    const z = ray.origin.z + ray.direction.z * t;
    if (Math.hypot(x, z) > 4.2) return null;
    return { x, z };
  };

  /** height of the top-most cake surface at world XZ (or null) */
  const surfaceAt = (x: number, z: number): number | null => {
    _ray.origin.set(x, 40, z);
    _ray.direction.copy(DOWN);
    const hit = cutter.raycast(_ray);
    return hit ? hit.point.y : null;
  };

  /* ─────────── guides ─────────── */
  const makeGuide = (): Guide => {
    const geo = new LineSegmentsGeometry();
    const mat = new LineMaterial({
      color: 0xff5fa2,
      linewidth: 2.2,
      worldUnits: false,
      transparent: true,
      opacity: 0.95,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    const line = new LineSegments2(geo, mat);
    line.renderOrder = 5;
    line.frustumCulled = false;
    objs.guides.add(line);
    return { line, geo, mat, draped: [], last: null, fade: 1, fading: false };
  };
  const guidesRef = useRef<Set<Guide>>(new Set());

  const drapeTo = (g: Guide, p: Vec2) => {
    const pts: Vec2[] = g.last ? resample([g.last, p], 0.015).slice(1) : [p];
    for (const q of pts) {
      const y = surfaceAt(q.x, q.z);
      g.draped.push(y === null ? null : new THREE.Vector3(q.x, y + 0.006, q.z));
    }
    g.last = p;
  };
  const rebuildGuide = (g: Guide) => {
    const arr: number[] = [];
    const d = g.draped;
    for (let i = 1; i < d.length; i++) {
      const a = d[i - 1];
      const b = d[i];
      if (!a || !b) continue;
      // nudge toward the camera so the line never z-fights the frosting
      arr.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    if (arr.length < 6) arr.push(0, -50, 0, 0, -50.001, 0);
    g.geo.dispose();
    const geo = new LineSegmentsGeometry();
    geo.setPositions(arr);
    g.line.geometry = geo;
    g.geo = geo;
  };
  const disposeGuide = (g: Guide) => {
    objs.guides.remove(g.line);
    g.geo.dispose();
    g.mat.dispose();
    guidesRef.current.delete(g);
  };

  /* ─────────── strokes ─────────── */
  const strokes = useRef(new Map<number, Stroke>());
  const defaultH = model.dims.tiers[0]?.y1 ?? model.dims.height * 0.55;

  const addSample = (st: Stroke, clientX: number, clientY: number) => {
    const ray = screenRay(clientX, clientY);
    const hit = cutter.raycast(ray);
    st.hitCake.push(!!hit);
    if (st.sx.length) st.movedPx += Math.hypot(clientX - st.sx[st.sx.length - 1], clientY - st.sy[st.sy.length - 1]);
    st.sx.push(clientX);
    st.sy.push(clientY);
    st.rays.push(ray);
    let reproject = false;
    if (hit) {
      // The cut path is the stroke projected onto one horizontal plane y = H:
      //  - over a top surface H = that surface (the cut follows the cursor exactly there);
      //  - across a tier's side only, H = mid-depth of the tier under the cursor, so a sideways
      //    swipe slices through the cake instead of shaving its skin.
      const probe = cutter.tierProbe(ray);
      if (probe) {
        st.touchedTier = true;
        if (probe.top) {
          if (st.topH === null || probe.point.y > st.topH) st.topH = probe.point.y;
        } else {
          st.sideSum += probe.midY;
          st.sideN++;
        }
        const H = st.topH ?? st.sideSum / st.sideN;
        if (Math.abs(H - st.H) > 1e-4 || st.pts.length === 0) {
          st.H = H;
          reproject = true;
        }
      }
    }
    if (reproject) {
      st.pts = st.rays.map((r) => projectH(r, st.H));
      st.guide.draped = [];
      st.guide.last = null;
      for (const p of st.pts) if (p) drapeTo(st.guide, p);
    } else {
      const p = projectH(ray, st.H);
      st.pts.push(p);
      if (p) drapeTo(st.guide, p);
    }
    rebuildGuide(st.guide);
    // knife follows the newest valid point
    let last: Vec2 | null = null;
    let prev: Vec2 | null = null;
    for (let i = st.pts.length - 1; i >= 0; i--) {
      const p = st.pts[i];
      if (!p) continue;
      if (!last) last = p;
      else if (Math.hypot(p.x - last.x, p.z - last.z) > 0.02) {
        prev = p;
        break;
      }
    }
    if (last) {
      const y = surfaceAt(last.x, last.z);
      const s = st.slot;
      s.goal.pos.set(last.x, y === null ? st.H : y - 0.035, last.z);
      if (prev) {
        const dx = last.x - prev.x;
        const dz = last.z - prev.z;
        const l = Math.hypot(dx, dz);
        if (l > 1e-5) s.dir.set(dx / l, dz / l);
        // tip leads, handle trails
        s.goal.yaw = Math.atan2(-s.dir.y, s.dir.x);
      }
      s.goal.tilt = THREE.MathUtils.degToRad(17);
      s.goal.roll = 0;
    }
  };

  const beginStroke = (pointerId: number, clientX: number, clientY: number, synthetic = false): Stroke => {
    const slot = freeSlot();
    slot.state = 'cut';
    slot.goalOpacity = 1;
    slot.sweep = null;
    const guide = makeGuide();
    guidesRef.current.add(guide);
    const st: Stroke = {
      pointerId,
      slot,
      rays: [],
      sx: [],
      sy: [],
      hitCake: [],
      H: defaultH,
      topH: null,
      sideSum: 0,
      sideN: 0,
      touchedTier: false,
      pts: [],
      movedPx: 0,
      guide,
      synthetic,
    };
    strokes.current.set(pointerId, st);
    addSample(st, clientX, clientY);
    summon(slot);
    controller.set({ cutting: true });
    return st;
  };

  const releaseSlot = (slot: KnifeSlot) => {
    slot.sweep = null;
    if (!slot.extra && hoverRef.current && controller.state.mode === 'knife') {
      slot.state = 'hover';
      slot.goalOpacity = 1;
    } else {
      slot.state = 'away';
      slot.goalOpacity = 0;
      slot.goal.pos.y += 0.25;
    }
  };

  const cancelStroke = (st: Stroke) => {
    strokes.current.delete(st.pointerId);
    st.guide.fading = true;
    releaseSlot(st.slot);
    if (!strokes.current.size) controller.set({ cutting: false });
  };

  const extendOut = (path: Vec2[], atStart: boolean) => {
    const a = atStart ? path[0] : path[path.length - 1];
    let k = atStart ? 1 : path.length - 2;
    while (k > 0 && k < path.length - 1 && Math.hypot(path[k].x - a.x, path[k].z - a.z) < 0.03) k += atStart ? 1 : -1;
    const b = path[k];
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1;
    const dx = (a.x - b.x) / l;
    const dz = (a.z - b.z) / l;
    let d = 0;
    while (d < 1.6 && cutter.insideFootprint(a.x + dx * d, a.z + dz * d)) d += 0.03;
    extendEnd(path, atStart, Math.max(CUT.extend, d + 0.12));
  };

  const cutsDone = useRef(0);

  const onCommitted = (r: CutReport) => {
    if (!r.cut) return;
    const { addCut } = useSite.getState();
    if (r.through) {
      const first = useSite.getState().cuts === 0;
      sfx.play('slice', { volume: 0.9 });
      addCut();
      cutsDone.current++;
      const toasts = story.cake.toasts;
      controller.set({
        slices: controller.state.slices + 1,
        toast: { id: Date.now(), text: toasts[(cutsDone.current - 1) % toasts.length] },
      });
      const rect = gl.domElement.getBoundingClientRect();
      const p = r.mid.clone().project(camera);
      const x = rect.left + ((p.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - p.y) / 2) * rect.height;
      if (first) bus.emit({ type: 'celebrate', reason: 'cake-cut' });
      else bus.emit({ type: 'confetti:burst', x, y, count: 90 });
    } else {
      sfx.play('slice', { volume: 0.45, detune: 200 });
    }
  };

  /** start the knife sweep along `path` and queue the CSG cut; resolves on commit */
  const performCut = (subs: Vec2[][], slot: KnifeSlot): Promise<CutReport> => {
    // draped sweep path (knife tip rides the top surface)
    const flat: Vec2[] = [];
    for (const s of subs) flat.push(...s);
    const res = resample(flat, 0.02);
    const pts: THREE.Vector3[] = [];
    let lastY = defaultH;
    for (const q of res) {
      const y = surfaceAt(q.x, q.z);
      if (y !== null) lastY = y;
      pts.push(new THREE.Vector3(q.x, y ?? lastY, q.z));
    }
    // smooth heights a little so the knife doesn't twitch over decorations
    for (let it = 0; it < 2; it++)
      for (let i = 1; i < pts.length - 1; i++) pts[i].y = Math.max(pts[i].y, (pts[i - 1].y + pts[i + 1].y) / 2);
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const total = lens[lens.length - 1] || 1;
    const dur = reducedMotion ? 0.25 : THREE.MathUtils.clamp(0.36 + total * 0.11, 0.42, 0.68);
    slot.state = 'sweep';
    slot.goalOpacity = 1;
    slot.sweep = {
      pts,
      lens,
      total,
      t: 0,
      dur,
      from: { ...slot.pose, pos: slot.pose.pos.clone() },
      done: false,
    };
    sfx.play('whoosh', { volume: 0.18, detune: 600 });
    const sweep = slot.sweep;
    const gate = () => !sweep || sweep.done || sweep.t >= 0.12 + 0.8 * 0.92 || slot.sweep !== sweep;
    controller.set({ busy: true });
    return cutter.cut(subs, gate);
  };

  const finishStroke = (st: Stroke): Promise<CutReport> | null => {
    strokes.current.delete(st.pointerId);
    if (!strokes.current.size) controller.set({ cutting: false });
    const guide = st.guide;
    const valid = st.pts.filter((p): p is Vec2 => !!p);
    if (!st.touchedTier || st.movedPx < 6 || valid.length < 2) {
      guide.fading = true;
      releaseSlot(st.slot);
      return null;
    }
    const path = simplifyStroke(valid);
    if (path.length < 2) {
      guide.fading = true;
      releaseSlot(st.slot);
      return null;
    }
    if (!st.hitCake[0]) extendOut(path, true);
    if (!st.hitCake[st.hitCake.length - 1]) extendOut(path, false);
    if (pathLength(path) < CUT.minStroke) {
      guide.fading = true;
      releaseSlot(st.slot);
      return null;
    }
    const subs = splitStroke(path);
    if (!subs.length) {
      guide.fading = true;
      releaseSlot(st.slot);
      return null;
    }
    // show the full (extended) path while the knife sweeps
    guide.draped = [];
    guide.last = null;
    for (const p of resample(path, 0.015)) drapeTo(guide, p);
    rebuildGuide(guide);
    const pr = performCut(subs, st.slot);
    pr.then((r) => {
      guide.fading = true;
      onCommitted(r);
      syncUi();
    });
    return pr;
  };

  /* ─────────── UI sync ─────────── */
  const syncUi = () => {
    controller.set({
      busy: cutter.busy,
      canUndo: cutter.canUndo,
      pieces: cutter.pieces.length,
      lit: model.candles.lit,
    });
  };

  /* ─────────── input ─────────── */
  const hoverRef = useRef(false);
  const hoverPt = useRef<{ x: number; y: number } | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const orbitPtrs = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; cx: number; cy: number } | null>(null);
  const drag = useRef<{ id: number; piece: Piece; planeY: number; off: Vec2 } | null>(null);
  const touchDown = useRef(new Map<number, { t: number; x: number; y: number }>());

  useEffect(() => {
    const el = gl.domElement;
    el.style.touchAction = 'none';
    const updateRect = () => {
      rectRef.current = el.getBoundingClientRect();
    };
    updateRect();

    const setCursor = () => {
      const m = controller.state.mode;
      el.style.cursor = drag.current ? 'grabbing' : m === 'knife' ? 'crosshair' : 'grab';
    };
    setCursor();
    const unsubMode = controller.subscribe(() => {
      setCursor();
      if (controller.state.mode !== 'knife') {
        const k = knivesRef.current[0];
        if (k && k.state === 'hover') {
          k.state = 'away';
          k.goalOpacity = 0;
        }
      }
    });

    const startOrbit = (e: PointerEvent) => {
      orbitPtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (orbitPtrs.current.size === 2) {
        const [a, b] = [...orbitPtrs.current.values()];
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      }
    };

    const onDown = (e: PointerEvent) => {
      updateRect();
      sfx.unlock();
      const mode = controller.state.mode;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      // double click / tap → serve the piece under the pointer
      const now = performance.now();
      if (e.button === 0) {
        const lt = lastTap.current;
        if (lt && now - lt.t < 330 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 18) {
          lastTap.current = null;
          const p = cutter.pieceAtScreenRay(screenRay(e.clientX, e.clientY));
          if (p && !cutter.busy) {
            // cancel any stroke the first tap started
            for (const st of [...strokes.current.values()]) if (st.movedPx < 8) cancelStroke(st);
            if (cutter.serve(p, camera.position)) sfx.play('whoosh', { volume: 0.25 });
            syncUi();
            return;
          }
        } else {
          lastTap.current = { t: now, x: e.clientX, y: e.clientY };
        }
      }

      const isTouch = e.pointerType === 'touch';
      if (isTouch) touchDown.current.set(e.pointerId, { t: now, x: e.clientX, y: e.clientY });

      if (e.button === 2 || e.button === 1 || mode === 'rotate') {
        startOrbit(e);
        return;
      }
      if (isTouch) {
        // second finger landing right after the first, before it moved → two-finger orbit / pinch
        const others = [...touchDown.current.entries()].filter(([id]) => id !== e.pointerId);
        if (others.length === 1) {
          const [oid, o] = others[0];
          const ost = strokes.current.get(oid);
          const fresh = now - o.t < 200;
          if ((ost && fresh && ost.movedPx < 14) || orbitPtrs.current.has(oid) || (drag.current && drag.current.id === oid && fresh)) {
            if (ost) cancelStroke(ost);
            if (drag.current && drag.current.id === oid) {
              cutter.endDrag(drag.current.piece);
              drag.current = null;
            }
            orbitPtrs.current.set(oid, { x: o.x, y: o.y });
            startOrbit(e);
            return;
          }
        }
        if (orbitPtrs.current.size) {
          startOrbit(e);
          return;
        }
      }

      if (mode === 'move') {
        const hit = cutter.raycast(screenRay(e.clientX, e.clientY));
        if (hit && !cutter.busy) {
          const ray = screenRay(e.clientX, e.clientY);
          const planeY = hit.point.y;
          const t = (planeY - ray.origin.y) / ray.direction.y;
          const px = ray.origin.x + ray.direction.x * t;
          const pz = ray.origin.z + ray.direction.z * t;
          drag.current = { id: e.pointerId, piece: hit.piece, planeY, off: { x: hit.piece.target.x - px, z: hit.piece.target.z - pz } };
          cutter.beginDrag(hit.piece);
          setCursor();
          return;
        }
        startOrbit(e);
        return;
      }
      // knife
      if (e.button === 0) beginStroke(e.pointerId, e.clientX, e.clientY);
    };

    const onMove = (e: PointerEvent) => {
      const st = strokes.current.get(e.pointerId);
      if (st) {
        const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
        if (events.length > 1) for (const c of events) addSample(st, c.clientX, c.clientY);
        else addSample(st, e.clientX, e.clientY);
        return;
      }
      const d = drag.current;
      if (d && d.id === e.pointerId) {
        const ray = screenRay(e.clientX, e.clientY);
        if (Math.abs(ray.direction.y) > 1e-3) {
          const t = (d.planeY - ray.origin.y) / ray.direction.y;
          if (t > 0) cutter.dragTo(d.piece, ray.origin.x + ray.direction.x * t + d.off.x, ray.origin.z + ray.direction.z * t + d.off.z);
        }
        return;
      }
      const op = orbitPtrs.current.get(e.pointerId);
      if (op) {
        const dx = e.clientX - op.x;
        const dy = e.clientY - op.y;
        op.x = e.clientX;
        op.y = e.clientY;
        if (orbitPtrs.current.size >= 2 && pinch.current) {
          const [a, b] = [...orbitPtrs.current.values()];
          const dd = Math.hypot(a.x - b.x, a.y - b.y);
          const cx = (a.x + b.x) / 2;
          const cy = (a.y + b.y) / 2;
          orbit.rotate(cx - pinch.current.cx, cy - pinch.current.cy, el.clientHeight);
          if (pinch.current.d > 10 && dd > 10) orbit.zoomBy(pinch.current.d / dd);
          pinch.current = { d: dd, cx, cy };
        } else {
          orbit.rotate(dx, dy, el.clientHeight);
        }
        return;
      }
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        hoverRef.current = true;
        hoverPt.current = { x: e.clientX, y: e.clientY };
      }
    };

    const onUp = (e: PointerEvent) => {
      touchDown.current.delete(e.pointerId);
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      const st = strokes.current.get(e.pointerId);
      if (st) {
        if (e.type === 'pointercancel') cancelStroke(st);
        else finishStroke(st);
        return;
      }
      const d = drag.current;
      if (d && d.id === e.pointerId) {
        cutter.endDrag(d.piece);
        drag.current = null;
        setCursor();
        syncUi();
        return;
      }
      if (orbitPtrs.current.delete(e.pointerId)) {
        if (orbitPtrs.current.size < 2) pinch.current = null;
      }
    };

    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        hoverRef.current = false;
        hoverPt.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return; // let the page scroll
      e.preventDefault();
      orbit.zoomBy(Math.exp(e.deltaY * 0.004));
    };
    const onContext = (e: Event) => e.preventDefault();

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z') {
        e.preventDefault();
        controller.actions.undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (k === 'k') controller.actions.setMode('knife');
      else if (k === 'm') controller.actions.setMode('move');
      else if (k === 'r') controller.actions.setMode('rotate');
      else if (k === 'escape') for (const st of [...strokes.current.values()]) cancelStroke(st);
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('contextmenu', onContext);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, { passive: true });
    return () => {
      unsubMode();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onContext);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera, cutter, controller, orbit]);

  /* ─────────── actions exposed to the DOM overlay ─────────── */
  useEffect(() => {
    controller.actions = {
      ...controller.actions,
      setMode: (m) => controller.set({ mode: m }),
      undo: () => {
        if (cutter.undo()) sfx.play('paper', { volume: 0.25 });
        syncUi();
      },
      reset: () => {
        for (const st of [...strokes.current.values()]) cancelStroke(st);
        cutter.reset();
        cutsDone.current = 0;
        controller.set({ slices: 0 });
        syncUi();
      },
      blowOut: () => {
        if (!model.candles.lit) return;
        model.candles.blowOut();
        sfx.play('blow');
        useSite.getState().setCandlesOut(true);
        bus.emit({ type: 'celebrate', reason: 'candles-out' });
        syncUi();
        // rise to a cutting-friendly angle once the smoke clears a little
        window.setTimeout(() => {
          const cutPolar = THREE.MathUtils.degToRad(53);
          if (orbit.goalPolar > cutPolar) orbit.glide(cutPolar, reducedMotion ? 7.5 : 1.6);
        }, reducedMotion ? 0 : 1100);
      },
      relight: () => {
        if (model.candles.lit) return;
        model.candles.relight();
        useSite.getState().setCandlesOut(false);
        sfx.play('sparkle', { volume: 0.4 });
        syncUi();
      },
      zoom: (dir) => orbit.zoomBy(dir > 0 ? 0.86 : 1 / 0.86),
    };
    syncUi();
    controller.set({ ready: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller, cutter, model, orbit]);

  /* ─────────── dev / QA hook ─────────── */
  useEffect(() => {
    const api = {
      cutXZ: (points: [number, number][]) => {
        const path = points.map(([x, z]) => ({ x, z }));
        const subs = splitStroke(simplifyStroke(path));
        const slot = freeSlot();
        const pr = performCut(subs, slot);
        return pr.then((r) => {
          onCommitted(r);
          releaseSlot(slot);
          syncUi();
          return { through: r.through, cut: r.cut, newPieces: r.newPieces, ms: Math.round(r.ms), wallMs: Math.round(r.wallMs), pieces: cutter.pieces.length };
        });
      },
      cutScreen: (points: [number, number][]) => {
        if (points.length < 2) return Promise.resolve(null);
        const id = -1000 - Math.floor(Math.random() * 1000);
        const st = beginStroke(id, points[0][0], points[0][1], true);
        const dense: [number, number][] = [];
        for (let i = 1; i < points.length; i++) {
          const [ax, ay] = points[i - 1];
          const [bx, by] = points[i];
          const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
          for (let k = 1; k <= n; k++) dense.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
        }
        for (const [x, y] of dense) addSample(st, x, y);
        const pr = finishStroke(st);
        if (!pr) return Promise.resolve(null);
        return pr.then((r) => ({ through: r.through, cut: r.cut, newPieces: r.newPieces, ms: Math.round(r.ms), wallMs: Math.round(r.wallMs), pieces: cutter.pieces.length }));
      },
      undo: () => controller.actions.undo(),
      reset: () => controller.actions.reset(),
      blowOut: () => controller.actions.blowOut(),
      relight: () => controller.actions.relight(),
      mode: (m: 'knife' | 'move' | 'rotate') => controller.actions.setMode(m),
      serve: (i: number) => {
        const p = cutter.pieces[i];
        return p ? cutter.serve(p, camera.position) : false;
      },
      move: (i: number, x: number, z: number) => {
        const p = cutter.pieces[i];
        if (!p) return false;
        cutter.beginDrag(p);
        cutter.dragTo(p, x, z);
        cutter.endDrag(p);
        return true;
      },
      pieces: () =>
        cutter.pieces.map((p) => ({
          id: p.id,
          frags: p.frags.length,
          tris: p.frags.reduce((a, f) => a + (f.geometry.index ? f.geometry.index.count / 3 : 0), 0),
          pos: [+p.target.x.toFixed(3), +p.target.y.toFixed(3), +p.target.z.toFixed(3)],
          radius: +p.radius.toFixed(3),
          volume: +p.volume.toFixed(4),
          plate: p.plate,
          atts: p.atts.length,
        })),
      stats: () => ({ ...cutter.stats(), lit: model.candles.lit }),
      project: (x: number, y: number, z: number) => {
        const rect = gl.domElement.getBoundingClientRect();
        const p = new THREE.Vector3(x, y, z).project(camera);
        return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height];
      },
      orbit: (daz: number, dpolar: number) => {
        orbit.goalAz += daz;
        orbit.goalPolar = THREE.MathUtils.clamp(orbit.goalPolar + dpolar, orbit.minPolar, orbit.maxPolar);
      },
    };
    (window as unknown as { __cake?: typeof api }).__cake = api;
    return () => {
      const w = window as unknown as { __cake?: typeof api };
      if (w.__cake === api) delete w.__cake;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutter, controller, model, camera, gl, orbit]);

  /* ─────────── precompile interior shaders so the first cut doesn't hitch ─────────── */
  useEffect(() => {
    const tmp = new THREE.Scene();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const seen = new Set<THREE.Material>();
    for (const p of model.parts) {
      for (const m of [p.interior, p.exterior]) {
        if (seen.has(m)) continue;
        seen.add(m);
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        tmp.add(mesh);
      }
    }
    let cancelled = false;
    const id = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const r = gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera, t?: THREE.Scene) => Promise<unknown> };
        if (r.compileAsync) r.compileAsync(tmp, camera, scene).catch(() => {});
        else r.compile(tmp, camera, scene);
      } catch {
        /* non-fatal */
      }
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
      g.dispose();
    };
  }, [gl, camera, scene, model]);

  /* ─────────── per-frame ─────────── */
  const elapsed = useRef(0);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    elapsed.current += dt;
    model.update(dt, elapsed.current);
    const wasBusy = cutter.busy;
    cutter.update(dt);
    if (wasBusy !== cutter.busy) syncUi();
    orbit.update(dt);

    // hover knife (mouse only, knife mode, no stroke on the primary)
    const k0 = knivesRef.current[0];
    if (k0 && k0.state !== 'cut' && k0.state !== 'sweep') {
      if (hoverRef.current && hoverPt.current && controller.state.mode === 'knife' && !drag.current && !orbitPtrs.current.size) {
        const ray = screenRay(hoverPt.current.x, hoverPt.current.y);
        const probe = cutter.tierProbe(ray);
        const p = probe ? { x: probe.point.x, z: probe.point.z } : projectH(ray, defaultH);
        if (p) {
          const y = surfaceAt(p.x, p.z);
          k0.goal.pos.set(p.x, (y ?? probe?.point.y ?? defaultH) + 0.14, p.z);
          // handle toward the viewer's right-front
          const f = _v.copy(camera.position).sub(orbit.target).setY(0).normalize();
          const right = new THREE.Vector3(f.z, 0, -f.x);
          const d = right.multiplyScalar(-1).addScaledVector(f, 0.3).normalize(); // handle to the right and slightly away from the viewer
          k0.goal.yaw = Math.atan2(-d.z, d.x);
          k0.goal.tilt = THREE.MathUtils.degToRad(24);
          k0.goal.roll = 0;
          if (k0.state !== 'hover') {
            k0.state = 'hover';
            summon(k0);
          }
        }
      } else if (k0.state === 'hover') {
        k0.state = 'away';
        k0.goalOpacity = 0;
        k0.goal.pos.y += 0.25;
      }
    }

    // animate knives
    for (const s of knivesRef.current) {
      if (s.state === 'sweep' && s.sweep) {
        const sw = s.sweep;
        sw.t = Math.min(1, sw.t + dt / sw.dur);
        // phases: 0–0.12 approach above start · 0.12–0.92 cut along · 0.92–1 lift out
        const a = 0.12;
        const b = 0.92;
        const n = sw.pts.length;
        const at = (u: number) => {
          const L = u * sw.total;
          let i = 1;
          while (i < n - 1 && sw.lens[i] < L) i++;
          const l0 = sw.lens[i - 1];
          const l1 = sw.lens[i];
          const f = l1 > l0 ? (L - l0) / (l1 - l0) : 0;
          const p = new THREE.Vector3().lerpVectors(sw.pts[i - 1], sw.pts[i], f);
          const dir = new THREE.Vector2(sw.pts[i].x - sw.pts[i - 1].x, sw.pts[i].z - sw.pts[i - 1].z).normalize();
          return { p, dir };
        };
        let pos: THREE.Vector3;
        let dir: THREE.Vector2;
        let tilt: number;
        const depth = 0.26;
        if (sw.t < a) {
          const e = sw.t / a;
          const st = at(0);
          dir = st.dir;
          const target = st.p.clone().add(new THREE.Vector3(0, 0.1, 0));
          pos = sw.from.pos.clone().lerp(target, 1 - Math.pow(1 - e, 3));
          tilt = THREE.MathUtils.lerp(sw.from.tilt, THREE.MathUtils.degToRad(22), e);
        } else if (sw.t < b) {
          const e = (sw.t - a) / (b - a);
          const u = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
          const cur = at(u);
          dir = cur.dir;
          const sink = Math.min(1, e * 5) * depth;
          pos = cur.p.clone().add(new THREE.Vector3(0, 0.1 * (1 - Math.min(1, e * 5)) - sink, 0));
          tilt = THREE.MathUtils.degToRad(11);
        } else {
          const e = (sw.t - b) / (1 - b);
          const end = at(1);
          dir = end.dir;
          pos = end.p.clone().add(new THREE.Vector3(0, -depth + (depth + 0.22) * e, 0));
          tilt = THREE.MathUtils.lerp(THREE.MathUtils.degToRad(11), THREE.MathUtils.degToRad(24), e);
          if (e >= 1) sw.done = true;
        }
        s.pose.pos.copy(pos);
        s.goal.pos.copy(pos);
        if (dir.lengthSq() > 0) {
          const yaw = Math.atan2(-dir.y, dir.x);
          s.pose.yaw = angleLerp(s.pose.yaw, yaw, 1 - Math.exp(-dt * 30));
          s.goal.yaw = s.pose.yaw;
        }
        s.pose.tilt = tilt;
        s.goal.tilt = tilt;
        s.pose.roll = angleLerp(s.pose.roll, 0, 1 - Math.exp(-dt * 20));
        s.goal.roll = s.pose.roll;
        if (sw.t >= 1) {
          sw.done = true;
          releaseSlot(s);
        }
      } else {
        const fast = s.state === 'cut';
        const kp = 1 - Math.exp(-dt * (fast ? 34 : s.state === 'hover' ? 18 : 6));
        s.pose.pos.lerp(s.goal.pos, kp);
        s.pose.yaw = angleLerp(s.pose.yaw, s.goal.yaw, 1 - Math.exp(-dt * (fast ? 14 : 8)));
        s.pose.tilt += (s.goal.tilt - s.pose.tilt) * (1 - Math.exp(-dt * 10));
        s.pose.roll = angleLerp(s.pose.roll, s.goal.roll, 1 - Math.exp(-dt * 8));
      }
      s.opacity += (s.goalOpacity - s.opacity) * (1 - Math.exp(-dt * 9));
      s.model.setOpacity(s.opacity);
      s.model.object.position.copy(s.pose.pos);
      poseQuat(s.pose, s.model.object.quaternion);
    }

    // fade guides
    for (const g of [...guidesRef.current]) {
      if (!g.fading) continue;
      g.fade -= dt * 2.2;
      g.mat.opacity = Math.max(0, g.fade) * 0.95;
      if (g.fade <= 0) disposeGuide(g);
    }
  });

  return (
    <>
      <primitive object={model.fixtures} />
      <primitive object={cutter.root} />
      <primitive object={objs.plates} />
      <primitive object={objs.knives} />
      <primitive object={objs.guides} />
    </>
  );
}
