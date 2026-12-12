'use client';

import { useEffect, useRef } from 'react';

import type { FxDirector } from '@/lib/fx/FxDirector';
import { useSite } from '@/lib/store';

/**
 * Global transparent effects canvas (petals, flowers, balloons, confetti, fireworks).
 * Sits above the envelope (z-60) while it dissolves, then behind the content (z-0).
 * Driven entirely by the event bus — see src/lib/fx/FxDirector.ts.
 */
export default function FxCanvasImpl() {
  const ref = useRef<HTMLCanvasElement>(null);
  const opened = useSite((s) => s.opened);
  const introDone = useSite((s) => s.introDone);

  useEffect(() => {
    let disposed = false;
    let director: FxDirector | null = null;
    import('@/lib/fx/FxDirector')
      .then(({ FxDirector }) => {
        if (disposed || !ref.current) return;
        try {
          director = new FxDirector(ref.current);
          if (process.env.NODE_ENV !== 'production' || new URLSearchParams(window.location.search).has('fxdebug')) {
            (window as unknown as { __fx?: FxDirector }).__fx = director;
          }
        } catch (err) {
          console.warn('[fx] disabled:', err);
        }
      })
      .catch((err) => console.warn('[fx] failed to load', err));
    return () => {
      disposed = true;
      director?.dispose();
      const w = window as unknown as { __fx?: FxDirector };
      if (w.__fx === director) delete w.__fx;
    };
  }, []);

  const z = opened && !introDone ? 'z-[60]' : 'z-0';
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none fixed inset-0 block h-full w-full ${z}`} />;
}
