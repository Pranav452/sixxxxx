import * as THREE from 'three';
import { Evaluator, SUBTRACTION, type Brush } from 'three-bvh-csg';
import { acceleratedRaycast, type MeshBVH } from 'three-mesh-bvh';

import type { CakeAttachment, CakeModel, CakePart } from '../types';
import { CakeBrush, ensureBVH, isPrepared, prepareCsgGeometry, type CsgGeometry } from './brush';
import { CUT, type Vec2 } from './config';
import {
  buildRibbonBrush,
  dominantCutDirection,
  mergeGrouped,
  meshStats,
  polylineHitsRect,
  splitComponents,
  type Component,
} from './geom';
import { closestOnPath } from './stroke';

/* ────────────────────────────────────────────────────────────────────────────
   CakeCutter — owns the cake's pieces and performs real CSG cuts.

   • Every piece = set of fragments (rest-space geometry) + attachments, placed in the
     world by T(pos)·Ry(yaw)·T(−pivot). Pieces only translate / rotate about +Y, so a
     vertical blade stays vertical in rest space and interiors shade correctly.
   • A cut runs as a time-sliced generator (a few ms per frame) and commits when the
     knife animation says so; the result is a new list of pieces + an undo snapshot.
   ──────────────────────────────────────────────────────────────────────────── */

let fragSeq = 1;
let pieceSeq = 1;

export interface Frag {
  id: number;
  part: CakePart;
  role: 'tier' | 'decoration';
  geometry: THREE.BufferGeometry;
  mesh: THREE.Mesh;
  bbox: THREE.Box3;
  center: THREE.Vector3;
  volume: number;
  /** connected shells: -1 = unknown */
  shells: number;
  /** created by the cutter → dispose when no state references it */
  owned: boolean;
}

interface Arc {
  from: THREE.Vector3;
  to: THREE.Vector3;
  yawFrom: number;
  yawTo: number;
  t: number;
  dur: number;
  height: number;
}

export class Piece {
  id = pieceSeq++;
  group = new THREE.Group();
  frags: Frag[] = [];
  atts: CakeAttachment[] = [];
  pivot = new THREE.Vector3();
  /** displayed world position of the pivot (excluding lift) */
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  target = new THREE.Vector3();
  yaw = 0;
  yawTarget = 0;
  lift = 0;
  liftTarget = 0;
  plate = -1;
  home: { pos: THREE.Vector3; yaw: number } | null = null;
  arc: Arc | null = null;
  restBox = new THREE.Box3();
  /** XZ footprint radius around the pivot (rest space) */
  radius = 0;
  volume = 0;
  dragging = false;
  wobble = 0;

  constructor() {
    this.group.name = 'cake-piece';
    this.group.matrixAutoUpdate = true;
  }

  recomputeBounds(): void {
    this.restBox.makeEmpty();
    let vol = 0;
    for (const f of this.frags) {
      this.restBox.union(f.bbox);
      if (f.role === 'tier') vol += f.volume;
    }
    this.volume = vol;
    let r = 0;
    for (const f of this.frags) {
      if (f.role !== 'tier') continue;
      const b = f.bbox;
      for (const x of [b.min.x, b.max.x])
        for (const z of [b.min.z, b.max.z]) r = Math.max(r, Math.hypot(x - this.pivot.x, z - this.pivot.z));
    }
    this.radius = r;
  }

  /** world matrix (rest → world) for the given pose */
  matrixFor(pos: THREE.Vector3, yaw: number, lift: number, out = new THREE.Matrix4()): THREE.Matrix4 {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const px = this.pivot.x;
    const pz = this.pivot.z;
    // R·pivot
    const rx = px * c + pz * s;
    const rz = -px * s + pz * c;
    out.makeRotationY(yaw);
    out.setPosition(pos.x - rx, pos.y + lift - this.pivot.y, pos.z - rz);
    return out;
  }

  applyTransform(): void {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const rx = this.pivot.x * c + this.pivot.z * s;
    const rz = -this.pivot.x * s + this.pivot.z * c;
    this.group.position.set(this.pos.x - rx, this.pos.y + this.lift - this.pivot.y, this.pos.z - rz);
    this.group.rotation.set(0, this.yaw, 0);
  }
}

interface PieceSpec {
  frags: Frag[];
  atts: CakeAttachment[];
  pivot: THREE.Vector3;
  /** rest → world at job time */
  matrix: THREE.Matrix4;
  parent: Piece;
  sep: THREE.Vector3;
  changed: boolean;
}

interface PieceSnap {
  frags: Frag[];
  atts: CakeAttachment[];
  pivot: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
  plate: number;
  home: { pos: THREE.Vector3; yaw: number } | null;
}

export interface CutReport {
  /** at least one piece separated */
  through: boolean;
  /** something was cut */
  cut: boolean;
  newPieces: number;
  /** pure compute time (ms) */
  ms: number;
  /** wall time from start to commit (ms) */
  wallMs: number;
  /** world-space point on the cut (for confetti etc.) */
  mid: THREE.Vector3;
  fragmentsCut: number;
}

