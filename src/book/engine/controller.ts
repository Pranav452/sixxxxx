import { sfx } from '@/lib/audio/sfx';

import { maxPos, posOfFace, singleToSpread, spreadToSingle, type BookMode } from './faces';
import { turnSpeed } from './geometry';

/**
 * The book's position engine — one float (`pos`) drives every page transform. Tweens, drags, wheel
 * swipes and keys all just move `pos`; the stage listens and writes transforms (no React renders
 * per frame). `center` is the integer the book rests at / is heading to (drives what's mounted).
 */

type Ease = (t: number) => number;
const power3Out: Ease = (t) => 1 - (1 - t) ** 3;
const power2InOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

interface Tween {
  from: number;
  to: number;
  t0: number;
  dur: number;
  ease: Ease;
}

interface Drag {
  lastX: number;
  grab: number;
  samples: { t: number; p: number }[];
  wheel: boolean;
}

export interface GoOpts {
  instant?: boolean;
  /** seconds */
  dur?: number;
}

export class BookController {
  mode: BookMode = 'spread';
  pos = 0;
  /** integer the book is resting at or heading to */
  center = 0;
  /** integer the book last came to rest at */
  settled = 0;
  /** page width in px (drag mapping) */
  W = 400;
  reduced = false;

  private tween: Tween | null = null;
  private drag: Drag | null = null;
  private raf = 0;
  private frameL = new Set<() => void>();
  private centerL = new Set<() => void>();
  private settleL = new Set<(pos: number) => void>();
  private lastSoundSlot = 0;
  private lastSoundAt = 0;
  private wheelIdle: ReturnType<typeof setTimeout> | null = null;
  private wheelLock = false;
  private wheelAcc = 0;
  private wheelLockTimer: ReturnType<typeof setTimeout> | null = null;

  get max() {
    return maxPos(this.mode);
  }
  get busy() {
    return !!this.tween || !!this.drag;
  }
  get dragging() {
    return !!this.drag;
  }

  /* ── subscriptions ── */
  onFrame = (f: () => void) => {
    this.frameL.add(f);
    return () => void this.frameL.delete(f);
  };
  onCenter = (f: () => void) => {
    this.centerL.add(f);
    return () => void this.centerL.delete(f);
  };
  onSettle = (f: (pos: number) => void) => {
    this.settleL.add(f);
    return () => void this.settleL.delete(f);
  };
  getCenter = () => this.center;
  getSettled = () => this.settled;
  getMode = () => this.mode;

  /* ── core ── */
  private setPos(p: number) {
    this.pos = p;
    // a page sound each time a leaf flops over its midpoint
    const slot = Math.round(p);
    if (slot !== this.lastSoundSlot) {
      this.lastSoundSlot = slot;
      const t = now();
      if (t - this.lastSoundAt > 70) {
        this.lastSoundAt = t;
        sfx.play('page');
      }
    }
    this.frameL.forEach((f) => f());
  }

  private setCenter(c: number) {
    if (c === this.center) return;
    this.center = c;
    this.centerL.forEach((f) => f());
  }

  private settle() {
    const p = Math.round(this.pos);
    this.settled = p;
    this.setCenter(p);
    this.settleL.forEach((f) => f(p));
  }

