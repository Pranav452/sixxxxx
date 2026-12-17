import * as THREE from 'three';

import { makeDoilyTexture, makeLetteringTexture, makeMatchbookTexture, makePolaroidTexture, makeSealTexture } from './canvas';
import { ContactShadows } from './contact';
import { enclosingCircle, fitLine, flip, inside, polyCentroid, prune, regionPolygon, segmentIn, sliceTip, worldToLocal, type Line } from './cutgeo';
import { BASE_Y, H, R, TEXT_BOX } from './dims';
import { disposeFlame, makeFlame, updateFlame, type Flame } from './flame';
import { GroundShadow } from './ground';
import { Knife } from './knife';
import { makeShared, MAX_PLANES, type SharedUniforms } from './materials';
import { makeNoise3D, makeNoiseTexture } from './noise';
import { buildKit, Piece, type CakeKit } from './parts';
import { BOOK, buildBook, buildCatcher, buildChromeEnvironment, buildDoily, buildEnvironment, buildLights, buildPlate, buildProps, DOILY_R, PLATE } from './set';

export type CakeEvent =
  | { type: 'ready' }
  | { type: 'cut'; count: number }
  | { type: 'served'; on: boolean }
  /** a double-tap on a piece too big for a plate (half the cake or more) */
  | { type: 'tooBig' }
  | { type: 'candles'; lit: boolean }
  | { type: 'history'; canUndo: boolean; cuts: number; pieces: number }
  | { type: 'interact' }
  /** a piece was picked up (press-and-hold) or put down */
  | { type: 'grab'; on: boolean };

export interface EngineOptions {
  mode?: 'live' | 'preview';
  quality?: 'high' | 'low';
  /** photo for the polaroid prop */
  polaroid?: string | null;
  onEvent?: (e: CakeEvent) => void;
  reducedMotion?: boolean;
  /** max device pixel ratio */
  maxDpr?: number;
}

interface Tween {
  t: number;
  dur: number;
  delay: number;
  fn: (k: number) => void;
  done?: () => void;
  ease: (x: number) => number;
}

type Action =
  | { kind: 'cut'; removed: Piece[]; added: Piece[]; before: Map<Piece, { x: number; z: number; rot: number }> }
  | { kind: 'serve'; piece: Piece; swapped: Piece | null };

interface Stroke {
  pts: [number, number][];
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  slot: 0 | 1;
}

const DEG = Math.PI / 180;
/** where the flat props go on phones (by mesh name, see set.ts) */
const PORTRAIT_PROPS: Record<string, { x: number; z: number; rot: number }> = {
  polaroid: { x: -1.72, z: -2.35, rot: 0.18 },
  matchbook: { x: -1.32, z: 2.42, rot: -0.3 },
  seal: { x: -0.12, z: 2.78, rot: 0.4 },
};
/** points that bound the cake on screen: the doily rim and the candle-flame tips */
const CAKE_BOUNDS: THREE.Vector3[] = (() => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45));
    pts.push(new THREE.Vector3(Math.cos(a) * 0.7, H + 0.68, Math.sin(a) * 0.7));
  }
  return pts;
})();
const PART = 0.032;
const ease = {
  outCubic: (x: number) => 1 - Math.pow(1 - x, 3),
  inOutCubic: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  outBack: (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2),
  inOutSine: (x: number) => -(Math.cos(Math.PI * x) - 1) / 2,
};
/** footprint area of a piece (shoelace) */
const polyArea = (poly: [number, number][]) => {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) / 2;
};
/** the plate takes anything up to (a little over) half the cake; the big remainder stays on the doily */
const tooBigForPlate = (poly: [number, number][]) => polyArea(poly) > Math.PI * R * R * 0.56;
/** how long a still press on a cut piece takes to pick it up */
const HOLD_MS = 280;

