'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import { story } from '@/content/story';
import type { CakeController, CakeMode } from '@/lib/cake/cut/controller';
import { startBlowDetector, type BlowDetector } from '@/lib/cake/cut/mic';

import {
  IconFlame,
  IconKnife,
  IconMic,
  IconMinus,
  IconMove,
  IconOrbit,
  IconPlus,
  IconReset,
  IconSlice,
  IconUndo,
} from './Icons';

/* Glass-black DOM overlay for the cake: toolbar, wish CTA (+ mic), hint, toasts, slice counter. */

function useCake(controller: CakeController) {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}

function ToolButton({
  label,
  kbd,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  kbd?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={[
        'group relative grid h-10 w-10 shrink-0 place-items-center rounded-full transition-all duration-300 ease-luxe sm:h-11 sm:w-11',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose/70',
        active
          ? 'bg-gradient-to-b from-rose/30 to-hotpink/15 text-blush shadow-[0_0_22px_-2px_rgba(255,46,136,0.55),inset_0_1px_0_rgba(255,255,255,0.18)]'
          : 'text-blush/60 hover:bg-white/[0.06] hover:text-blush',
        disabled ? 'pointer-events-none opacity-30' : '',
      ].join(' ')}
    >
      {children}
      <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-full border border-white/10 bg-black/70 px-3 py-1 font-sans text-[9px] uppercase tracking-[0.28em] text-blush/80 opacity-0 backdrop-blur-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:block">
        {label}
        {kbd ? <span className="ml-2 text-rose/80">{kbd}</span> : null}
      </span>
    </button>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-gradient-to-b from-transparent via-gold/35 to-transparent" />;
}

function Toast({ toast }: { toast: { id: number; text: string } | null }) {
  const [shown, setShown] = useState<{ id: number; text: string } | null>(null);
  const [phase, setPhase] = useState<'in' | 'out'>('out');
  useEffect(() => {
    if (!toast) return;
    setShown(toast);
    setPhase('out');
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setPhase('in')));
    const t = window.setTimeout(() => setPhase('out'), 2600);
    return () => {
      cancelAnimationFrame(r);
      window.clearTimeout(t);
    };
  }, [toast]);
  if (!shown) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[9%] flex justify-center px-6">
      <p
        key={shown.id}
        className={[
          'text-center font-display text-[30px] italic leading-none text-blush transition-all duration-[900ms] ease-luxe sm:text-[44px]',
          phase === 'in' ? 'translate-y-0 opacity-100 blur-0' : '-translate-y-2 opacity-0 blur-[6px]',
        ].join(' ')}
        style={{ textShadow: '0 0 28px rgba(255,46,136,0.55), 0 0 2px rgba(255,211,228,0.6)' }}
      >
        {shown.text}
      </p>
    </div>
  );
}

