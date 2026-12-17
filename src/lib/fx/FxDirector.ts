import * as THREE from 'three';

import { sfx } from '@/lib/audio/sfx';
import { bus, type FxEvent } from '@/lib/bus';

import { BalloonSystem } from './balloons/BalloonSystem';
import { ConfettiSystem } from './confetti/ConfettiSystem';
import { createFxEnvironment } from './core/environment';
import { clamp, rand } from './core/random';
import type { FxQuality } from './core/types';
import { FireworksSystem, type LaunchSite } from './fireworks/FireworksSystem';
import { FlowerSystem } from './flowers/FlowerSystem';
import { fxOccluder } from './occluder';

export interface FxDirectorOptions {
  quality?: FxQuality;
  reducedMotion?: boolean;
  /** listen to the global bus (default true) */
  listen?: boolean;
}

const FOV = 35;
const PX_PER_UNIT = 100;

export function detectQuality(): FxQuality {
  if (typeof window === 'undefined') return 'high';
  const q = new URLSearchParams(window.location.search).get('quality');
  if (q === 'low' || q === 'medium' || q === 'high') return q;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 640;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (coarse || small) return cores >= 6 ? 'medium' : 'low';
  return cores >= 4 ? 'high' : 'medium';
}

const IGNORE =
  'a,button,input,textarea,select,label,summary,[role="button"],[role="slider"],[contenteditable="true"],canvas,[data-fx-ignore]';

/**
 * Owns the global transparent FX canvas: renderer, camera, environment and all systems,
 * and translates bus events into choreography. Framework-agnostic.
 *
 * World units: on the z = 0 plane, 1 unit = 100 CSS px; the camera looks down −Z.
 */
export class FxDirector {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly flowers: FlowerSystem;
  readonly confetti: ConfettiSystem;
  readonly fireworks: FireworksSystem;
  readonly balloons: BalloonSystem;
  readonly quality: FxQuality;

  private env: { texture: THREE.Texture; dispose(): void };
  private canvas: HTMLCanvasElement;
  private reduced: boolean;
  private W = 1;
  private H = 1;
  private D = 17;
  private dpr = 1;
  private maxDpr = 1.5;
  private raf = 0;
  private running = false;
  private last = 0;
  private t = 0;
  private jobs: { at: number; fn: () => void }[] = [];
  private offBus: (() => void) | null = null;
  private ro: ResizeObserver | null = null;
  private slowFrames = 0;
  private idleFrames = 0;
  private disposed = false;
  /** depth-only plane mirroring fxOccluder (e.g. the intro card): petals behind it stay hidden */
  private occluder: THREE.Mesh;
  timeScale = 1;

