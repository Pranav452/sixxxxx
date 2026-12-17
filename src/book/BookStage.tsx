'use client';

import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';

import type { BookController } from './engine/controller';
import { FACE_COUNT, facesAt, LEAF_COUNT, type BookMode } from './engine/faces';
import { makePoses, poses as computePoses } from './engine/geometry';
import type { Metrics } from './engine/metrics';
import Face from './Face';
import { PAGE_RADIUS, pageRadius } from './PageFrame';
import type { PageComponent } from './types';

/** pages on each side (beyond the current ones) that get their real content; the rest are paper */
const DEPTH = 3;

function contentWindow(mode: BookMode, c: number): Set<number> {
  const s = new Set<number>();
  if (mode === 'single') {
    for (let f = c - DEPTH; f <= c + DEPTH; f++) if (f >= 0 && f < FACE_COUNT) s.add(f);
    return s;
  }
  for (let d = 0; d <= DEPTH; d++) {
    const r = 2 * (c + d); // rectos on the right
    const l = 2 * (c - 1 - d) + 1; // versos on the left
    if (c + d < LEAF_COUNT) s.add(r);
    if (c - 1 - d >= 0) s.add(l);
  }
  // the backs of the two leaves that turn next, ready before they flip
  if (c < LEAF_COUNT) s.add(2 * c + 1);
  if (c > 0) s.add(2 * (c - 1));
  return s;
}

const INTERACTIVE = 'button, a, input, textarea, select, label, [role="button"], [data-interactive]';

/** floor shadow: the book's silhouette mirrored under it, offset right (light from behind-left) */
const GHOST_SQUASH = 0.58;
const GHOST_SHIFT = 0.72;
const GHOST_COLOR = '#2d3356';