interface CutTask {
  paths: Vec2[][];
  gate: () => boolean;
  resolve: (r: CutReport) => void;
  queuedAt: number;
}

export interface CakeCutterOptions {
  onChange?: () => void;
  onCommit?: (r: CutReport) => void;
}

interface Item {
  part: CakePart;
  role: 'tier' | 'decoration';
  /** whole, unchanged fragment (reuse it) */
  frag?: Frag;
  /** freshly split geometry */
  comp?: Component;
  bbox: THREE.Box3;
  center: THREE.Vector3;
  volume: number;
  geometry: THREE.BufferGeometry;
}

const _ray = new THREE.Ray();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _lray = new THREE.Ray();
const _lp = new THREE.Vector3();
const _w = new THREE.Vector3();
const _box = new THREE.Box3();
const IDENTITY = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);

function shortestAngle(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class CakeCutter {
  readonly root = new THREE.Group();
  pieces: Piece[] = [];
  readonly model: CakeModel;
  /** y of the board top (bottom of the bottom tier) in rest space */
  readonly boardY: number;
  readonly standRadius: number;
  readonly tableY: number;
  /** plate centres (world) and their top height */
  plates: { pos: THREE.Vector3; top: number; radius: number }[] = [];

  private evaluator = new Evaluator();
  private proxy = new CakeBrush();
  private knife = new CakeBrush();
  private initial: PieceSnap[] = [];
  private undoStack: PieceSnap[][] = [];
  private registry = new Set<Frag>();
  private queue: CutTask[] = [];
  private job: Generator<void, void, unknown> | null = null;
  private idle: Frag[] = [];
  private opts: CakeCutterOptions;
  private raycaster = new THREE.Raycaster();
  lastCutMs = 0;
  lastWallMs = 0;
  disposed = false;

  constructor(model: CakeModel, opts: CakeCutterOptions = {}) {
    this.model = model;
    this.opts = opts;
    this.root.name = 'cake-cutter';
    const ev = this.evaluator as unknown as {
      attributes: string[];
      useGroups: boolean;
      consolidateGroups: boolean;
      removeUnusedMaterials: boolean;
    };
    ev.attributes = ['position', 'normal'];
    ev.useGroups = true;
    ev.consolidateGroups = true;
    ev.removeUnusedMaterials = true;
    (this.raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;

    // board height = lowest tier bottom
    let boardY = Infinity;
    const frags: Frag[] = [];
    for (const part of model.parts) {
      const g = part.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const pos = g.attributes.position.array as Float32Array;
      const idx = g.index ? (g.index.array as ArrayLike<number>) : null;
      const stats = idx
        ? meshStats(pos, idx)
        : meshStats(pos, Array.from({ length: g.attributes.position.count }, (_, i) => i));
      const f = this.makeFrag(part, g, false, stats.bbox, stats.center, stats.volume);
      frags.push(f);
      if (part.role === 'tier') boardY = Math.min(boardY, stats.bbox.min.y);
    }
    this.boardY = Number.isFinite(boardY) ? boardY : 0;
    this.standRadius = model.dims.standRadius;
    this.tableY = model.dims.tableY;

    const piece = new Piece();
    piece.frags = frags;
    piece.atts = model.attachments.slice();
    const bottom = frags.find((f) => f.role === 'tier' && f.bbox.min.y <= this.boardY + 0.03);
    piece.pivot.set(bottom ? bottom.center.x : 0, 0, bottom ? bottom.center.z : 0);
    piece.pos.copy(piece.pivot);
    piece.target.copy(piece.pivot);
    this.attachPiece(piece);
    this.pieces = [piece];
    this.initial = this.snapshot();
    // prepare all parts for cutting in the background (bottom tier first)
    this.idle = frags.slice().sort((a, b) => (a.role === b.role ? b.volume - a.volume : a.role === 'tier' ? -1 : 1));
  }

  /* ───────────────────────── fragments & pieces ───────────────────────── */

  private makeFrag(
    part: CakePart,
    geometry: THREE.BufferGeometry,
    owned: boolean,
    bbox: THREE.Box3,
    center: THREE.Vector3,
    volume: number,
    shells = -1,
  ): Frag {
    const material = geometry.groups.length ? [part.exterior, part.interior] : part.exterior;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.raycast = acceleratedRaycast;
    mesh.name = part.name;
    const f: Frag = {
      id: fragSeq++,
      part,
      role: part.role,
      geometry,
      mesh,
      bbox,
      center,
      volume,
      shells,
      owned,
    };
    mesh.userData.frag = f;
    if (owned) this.registry.add(f);
    return f;
  }

  private attachPiece(p: Piece): void {
    p.group.clear();
    for (const f of p.frags) {
      f.mesh.userData.piece = p;
      p.group.add(f.mesh);
    }
    for (const a of p.atts) p.group.add(a.object);
    p.recomputeBounds();
    p.applyTransform();
    this.root.add(p.group);
  }

  private snapshot(): PieceSnap[] {
    return this.pieces.map((p) => ({
      frags: p.frags.slice(),
      atts: p.atts.slice(),
      pivot: p.pivot.clone(),
      pos: p.arc ? p.arc.to.clone() : p.target.clone(),
      yaw: p.arc ? p.arc.yawTo : p.yawTarget,
      plate: p.plate,
      home: p.home ? { pos: p.home.pos.clone(), yaw: p.home.yaw } : null,
    }));
  }

  private pushUndo(): void {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > CUT.undoDepth) this.undoStack.shift();
  }

  private restore(snaps: PieceSnap[], animate: boolean): void {
    const old = this.pieces;
    const next: Piece[] = [];
    const used = new Set<Piece>();
    for (const s of snaps) {
      // reuse a live piece with exactly the same fragments → animate it back
      const match = animate
        ? old.find((p) => !used.has(p) && p.frags.length === s.frags.length && p.frags.every((f, i) => f === s.frags[i]))
        : undefined;
      if (match) {
        used.add(match);
        match.atts = s.atts.slice();
        for (const a of match.atts) match.group.add(a.object);
        match.target.copy(s.pos);
        match.yawTarget = s.yaw;
        match.plate = s.plate;
        match.home = s.home ? { pos: s.home.pos.clone(), yaw: s.home.yaw } : null;
        match.arc = null;
        next.push(match);
        continue;
      }
      const p = new Piece();
      p.frags = s.frags.slice();
      p.atts = s.atts.slice();
      p.pivot.copy(s.pivot);
      p.pos.copy(s.pos);
      p.target.copy(s.pos);
      p.yaw = p.yawTarget = s.yaw;
      p.plate = s.plate;
      p.home = s.home ? { pos: s.home.pos.clone(), yaw: s.home.yaw } : null;
      next.push(p);
    }
    for (const p of old) if (!used.has(p)) this.root.remove(p.group);
    for (const p of next) if (!used.has(p)) this.attachPiece(p);
    else p.recomputeBounds();
    this.pieces = next;
    this.sweep();
    this.opts.onChange?.();
  }

  /** dispose fragments no state can reach anymore */
  private sweep(): void {
    const live = new Set<Frag>();
    const mark = (snaps: PieceSnap[]) => snaps.forEach((s) => s.frags.forEach((f) => live.add(f)));
    mark(this.initial);
    this.undoStack.forEach(mark);
    this.pieces.forEach((p) => p.frags.forEach((f) => live.add(f)));
    for (const f of this.registry) {
      if (live.has(f)) continue;
      this.registry.delete(f);
      const cg = f.geometry as CsgGeometry;
      cg.boundsTree = undefined;
      cg.halfEdges = undefined;
      cg.groupIndices = undefined;
      f.geometry.dispose();
      f.mesh.removeFromParent();
    }
    this.idle = this.idle.filter((f) => live.has(f));
  }

  get busy(): boolean {
    return !!this.job || this.queue.length > 0;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0 && !this.busy;
  }

  undo(): boolean {
    if (this.busy || !this.undoStack.length) return false;
    const s = this.undoStack.pop()!;
    this.restore(s, true);
    return true;
  }

  reset(): void {
    if (this.job) return;
    this.queue = [];
    this.undoStack = [];
    this.restore(this.initial, false);
  }

  /* ───────────────────────── queries ───────────────────────── */

  meshes(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const p of this.pieces)
      for (const f of p.frags) {
        // never fall back to brute-force raycasts on dense meshes
        if (!(f.geometry as CsgGeometry).boundsTree) ensureBVH(f.geometry);
        out.push(f.mesh);
      }
    return out;
  }

  /**
   * First cake-body (tier) surface along a world ray, ignoring decorations in front of it.
   * `top` = the hit is on an upward-facing top surface; `midY` = mid-height of the ray's run
   * through that tier (used to give strokes drawn across a tier's side a sensible depth).
   */
  tierProbe(ray: THREE.Ray): { point: THREE.Vector3; top: boolean; midY: number } | null {
    const tiers: THREE.Object3D[] = [];
    for (const p of this.pieces)
      for (const f of p.frags)
        if (f.role === 'tier') {
          if (!(f.geometry as CsgGeometry).boundsTree) ensureBVH(f.geometry);
          tiers.push(f.mesh);
        }
    this.raycaster.ray.copy(ray);
    this.raycaster.near = 0;
    this.raycaster.far = Infinity;
    const h = this.raycaster.intersectObjects(tiers, false)[0];
    if (!h) return null;
    const mesh = h.object as THREE.Mesh;
    const frag = mesh.userData.frag as Frag;
    const nY = h.face ? _w.copy(h.face.normal).transformDirection(mesh.matrixWorld).y : 1;
    _box.copy(frag.bbox).applyMatrix4(mesh.matrixWorld);
    const top = nY > 0.45 && h.point.y > _box.max.y - 0.09;
    let midY = h.point.y;
    const bvh = (frag.geometry as CsgGeometry).boundsTree;
    if (bvh) {
      _inv.copy(mesh.matrixWorld).invert();
      _lray.copy(ray).applyMatrix4(_inv);
      _lp.copy(h.point).applyMatrix4(_inv);
      _lray.origin.copy(_lp).addScaledVector(_lray.direction, 0.003);
      const exit = bvh.raycastFirst(_lray, THREE.DoubleSide);
      if (exit) {
        _w.copy(exit.point).applyMatrix4(mesh.matrixWorld);
        midY = (h.point.y + _w.y) * 0.5;
      }
    }
    return { point: h.point.clone(), top, midY };
  }

  /** first surface hit of a world ray against all pieces */
  raycast(ray: THREE.Ray): { point: THREE.Vector3; normal: THREE.Vector3; piece: Piece; frag: Frag } | null {
    this.raycaster.ray.copy(ray);
    this.raycaster.near = 0;
    this.raycaster.far = Infinity;
    const hits = this.raycaster.intersectObjects(this.meshes(), false);
    const h = hits[0];
    if (!h) return null;
    const frag = h.object.userData.frag as Frag;
    const piece = h.object.userData.piece as Piece;
    const normal = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    return { point: h.point.clone(), normal, piece, frag };
  }

  /** is the world XZ point above/inside any piece's footprint? */
  insideFootprint(x: number, z: number): boolean {
    _ray.origin.set(x, 50, z);
    _ray.direction.copy(DOWN);
    return !!this.raycast(_ray);
  }

  pieceAtScreenRay(ray: THREE.Ray): Piece | null {
    return this.raycast(ray)?.piece ?? null;
  }

  /* ───────────────────────── cutting ───────────────────────── */

  /**
   * Queue a cut along world-XZ sub-paths. `gate` decides when the result may appear
   * (e.g. after the knife sweep passes); compute starts immediately.
   */
  cut(paths: Vec2[][], gate: () => boolean = () => true): Promise<CutReport> {
    return new Promise((resolve) => {
      this.queue.push({ paths: paths.filter((p) => p.length >= 2), gate, resolve, queuedAt: performance.now() });
      this.opts.onChange?.();
    });
  }

  /** pump background work; call every frame */
  update(dt: number): void {
    if (this.disposed) return;
    const t0 = performance.now();
    const budget = CUT.frameBudget;
    if (!this.job && this.queue.length) {
      const task = this.queue.shift()!;
      this.job = this.cutJob(task);
    }
    if (this.job) {
      while (performance.now() - t0 < budget) {
        const r = this.job.next();
        if (r.done) {
          this.job = null;
          this.opts.onChange?.();
          break;
        }
      }
    } else if (this.idle.length) {
      // idle: prepare BVH / half-edges for fragments that may be cut next
      while (this.idle.length && performance.now() - t0 < budget * 0.6) {
        const f = this.idle.shift()!;
        if (!this.registry.has(f) && f.owned) continue;
        prepareCsgGeometry(f.geometry);
        if (f.shells < 0) f.shells = this.countShells(f);
      }
    }
    this.animate(dt);
  }

  private countShells(f: Frag): number {
    if (f.role === 'tier') return 1;
    const comps = splitComponents(f.geometry, (mi) => (mi === 1 ? 1 : 0));
    const n = comps.length;
    for (const c of comps) c.geometry.dispose();
    return n;
  }

  private *cutJob(task: CutTask): Generator<void, void, unknown> {
    let compute = 0;
    let t = performance.now();
    const lap = () => {
      const n = performance.now();
      compute += n - t;
      t = n;
    };
    const pauseClock = () => {
      lap();
    };
    const resumeClock = () => {
      t = performance.now();
    };

    let specs: PieceSpec[] = this.pieces.map((p) => ({
      frags: p.frags,
      atts: p.atts,
      pivot: p.pivot.clone(),
      matrix: p.matrixFor(p.pos, p.yaw, p.lift),
      parent: p,
      sep: new THREE.Vector3(),
      changed: false,
    }));

    let through = false;
    let anyCut = false;
    let fragsCut = 0;
    const mid = new THREE.Vector3();
    let midN = 0;

    for (const path of task.paths) {
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      for (const p of path) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
      }
      const next: PieceSpec[] = [];
      for (const spec of specs) {
        // world-space bounds of this piece
        const box = new THREE.Box3();
        for (const f of spec.frags) box.union(f.bbox);
        const wb = box.clone().applyMatrix4(spec.matrix);
        if (wb.max.x < minX - 0.01 || wb.min.x > maxX + 0.01 || wb.max.z < minZ - 0.01 || wb.min.z > maxZ + 0.01) {
          next.push(spec);
          continue;
        }
        // stroke into the piece's rest frame
        const inv = _m.copy(spec.matrix).invert();
        const local = path.map((p) => {
          _v.set(p.x, 0, p.z).applyMatrix4(inv);
          return { x: _v.x, z: _v.z };
        });
        const kg = buildRibbonBrush(local, box.min.y - CUT.below, box.max.y + CUT.above, CUT.kerf / 2, CUT.miterLimit);
        this.knife.geometry.dispose();
        this.knife.geometry = kg;
        prepareCsgGeometry(kg);
        this.knife.updateMatrixWorld();

        const results = new Map<Frag, { geometry: THREE.BufferGeometry; kindOf: (mi: number) => 0 | 1 }>();
        for (const f of spec.frags) {
          const b = f.bbox;
          if (!polylineHitsRect(local, b.min.x, b.min.z, b.max.x, b.max.z, CUT.kerf)) continue;
          if (!isPrepared(f.geometry)) {
            prepareCsgGeometry(f.geometry);
            lap();
            yield;
          }
          const bvh = (f.geometry as CsgGeometry).boundsTree as MeshBVH;
          if (!bvh.intersectsGeometry(kg, IDENTITY)) continue;
          // evaluate: fragment − blade (new faces get the part's interior material)
          this.proxy.geometry = f.geometry;
          this.proxy.material = f.mesh.material;
          this.knife.material = f.part.interior;
          this.proxy.updateMatrixWorld();
          let res: Brush | null = null;
          try {
            res = this.evaluator.evaluate(this.proxy, this.knife, SUBTRACTION) as Brush;
          } catch (err) {
            console.warn('[cake-cut] CSG failed for', f.part.name, err);
            res = null;
          }
          if (res) {
            const mats = (Array.isArray(res.material) ? res.material : [res.material]) as THREE.Material[];
            const interior = f.part.interior;
            results.set(f, { geometry: res.geometry, kindOf: (mi) => (mats[mi] === interior ? 1 : 0) });
            fragsCut++;
          }
          lap();
          yield;
        }
        this.proxy.geometry = new THREE.BufferGeometry();
        if (!results.size) {
          next.push(spec);
          continue;
        }
        anyCut = true;
        // cut midpoint (world) for effects
        const c = new THREE.Vector3();
        for (const [f] of results) c.add(f.center);
        c.divideScalar(results.size);
        const pm = path[Math.floor(path.length / 2)];
        mid.add(_v.set(pm.x, c.clone().applyMatrix4(spec.matrix).y, pm.z));
        midN++;

        const out: PieceSpec[] = yield* this.regroup(spec, results, path);
        if (out.length > 1) through = true;
        lap();
        next.push(...out);
      }
      specs = next;
      this.knife.geometry.dispose();
      this.knife.geometry = new THREE.BufferGeometry();
      yield;
    }

    lap();
    // wait for the knife to pass before revealing
    pauseClock();
    while (!task.gate()) yield;
    resumeClock();

    const report: CutReport = {
      through,
      cut: anyCut,
      newPieces: 0,
      ms: 0,
      wallMs: 0,
      mid: midN ? mid.divideScalar(midN) : new THREE.Vector3(),
      fragmentsCut: fragsCut,
    };
    if (anyCut) {
      this.pushUndo();
      const old = this.pieces;
      const next: Piece[] = [];
      const keep = new Set<Piece>();
      let created = 0;
      for (const s of specs) {
        if (!s.changed) {
          next.push(s.parent);
          keep.add(s.parent);
          continue;
        }
        created++;
        const par = s.parent;
        const p = new Piece();
        p.frags = s.frags;
        p.atts = s.atts;
        p.pivot.copy(s.pivot);
        // inherit the parent's pose for the new pivot
        const d = _v.copy(s.pivot).sub(par.pivot);
        const cy = Math.cos(par.yaw), sy = Math.sin(par.yaw);
        p.pos.set(par.pos.x + d.x * cy + d.z * sy, par.pos.y, par.pos.z - d.x * sy + d.z * cy);
        const cyt = Math.cos(par.yawTarget), syt = Math.sin(par.yawTarget);
        p.target.set(par.target.x + d.x * cyt + d.z * syt, par.target.y, par.target.z - d.x * syt + d.z * cyt);
        p.target.add(s.sep);
        p.vel.copy(par.vel);
        p.yaw = par.yaw;
        p.yawTarget = par.yawTarget;
        p.lift = par.lift;
        p.plate = par.plate;
        p.home = par.home ? { pos: par.home.pos.clone().add(s.sep), yaw: par.home.yaw } : null;
        next.push(p);
      }
      for (const p of old) if (!keep.has(p)) this.root.remove(p.group);
      for (const p of next) if (!keep.has(p)) this.attachPiece(p);
      this.pieces = next;
      for (const p of next) if (!keep.has(p)) for (const f of p.frags) if (!isPrepared(f.geometry)) this.idle.push(f);
      this.sweep();
      report.newPieces = created;
    }
    lap();
    report.ms = compute;
    report.wallMs = performance.now() - task.queuedAt;
    this.lastCutMs = compute;
    this.lastWallMs = report.wallMs;
    task.resolve(report);
    this.opts.onCommit?.(report);
    this.opts.onChange?.();
  }

  /** split cut / multi-shell fragments into components and regroup them into pieces */
  private *regroup(
    spec: PieceSpec,
    results: Map<Frag, { geometry: THREE.BufferGeometry; kindOf: (mi: number) => 0 | 1 }>,
    worldPath: Vec2[],
  ): Generator<void, PieceSpec[], unknown> {
    const items: Item[] = [];
    const kindFrag = (mi: number): 0 | 1 => (mi === 1 ? 1 : 0);
    const tiny = (c: Component) => {
      const s = c.bbox.getSize(_v);
      return c.tris < 4 || Math.abs(c.volume) < 4e-9 || Math.max(s.x, s.y, s.z) < 0.0025;
    };
    const whole = (f: Frag): Item => ({
      part: f.part,
      role: f.role,
      frag: f,
      bbox: f.bbox,
      center: f.center,
      volume: f.volume,
      geometry: f.geometry,
    });
    const compItem = (f: Frag, c: Component): Item => ({
      part: f.part,
      role: f.role,
      comp: c,
      bbox: c.bbox,
      center: c.center,
      volume: c.volume,
      geometry: c.geometry,
    });
    const splitUncut = (f: Frag) => {
      if (f.shells < 0) f.shells = this.countShells(f);
      if (f.shells <= 1) {
        items.push(whole(f));
        return false;
      }
      for (const c of splitComponents(f.geometry, kindFrag)) items.push(compItem(f, c));
      return true;
    };
    // 1. cut fragments → components (slivers dropped)
    for (const f of spec.frags) {
      const res = results.get(f);
      if (!res) continue;
      const comps = splitComponents(res.geometry, res.kindOf);
      res.geometry.dispose();
      for (const c of comps) {
        if (tiny(c)) c.geometry.dispose();
        else items.push(compItem(f, c));
      }
      yield;
    }
    // 2. untouched tier fragments (tiers decide how the piece separates)
    for (const f of spec.frags) if (!results.has(f) && f.role === 'tier' && splitUncut(f)) yield;

    const tiers = items.filter((i) => i.role === 'tier').sort((a, b) => a.bbox.min.y - b.bbox.min.y);
    let roots = tiers.filter((i) => i.bbox.min.y <= this.boardY + 0.03);
    if (!roots.length && tiers.length) roots = [tiers.reduce((a, b) => (b.volume > a.volume ? b : a))];

    // 3. untouched decorations: whole if the piece stays together, else split into shells
    for (const f of spec.frags) {
      if (results.has(f) || f.role === 'tier') continue;
      if (roots.length <= 1) items.push(whole(f));
      else if (splitUncut(f)) yield;
    }
    const decos = items.filter((i) => i.role !== 'tier');

    // BVHs for raycast-based assignment
    for (const t of tiers) {
      if (!(t.geometry as CsgGeometry).boundsTree) {
        ensureBVH(t.geometry);
        yield;
      }
    }

    const owner = new Map<Item, number>();
    roots.forEach((r, i) => owner.set(r, i));

    if (roots.length > 1) {
      const assigned: Item[] = roots.slice();
      for (const t of tiers) {
        if (owner.has(t)) continue;
        owner.set(t, this.vote(t, assigned, owner));
        assigned.push(t);
      }
      for (const d of decos) owner.set(d, this.vote(d, tiers, owner));
    } else {
      for (const i of items) owner.set(i, 0);
    }

    const attOwner = new Map<CakeAttachment, number>();
    for (const a of spec.atts) {
      if (roots.length <= 1) {
        attOwner.set(a, 0);
        continue;
      }
      attOwner.set(a, this.votePoints([a.anchor], tiers, owner, a.anchor));
    }

    const groups = Math.max(1, roots.length);
    const out: PieceSpec[] = [];
    for (let r = 0; r < groups; r++) {
      const its = items.filter((i) => (owner.get(i) ?? 0) === r);
      if (!its.length) continue;
      const byPart = new Map<CakePart, Item[]>();
      for (const i of its) {
        const l = byPart.get(i.part);
        if (l) l.push(i);
        else byPart.set(i.part, [i]);
      }
      const frags: Frag[] = [];
      for (const [part, list] of byPart) {
        if (list.length === 1 && list[0].frag) {
          frags.push(list[0].frag);
          continue;
        }
        if (list.length === 1 && list[0].comp) {
          const c = list[0].comp;
          frags.push(this.makeFrag(part, c.geometry, true, c.bbox, c.center, c.volume, 1));
          continue;
        }
        const geo = mergeGrouped(list.map((i) => i.geometry));
        for (const i of list) if (i.comp) i.comp.geometry.dispose();
        const pa = geo.attributes.position.array as Float32Array;
        const st = meshStats(pa, geo.index!.array as Uint32Array);
        frags.push(this.makeFrag(part, geo, true, st.bbox, st.center, st.volume, list.length));
        yield;
      }
      const rootItem = roots[r] ?? its[0];
      const pivot = new THREE.Vector3(rootItem.center.x, 0, rootItem.center.z);
      const atts = spec.atts.filter((a) => (attOwner.get(a) ?? 0) === r);
      out.push({
        frags,
        atts,
        pivot,
        matrix: spec.matrix,
        parent: spec.parent,
        sep: spec.sep.clone(),
        changed: true,
      });
    }
    // drop the unused component geometries of other roots? (all were consumed above)

    if (out.length > 1) {
      // spring apart along the stroke normal
      for (const s of out) {
        const wc = _v.copy(s.pivot).applyMatrix4(s.matrix);
        const q = closestOnPath(worldPath, { x: wc.x, z: wc.z });
        let dx = wc.x - q.x;
        let dz = wc.z - q.z;
        const l = Math.hypot(dx, dz);
        if (l < 1e-6) {
          dx = 0;
          dz = 0;
        } else {
          dx /= l;
          dz /= l;
        }
        s.sep.x += dx * CUT.separation;
        s.sep.z += dz * CUT.separation;
      }
    }
    return out;
  }

  /** majority vote of downward rays from sample points of `item` against `targets` */
  private vote(item: Item, targets: Item[], owner: Map<Item, number>): number {
    const g = item.geometry;
    const pos = g.attributes.position.array as Float32Array;
    const vc = g.attributes.position.count;
    const samples: THREE.Vector3[] = [item.center.clone()];
    const K = 8;
    for (let k = 0; k < K && vc > 0; k++) {
      const i = Math.floor(((k + 0.5) / K) * vc);
      const p = new THREE.Vector3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
      p.lerp(item.center, 0.35);
      samples.push(p);
    }
    return this.votePoints(samples, targets, owner, item.center);
  }

  private votePoints(samples: THREE.Vector3[], targets: Item[], owner: Map<Item, number>, center: THREE.Vector3): number {
    const votes = new Map<number, number>();
    for (const s of samples) {
      _ray.origin.set(s.x, 50, s.z);
      _ray.direction.copy(DOWN);
      let best = Infinity;
      let bestOwner = -1;
      for (const t of targets) {
        const b = t.bbox;
        if (s.x < b.min.x || s.x > b.max.x || s.z < b.min.z || s.z > b.max.z) continue;
        const bvh = (t.geometry as CsgGeometry).boundsTree;
        if (!bvh) continue;
        const hit = bvh.raycastFirst(_ray, THREE.DoubleSide);
        if (hit && hit.distance < best) {
          best = hit.distance;
          bestOwner = owner.get(t) ?? -1;
        }
      }
      if (bestOwner >= 0) votes.set(bestOwner, (votes.get(bestOwner) ?? 0) + 1);
    }
    if (votes.size) {
      let w = -1;
      let o = 0;
      for (const [k, v] of votes)
        if (v > w) {
          w = v;
          o = k;
        }
      return o;
    }
    // nothing beneath → nearest surface
    let best = Infinity;
    let bestOwner = 0;
    for (const t of targets) {
      const bvh = (t.geometry as CsgGeometry).boundsTree;
      if (!bvh || !owner.has(t)) continue;
      const hit = bvh.closestPointToPoint(center);
      if (hit && hit.distance < best) {
        best = hit.distance;
        bestOwner = owner.get(t)!;
      }
    }
    return bestOwner;
  }

  /* ───────────────────────── moving & serving ───────────────────────── */

  beginDrag(p: Piece): void {
    this.pushUndo();
    p.dragging = true;
    p.liftTarget = 0.05;
    p.arc = null;
  }

  /** move a piece's pivot to world XZ (clamped to the stand / its plate) */
  dragTo(p: Piece, x: number, z: number): void {
    if (p.plate >= 0) {
      const pl = this.plates[p.plate];
      const max = Math.max(0, pl.radius * 0.55);
      let dx = x - pl.pos.x;
      let dz = z - pl.pos.z;
      const l = Math.hypot(dx, dz);
      if (l > max) {
        dx *= max / l;
        dz *= max / l;
      }
      p.target.set(pl.pos.x + dx, p.target.y, pl.pos.z + dz);
      return;
    }
    const max = Math.max(0, this.standRadius - p.radius * 0.82);
    const l = Math.hypot(x, z);
    if (l > max) {
      x *= max / l;
      z *= max / l;
    }
    p.target.set(x, p.target.y, z);
  }

  endDrag(p: Piece): void {
    p.dragging = false;
    p.liftTarget = 0;
    // drop the undo entry if nothing moved
    const last = this.undoStack[this.undoStack.length - 1];
    if (last) {
      const s = last.find((q) => q.frags.length === p.frags.length && q.frags.every((f, i) => f === p.frags[i]));
      if (s && s.pos.distanceTo(p.target) < 1e-3 && Math.abs(s.yaw - p.yawTarget) < 1e-3) this.undoStack.pop();
    }
    this.opts.onChange?.();
  }

  /** can this piece be served on a plate? */
  servable(p: Piece): boolean {
    if (this.pieces.length < 2) return false;
    return p.radius < 0.95 && p.volume > 0;
  }

  /** lift a piece in an arc onto a free dessert plate, cut face toward `camPos` */
  serve(p: Piece, camPos: THREE.Vector3): boolean {
    if (p.plate >= 0) return this.unserve(p);
    if (!this.servable(p)) {
      p.wobble = 1;
      return false;
    }
    const taken = new Set(this.pieces.map((q) => q.plate).filter((i) => i >= 0));
    let best = -1;
    let bestD = Infinity;
    this.plates.forEach((pl, i) => {
      if (taken.has(i)) return;
      const d = Math.hypot(pl.pos.x - p.pos.x, pl.pos.z - p.pos.z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0) {
      p.wobble = 1;
      return false;
    }
    this.pushUndo();
    const pl = this.plates[best];
    // orientation: dominant cut face toward the camera, slightly turned (3/4 view)
    let yawTo = p.yawTarget;
    let dir: THREE.Vector2 | null = null;
    let bestArea = 0;
    for (const f of p.frags) {
      if (f.role !== 'tier' || !f.geometry.groups.some((g) => g.materialIndex === 1)) continue;
      const d = dominantCutDirection(f.geometry);
      const a = f.volume;
      if (d && a > bestArea) {
        bestArea = a;
        dir = d;
      }
    }
    if (dir) {
      const toCam = Math.atan2(camPos.x - pl.pos.x, camPos.z - pl.pos.z);
      const restAng = Math.atan2(dir.x, dir.y);
      yawTo = toCam - restAng + 0.38;
      yawTo = p.yaw + shortestAngle(p.yaw, yawTo);
    }
    p.home = { pos: p.target.clone(), yaw: p.yawTarget };
    p.plate = best;
    // keep the piece's footprint centred on the plate: centre of the rest bbox → plate centre
    const to = new THREE.Vector3(pl.pos.x, pl.top, pl.pos.z);
    const bc = p.restBox.getCenter(new THREE.Vector3());
    const off = new THREE.Vector3(bc.x - p.pivot.x, 0, bc.z - p.pivot.z);
    const c = Math.cos(yawTo), s = Math.sin(yawTo);
    to.x -= off.x * c + off.z * s;
    to.z -= -off.x * s + off.z * c;
    p.arc = { from: p.pos.clone(), to, yawFrom: p.yaw, yawTo, t: 0, dur: 1.15, height: 0.75 };
    p.target.copy(to);
    p.yawTarget = yawTo;
    this.opts.onChange?.();
    return true;
  }

  unserve(p: Piece): boolean {
    if (p.plate < 0 || !p.home) return false;
    this.pushUndo();
    const to = p.home.pos.clone();
    p.arc = { from: p.pos.clone(), to, yawFrom: p.yaw, yawTo: p.home.yaw, t: 0, dur: 1.0, height: 0.6 };
    p.target.copy(to);
    p.yawTarget = p.home.yaw;
    p.plate = -1;
    p.home = null;
    this.opts.onChange?.();
    return true;
  }

  /* ───────────────────────── animation ───────────────────────── */

  private animate(dt: number): void {
    const h = Math.min(dt, 1 / 30);
    for (const p of this.pieces) {
      if (p.arc) {
        const a = p.arc;
        a.t = Math.min(1, a.t + h / a.dur);
        const e = easeInOut(a.t);
        p.pos.lerpVectors(a.from, a.to, e);
        p.pos.y += Math.sin(Math.PI * e) * a.height;
        p.yaw = a.yawFrom + (a.yawTo - a.yawFrom) * e;
        p.vel.set(0, 0, 0);
        if (a.t >= 1) {
          p.arc = null;
          p.pos.copy(a.to);
          p.yaw = a.yawTo;
        }
      } else {
        // critically-damped-ish spring toward the target (slight overshoot = "springs apart")
        const k = p.dragging ? 520 : 260;
        const c = p.dragging ? 44 : 22;
        const ax = (p.target.x - p.pos.x) * k - p.vel.x * c;
        const ay = (p.target.y - p.pos.y) * k - p.vel.y * c;
        const az = (p.target.z - p.pos.z) * k - p.vel.z * c;
        p.vel.x += ax * h;
        p.vel.y += ay * h;
        p.vel.z += az * h;
        p.pos.x += p.vel.x * h;
        p.pos.y += p.vel.y * h;
        p.pos.z += p.vel.z * h;
        p.yaw += shortestAngle(p.yaw, p.yawTarget) * (1 - Math.exp(-h * 10));
      }
      p.lift += (p.liftTarget - p.lift) * (1 - Math.exp(-h * 14));
      let wob = 0;
      if (p.wobble > 0) {
        p.wobble = Math.max(0, p.wobble - h * 1.6);
        wob = Math.sin((1 - p.wobble) * Math.PI * 6) * 0.03 * p.wobble;
      }
      const yaw = p.yaw;
      p.yaw += wob;
      p.applyTransform();
      p.yaw = yaw;
    }
  }

  /* ───────────────────────── stats & cleanup ───────────────────────── */

  stats() {
    let tris = 0;
    let frags = 0;
    for (const p of this.pieces)
      for (const f of p.frags) {
        frags++;
        tris += (f.geometry.index ? f.geometry.index.count : f.geometry.attributes.position.count) / 3;
      }
    return {
      pieces: this.pieces.length,
      fragments: frags,
      triangles: Math.round(tris),
      undo: this.undoStack.length,
      busy: this.busy,
      queued: this.queue.length,
      idlePending: this.idle.length,
      lastCutMs: Math.round(this.lastCutMs),
      lastWallMs: Math.round(this.lastWallMs),
      owned: this.registry.size,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.job = null;
    this.queue = [];
    for (const f of this.registry) f.geometry.dispose();
    this.registry.clear();
    this.knife.geometry.dispose();
    this.root.clear();
    // original part geometries keep their caches; the model disposes them
    for (const part of this.model.parts) {
      const cg = part.geometry as CsgGeometry;
      cg.boundsTree = undefined;
      cg.halfEdges = undefined;
      cg.groupIndices = undefined;
    }
  }
}