  private loop = () => {
    this.raf = 0;
    const tw = this.tween;
    if (!tw) return;
    const k = tw.dur <= 0 ? 1 : clamp((now() - tw.t0) / (tw.dur * 1000), 0, 1);
    this.setPos(tw.from + (tw.to - tw.from) * tw.ease(k));
    if (k >= 1) {
      this.tween = null;
      this.settle();
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private kick() {
    if (!this.raf && typeof window !== 'undefined') this.raf = requestAnimationFrame(this.loop);
  }

  private stopTween() {
    this.tween = null;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** QA: hold the book at any (fractional) position */
  scrub(p: number) {
    this.stopTween();
    this.drag = null;
    this.lastSoundSlot = Math.round(p);
    this.setPos(clamp(p, 0, this.max));
  }

  /** emit a frame without moving (after a resize) */
  refresh() {
    this.frameL.forEach((f) => f());
  }

  /** layout → engine: page width in px (drag mapping), reduced motion */
  configure(W: number, reduced: boolean) {
    this.W = W;
    this.reduced = reduced;
  }

  /** first placement: mode + position, no animation */
  start(mode: BookMode, pos: number) {
    this.mode = mode;
    this.goTo(pos, { instant: true });
  }

  /* ── navigation ── */
  goTo(target: number, opts: GoOpts = {}) {
    target = clamp(Math.round(target), 0, this.max);
    this.drag = null;
    if (opts.instant || this.reduced) {
      this.stopTween();
      this.lastSoundSlot = target; // no sound for jumps
      this.setPos(target);
      this.settle();
      return;
    }
    const d = Math.abs(target - this.pos);
    if (d < 1e-4) {
      this.stopTween();
      this.setPos(target);
      this.settle();
      return;
    }
    const dur = opts.dur ?? (d <= 1.01 ? 0.32 : Math.min(0.32 + 0.11 * (d - 1), 1.05));
    this.tween = { from: this.pos, to: target, t0: now(), dur, ease: d > 1.5 ? power2InOut : power3Out };
    this.setCenter(target);
    this.kick();
  }

  /** where a press of → / ← counts from: the in-flight target, so quick presses chain */
  private base() {
    return this.tween ? this.tween.to : Math.round(this.pos);
  }
  next() {
    this.goTo(this.base() + 1);
  }
  prev() {
    this.goTo(this.base() - 1);
  }
  goToFace(face: number, opts?: GoOpts) {
    this.goTo(posOfFace(this.mode, face), opts);
  }

  setMode(mode: BookMode, pageInSpread: 0 | 1 = 0) {
    if (mode === this.mode) return;
    const settled = this.tween ? this.tween.to : Math.round(this.pos);
    this.stopTween();
    this.drag = null;
    const p = mode === 'single' ? spreadToSingle(settled, pageInSpread) : singleToSpread(settled);
    this.mode = mode;
    this.lastSoundSlot = p;
    this.pos = p;
    this.center = -1; // force a centre notification
    this.setCenter(p);
    this.refresh();
    this.settle();
  }

  /* ── drag (pointer or horizontal wheel) ── */
  dragStart(x: number, grab: number, wheel = false) {
    this.stopTween();
    this.drag = { lastX: x, grab: clamp(grab, 0.35, 1), samples: [{ t: now(), p: this.pos }], wheel };
  }

  dragMove(x: number) {
    const d = this.drag;
    if (!d) return;
    const dx = x - d.lastX;
    d.lastX = x;
    if (!dx) return;
    const dir: 1 | -1 = dx < 0 ? 1 : -1;
    let rest = Math.abs(dx);
    let p = this.pos;
    // integrate in small steps: the mapping is non-linear (the leaf turns on a circle)
    while (rest > 0) {
      const step = Math.min(rest, 3);
      p += (dir * step) / turnSpeed(this.mode, p, dir, this.W, d.grab);
      rest -= step;
      if (p <= 0 || p >= this.max) break;
    }
    p = clamp(p, 0, this.max);
    const t = now();
    d.samples.push({ t, p });
    while (d.samples.length > 2 && t - d.samples[0].t > 100) d.samples.shift();
    this.setCenter(Math.round(p));
    this.setPos(p);
  }

  dragEnd(cancelled = false) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const s = d.samples;
    const a = s[0];
    const b = s[s.length - 1];
    const dt = (b.t - a.t) / 1000;
    const v = dt > 0.008 && now() - b.t < 120 ? (b.p - a.p) / dt : 0;
    const p = this.pos;
    let target: number;
    if (cancelled) target = Math.round(p);
    else if (Math.abs(v) > 0.8) target = v > 0 ? Math.floor(p + 1e-3) + 1 : Math.ceil(p - 1e-3) - 1;
    else target = Math.round(p);
    target = clamp(target, 0, this.max);
    const delta = target - p;
    if (Math.abs(delta) < 1e-3) {
      this.setPos(target);
      this.settle();
      return;
    }
    let dur: number;
    if (v * delta > 0 && Math.abs(v) > 0.3) dur = clamp((3 * Math.abs(delta)) / Math.abs(v), 0.14, 0.42);
    else dur = 0.32 * Math.sqrt(Math.max(Math.abs(delta), 0.2));
    this.tween = { from: p, to: target, t0: now(), dur, ease: power3Out };
    this.setCenter(target);
    this.kick();
  }

  /**
   * Trackpad / mouse wheel. Horizontal swipes drag the page continuously (released on idle, with
   * their velocity); vertical wheels step one page per gesture.
   */
  wheel(dx: number, dy: number, pxPerLine = 1) {
    dx *= pxPerLine;
    dy *= pxPerLine;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) {
      if (!this.drag || !this.drag.wheel) this.dragStart(0, 0.8, true);
      const d = this.drag!;
      // scrolling right (fingers moving left) turns forward — like pushing the page left
      this.dragMove(d.lastX - dx * 0.55);
      if (this.wheelIdle) clearTimeout(this.wheelIdle);
      this.wheelIdle = setTimeout(() => {
        this.wheelIdle = null;
        if (this.drag?.wheel) this.dragEnd();
      }, 90);
      return;
    }
    // vertical: one step per gesture
    if (this.wheelLockTimer) clearTimeout(this.wheelLockTimer);
    this.wheelLockTimer = setTimeout(() => {
      this.wheelLock = false;
      this.wheelAcc = 0;
    }, 220);
    if (this.wheelLock) return;
    this.wheelAcc += dy;
    if (Math.abs(this.wheelAcc) > 36) {
      this.wheelLock = true;
      if (this.wheelAcc > 0) this.next();
      else this.prev();
      this.wheelAcc = 0;
    }
  }

  /** stop timers (listeners unsubscribe themselves) */
  dispose() {
    this.stopTween();
    this.drag = null;
    if (this.wheelIdle) clearTimeout(this.wheelIdle);
    if (this.wheelLockTimer) clearTimeout(this.wheelLockTimer);
    this.wheelIdle = null;
    this.wheelLockTimer = null;
  }
}