export default function BookStage({
  ctl,
  m,
  interactive,
  pages,
  onNext,
  onPrev,
}: {
  ctl: BookController;
  m: Metrics;
  interactive: boolean;
  /** taps: forward / back (the app decides what "forward" means on the back cover) */
  onNext: () => void;
  onPrev: () => void;
  /** lab only: replace the registry's pages (one per face) */
  pages?: readonly PageComponent[];
}) {
  const { mode, W, H, k, P, cx, cy } = m;
  const single = mode === 'single';
  const faceEls = useRef<(HTMLDivElement | null)[]>([]);
  const shadeEls = useRef<(HTMLDivElement | null)[]>([]);
  const ghostEls = useRef<(HTMLDivElement | null)[]>([]);
  const poseArr = useMemo(() => makePoses(FACE_COUNT), []);
  const faceRefs = useMemo(() => Array.from({ length: FACE_COUNT }, (_, i) => (el: HTMLDivElement | null) => void (faceEls.current[i] = el)), []);
  const shadeRefs = useMemo(() => Array.from({ length: FACE_COUNT }, (_, i) => (el: HTMLDivElement | null) => void (shadeEls.current[i] = el)), []);
  const ghostRefs = useMemo(() => Array.from({ length: FACE_COUNT }, (_, i) => (el: HTMLDivElement | null) => void (ghostEls.current[i] = el)), []);

  // Content follows where the book comes to REST (mounting while pages move would cost frames); a long
  // jump also pre-mounts its destination, in a deferred render, while the pages riffle there.
  const settled = useSyncExternalStore(ctl.onSettle, ctl.getSettled, () => 0);
  const center = useSyncExternalStore(ctl.onCenter, ctl.getCenter, () => 0);
  const far = useDeferredValue(Math.abs(center - settled) >= 2 ? center : -1);
  const win = useMemo(() => {
    const s = contentWindow(mode, settled);
    if (far >= 0) contentWindow(mode, far).forEach((f) => s.add(f));
    return s;
  }, [mode, settled, far]);
  const act = useMemo(() => new Set(facesAt(mode, settled)), [mode, settled]);

  /* ── per-frame: poses → transforms (no React) ── */
  const last = useRef<{ t: string[]; v: boolean[]; z: number[]; s: number[]; o: number[] }>({ t: [], v: [], z: [], s: [], o: [] });
  const apply = useCallback(() => {
    computePoses(mode, ctl.pos, W, poseArr);
    const L = last.current;
    for (let i = 0; i < FACE_COUNT; i++) {
      const el = faceEls.current[i];
      const gh = ghostEls.current[i];
      if (!el) continue;
      const p = poseArr[i];
      if (p.vis !== L.v[i]) {
        L.v[i] = p.vis;
        el.style.visibility = p.vis ? 'visible' : 'hidden';
        if (gh) gh.style.visibility = p.vis ? 'visible' : 'hidden';
      }
      if (!p.vis) continue;
      const tr = `translate3d(${p.x.toFixed(2)}px,0,${p.z.toFixed(2)}px) rotateY(${(-p.rot).toFixed(3)}deg)`;
      if (tr !== L.t[i]) {
        L.t[i] = tr;
        el.style.transform = tr;
        if (gh) gh.style.transform = tr;
      }
      if (p.zi !== L.z[i]) {
        L.z[i] = p.zi;
        el.style.zIndex = String(p.zi);
        if (gh) gh.style.zIndex = String(p.zi);
      }
      const op = Math.round(p.op * 100) / 100;
      if (op !== L.o[i]) {
        L.o[i] = op;
        el.style.opacity = op >= 1 ? '' : String(op);
        if (gh) gh.style.opacity = op >= 1 ? '' : String(op);
      }
      const sh = Math.round(p.shade * 200) / 200;
      if (sh !== L.s[i]) {
        L.s[i] = sh;
        const se = shadeEls.current[i];
        if (se) se.style.opacity = String(sh);
      }
    }
  }, [ctl, mode, W, poseArr]);

  useLayoutEffect(() => {
    last.current = { t: [], v: [], z: [], s: [], o: [] };
    apply();
    return ctl.onFrame(apply);
  }, [ctl, apply]);

  /* ── input: drag / swipe / tap ── */
  const layer = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; x0: number; y0: number; t0: number; dragging: boolean; onUi: boolean } | null>(null);
  const suppressClick = useRef(0);

  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const inBand = (y: number) => Math.abs(y - cy) < m.Hv / 2 + 40;
    // the book and its stacks (a tap on empty navy far away does nothing)
    const reach = single ? 0.5 * W + 0.45 * W : 1.5 * W;
    const onBook = (x: number) => Math.abs(x - cx) < reach;

    const down = (e: PointerEvent) => {
      if (!interactive || e.button > 0 || gesture.current) return;
      if (!inBand(e.clientY)) return;
      const onUi = !!(e.target as Element | null)?.closest?.(INTERACTIVE);
      gesture.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), dragging: false, onUi };
    };
    const move = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      if (!g.dragging) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 0.9) {
          if (Math.abs(dy) > 24) gesture.current = null; // a vertical gesture: not ours
          return;
        }
        g.dragging = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        el.style.cursor = 'grabbing';
        // how far out from the hinge the page was grabbed → the grabbed point tracks the finger
        const hinge = single ? cx - W / 2 : cx;
        const grab = single ? (g.x0 - hinge) / W : Math.abs(g.x0 - cx) / (W * 0.91);
        ctl.dragStart(g.x0, grab);
      }
      ctl.dragMove(e.clientX);
    };
    const up = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      gesture.current = null;
      if (g.dragging) {
        el.style.cursor = '';
        ctl.dragEnd(e.type === 'pointercancel');
        suppressClick.current = performance.now();
        return;
      }
      if (e.type === 'pointercancel' || g.onUi || !onBook(e.clientX)) return;
      if (performance.now() - g.t0 > 600) return;
      // a tap: forward on the right, back on the left (a closed book opens wherever you tap it)
      const p = Math.round(ctl.pos);
      if (p === 0 || p === ctl.max) onNext();
      else if (e.clientX >= cx) onNext();
      else onPrev();
    };
    const click = (e: MouseEvent) => {
      if (performance.now() - suppressClick.current < 80) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  }, [ctl, interactive, cx, cy, W, single, m.Hv, onNext, onPrev]);

  const faces = [];
  const ghosts = [];
  for (let i = 0; i < FACE_COUNT; i++) {
    faces.push(
      <Face
        key={i}
        i={i}
        W={W}
        H={H}
        k={k}
        single={single}
        full={win.has(i)}
        active={act.has(i)}
        faceRef={faceRefs[i]}
        shadeRef={shadeRefs[i]}
        override={pages?.[i]}
      />,
    );
    ghosts.push(
      <div
        key={i}
        ref={ghostRefs[i]}
        style={{
          position: 'absolute',
          left: 0,
          top: -H / 2,
          width: W,
          height: H,
          transformOrigin: '0 50%',
          visibility: 'hidden',
          background: GHOST_COLOR,
          borderRadius: pageRadius(single ? 'single' : i % 2 ? 'left' : 'right', PAGE_RADIUS * k, 3 * k),
          boxShadow: `0 0 ${10 + 18 * k}px ${4 + 6 * k}px ${GHOST_COLOR}`,
        }}
      />,
    );
  }

  // the floor shadow folds down from the book's bottom edge
  const floorY = m.Hv / 2;

  return (
    <div
      ref={layer}
      className="absolute inset-0"
      style={{ touchAction: 'none', overscrollBehavior: 'none', cursor: interactive ? 'grab' : 'default' }}
    >
      {/* soft dark pool under the book */}
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: cx - (single ? W * 1.1 : W * 1.9),
          top: cy + m.Hv * 0.28,
          width: single ? W * 2.2 : W * 3.8,
          height: m.Hv * 0.62,
          background: 'radial-gradient(closest-side, rgba(38,43,78,.55), rgba(38,43,78,.22) 55%, rgba(38,43,78,0))',
        }}
      />
      {/* reflection-like floor shadow */}
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: cx,
          top: cy,
          width: 0,
          height: 0,
          perspective: P,
          perspectiveOrigin: '0 0',
          transformOrigin: `0 ${floorY}px`,
          transform: `translateX(${GHOST_SHIFT * W}px) scaleY(${-GHOST_SQUASH})`,
        }}
      >
        {ghosts}
      </div>
      {/* the pages */}
      <div className="absolute" style={{ left: cx, top: cy, width: 0, height: 0, perspective: P, perspectiveOrigin: '0 0' }}>
        {faces}
      </div>
    </div>
  );
}