  constructor(canvas: HTMLCanvasElement, opts: FxDirectorOptions = {}) {
    this.canvas = canvas;
    this.quality = opts.quality ?? detectQuality();
    this.reduced = opts.reducedMotion ?? (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    this.maxDpr = this.quality === 'high' ? 1.5 : this.quality === 'medium' ? 1.35 : 1;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      premultipliedAlpha: true,
      antialias: this.quality !== 'low',
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400);
    this.env = createFxEnvironment(this.renderer);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.95;

    // the app's light: a big warm key from the upper-left (same as the book and the cake),
    // a soft neutral back light for edge definition, navy-tinted fill from below — no coloured rims
    const key = new THREE.DirectionalLight('#fff3e4', 2.5);
    key.position.set(-5, 7, 6);
    const back = new THREE.DirectionalLight('#f1f0f4', 0.9);
    back.position.set(6, 4, -6);
    const fill = new THREE.HemisphereLight('#fff6ea', '#2f3555', 0.55);
    this.scene.add(key, back, fill);

    const common = { quality: this.quality, reducedMotion: this.reduced, sizeUnit: 1 };
    this.flowers = new FlowerSystem({ ...common, antialias: this.quality !== 'low' });
    this.confetti = new ConfettiSystem(common);
    this.fireworks = new FireworksSystem({ ...common, sampleSite: () => this.sampleSite() });
    this.balloons = new BalloonSystem({
      ...common,
      onPop: (p) => {
        this.confetti.burst(p.position.x, p.position.y, p.position.z + 0.2, p.confetti ? 70 : 22, p.confetti ? 0.9 : 0.55);
      },
    });
    this.scene.add(this.fireworks.object3d, this.flowers.object3d, this.balloons.object3d, this.confetti.object3d);

    this.occluder = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide }),
    );
    this.occluder.renderOrder = -100;
    this.occluder.visible = false;
    this.occluder.frustumCulled = false;
    this.scene.add(this.occluder);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pointerdown', this.onPointer, { passive: true });
    if (opts.listen ?? true) this.offBus = bus.on(this.onEvent);

    this.warmup();
    this.start();
  }

  /* ───────────── lifecycle ───────────── */

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.offBus?.();
    this.ro?.disconnect();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pointerdown', this.onPointer);
    this.flowers.dispose();
    this.confetti.dispose();
    this.fireworks.dispose();
    this.balloons.dispose();
    this.occluder.geometry.dispose();
    (this.occluder.material as THREE.Material).dispose();
    this.env.dispose();
    this.renderer.dispose();
  }

  private async warmup() {
    // compile every program up-front (parallel where supported) so the first burst never hitches
    const extra = this.balloons.warmupObjects();
    this.scene.add(extra);
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      /* fine */
    }
    this.scene.remove(extra);
  }

  private onResize = () => this.resize();

  private onVisibility = () => {
    if (document.hidden) this.stop();
    else this.start();
  };

  resize() {
    const W = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const H = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.W = W;
    this.H = H;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(W, H, false);
    const halfH = H / PX_PER_UNIT / 2;
    const halfW = W / PX_PER_UNIT / 2;
    this.D = halfH / Math.tan((FOV * Math.PI) / 360);
    this.camera.aspect = W / H;
    this.camera.position.set(0, 0, this.D);
    this.camera.near = 0.5;
    this.camera.far = this.D + 200;
    this.camera.updateProjectionMatrix();
    const u = clamp(Math.sqrt(W * H) / 1100, 0.62, 1.2);
    for (const s of [this.flowers, this.confetti, this.balloons]) {
      s.setView(halfW, halfH, this.D);
      s.setSizeUnit(u);
    }
    this.balloons.cameraLocal.copy(this.camera.position);
    this.fireworks.setViewport(H, FOV);
    this.fireworks.setSizeScale(clamp(Math.sqrt(W * H) / 1150, 0.75, 1.15));
  }

  /* ───────────── coordinates ───────────── */

  /** CSS px (viewport) → world point on the plane z */
  screenToWorld(x: number, y: number, z = 0, out = new THREE.Vector3()) {
    const k = (this.D - z) / this.D;
    return out.set(((x - this.W / 2) / PX_PER_UNIT) * k, ((this.H / 2 - y) / PX_PER_UNIT) * k, z);
  }

  /**
   * Where a rocket goes. The open book fills the middle of the screen (and the FX canvas is behind
   * it), so shells mostly burst in the sky on either side of it or high above it, never hidden.
   */
  private sampleSite(): LaunchSite {
    const z = rand(-15, -5);
    const k = (this.D - z) / this.D;
    const halfW = (this.W / PX_PER_UNIT / 2) * k;
    const halfH = (this.H / PX_PER_UNIT / 2) * k;
    const portrait = this.H > this.W * 1.05;
    let x: number;
    let yBurst: number;
    if (portrait) {
      // phones: the book spans the width → the band above it (title area) and a little below
      x = rand(-0.7, 0.7) * halfW;
      yBurst = Math.random() < 0.8 ? rand(0.55, 0.85) * halfH : rand(-0.92, -0.72) * halfH;
    } else if (Math.random() < 0.72) {
      // either side of the book
      x = (Math.random() < 0.5 ? -1 : 1) * rand(0.52, 0.86) * halfW;
      yBurst = rand(-0.05, 0.62) * halfH;
    } else {
      // above it
      x = rand(-0.42, 0.42) * halfW;
      yBurst = rand(0.66, 0.84) * halfH;
    }
    const radius = Math.min(halfW * (portrait ? 0.5 : 0.36), halfH * (portrait ? 0.32 : 0.48)) * rand(0.78, 1.05);
    return {
      x,
      yLaunch: -halfH - 0.5,
      yBurst,
      z,
      radius,
      pan: clamp(x / halfW, -1, 1) * 0.85,
      distance: clamp((-z - 5) / 10, 0, 1),
    };
  }

  /* ───────────── input ───────────── */

  private onPointer = (e: PointerEvent) => {
    if (!this.balloons.count) return;
    const target = e.target as Element | null;
    if (target && typeof target.closest === 'function' && target.closest(IGNORE)) return;
    const ndc = new THREE.Vector2((e.clientX / this.W) * 2 - 1, -(e.clientY / this.H) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, this.camera);
    this.balloons.tryPop(rc.ray);
  };

  /* ───────────── events & choreography ───────────── */

  private at(delay: number, fn: () => void) {
    this.jobs.push({ at: this.t + delay, fn });
  }

  private onEvent = (e: FxEvent) => {
    switch (e.type) {
      case 'flowers:burst': {
        const x = e.x ?? this.W / 2;
        const y = e.y ?? this.H * 0.56;
        // with something to hide behind (the intro card) they burst out from behind it, all round,
        // framing it; otherwise a gentle fountain
        const behind = !!fxOccluder.get();
        this.flowers.burst(this.screenToWorld(x, y, 0), behind ? { behind: 0.8, shape: 'halo' } : { behind: 0.35 });
        break;
      }
      case 'confetti:cannons':
        this.cannons(1);
        break;
      case 'confetti:burst': {
        const p = this.screenToWorld(e.x, e.y, 1.5);
        this.confetti.burst(p.x, p.y, p.z, e.count ?? 90);
        sfx.play('sparkle', { volume: 0.35, pan: clamp((e.x / this.W) * 2 - 1, -1, 1) * 0.6 });
        break;
      }
      case 'fireworks:show':
        this.fireworks.show({ durationMs: e.durationMs ?? 9000, intensity: e.intensity ?? 1 });
        break;
      case 'balloons:release':
        this.balloons.release(e.count ?? (this.quality === 'low' ? 8 : 12));
        break;
      case 'celebrate':
        this.celebrate(e.reason ?? 'manual');
        break;
      default:
        break;
    }
  };

  cannons(power = 1) {
    this.confetti.cannons({ power });
    sfx.play('pop', { pan: -0.75, detune: -900, volume: 0.9 });
    sfx.play('pop', { pan: 0.75, detune: -850, volume: 0.9, delay: 0.05 });
    sfx.play('paper', { volume: 0.35, delay: 0.2 });
  }

  celebrate(reason: 'cake-cut' | 'candles-out' | 'finale' | 'manual') {
    switch (reason) {
      case 'cake-cut':
        this.cannons(1.1);
        this.at(0.25, () => this.balloons.release(this.quality === 'low' ? 10 : 16));
        this.at(0.15, () => this.fireworks.show({ durationMs: 11000, intensity: 1.4 }));
        this.at(0.75, () => this.cannons(0.95));
        this.at(1.7, () => this.confetti.rain(170));
        this.at(0.4, () => sfx.play('sparkle', { volume: 0.5 }));
        break;
      case 'candles-out':
        this.cannons(0.85);
        this.at(0.4, () => this.balloons.release(8));
        this.at(0.3, () => this.fireworks.show({ durationMs: 5200, intensity: 0.7 }));
        break;
      case 'finale':
        this.fireworks.show({ durationMs: 10000, intensity: 1.2 });
        this.at(0.3, () => this.balloons.release(12));
        this.at(0.6, () => this.cannons(1));
        this.at(2.2, () => this.confetti.rain(140));
        break;
      default:
        this.cannons(1);
        this.at(0.3, () => this.balloons.release(10));
        this.at(0.2, () => this.fireworks.show({ durationMs: 7000, intensity: 1 }));
        break;
    }
  }

  /* ───────────── frame loop ───────────── */

  private frame = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(raw, 1 / 24) * this.timeScale;
    this.t += dt;

    if (this.jobs.length) {
      const due = this.jobs.filter((j) => j.at <= this.t);
      if (due.length) {
        this.jobs = this.jobs.filter((j) => j.at > this.t);
        due.forEach((j) => j.fn());
      }
    }

    this.syncOccluder();
    this.flowers.update(dt, this.t);
    this.confetti.update(dt, this.t);
    this.fireworks.update(dt);
    this.balloons.update(dt, this.t);

    const busy = this.flowers.active || this.confetti.count > 0 || this.fireworks.active || this.balloons.active;
    if (!busy) {
      // nothing to draw: clear once, then idle cheaply
      if (this.idleFrames++ < 2) this.renderer.render(this.scene, this.camera);
      return;
    }
    this.idleFrames = 0;
    this.renderer.render(this.scene, this.camera);

    // adaptive resolution: sustained slow frames → lower DPR
    if (raw > 1 / 42 && raw < 0.25) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 2);
    if (this.slowFrames > 90 && this.dpr > 1) {
      this.slowFrames = 0;
      this.maxDpr = Math.max(1, this.dpr - 0.25);
      this.resize();
    }
  };

  private syncOccluder() {
    const o = fxOccluder.get();
    this.occluder.visible = !!o;
    if (!o) return;
    this.screenToWorld(o.cx, o.cy, 0, this.occluder.position);
    this.occluder.scale.set(Math.max(1e-3, o.w / PX_PER_UNIT), Math.max(1e-3, o.h / PX_PER_UNIT), 1);
    this.occluder.rotation.z = (-o.rot * Math.PI) / 180;
  }

  stats() {
    return {
      quality: this.quality,
      dpr: this.dpr,
      size: [this.W, this.H],
      flowers: this.flowers.stats(),
      confetti: this.confetti.count,
      balloons: this.balloons.count,
      fireworks: this.fireworks.stats(),
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }
}

export function createFxDirector(canvas: HTMLCanvasElement, opts?: FxDirectorOptions) {
  return new FxDirector(canvas, opts);
}