export class CakeEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  readonly mode: 'live' | 'preview';
  private opts: EngineOptions;
  private canvas: HTMLCanvasElement;
  private shared: SharedUniforms;
  private kit!: CakeKit;
  private root = new THREE.Group();
  private pieces: Piece[] = [];
  private history: Action[] = [];
  private cuts = 0;
  private contact: ContactShadows;
  private ground: GroundShadow;
  private flames: Flame[] = [];
  private knife: Knife | null = null;
  private lights!: ReturnType<typeof buildLights>;
  private plateTop = 0;
  private warm: Piece | null = null;
  private plateGroup: THREE.Group | null = null;
  private plateFoot: THREE.Mesh | null = null;
  private platePos = { x: PLATE.x, z: PLATE.z };
  /** where the plate currently stands and how big it is (it grows a little for bigger slices) */
  private plateNow = { x: PLATE.x, z: PLATE.z, s: 1 };
  private propsLayout: { mesh: THREE.Object3D; foot: THREE.Mesh; land: { x: number; z: number; rot: number }; port: { x: number; z: number; rot: number } }[] = [];
  private portrait: boolean | null = null;
  private tweens: Tween[] = [];
  private envTex: THREE.Texture | null = null;
  private chromeTex: THREE.Texture | null = null;
  private disposables: { dispose(): void }[] = [];
  private raf = 0;
  private last = 0;
  private time = 0;
  private dirty = true;
  private shadowDirty = true;
  private running = false;
  private disposed = false;
  private ready = false;
  private lit = true;
  private served: Piece | null = null;
  private strokes = new Map<number, Stroke>();
  private orbitId: number | null = null;
  private orbitLast = { x: 0, y: 0 };
  private lastTap = { t: 0, x: 0, y: 0 };
  /** press-and-hold on a piece picks it up; drop it on the plate to serve it, anywhere else it slides back */
  private grab: { id: number; piece: Piece; dx: number; dz: number; lift: number; from: { x: number; z: number; rot: number } } | null = null;
  private holdTimer = 0;
  private view = { yaw: 0, pitch: 34 * DEG, tYaw: 0, tPitch: 34 * DEG, dist: 6, fov: 30, target: new THREE.Vector3() };
  private size = { w: 1, h: 1, dpr: 1 };
  private dprCap: number;
  private perf = { acc: 0, n: 0 };
  /** adaptive resolution (debug: __cake.adaptive(false) pins the pixel ratio) */
  private adaptive = true;
  private lastRendered = false;
  private ray = new THREE.Raycaster();
  private cleanup: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, opts: EngineOptions = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.mode = opts.mode ?? 'live';
    this.dprCap = opts.maxDpr ?? 2;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      // MSAA only for low pixel ratios: at ≥ 1.5× the pixels are already fine, and on Apple GPUs multisampling
      // turns every clipped (discarding) slice draw into a very slow one (7+ slices: −50 % frame rate)
      antialias: Math.min(this.dprCap, window.devicePixelRatio || 1) < 1.5,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: this.mode === 'preview',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.shared = makeShared();
    this.contact = new ContactShadows(new THREE.Vector4(-3.6, -2.6, 7.6, 7.6), 512);
    this.shared.uContact.value = this.contact.texture;
    this.shared.uContactBox.value.copy(this.contact.box);
    this.ground = new GroundShadow(new THREE.Vector4(-5, -3.6, 9, 9), (opts.quality ?? 'high') === 'high' ? 640 : 448);
    this.shared.uGround.value = this.ground.texture;
    this.shared.uGroundBox.value.copy(this.ground.box);
    this.shared.uPreview.value = this.mode === 'preview' ? 1 : 0;
    this.root.position.y = BASE_Y;
    this.scene.add(this.root);
  }

  private emit(e: CakeEvent) {
    this.opts.onEvent?.(e);
  }

  /* ───────────────────────────── setup ───────────────────────────── */

  async init() {
    const r = this.renderer;
    const hi = (this.opts.quality ?? 'high') === 'high';
    const preview = this.mode === 'preview';
    this.shared.uNoise.value = makeNoiseTexture(r);
    this.shared.uNoise3.value = makeNoise3D(r, hi ? 96 : 64);
    this.shared.uDoily.value = makeDoilyTexture(hi ? 2048 : 1024);
    this.shared.uText.value = await makeLetteringTexture('6 months', TEXT_BOX.w / TEXT_BOX.h, '--ff-hand');
    if (this.disposed) return;
    this.envTex = buildEnvironment(r);
    this.chromeTex = buildChromeEnvironment(r);
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.36;
    this.lights = buildLights(this.scene, preview);

    this.kit = buildKit(this.shared, hi ? 'high' : 'low', preview);
    const doily = buildDoily(this.shared);
    this.scene.add(doily);
    this.track(doily);

    if (preview) {
      const catcher = buildCatcher(this.shared);
      this.scene.add(catcher);
      this.track(catcher);
    } else {
      const { book, shadow } = buildBook(this.shared);
      this.scene.add(book, shadow);
      this.track(book, shadow);
      const plate = buildPlate(this.shared, this.chromeTex);
      this.scene.add(plate.group);
      this.plateTop = plate.top;
      this.plateGroup = plate.group;
      this.track(plate.group);
      const polaroid = this.opts.polaroid ? await makePolaroidTexture(this.opts.polaroid) : null;
      if (this.disposed) return;
      const props = buildProps(this.shared, { polaroid, matchbook: makeMatchbookTexture(), seal: makeSealTexture() });
      this.scene.add(props);
      this.track(props);
      // contact footprints of the static set
      const disk = new THREE.Shape();
      disk.absarc(0, 0, PLATE.r * 0.62, 0, Math.PI * 2, false);
      this.plateFoot = this.contact.footprint(disk, 0.35, 0.6);
      props.children.forEach((c) => {
        const mesh = c as THREE.Mesh;
        mesh.geometry.computeBoundingBox();
        const bb = mesh.geometry.boundingBox!;
        const sh = new THREE.Shape();
        const w = (bb.max.x - bb.min.x) / 2;
        const d = (bb.max.z - bb.min.z) / 2;
        sh.moveTo(-w, -d);
        sh.lineTo(w, -d);
        sh.lineTo(w, d);
        sh.lineTo(-w, d);
        sh.closePath();
        const foot = this.contact.footprint(sh, 0.5, 0.15);
        const land = { x: mesh.position.x, z: mesh.position.z, rot: mesh.rotation.y };
        const port = PORTRAIT_PROPS[mesh.name] ?? land;
        this.propsLayout.push({ mesh, foot, land, port });
      });
      this.knife = new Knife(this.shared, this.chromeTex);
      this.scene.add(this.knife.group);
    }

    // flames (one per candle)
    this.kit.candles.forEach((c, i) => {
      const f = makeFlame(c.seed + i, this.shared.uTime, preview);
      f.group.position.copy(c.tip);
      this.flames.push(f);
    });

    this.setPieces([this.newPiece([])]);
    this.resize();
    const ro = new ResizeObserver(() => this.resize());
    if (this.canvas.parentElement) ro.observe(this.canvas.parentElement);
    this.cleanup.push(() => ro.disconnect());
    this.attachInput();
    this.installDebug();

    // compile every program before the first visible frame — including the ones only a cut, the knife or the
    // smoke will need — so cutting never stalls on a shader compile
    await this.warmUp();
    if (this.disposed) return;
    this.contact.render(r);
    this.shadowDirty = true;
    this.renderFrame();
    this.ready = true;
    this.emit({ type: 'ready' });
    this.emitHistory();
  }

  private async warmUp() {
    const r = this.renderer;
    const away = (o: THREE.Object3D) => o.traverse((c) => ((c as THREE.Mesh).frustumCulled = false));
    // a slice that builds every material variant a cut can ever need (warm = true)
    const temp = new Piece(
      this.kit,
      [
        { nx: 1, nz: 0, c: 0 },
        { nx: 0, nz: 1, c: 0 },
      ],
      true,
    );
    temp.setTransform(60, 0, 0, 0);
    away(temp.group);
    this.root.add(temp.group);
    const kn = this.knife?.group;
    if (kn) {
      kn.visible = true;
      kn.position.set(60, 0, 0);
      away(kn);
    }
    for (const f of this.flames) f.smoke.visible = true;
    try {
      await r.compileAsync(this.scene, this.camera);
    } catch {
      /* compileAsync unsupported → the render below compiles synchronously */
    }
    if (this.disposed) return;
    this.shadowDirty = true;
    this.renderFrame();
    // keep the warm-up slice alive but hidden: disposing its materials would release (destroy) the very
    // programs we just compiled, and the first real cut would compile them again
    temp.group.visible = false;
    this.warm = temp;
    if (kn) kn.visible = false;
    for (const f of this.flames) f.smoke.visible = false;
    this.contact.dirty = true;
  }

  private track(...objs: THREE.Object3D[]) {
    for (const o of objs) {
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) {
          this.disposables.push(m.geometry);
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mm of mats) {
            this.disposables.push(mm);
            const map = (mm as THREE.MeshStandardMaterial).map;
            if (map) this.disposables.push(map);
          }
        }
      });
    }
  }

  /* ───────────────────────────── pieces ───────────────────────────── */

  private newPiece(lines: Line[]) {
    const p = new Piece(this.kit, lines);
    const shape = new THREE.Shape();
    const poly = regionPolygon(lines, R + 0.05);
    poly.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
    shape.closePath();
    p.footprint = this.contact.footprint(shape, 1, 1);
    return p;
  }

  private setPieces(list: Piece[]) {
    for (const p of this.pieces) if (!list.includes(p)) this.root.remove(p.group);
    for (const p of list) {
      if (!p.group.parent) this.root.add(p.group);
      if (p.footprint && !p.footprint.parent) this.contact.scene.add(p.footprint);
      p.updatePlanes();
    }
    for (const p of this.pieces) if (!list.includes(p) && p.footprint) this.contact.scene.remove(p.footprint);
    this.pieces = list;
    // flames follow the piece that holds their candle
    for (const p of list) for (const ci of p.candleIdx) p.group.add(this.flames[ci].group);
    this.contact.dirty = true;
    this.shadowDirty = true;
    this.dirty = true;
  }

  private destroyPiece(p: Piece) {
    for (const ci of p.candleIdx) if (this.flames[ci].group.parent === p.group) p.group.remove(this.flames[ci].group);
    if (p.footprint) this.contact.remove(p.footprint);
    p.footprint = null;
    p.dispose();
  }

  /* ───────────────────────────── cutting ───────────────────────────── */

  /** cut along a world-space line through the cake; `dir` orients the knife (stroke start → end) */
  cutLine(lw: Line, dir: [number, number], animate = true): boolean {
    if (!this.ready) return false;
    const next: Piece[] = [];
    const removed: Piece[] = [];
    const added: Piece[] = [];
    const before = new Map<Piece, { x: number; z: number; rot: number }>();
    for (const p of this.pieces) {
      if (p.served) {
        next.push(p);
        continue;
      }
      const gp = p.group.position;
      const ll = worldToLocal(lw, gp.x, gp.z, p.group.rotation.y);
      const seg = segmentIn(ll, p.lines);
      if (!seg || seg.t1 - seg.t0 < 0.04) {
        next.push(p);
        continue;
      }
      const A = prune([...p.lines, ll]);
      const B = prune([...p.lines, flip(ll)]);
      if (A.length > MAX_PLANES || B.length > MAX_PLANES) {
        next.push(p);
        continue;
      }
      const pa = this.newPiece(A);
      const pb = this.newPiece(B);
      if (pa.area() < 0.012 || pb.area() < 0.012) {
        this.destroyPiece(pa);
        this.destroyPiece(pb);
        next.push(p);
        continue;
      }
      for (const [child, sgn] of [
        [pa, 1],
        [pb, -1],
      ] as const) {
        let hx = p.home.x + lw.nx * PART * sgn;
        let hz = p.home.z + lw.nz * PART * sgn;
        const len = Math.hypot(hx, hz);
        if (len > 0.085) {
          hx *= 0.085 / len;
          hz *= 0.085 / len;
        }
        child.home = { x: hx, z: hz, rot: p.home.rot };
        child.setTransform(gp.x, gp.y, gp.z, p.group.rotation.y);
      }
      before.set(p, { x: gp.x, z: gp.z, rot: p.group.rotation.y });
      removed.push(p);
      added.push(pa, pb);
      next.push(pa, pb);
    }
    if (!added.length) return false;
    this.setPieces(next);
    this.history.push({ kind: 'cut', removed, added, before });
    this.cuts++;
    const part = () => {
      for (const p of added) {
        if (!this.pieces.includes(p)) continue;
        const from = { x: p.group.position.x, z: p.group.position.z };
        this.tween(0.42, (k) => {
          p.setTransform(THREE.MathUtils.lerp(from.x, p.home.x, k), 0, THREE.MathUtils.lerp(from.z, p.home.z, k), p.home.rot);
          this.shadowDirty = true;
          this.contact.dirty = true;
        }, 0, ease.outCubic);
      }
    };
    if (animate && this.knife && !this.opts.reducedMotion) {
      // knife path: along the line, from beyond the near end (stroke start) to beyond the far end
      const p0x = -lw.c * lw.nx;
      const p0z = -lw.c * lw.nz;
      const half = Math.sqrt(Math.max(0.01, (R + 0.08) ** 2 - lw.c * lw.c));
      this.knife.start({
        p: new THREE.Vector2(p0x, p0z),
        d: new THREE.Vector2(dir[0], dir[1]),
        s0: -half - 0.05,
        s1: half + 0.1,
        onSliced: part,
      });
    } else part();
    this.emit({ type: 'cut', count: this.cuts });
    this.emitHistory();
    this.dirty = true;
    return true;
  }

  /** debug/QA: cut through two world xz points */
  cut(pts: [[number, number], [number, number]]) {
    const f = fitLine(pts);
    if (!f) return false;
    return this.cutLine(f.line, f.dir);
  }

  /** cut along a screen-space stroke (CSS px relative to the canvas) */
  cutScreen(pts: [[number, number], [number, number]]) {
    const w = pts.map(([x, y]) => this.screenToTop(x, y)).filter(Boolean) as [number, number][];
    if (w.length < 2) return false;
    const f = fitLine(w);
    if (!f || Math.abs(f.line.c) > R * 0.97) return false;
    return this.cutLine(f.line, f.dir);
  }

  /* ───────────────────────────── serving ───────────────────────────── */

  serve(i: number) {
    const p = this.pieces[i];
    if (p) this.servePiece(p);
  }

  private servePiece(p: Piece, record = true) {
    if (this.mode === 'preview' || this.pieces.length < 2) return;
    if (p.served) {
      this.unserve(p);
      if (record) this.history.push({ kind: 'serve', piece: p, swapped: null });
      this.emit({ type: 'served', on: false });
      this.emitHistory();
      return;
    }
    // the plate takes slices up to half the cake; the big remainder stays on the doily
    const enc = enclosingCircle(p.poly);
    if (tooBigForPlate(p.poly)) {
      this.wobble(p);
      this.emit({ type: 'tooBig' });
      return;
    }
    const swapped = this.served;
    if (swapped) this.unserve(swapped, false);
    // a plate just big enough for the piece (a quarter fits the dessert plate; a half gets a serving plate)
    const scale = THREE.MathUtils.clamp((enc.r + 0.06) / (PLATE.r * 0.88), 1, 1.48);
    const plate = this.placePlate(scale);
    // food-shot orientation: the tip of a wedge points at the lens, a little turned so the face the key light
    // falls on shows more; a slice with one cut face shows that face, turned a little off-axis
    const tip = sliceTip(p.lines);
    let dx: number;
    let dz: number;
    let turn: number;
    if (tip) {
      dx = tip.x - enc.x;
      dz = tip.z - enc.z;
      // the lit face ends up ~40° to the lens: thin wedges turn more, a quarter shows both faces
      turn = THREE.MathUtils.clamp(50 * DEG - tip.angle / 2, 8 * DEG, 40 * DEG);
    } else {
      let best = -1;
      dx = 0;
      dz = 1;
      p.lines.forEach((l, i) => {
        const sgm = segmentIn(
          l,
          p.lines.filter((_, j) => j !== i),
        );
        if (sgm && sgm.t1 - sgm.t0 > best) {
          best = sgm.t1 - sgm.t0;
          dx = -l.nx;
          dz = -l.nz;
        }
      });
      turn = 24 * DEG;
    }
    const cam = this.camera.position;
    const va = Math.atan2(cam.z - plate.z, cam.x - plate.x) + turn;
    const rot = Math.atan2(dz, dx) - va;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const tx = plate.x - (enc.x * cs + enc.z * sn);
    const tz = plate.z - (-enc.x * sn + enc.z * cs);
    const ty = this.plateTop - BASE_Y + 0.002;
    this.movePlate(plate.x, plate.z, scale, 0.7);
    this.moveTo(p, { x: tx, y: ty, z: tz, rot }, 0.95, 0.75);
    p.served = true;
    this.served = p;
    if (record) this.history.push({ kind: 'serve', piece: p, swapped });
    this.emit({ type: 'served', on: true });
    this.emitHistory();
  }

  /** where a plate of scale `s` stands: clear of the doily, as little over the page edge as possible */
  private placePlate(s: number) {
    const r = PLATE.r * s;
    const base = this.platePos;
    const d0 = Math.hypot(base.x, base.z);
    const need = Math.max(d0, DOILY_R + 0.05 + r);
    const a0 = Math.atan2(base.z, base.x);
    const edgeX = BOOK.spineX + BOOK.pageW;
    const edgeZ = BOOK.pageD / 2;
    let best = { x: base.x, z: base.z, over: Infinity };
    // swing toward the front of the page (more room there) only as far as needed
    for (let k = 0; k <= 12; k++) {
      const a = a0 + k * 2.2 * DEG;
      const x = Math.cos(a) * need;
      const z = Math.sin(a) * need;
      const over = Math.max(0, x + r - edgeX - 0.03) + Math.max(0, z + r - edgeZ - 0.03);
      if (over < best.over - 1e-4) best = { x, z, over };
      if (over <= 0) break;
    }
    return best;
  }

  private movePlate(x: number, z: number, s: number, dur: number) {
    const from = { ...this.plateNow };
    const to = { x, z, s };
    if (Math.abs(from.x - to.x) + Math.abs(from.z - to.z) + Math.abs(from.s - to.s) < 1e-4) return;
    this.plateNow = { ...to };
    this.tween(dur, (k) => {
      const px = THREE.MathUtils.lerp(from.x, to.x, k);
      const pz = THREE.MathUtils.lerp(from.z, to.z, k);
      const ps = THREE.MathUtils.lerp(from.s, to.s, k);
      this.plateGroup?.position.set(px, 0, pz);
      this.plateGroup?.scale.set(ps, 1, ps);
      this.plateFoot?.position.set(px, 0, pz);
      this.plateFoot?.scale.set(ps, 1, ps);
      this.shadowDirty = true;
      this.contact.dirty = true;
    }, 0, ease.inOutCubic);
  }

  /** a "no" nudge: the piece rocks on its base for a moment */
  private wobble(p: Piece) {
    const g = p.group;
    const x0 = g.position.x;
    const z0 = g.position.z;
    const r0 = g.rotation.y;
    this.tween(0.42, (k) => {
      const w = Math.sin(k * Math.PI * 4) * (1 - k) * 0.035;
      p.setTransform(x0, 0, z0, r0 + w);
      this.shadowDirty = true;
    }, 0, (x) => x);
  }

  private unserve(p: Piece, plateBack = true) {
    p.served = false;
    if (this.served === p) this.served = null;
    this.moveTo(p, { x: p.home.x, y: 0, z: p.home.z, rot: p.home.rot }, 0.85, 0.6);
    if (plateBack) this.movePlate(this.platePos.x, this.platePos.z, 1, 0.6);
  }

  private moveTo(p: Piece, to: { x: number; y: number; z: number; rot: number }, dur: number, lift: number) {
    const g = p.group;
    const from = { x: g.position.x, y: g.position.y, z: g.position.z, rot: g.rotation.y };
    let dr = to.rot - from.rot;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    this.tween(dur, (k) => {
      const y = THREE.MathUtils.lerp(from.y, to.y, k) + Math.sin(Math.PI * k) * lift;
      p.setTransform(THREE.MathUtils.lerp(from.x, to.x, k), y, THREE.MathUtils.lerp(from.z, to.z, k), from.rot + dr * ease.inOutSine(k));
      this.shadowDirty = true;
      this.contact.dirty = true;
    }, 0, ease.inOutCubic);
  }

  /* ───────────────────────────── history ───────────────────────────── */

  undo() {
    const a = this.history.pop();
    if (!a) return;
    if (a.kind === 'cut') {
      const next = this.pieces.filter((p) => !a.added.includes(p));
      for (const p of a.added) {
        if (this.served === p) {
          this.served = null;
          this.movePlate(this.platePos.x, this.platePos.z, 1, 0.5);
        }
        this.root.remove(p.group);
        this.destroyPiece(p);
      }
      for (const p of a.removed) {
        const b = a.before.get(p)!;
        p.footprint = p.footprint ?? null;
        if (!p.footprint) {
          const shape = new THREE.Shape();
          regionPolygon(p.lines, R + 0.05).forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
          shape.closePath();
          p.footprint = this.contact.footprint(shape, 1, 1);
        }
        p.setTransform(b.x, 0, b.z, b.rot);
        next.push(p);
      }
      this.setPieces(next);
      this.cuts = Math.max(0, this.cuts - 1);
    } else {
      const p = a.piece;
      if (p.served) this.unserve(p);
      else if (this.pieces.includes(p)) this.servePiece(p, false);
      if (a.swapped && this.pieces.includes(a.swapped)) this.servePiece(a.swapped, false);
    }
    this.emitHistory();
    this.dirty = true;
  }

  reset() {
    for (const a of this.history) if (a.kind === 'cut') for (const p of a.removed) if (!this.pieces.includes(p)) this.destroyPiece(p);
    this.history = [];
    for (const p of this.pieces) {
      this.root.remove(p.group);
      this.destroyPiece(p);
    }
    this.pieces = [];
    this.served = null;
    this.cuts = 0;
    this.movePlate(this.platePos.x, this.platePos.z, 1, 0.01);
    this.setPieces([this.newPiece([])]);
    this.emitHistory();
  }

  private emitHistory() {
    this.emit({ type: 'history', canUndo: this.history.length > 0, cuts: this.cuts, pieces: this.pieces.length });
  }

  /* ───────────────────────────── candles ───────────────────────────── */

  blow() {
    if (!this.lit) return;
    this.lit = false;
    this.flames.forEach((f, i) => {
      f.target = 0;
      f.delay = 0.05 + i * 0.07 + Math.random() * 0.12;
      f.smokeAge = -1;
    });
    this.emit({ type: 'candles', lit: false });
    this.dirty = true;
  }

  relight() {
    this.lit = true;
    this.flames.forEach((f, i) => {
      f.target = 1;
      f.delay = i * 0.12;
      f.smokeAge = -1;
      f.smoke.visible = false;
    });
    this.emit({ type: 'candles', lit: true });
    this.dirty = true;
  }

  get candlesLit() {
    return this.lit;
  }

  /* ───────────────────────────── view ───────────────────────────── */

  resize() {
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent?.clientWidth ?? window.innerWidth);
    const h = Math.max(1, parent?.clientHeight ?? window.innerHeight);
    const dpr = Math.min(this.dprCap, window.devicePixelRatio || 1);
    this.size = { w, h, dpr };
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.layoutSet(w / h < 1);
    this.frameCamera();
    this.dirty = true;
  }

  /** phones (portrait) get the plate and props in front of the cake, where the narrow frame can see them */
  private layoutSet(portrait: boolean) {
    if (this.mode === 'preview' || this.portrait === portrait) return;
    this.portrait = portrait;
    this.platePos = portrait ? { x: 1.02, z: 2.3 } : { x: PLATE.x, z: PLATE.z };
    this.plateNow = { x: this.platePos.x, z: this.platePos.z, s: 1 };
    this.plateGroup?.position.set(this.platePos.x, 0, this.platePos.z);
    this.plateGroup?.scale.set(1, 1, 1);
    this.plateFoot?.position.set(this.platePos.x, 0, this.platePos.z);
    this.plateFoot?.scale.set(1, 1, 1);
    for (const p of this.propsLayout) {
      const t = portrait ? p.port : p.land;
      p.mesh.position.x = t.x;
      p.mesh.position.z = t.z;
      p.mesh.rotation.y = t.rot;
      p.foot.position.set(t.x, 0, t.z);
      p.foot.rotation.y = t.rot;
    }
    if (this.served) {
      const p = this.served;
      p.served = false;
      this.served = null;
      this.servePiece(p, false);
    }
    this.contact.dirty = true;
    this.shadowDirty = true;
  }

  /**
   * Frame the default view so the whole cake (doily → flame tips) sits inside the safe area left free by the
   * title (top) and the buttons (bottom). Distance by bisection, then the target is nudged to centre it.
   */
  private frameCamera() {
    const { w, h } = this.size;
    const aspect = w / h;
    const v = this.view;
    const cam = this.camera;
    let safe: { t: number; b: number; l: number; r: number };
    if (this.mode === 'preview') {
      v.fov = 24;
      safe = { t: 0.02, b: 0.03, l: 0.02, r: 0.02 };
    } else if (aspect >= 1) {
      v.fov = 30;
      safe = { t: 0.25, b: 0.15, l: 0.14, r: 0.14 };
    } else {
      const k = THREE.MathUtils.clamp((1 - aspect) / 0.55, 0, 1);
      v.fov = THREE.MathUtils.lerp(38, 48, k);
      safe = { t: 0.2, b: 0.3, l: 0.05, r: 0.05 };
    }
    cam.fov = v.fov;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    const yaw = v.yaw;
    const pitch = v.pitch;
    v.yaw = 0;
    v.pitch = 34 * DEG;
    v.target.set(0, 0.62, 0);
    const pts = CAKE_BOUNDS;
    const box = () => {
      this.placeCamera();
      let x0 = 1;
      let y0 = 1;
      let x1 = -1;
      let y1 = -1;
      const q = new THREE.Vector3();
      for (const p of pts) {
        q.copy(p).project(cam);
        x0 = Math.min(x0, q.x);
        x1 = Math.max(x1, q.x);
        y0 = Math.min(y0, q.y);
        y1 = Math.max(y1, q.y);
      }
      // NDC → fractions from the top-left
      return { l: (x0 + 1) / 2, r: (x1 + 1) / 2, t: (1 - y1) / 2, b: (1 - y0) / 2 };
    };
    const availW = 1 - safe.l - safe.r;
    const availH = 1 - safe.t - safe.b;
    let lo = 2.5;
    let hi = 30;
    for (let i = 0; i < 26; i++) {
      v.dist = (lo + hi) / 2;
      const b = box();
      if (b.r - b.l > availW || b.b - b.t > availH) lo = v.dist;
      else hi = v.dist;
    }
    v.dist = hi;
    // centre the cake in the safe area (two passes of a small correction along the view's up/right)
    for (let k = 0; k < 3; k++) {
      const b = box();
      const dyFrac = aspect < 1 && this.mode !== 'preview' ? b.t - safe.t : (b.t + b.b) / 2 - (safe.t + (1 - safe.b)) / 2;
      const dxFrac = (b.l + b.r) / 2 - (safe.l + (1 - safe.r)) / 2;
      const worldPerFracY = 2 * v.dist * Math.tan((v.fov / 2) * DEG);
      const worldPerFracX = worldPerFracY * aspect;
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
      v.target.addScaledVector(up, -dyFrac * worldPerFracY).addScaledVector(right, dxFrac * worldPerFracX);
    }
    v.yaw = yaw;
    v.pitch = pitch;
    this.placeCamera();
  }

  private placeCamera() {
    const v = this.view;
    const cp = Math.cos(v.pitch);
    this.camera.position.set(v.target.x + Math.sin(v.yaw) * cp * v.dist, v.target.y + Math.sin(v.pitch) * v.dist, v.target.z + Math.cos(v.yaw) * cp * v.dist);
    this.camera.lookAt(v.target);
    this.camera.updateMatrixWorld();
  }

  setView(yawDeg: number, pitchDeg: number, immediate = true) {
    this.view.tYaw = THREE.MathUtils.clamp(yawDeg, -50, 50) * DEG;
    this.view.tPitch = THREE.MathUtils.clamp(pitchDeg, 22, 50) * DEG;
    if (immediate) {
      this.view.yaw = this.view.tYaw;
      this.view.pitch = this.view.tPitch;
      this.placeCamera();
    }
    this.dirty = true;
  }

  /** screen rect (CSS px, relative to the canvas) of the cake + doily, for the open/close transition */
  cakeRect() {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const q = new THREE.Vector3();
    for (const p of CAKE_BOUNDS) {
      q.copy(p).project(this.camera);
      const x = (q.x * 0.5 + 0.5) * this.size.w;
      const y = (-q.y * 0.5 + 0.5) * this.size.h;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /* ───────────────────────────── input ───────────────────────────── */

  private ndc(x: number, y: number) {
    return new THREE.Vector2((x / this.size.w) * 2 - 1, -(y / this.size.h) * 2 + 1);
  }

  /** CSS px → world xz on the plane of the cake top */
  private screenToTop(x: number, y: number): [number, number] | null {
    this.ray.setFromCamera(this.ndc(x, y), this.camera);
    const o = this.ray.ray.origin;
    const d = this.ray.ray.direction;
    const py = BASE_Y + H;
    if (Math.abs(d.y) < 1e-5) return null;
    const t = (py - o.y) / d.y;
    if (t <= 0) return null;
    return [o.x + d.x * t, o.z + d.z * t];
  }

  /** CSS px → world xz on a horizontal plane at height `py` */
  private screenToPlane(x: number, y: number, py: number): [number, number] | null {
    this.ray.setFromCamera(this.ndc(x, y), this.camera);
    const o = this.ray.ray.origin;
    const d = this.ray.ray.direction;
    if (Math.abs(d.y) < 1e-5) return null;
    const t = (py - o.y) / d.y;
    if (t <= 0) return null;
    return [o.x + d.x * t, o.z + d.z * t];
  }

  /* ───────────────────────────── pick up & put on the plate ───────────────────────────── */

  private beginGrab(id: number, p: Piece, x: number, y: number) {
    const hit = this.screenToPlane(x, y, BASE_Y + H * 0.55);
    if (!hit) return;
    const g = p.group;
    const grab = { id, piece: p, dx: g.position.x - hit[0], dz: g.position.z - hit[1], lift: 0, from: { x: g.position.x, z: g.position.z, rot: g.rotation.y } };
    this.grab = grab;
    this.tween(0.18, (k) => {
      if (this.grab !== grab) return;
      grab.lift = 0.16 * k;
      p.setTransform(g.position.x, grab.lift, g.position.z, g.rotation.y);
      this.shadowDirty = true;
      this.contact.dirty = true;
    }, 0, ease.outCubic);
    this.canvas.style.cursor = 'grabbing';
    try {
      navigator.vibrate?.(12);
    } catch {
      /* no haptics */
    }
    this.emit({ type: 'grab', on: true });
    this.dirty = true;
  }

  private dragGrab(x: number, y: number) {
    const gr = this.grab;
    if (!gr) return;
    const hit = this.screenToPlane(x, y, BASE_Y + H * 0.55);
    if (!hit) return;
    // keep it over the right-hand page
    const tx = THREE.MathUtils.clamp(hit[0] + gr.dx, BOOK.spineX + 0.6, BOOK.spineX + BOOK.pageW - 0.3);
    const tz = THREE.MathUtils.clamp(hit[1] + gr.dz, -BOOK.pageD / 2 + 0.4, BOOK.pageD / 2 - 0.4);
    gr.piece.setTransform(tx, gr.lift, tz, gr.piece.group.rotation.y);
    this.shadowDirty = true;
    this.contact.dirty = true;
    this.dirty = true;
  }

  private endGrab() {
    const gr = this.grab;
    if (!gr) return;
    this.grab = null;
    this.canvas.style.cursor = '';
    const p = gr.piece;
    p.group.updateMatrixWorld();
    const [cx, cz] = polyCentroid(p.poly);
    const c = new THREE.Vector3(cx, 0, cz).applyMatrix4(p.group.matrixWorld);
    const onPlate = Math.hypot(c.x - this.plateNow.x, c.z - this.plateNow.z) < PLATE.r * this.plateNow.s * 1.3;
    const tooBig = tooBigForPlate(p.poly);
    if (onPlate && !tooBig) this.servePiece(p);
    else {
      this.moveTo(p, { x: gr.from.x, y: 0, z: gr.from.z, rot: gr.from.rot }, 0.5, 0.06);
      if (onPlate) this.emit({ type: 'tooBig' });
    }
    this.emit({ type: 'grab', on: false });
    this.dirty = true;
  }

  /** which piece is under the pointer (nearest hit on its top or side, inside its half-planes) */
  pieceAt(x: number, y: number, margin = 0): Piece | null {
    this.ray.setFromCamera(this.ndc(x, y), this.camera);
    let best: Piece | null = null;
    let bestT = Infinity;
    const inv = new THREE.Matrix4();
    const ray = new THREE.Ray();
    for (const p of this.pieces) {
      p.group.updateMatrixWorld();
      inv.copy(p.group.matrixWorld).invert();
      ray.copy(this.ray.ray).applyMatrix4(inv);
      const o = ray.origin;
      const d = ray.direction;
      const rr = R + margin;
      // top
      if (Math.abs(d.y) > 1e-6) {
        const t = (H - o.y) / d.y;
        if (t > 0 && t < bestT) {
          const qx = o.x + d.x * t;
          const qz = o.z + d.z * t;
          if (qx * qx + qz * qz <= rr * rr && inside(p.lines, qx, qz, margin)) {
            best = p;
            bestT = t;
          }
        }
      }
      // side
      const a = d.x * d.x + d.z * d.z;
      const b = 2 * (o.x * d.x + o.z * d.z);
      const c = o.x * o.x + o.z * o.z - rr * rr;
      const disc = b * b - 4 * a * c;
      if (a > 1e-9 && disc >= 0) {
        for (const t of [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)]) {
          if (t <= 0 || t >= bestT) continue;
          const yy = o.y + d.y * t;
          const qx = o.x + d.x * t;
          const qz = o.z + d.z * t;
          if (yy >= -0.02 && yy <= H + 0.02 && inside(p.lines, qx, qz, margin)) {
            best = p;
            bestT = t;
          }
        }
      }
    }
    return best;
  }

  private local(e: PointerEvent | MouseEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private attachInput() {
    if (this.mode === 'preview') return;
    const c = this.canvas;
    c.style.touchAction = 'none';
    const down = (e: PointerEvent) => {
      if (!this.ready || this.grab) return;
      const { x, y } = this.local(e);
      this.emit({ type: 'interact' });
      // a stroke that starts on the cake or on its doily is a cut; anywhere else it orbits
      const onCake = this.pieceAt(x, y, 0.5);
      if (onCake && !onCake.served && this.strokes.size < 2) {
        const pt = this.screenToTop(x, y);
        const used = new Set([...this.strokes.values()].map((s) => s.slot));
        const slot: 0 | 1 = used.has(0) ? 1 : 0;
        this.strokes.set(e.pointerId, { pts: pt ? [pt] : [], sx: x, sy: y, ex: x, ey: y, slot });
        c.setPointerCapture(e.pointerId);
        // once the cake is cut, pressing and holding still on a piece picks it up instead of cutting
        const held = this.pieceAt(x, y, 0.05);
        if (held && this.pieces.length > 1 && this.strokes.size === 1) {
          window.clearTimeout(this.holdTimer);
          const id = e.pointerId;
          this.holdTimer = window.setTimeout(() => {
            const s = this.strokes.get(id);
            if (!s || this.strokes.size > 1 || Math.hypot(s.ex - s.sx, s.ey - s.sy) > 10) return;
            this.strokes.delete(id);
            this.updatePreview();
            this.beginGrab(id, held, s.ex, s.ey);
          }, HOLD_MS);
        }
      } else if (this.orbitId === null) {
        this.orbitId = e.pointerId;
        this.orbitLast = { x, y };
        c.setPointerCapture(e.pointerId);
      }
      this.dirty = true;
    };
    const move = (e: PointerEvent) => {
      const { x, y } = this.local(e);
      if (this.grab && this.grab.id === e.pointerId) {
        this.dragGrab(x, y);
        return;
      }
      const s = this.strokes.get(e.pointerId);
      if (s) {
        const pt = this.screenToTop(x, y);
        if (pt) s.pts.push(pt);
        s.ex = x;
        s.ey = y;
        this.updatePreview();
        this.dirty = true;
        return;
      }
      if (this.orbitId === e.pointerId) {
        const dx = x - this.orbitLast.x;
        const dy = y - this.orbitLast.y;
        this.orbitLast = { x, y };
        this.view.tYaw = THREE.MathUtils.clamp(this.view.tYaw - dx * 0.003, -50 * DEG, 50 * DEG);
        this.view.tPitch = THREE.MathUtils.clamp(this.view.tPitch + dy * 0.0024, 22 * DEG, 50 * DEG);
        this.dirty = true;
      }
    };
    const up = (e: PointerEvent) => {
      const { x, y } = this.local(e);
      window.clearTimeout(this.holdTimer);
      if (this.grab && this.grab.id === e.pointerId) {
        this.endGrab();
        try {
          c.releasePointerCapture(e.pointerId);
        } catch {
          /* already released */
        }
        return;
      }
      const s = this.strokes.get(e.pointerId);
      if (s) {
        this.strokes.delete(e.pointerId);
        const len = Math.hypot(s.ex - s.sx, s.ey - s.sy);
        if (len > 26 && s.pts.length >= 2) {
          const f = fitLine(s.pts);
          if (f && Math.abs(f.line.c) < R * 0.97) this.cutLine(f.line, f.dir);
        } else this.tap(x, y);
        this.updatePreview();
      } else if (this.orbitId === e.pointerId) {
        this.orbitId = null;
        if (Math.hypot(x - this.orbitLast.x, y - this.orbitLast.y) < 4) this.tap(x, y);
      }
      try {
        c.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
      this.dirty = true;
    };
    const dbl = (e: MouseEvent) => {
      const { x, y } = this.local(e);
      const p = this.pieceAt(x, y, 0.05);
      if (p) this.servePiece(p);
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('dblclick', dbl);
    this.cleanup.push(() => {
      window.clearTimeout(this.holdTimer);
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
      c.removeEventListener('dblclick', dbl);
    });
  }

  /** touch double-tap = serve (mouse uses dblclick) */
  private tap(x: number, y: number) {
    const now = performance.now();
    const isDouble = now - this.lastTap.t < 330 && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 36;
    this.lastTap = { t: isDouble ? 0 : now, x, y };
    if (isDouble && matchMedia('(pointer: coarse)').matches) {
      const p = this.pieceAt(x, y, 0.05);
      if (p) this.servePiece(p);
    }
  }

  private updatePreview() {
    const slots = [this.shared.uCut0.value, this.shared.uCut1.value];
    slots.forEach((v) => (v.w = 0));
    for (const s of this.strokes.values()) {
      if (s.pts.length < 2 || Math.hypot(s.ex - s.sx, s.ey - s.sy) < 12) continue;
      const f = fitLine(s.pts);
      if (!f) continue;
      slots[s.slot].set(f.line.nx, f.line.nz, f.line.c, Math.abs(f.line.c) < R * 0.97 ? 1 : 0.35);
    }
  }

  /* ───────────────────────────── loop ───────────────────────────── */

  private tween(dur: number, fn: (k: number) => void, delay = 0, e: (x: number) => number = ease.outCubic, done?: () => void) {
    this.tweens.push({ t: 0, dur, delay, fn, done, ease: e });
    this.dirty = true;
  }

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    this.dirty = true;
    const tick = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.step(dt, now);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private step(dt: number, now: number) {
    if (!this.ready) return;
    this.time += dt;
    let active = false;
    // tweens
    if (this.tweens.length) {
      active = true;
      for (const tw of this.tweens) {
        if (tw.delay > 0) {
          tw.delay -= dt;
          continue;
        }
        tw.t = Math.min(tw.dur, tw.t + dt);
        tw.fn(tw.ease(tw.t / tw.dur));
      }
      const fin = this.tweens.filter((t) => t.t >= t.dur);
      this.tweens = this.tweens.filter((t) => t.t < t.dur);
      for (const f of fin) f.done?.();
    }
    // orbit easing
    const v = this.view;
    const k = 1 - Math.exp(-dt * 9);
    if (Math.abs(v.tYaw - v.yaw) > 1e-4 || Math.abs(v.tPitch - v.pitch) > 1e-4) {
      v.yaw += (v.tYaw - v.yaw) * k;
      v.pitch += (v.tPitch - v.pitch) * k;
      this.placeCamera();
      active = true;
    }
    // knife
    if (this.knife?.update(dt)) active = true;
    // flames
    let life = 0;
    for (const f of this.flames) {
      if (updateFlame(f, dt, this.time)) active = true;
      life += f.life;
    }
    life /= Math.max(1, this.flames.length);
    this.shared.uCandle.value = life;
    if (this.lights) {
      const flick = 0.86 + 0.08 * Math.sin(this.time * 13.1) * Math.sin(this.time * 4.7) + 0.06 * Math.sin(this.time * 21.3);
      this.lights.candle.intensity = 0.55 * life * flick;
      // follow the candles (pieces may have moved)
      const c = new THREE.Vector3();
      let n = 0;
      for (const f of this.flames) {
        if (!f.group.parent) continue;
        c.add(f.group.getWorldPosition(new THREE.Vector3()));
        n++;
      }
      if (n) this.lights.candle.position.copy(c.divideScalar(n)).add(new THREE.Vector3(0, 0.22, 0.1));
    }
    if (this.strokes.size) active = true;
    if (!active && !this.dirty) {
      this.lastRendered = false;
      return;
    }
    this.dirty = false;
    this.shared.uTime.value = this.time;
    this.renderFrame();
    // adaptive resolution: if frames come slower than ~50 fps while animating, step the pixel ratio down
    if (this.adaptive && this.lastRendered && dt < 0.1) {
      this.perf.acc += dt;
      this.perf.n++;
      if (this.perf.n >= 48) {
        const avg = this.perf.acc / this.perf.n;
        this.perf = { acc: 0, n: 0 };
        if (avg > 1 / 50 && this.size.dpr > 1.25) {
          this.dprCap = Math.max(1.25, Math.round((this.size.dpr - 0.25) * 4) / 4);
          this.resize();
        }
      }
    }
    this.lastRendered = true;
    void now;
  }

  private renderFrame() {
    const r = this.renderer;
    if (this.contact.dirty) this.contact.render(r);
    const shadowUpdate = this.shadowDirty;
    if (this.shadowDirty) {
      r.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
    }
    r.render(this.scene, this.camera);
    // the soft page shadow follows the fresh shadow map (shown from the next frame on)
    if (shadowUpdate && this.lights) {
      this.ground.render(r, this.lights.key);
      this.dirty = true;
    }
  }

  /* ───────────────────────────── debug / QA ───────────────────────────── */

  stats() {
    const info = this.renderer.info;
    return {
      pieces: this.pieces.length,
      cuts: this.cuts,
      served: this.pieces.findIndex((p) => p.served),
      triangles: info.render.triangles,
      calls: info.render.calls,
      programs: info.programs?.length ?? 0,
      dpr: this.size.dpr,
      lit: this.lit,
      size: [this.size.w, this.size.h],
      pieceCentroids: this.pieces.map((p) => {
        const [cx, cz] = polyCentroid(p.poly);
        return [+(cx + p.group.position.x).toFixed(3), +(cz + p.group.position.z).toFixed(3)];
      }),
    };
  }

  /** project a world point to CSS px (handy for scripted QA strokes) */
  toScreen(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x * 0.5 + 0.5) * this.size.w, (-v.y * 0.5 + 0.5) * this.size.h];
  }

  private installDebug() {
    if (typeof window === 'undefined') return;
    const api = {
      cut: (p: [[number, number], [number, number]]) => this.cut(p),
      cutScreen: (p: [[number, number], [number, number]]) => this.cutScreen(p),
      serve: (i: number) => this.serve(i),
      undo: () => this.undo(),
      reset: () => this.reset(),
      blow: () => this.blow(),
      relight: () => this.relight(),
      stats: () => this.stats(),
      view: (yaw: number, pitch: number) => this.setView(yaw, pitch),
      /** QA close-ups: aim the camera at a world point (dist in cake units, angles in degrees, optional fov) */
      look: (x: number, y: number, z: number, dist: number, yaw: number, pitch: number, fov?: number) => {
        const v = this.view;
        v.target.set(x, y, z);
        v.dist = dist;
        v.yaw = v.tYaw = yaw * DEG;
        v.pitch = v.tPitch = pitch * DEG;
        if (fov) {
          this.camera.fov = fov;
          this.camera.updateProjectionMatrix();
        }
        this.placeCamera();
        this.dirty = true;
      },
      /** world position of the served slice's centre (or null) */
      servedAt: () => {
        const p = this.served;
        if (!p) return null;
        const [cx, cz] = polyCentroid(p.poly);
        const v = new THREE.Vector3(cx, H * 0.5, cz).applyMatrix4(p.group.matrixWorld);
        return [v.x, v.y, v.z];
      },
      toScreen: (x: number, y: number, z: number) => this.toScreen(x, y, z),
      rect: () => this.cakeRect(),
      adaptive: (on: boolean, dpr?: number) => {
        this.adaptive = on;
        if (dpr) {
          this.dprCap = dpr;
          this.resize();
        }
      },
      engine: this,
    };
    (window as unknown as { __cake?: typeof api }).__cake = api;
    this.cleanup.push(() => {
      const w = window as unknown as { __cake?: typeof api };
      if (w.__cake === api) delete w.__cake;
    });
  }

  dispose() {
    this.disposed = true;
    this.stop();
    for (const f of this.cleanup) f();
    for (const a of this.history) if (a.kind === 'cut') for (const p of a.removed) if (!this.pieces.includes(p)) p.dispose();
    for (const p of this.pieces) p.dispose();
    this.warm?.dispose();
    for (const f of this.flames) disposeFlame(f);
    this.knife?.dispose();
    this.kit?.dispose();
    this.contact.dispose();
    this.ground.dispose();
    for (const d of this.disposables) d.dispose();
    this.envTex?.dispose();
    this.chromeTex?.dispose();
    this.shared.uNoise.value?.dispose();
    const n3 = this.shared.uNoise3.value as (THREE.Texture & { __rt?: THREE.WebGL3DRenderTarget }) | null;
    if (n3?.__rt) n3.__rt.dispose();
    else n3?.dispose();
    this.shared.uDoily.value?.dispose();
    this.shared.uText.value?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