export default function CakeOverlay({ controller }: { controller: CakeController }) {
  const s = useCake(controller);
  const a = controller.actions;
  const micRef = useRef<BlowDetector | null>(null);

  useEffect(() => () => micRef.current?.stop(), []);
  useEffect(() => {
    if (!s.lit && micRef.current) {
      micRef.current.stop();
      micRef.current = null;
      controller.set({ mic: 'off', micLevel: 0 });
    }
  }, [s.lit, controller]);

  const toggleMic = async () => {
    if (micRef.current) {
      micRef.current.stop();
      micRef.current = null;
      controller.set({ mic: 'off', micLevel: 0 });
      return;
    }
    controller.set({ mic: 'starting' });
    try {
      micRef.current = await startBlowDetector({
        onLevel: (l) => controller.set({ micLevel: Math.round(l * 20) / 20 }),
        onBlow: () => {
          micRef.current = null;
          controller.set({ mic: 'off', micLevel: 0 });
          controller.actions.blowOut();
        },
      });
      controller.set({ mic: 'listening' });
    } catch (err) {
      const denied = err instanceof Error && /denied|permission|notallowed/i.test(err.name + err.message);
      controller.set({ mic: denied ? 'denied' : 'unsupported', micLevel: 0 });
    }
  };

  const modes: { m: CakeMode; label: string; kbd: string; icon: ReactNode }[] = [
    { m: 'knife', label: 'Knife', kbd: 'K', icon: <IconKnife /> },
    { m: 'move', label: 'Move', kbd: 'M', icon: <IconMove /> },
    { m: 'rotate', label: 'Rotate', kbd: 'R', icon: <IconOrbit /> },
  ];

  const micAvailable = s.mic !== 'unsupported' && s.mic !== 'denied';

  return (
    <div
      className={[
        'pointer-events-none absolute inset-0 select-none transition-opacity duration-1000 ease-luxe',
        s.ready ? 'opacity-100' : 'opacity-0',
      ].join(' ')}
    >
      <Toast toast={s.toast} />

      {/* slice counter */}
      <div
        className={[
          'absolute right-4 top-4 flex items-center gap-2 rounded-full border border-white/[0.08] bg-black/40 py-1.5 pl-3 pr-3.5 text-blush/80 backdrop-blur-xl transition-all duration-700 ease-luxe sm:right-6 sm:top-6',
          s.slices > 0 ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0',
        ].join(' ')}
        aria-live="polite"
      >
        <IconSlice width={16} height={16} className="text-rose" />
        <span className="font-bodoni text-[17px] leading-none tabular-nums">{String(s.slices).padStart(2, '0')}</span>
      </div>

      {/* zoom (desktop) */}
      <div className="pointer-events-auto absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-1 rounded-full border border-white/[0.08] bg-black/40 p-1 backdrop-blur-xl md:flex">
        <ToolButton label="Zoom in" onClick={() => a.zoom(1)}>
          <IconPlus width={16} height={16} />
        </ToolButton>
        <span aria-hidden className="mx-auto h-px w-5 bg-white/10" />
        <ToolButton label="Zoom out" onClick={() => a.zoom(-1)}>
          <IconMinus width={16} height={16} />
        </ToolButton>
      </div>

      {/* bottom stack: CTA / hint / toolbar */}
      <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-3 px-3 sm:bottom-6">
        {s.lit ? (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => a.blowOut()}
              className="group relative overflow-hidden rounded-full bg-gradient-to-b from-[#ff6fae] to-hotpink px-6 py-3 font-sans text-[11px] font-semibold uppercase tracking-[0.28em] text-[#1a0610] shadow-[0_10px_40px_-8px_rgba(255,46,136,0.75),inset_0_1px_0_rgba(255,255,255,0.45)] transition-transform duration-500 ease-luxe hover:scale-[1.03] active:scale-[0.98] sm:px-8 sm:py-3.5 sm:text-[12px]"
            >
              <span className="relative z-10 flex items-center gap-2.5">
                <IconFlame width={17} height={17} />
                {story.cake.wishButton}
              </span>
              <span
                aria-hidden
                className="absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-20deg] bg-white/30 blur-md transition-transform duration-[1400ms] ease-luxe group-hover:translate-x-[420%]"
              />
            </button>
            {micAvailable ? (
              <button
                type="button"
                onClick={toggleMic}
                aria-label="Blow into the microphone"
                aria-pressed={s.mic === 'listening'}
                className={[
                  'relative grid h-11 w-11 place-items-center rounded-full border backdrop-blur-xl transition-all duration-500 ease-luxe sm:h-12 sm:w-12',
                  s.mic === 'listening'
                    ? 'border-rose/60 bg-rose/20 text-blush'
                    : 'border-white/10 bg-black/45 text-blush/70 hover:text-blush',
                ].join(' ')}
              >
                {s.mic === 'listening' ? (
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-full border border-rose/70"
                    style={{ transform: `scale(${1 + s.micLevel * 0.55})`, opacity: 0.35 + s.micLevel * 0.65, transition: 'transform 90ms linear, opacity 90ms linear' }}
                  />
                ) : null}
                <IconMic width={18} height={18} className={s.mic === 'starting' ? 'animate-pulse' : ''} />
              </button>
            ) : null}
          </div>
        ) : null}

        <p
          className={[
            'font-sans text-[9px] uppercase tracking-[0.34em] text-blush/55 transition-opacity duration-700 sm:text-[10px]',
            s.cutting ? 'opacity-0' : 'opacity-100',
          ].join(' ')}
        >
          {s.mic === 'listening' ? '· · ·' : story.cake.cutHint}
        </p>

        <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-white/[0.08] bg-[rgba(14,7,11,0.62)] p-1 shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85),0_0_0_1px_rgba(255,95,162,0.06),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl [scrollbar-width:none] sm:gap-1 sm:p-1.5">
          {modes.map((m) => (
            <ToolButton key={m.m} label={m.label} kbd={m.kbd} active={s.mode === m.m} onClick={() => a.setMode(m.m)}>
              {m.icon}
            </ToolButton>
          ))}
          <Divider />
          <ToolButton label="Undo" kbd="⌘Z" disabled={!s.canUndo} onClick={() => a.undo()}>
            <IconUndo />
          </ToolButton>
          <ToolButton label="Reset" disabled={s.busy || (s.pieces <= 1 && !s.canUndo)} onClick={() => a.reset()}>
            <IconReset />
          </ToolButton>
          <Divider />
          <ToolButton
            label={s.lit ? story.cake.wishButton : 'Relight'}
            active={!s.lit}
            onClick={() => (s.lit ? a.blowOut() : a.relight())}
          >
            <IconFlame />
          </ToolButton>
        </div>
      </div>
    </div>
  );
}
