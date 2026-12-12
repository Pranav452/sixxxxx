'use client';

import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { type ComponentType, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import CakeStage, { CAKE_CAMERA } from '@/components/cake/CakeStage';
import { CakeController } from '@/lib/cake/cut/controller';
import { CakeCutter } from '@/lib/cake/cut/engine';
import { buildCake } from '@/lib/cake/model';
import type { BuildCakeOptions, CakeModel, CakeQuality } from '@/lib/cake/types';

import KnifeRig, { type RigCamera } from '../KnifeRig';
import CakeOverlay from './CakeOverlay';

function detectQuality(): CakeQuality {
  try {
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q === 'low' || q === 'medium' || q === 'high') return q;
  } catch {
    /* ignore */
  }
  const small = window.innerWidth < 768 || Math.min(window.screen.width, window.screen.height) < 600;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (small) return cores <= 4 ? 'low' : 'medium';
  return cores <= 4 ? 'medium' : 'high';
}

function readCamera(src: unknown): RigCamera {
  const c = (src ?? {}) as Partial<RigCamera>;
  const p = c.portrait as Partial<RigCamera> | undefined;
  const ok = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x));
  const cam: RigCamera = {
    position: ok(c.position, 3) ? (c.position as [number, number, number]) : [0, 2.6, 4.4],
    target: ok(c.target, 3) ? (c.target as [number, number, number]) : [0, 0.75, 0],
    fov: Number.isFinite(c.fov) ? (c.fov as number) : 35,
  };
  if (p && ok(p.position, 3) && ok(p.target, 3) && Number.isFinite(p.fov)) {
    cam.portrait = { position: p.position!, target: p.target!, fov: p.fov! };
  }
  return cam;
}

export interface CakeExperienceProps {
  /** QA/lab overrides (default: the shared buildCake / CakeStage / CAKE_CAMERA) */
  build?: (opts: BuildCakeOptions) => CakeModel;
  Stage?: ComponentType<{ children?: ReactNode; quality?: CakeQuality }>;
  camera?: unknown;
}

interface Engine {
  model: CakeModel;
  cutter: CakeCutter;
}

/** The full interactive cake: canvas + studio stage + cutting rig + glass UI. Fills its parent. */
export default function CakeExperienceImpl({ build = buildCake, Stage = CakeStage, camera }: CakeExperienceProps = {}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const controller = useMemo(() => new CakeController(), []);
  const [quality, setQuality] = useState<CakeQuality | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [visible, setVisible] = useState(true);
  const [dprMax, setDprMax] = useState(2);
  const [reduced, setReduced] = useState(false);
  const cam = useMemo(() => readCamera(camera ?? CAKE_CAMERA), [camera]);

  useEffect(() => {
    const q = detectQuality();
    setQuality(q);
    setDprMax(q === 'high' ? 2 : q === 'medium' ? 1.6 : 1.25);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
  }, []);

  useEffect(() => {
    if (!quality) return;
    let model: CakeModel | null = null;
    let cutter: CakeCutter | null = null;
    try {
      model = build({ quality });
      cutter = new CakeCutter(model, {
        onChange: () => {
          if (!cutter) return;
          controller.set({ busy: cutter.busy, canUndo: cutter.canUndo, pieces: cutter.pieces.length });
        },
      });
      setEngine({ model, cutter });
    } catch (err) {
      console.error('[cake] failed to build', err);
    }
    return () => {
      setEngine(null);
      cutter?.dispose();
      model?.dispose();
    };
  }, [quality, controller, build]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), {
      rootMargin: '160px 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden" style={{ WebkitTapHighlightColor: 'transparent' }}>
      {quality ? (
        <Canvas
          shadows
          dpr={[1, dprMax]}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          frameloop={visible ? 'always' : 'never'}
          camera={{ fov: cam.fov, position: cam.position, near: 0.05, far: 80 }}
          style={{ touchAction: 'none', position: 'absolute', inset: 0 }}
        >
          <PerformanceMonitor
            onDecline={() => setDprMax((d) => Math.max(1, +(d - 0.25).toFixed(2)))}
            onIncline={() => setDprMax((d) => Math.min(quality === 'high' ? 2 : 1.6, +(d + 0.25).toFixed(2)))}
          />
          <Stage quality={quality}>
            {engine ? (
              <KnifeRig model={engine.model} cutter={engine.cutter} controller={controller} cam={cam} reducedMotion={reduced} />
            ) : null}
          </Stage>
        </Canvas>
      ) : null}
      <CakeOverlay controller={controller} />
    </div>
  );
}
