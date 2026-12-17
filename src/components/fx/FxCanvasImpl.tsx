'use client';

import { useEffect, useRef, useState } from 'react';

import type { FxDirector } from '@/lib/fx/FxDirector';
import { useSite } from '@/lib/store';

/**
 * Global transparent effects canvas, driven entirely by the event bus (src/lib/fx/FxDirector.ts).
 *
 * Z-order: behind the book (z-0) at rest — fireworks light the navy sky behind it, petals and
 * confetti fall behind it. While the envelope is open it sits above the intro overlay (z-60) so
 * the pressed-petal burst flies over the card, and it stays there after the hand-off until those
 * petals have landed (so none of them blink behind the book as it appears).
 * Mount it as a plain child (no wrapper that creates a stacking context), pointer-events: none.
 */
export default function FxCanvasImpl() {
  const ref = useRef<HTMLCanvasElement>(null);
  const director = useRef<FxDirector | null>(null);
  const opened = useSite((s) => s.opened);
  const introDone = useSite((s) => s.introDone);
  const [settled, setSettled] = useState(false);
  const [prevOpened, setPrevOpened] = useState(opened);
  if (opened !== prevOpened) {
    setPrevOpened(opened);
    if (!opened) setSettled(false); // replay → a fresh envelope, lift again on its burst
  }

  useEffect(() => {
    let disposed = false;
    import('@/lib/fx/FxDirector')
      .then(({ FxDirector }) => {
        if (disposed || !ref.current) return;
        try {
          director.current = new FxDirector(ref.current);
          if (process.env.NODE_ENV !== 'production' || new URLSearchParams(window.location.search).has('fxdebug')) {
            (window as unknown as { __fx?: FxDirector }).__fx = director.current;
          }
        } catch (err) {
          console.warn('[fx] disabled:', err);
        }
      })
      .catch((err) => console.warn('[fx] failed to load', err));
    return () => {
      disposed = true;
      const d = director.current;
      director.current = null;
      d?.dispose();
      const w = window as unknown as { __fx?: FxDirector };
      if (w.__fx === d) delete w.__fx;
    };
  }, []);

  // after the hand-off, wait for the intro's petals to land before dropping behind the book
  useEffect(() => {
    if (!opened || !introDone || settled) return;
    const started = performance.now();
    const id = window.setInterval(() => {
      const d = director.current;
      if (!d || !d.flowers.active || performance.now() - started > 12000) {
        window.clearInterval(id);
        setSettled(true);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [opened, introDone, settled]);

  const lifted = opened && !(introDone && settled);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-fx-canvas=""
      className={`pointer-events-none fixed inset-0 block h-full w-full ${lifted ? 'z-[60]' : 'z-0'}`}
    />
  );
}
