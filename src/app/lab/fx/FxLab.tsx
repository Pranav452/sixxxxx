'use client';

import { useEffect, useState } from 'react';

import FxCanvas from '@/components/fx/FxCanvasImpl';
import { sfx, type SfxName } from '@/lib/audio/sfx';
import { bus, type FxEvent } from '@/lib/bus';
import type { FxDirector } from '@/lib/fx/FxDirector';
import { useSite } from '@/lib/store';

const SOUNDS: SfxName[] = ['pop', 'boom', 'crackle', 'whoosh', 'slice', 'paper', 'seal', 'chime', 'sparkle', 'blow'];

function getFx(): FxDirector | undefined {
  return (window as unknown as { __fx?: FxDirector }).__fx;
}

export default function FxLab() {
  const [stats, setStats] = useState('');
  const opened = useSite((s) => s.opened);
  const introDone = useSite((s) => s.introDone);
  const muted = useSite((s) => s.muted);

  useEffect(() => {
    const id = window.setInterval(() => {
      const fx = getFx();
      if (fx) setStats(JSON.stringify(fx.stats()));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // ?auto=flowers|fireworks|balloons|confetti|cannons|celebrate|all  ·  ?preview=flowers  ·  ?freeze=ms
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
        const g = fx.flowers.buildSpecimens(Number(qs.get('rx') ?? 0.55));
        g.scale.setScalar(Number(qs.get('scale') ?? 1));
        g.position.set(0, Number(qs.get('py') ?? -0.3), Number(qs.get('pz') ?? 0));
        fx.scene.add(g);
      }
      const W = window.innerWidth, H = window.innerHeight;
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

  const btn =
    'rounded-full border border-rose/30 bg-black/50 px-3.5 py-1.5 font-sans text-[11px] tracking-[0.14em] text-blush uppercase backdrop-blur hover:border-rose hover:text-white';

  return (
    <main className="relative min-h-[300vh] bg-ink">
      <FxCanvas />

      {/* mock hero, same shape as the real one */}
      <section className="relative z-10 flex min-h-[100svh] flex-col items-center px-5 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_32%,rgba(255,46,136,0.16),transparent_70%)]" />
        <div className="relative mt-[clamp(7.5rem,15svh,10rem)] flex w-full flex-col items-center">
          <p className="font-bodoni text-[11px] tracking-[0.32em] text-champagne/75">12 · 06 · 2026 — 12 · 12 · 2026</p>
          <h1 data-fx-wreath className="relative mt-[clamp(1.6rem,4svh,2.6rem)]">
            <span className="block font-display text-[clamp(1.75rem,5.4vw,5.1rem)] leading-[1.15] font-light tracking-[0.2em] text-blush uppercase">
              Happy <span className="font-bodoni text-rose italic">6</span> Months
            </span>
            <span className="relative mt-[-0.12em] block px-[0.28em] py-[0.12em] font-script text-[clamp(7.4rem,19vw,17.5rem)] leading-[0.95] text-rose">
              Mimus
            </span>
          </h1>
          <p className="mt-6 max-w-[36rem] font-display text-xl text-blush/70 italic">
            For my babydoll — six months of coincidences, adventures, garba nights and doing absolutely nothing together.
          </p>
        </div>
      </section>
      <section className="relative z-10 mx-auto max-w-3xl px-6 py-40 font-display text-2xl leading-relaxed text-blush/60">
        <p>Scroll test: the wreath should travel up with the hero and fade out.</p>
      </section>

      {/* controls */}
      <div data-fx-ignore className="fixed top-3 left-3 z-[90] flex max-w-[min(94vw,760px)] flex-wrap gap-1.5">
        <button className={btn} onClick={() => emit({ type: 'flowers:burst', x: window.innerWidth / 2, y: window.innerHeight * 0.62 })}>
          flowers
        </button>
        <button className={btn} onClick={() => emit({ type: 'confetti:cannons' })}>
          cannons
        </button>
        <button className={btn} onClick={() => emit({ type: 'confetti:burst', x: window.innerWidth / 2, y: window.innerHeight / 2, count: 120 })}>
          confetti burst
        </button>
        <button className={btn} onClick={() => emit({ type: 'fireworks:show' })}>
          fireworks
        </button>
        <button className={btn} onClick={() => emit({ type: 'balloons:release', count: 12 })}>
          balloons
        </button>
        {(['cake-cut', 'candles-out', 'finale', 'manual'] as const).map((r) => (
          <button key={r} className={btn} onClick={() => emit({ type: 'celebrate', reason: r })}>
            celebrate · {r}
          </button>
        ))}
        <button
          className={btn}
          onClick={() => {
            const s = useSite.getState();
            if (!s.opened) s.setOpened(true);
            else if (!s.introDone) s.setIntroDone(true);
            else s.replay();
          }}
        >
          store: {opened ? (introDone ? 'introDone' : 'opened') : 'closed'}
        </button>
        <button
          className={btn}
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
              className={`${btn} border-gold/30 text-champagne`}
              onClick={() => {
                sfx.unlock();
                sfx.play(n, n === 'boom' ? { distance: 0.4 } : undefined);
              }}
            >
              sfx · {n}
            </button>
          ))}
        </div>
        <p className="w-full font-mono text-[10px] text-blush/50">{stats}</p>
      </div>
    </main>
  );
}
