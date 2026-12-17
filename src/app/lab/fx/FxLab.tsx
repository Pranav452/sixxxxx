'use client';

import { useEffect, useState } from 'react';

import FxCanvas from '@/components/fx/FxCanvasImpl';
import { sfx, type SfxName } from '@/lib/audio/sfx';
import { bus, type FxEvent } from '@/lib/bus';
import type { FxDirector } from '@/lib/fx/FxDirector';
import { useSite } from '@/lib/store';

const SOUNDS: SfxName[] = ['pop', 'boom', 'crackle', 'whoosh', 'slice', 'paper', 'seal', 'chime', 'sparkle', 'blow', 'page'];

function getFx(): FxDirector | undefined {
  return (window as unknown as { __fx?: FxDirector }).__fx;
}

/**
 * FX lab on the app screen: navy backdrop, a stand-in open book in the middle (the FX canvas sits
 * behind it, as in the app), white pill controls.
 *   ?auto=flowers|fireworks|balloons|confetti|cannons|celebrate|all  ·  ?reason=cake-cut
 *   ?preview=flowers (atlas specimens)  ·  ?freeze=ms (stop time for a still)  ·  ?nobook=1
 */
export default function FxLab({ book: initialBook = true }: { book?: boolean }) {
  const [stats, setStats] = useState('');
  const [book, setBook] = useState(initialBook);
  const muted = useSite((s) => s.muted);

  useEffect(() => {
    const id = window.setInterval(() => {
      const fx = getFx();
      if (fx) setStats(JSON.stringify(fx.stats()));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const auto = qs.get('auto');
    const preview = qs.get('preview');
    let tries = 0;
    const id = window.setInterval(() => {
      const fx = getFx();
      if (!fx && tries++ < 100) return;
      window.clearInterval(id);
      if (!fx) return;
      if (preview === 'flowers') {
        const g = fx.flowers.buildSpecimens();
        g.scale.setScalar(Number(qs.get('scale') ?? 1.4));
        g.position.set(0, Number(qs.get('py') ?? 0), Number(qs.get('pz') ?? 2));
        fx.scene.add(g);
        fx.timeScale = 1;
      }
      const W = window.innerWidth;
      const H = window.innerHeight;
      const run = (e: FxEvent) => bus.emit(e);
      switch (auto) {
        case 'flowers':
          run({ type: 'flowers:burst', x: W / 2, y: H * 0.62 });
          break;
        case 'fireworks':
          run({ type: 'fireworks:show', durationMs: 9000, intensity: Number(qs.get('i') ?? 1.2) });
          break;
        case 'balloons':
          run({ type: 'balloons:release', count: Number(qs.get('n') ?? 14) });
          break;
        case 'confetti':
          run({ type: 'confetti:burst', x: W / 2, y: H / 2, count: 160 });
          break;
        case 'cannons':
          run({ type: 'confetti:cannons' });
          break;
        case 'celebrate':
          run({ type: 'celebrate', reason: (qs.get('reason') as 'cake-cut') ?? 'cake-cut' });
          break;
        case 'all':
          run({ type: 'flowers:burst', x: W / 2, y: H * 0.62 });
          window.setTimeout(() => run({ type: 'celebrate', reason: 'cake-cut' }), 2500);
          break;
      }
      const freeze = Number(qs.get('freeze') ?? 0);
      if (freeze > 0) window.setTimeout(() => (fx.timeScale = 0), freeze);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const emit = (e: FxEvent) => {
    sfx.unlock();
    bus.emit(e);
  };

  const pill =
    'rounded-full bg-white px-3.5 py-1.5 font-ui text-[12px] font-semibold text-ink shadow-[0_4px_12px_rgba(15,18,36,0.3)] active:scale-95';
  const ghost = 'rounded-full border border-white/60 px-3 py-1 font-ui text-[11px] font-semibold text-white/90 hover:bg-white/10';

  return (
    <main className="relative h-svh overflow-hidden bg-[linear-gradient(180deg,#474d6f_0%,#394065_100%)]">
      <FxCanvas />

      {book && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <div className="flex h-[62svh] max-h-[620px] shadow-[22px_36px_60px_-14px_rgba(18,21,40,0.55)]">
            <div className="aspect-[2/3] h-full rounded-l-[14px] rounded-r-[2px] bg-paper" />
            <div className="aspect-[2/3] h-full rounded-l-[2px] rounded-r-[14px] bg-paper-2" />
          </div>
        </div>
      )}

      <div data-fx-ignore className="fixed top-3 left-3 z-[90] flex max-w-[min(94vw,780px)] flex-wrap gap-1.5">
        <button className={pill} onClick={() => emit({ type: 'flowers:burst', x: window.innerWidth / 2, y: window.innerHeight * 0.62 })}>
          petals
        </button>
        <button className={pill} onClick={() => emit({ type: 'confetti:cannons' })}>
          cannons
        </button>
        <button className={pill} onClick={() => emit({ type: 'confetti:burst', x: window.innerWidth / 2, y: window.innerHeight / 2, count: 120 })}>
          confetti
        </button>
        <button className={pill} onClick={() => emit({ type: 'fireworks:show' })}>
          fireworks
        </button>
        <button className={pill} onClick={() => emit({ type: 'balloons:release', count: 12 })}>
          balloons
        </button>
        {(['cake-cut', 'candles-out', 'finale', 'manual'] as const).map((r) => (
          <button key={r} className={pill} onClick={() => emit({ type: 'celebrate', reason: r })}>
            celebrate · {r}
          </button>
        ))}
        <button className={pill} onClick={() => setBook((b) => !b)}>
          {book ? 'hide book' : 'show book'}
        </button>
        <button
          className={pill}
          onClick={() => {
            const m = !useSite.getState().muted;
            useSite.getState().setMuted(m);
            sfx.setMuted(m);
          }}
        >
          {muted ? 'unmute' : 'mute'}
        </button>
        <div className="flex w-full flex-wrap gap-1.5">
          {SOUNDS.map((n) => (
            <button
              key={n}
              className={ghost}
              onClick={() => {
                sfx.unlock();
                sfx.play(n, n === 'boom' ? { distance: 0.4 } : undefined);
              }}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="w-full font-mono text-[10px] text-white/55">{stats}</p>
      </div>
    </main>
  );
}
