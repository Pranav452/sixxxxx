'use client';

import { useEffect, useRef } from 'react';

import type { CakeEngine, CakeEvent, EngineOptions } from '@/lib/cake/engine';

/**
 * Mounts the vanilla three.js cake engine on a canvas that fills its parent. The engine module is imported
 * lazily so nothing 3D is fetched until this component mounts (or `preloadCake()` was called).
 */
export function preloadCake() {
  return import('@/lib/cake/engine');
}

export default function CakeCanvas({
  mode = 'live',
  polaroid = null,
  onEvent,
  onEngine,
  className,
}: {
  mode?: EngineOptions['mode'];
  polaroid?: string | null;
  onEvent?: (e: CakeEvent) => void;
  onEngine?: (e: CakeEngine | null) => void;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const evRef = useRef(onEvent);
  const engRef = useRef(onEngine);
  useEffect(() => {
    evRef.current = onEvent;
    engRef.current = onEngine;
  });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let engine: CakeEngine | null = null;
    let alive = true;
    preloadCake().then(({ CakeEngine }) => {
      if (!alive || !ref.current) return;
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      engine = new CakeEngine(canvas, {
        mode,
        quality: coarse && Math.min(window.innerWidth, window.innerHeight) < 500 ? 'low' : 'high',
        polaroid,
        reducedMotion: reduced,
        onEvent: (e) => evRef.current?.(e),
      });
      engine
        .init()
        .then(() => {
          if (!alive || !engine) return;
          engine.start();
          engRef.current?.(engine);
        })
        .catch((err) => console.error('[cake] init failed', err));
    });
    return () => {
      alive = false;
      engRef.current?.(null);
      engine?.dispose();
      engine = null;
    };
  }, [mode, polaroid]);

  return <canvas ref={ref} className={className ?? 'absolute inset-0 block h-full w-full'} />;
}
