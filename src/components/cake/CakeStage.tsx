'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { cakeBridge, PREVIEW_BOX, PREVIEW_SRC } from '@/cake/bridge';
import { couplePhotos, photo } from '@/content/photos';
import { story } from '@/content/story';
import { sfx } from '@/lib/audio/sfx';
import { bus } from '@/lib/bus';
import type { CakeEngine, CakeEvent } from '@/lib/cake/engine';
import type { BlowDetector } from '@/lib/cake/mic';
import { useSite } from '@/lib/store';

import CakeCanvas from './CakeCanvas';
import { IconBreath, IconClose, IconMic, IconReset, IconUndo } from './icons';

type Rect = { x: number; y: number; w: number; h: number };
type Phase = 'closed' | 'opening' | 'open' | 'closing';

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** before the engine can tell us, estimate where the live cake will stand (same safe-area fit as the engine) */
function estimateLiveRect(): Rect {
  const W = window.innerWidth;
  const Hh = window.innerHeight;
  const land = W >= Hh;
  const safe = land ? { t: 0.25, b: 0.15, l: 0.14, r: 0.14 } : { t: 0.2, b: 0.3, l: 0.05, r: 0.05 };
  const aw = W * (1 - safe.l - safe.r);
  const ah = Hh * (1 - safe.t - safe.b);
  const aspect = 1.03;
  const w = Math.min(aw, ah * aspect);
  const h = w / aspect;
  const x = W * safe.l + (aw - w) / 2;
  const y = land ? Hh * safe.t + (ah - h) / 2 : Hh * safe.t;
  return { x, y, w, h };
}

/** where the image of the preview must sit so its cake lands on `live` (the live cake's screen rect) */
function imageRectFor(live: Rect): Rect {
  const w = live.w / PREVIEW_BOX.w;
  const h = live.h / PREVIEW_BOX.h;
  return { x: live.x - PREVIEW_BOX.x * w, y: live.y - PREVIEW_BOX.y * h, w, h };
}

function WhiteButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="pointer-events-auto grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-white text-[#141414] shadow-[0_6px_18px_rgba(20,22,40,0.28)] transition-[transform,opacity] duration-200 hover:scale-[1.04] active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
    >
      {children}
    </button>
  );
}

export default function CakeStage({ open }: { open: boolean }) {
  const closeCake = useSite((s) => s.closeCake);
  const opened = useSite((s) => s.opened);
  const [engine, setEngine] = useState<CakeEngine | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<Phase>(open ? 'opening' : 'closed');
  const [fly, setFly] = useState<{ rect: Rect; opacity: number; animate: boolean } | null>(null);
  const [lit, setLit] = useState(true);
  const [cuts, setCuts] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [served, setServed] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [mic, setMic] = useState<'off' | 'listening' | 'denied'>('off');
  const [level, setLevel] = useState(0);
  const detector = useRef<BlowDetector | null>(null);
  const firstCutDone = useRef(false);
  const toastTimer = useRef(0);
  const engineRef = useRef<CakeEngine | null>(null);
  const readyRef = useRef(false);
  const [prevOpen, setPrevOpen] = useState(open);

  const polaroid = useMemo(() => {
    const p = photo('2026-11-21') ?? couplePhotos().find((x) => x.bestFor.includes('polaroid')) ?? couplePhotos()[0];
    return p?.src.src ?? null;
  }, []);

  // open / close phases (state derived during render, effects only schedule the follow-ups)
  if (open !== prevOpen) {
    setPrevOpen(open);
    setPhase(open ? 'opening' : 'closing');
  }

  const showToast = useCallback((text: string, ms = 2800) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text });
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const onEvent = useCallback(
    (e: CakeEvent) => {
      switch (e.type) {
        case 'ready':
          readyRef.current = true;
          setReady(true);
          break;
        case 'cut': {
          sfx.play('slice', { delay: 0.16 });
          useSite.getState().addCut();
          const t = story.cake.toasts;
          showToast(t[(e.count - 1) % t.length]);
          if (!firstCutDone.current) {
            firstCutDone.current = true;
            window.setTimeout(() => bus.emit({ type: 'celebrate', reason: 'cake-cut' }), 750);
          }
          break;
        }
        case 'candles':
          setLit(e.lit);
          useSite.getState().setCandlesOut(!e.lit);
          if (!e.lit) {
            sfx.play('blow');
            sfx.play('chime', { delay: 0.9, volume: 0.6 });
            window.setTimeout(() => bus.emit({ type: 'celebrate', reason: 'candles-out' }), 900);
          }
          break;
        case 'served':
          setServed(e.on);
          sfx.play('pop', { volume: 0.35, delay: 0.5 });
          break;
        case 'tooBig':
          showToast('that’s a lot of cake — cut a slice first ♡', 2600);
          break;
        case 'grab':
          setGrabbing(e.on);
          if (e.on) sfx.play('paper', { volume: 0.3 });
          break;
        case 'history':
          setCuts(e.cuts);
          setCanUndo(e.canUndo);
          break;
        default:
          break;
      }
    },
    [showToast],
  );

  const onEngine = useCallback((e: CakeEngine | null) => {
    engineRef.current = e;
    setEngine(e);
    // QA: open / close the view from the console as well
    const w = window as unknown as { __cake?: Record<string, unknown> };
    if (e && w.__cake) {
      w.__cake.open = () => useSite.getState().openCake();
      w.__cake.close = () => useSite.getState().closeCake();
    }
  }, []);

  // render only while visible
  useEffect(() => {
    if (!engine) return;
    if (phase === 'closed') engine.stop();
    else engine.start();
  }, [engine, phase]);

  // opening: fly the page preview from where it sat on the page to where the live cake stands
  useEffect(() => {
    if (phase !== 'opening') return;
    let cancelled = false;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(() => !cancelled && fn(), ms));
    const finish = () => {
      setPhase('open');
      // the image hands over to the live canvas and fades away
      setFly((f) => (f ? { ...f, opacity: 0, animate: true } : f));
    };
    const from = cakeBridge.rect();
    if (!from) {
      const poll = () => (readyRef.current ? later(finish, 60) : later(poll, 50));
      poll();
    } else {
      later(() => setFly({ rect: from, opacity: 1, animate: false }), 0);
      // grow toward where the cake will stand while the engine warms up, then land exactly on it
      later(() => setFly({ rect: imageRectFor(estimateLiveRect()), opacity: 1, animate: true }), 40);
      const land = () => {
        const eng = engineRef.current;
        if (!readyRef.current || !eng) return later(land, 60);
        setFly({ rect: imageRectFor(eng.cakeRect()), opacity: 1, animate: true });
        later(finish, 380);
      };
      later(land, 560);
    }
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [phase]);

  // once open (and faded), drop the image
  const flying = !!fly;
  useEffect(() => {
    if (phase !== 'open' || !flying) return;
    const id = window.setTimeout(() => setFly(null), 440);
    return () => window.clearTimeout(id);
  }, [phase, flying]);

  // closing: fade + settle back, then stop rendering
  useEffect(() => {
    if (phase !== 'closing') return;
    detector.current?.stop();
    detector.current = null;
    const id = window.setTimeout(() => {
      setPhase('closed');
      engineRef.current?.stop();
      cakeBridge.clear();
    }, 520);
    return () => window.clearTimeout(id);
  }, [phase]);

  // the fireworks canvas (owned by FX) is lifted between our navy backdrop and the cake while we are open
  useEffect(() => {
    const fx = document.querySelector<HTMLElement>('[data-fx-canvas]');
    if (!fx) return;
    if (phase === 'closed') fx.style.zIndex = '';
    else fx.style.zIndex = '71';
    return () => {
      fx.style.zIndex = '';
    };
  }, [phase]);

  // Escape closes
  useEffect(() => {
    if (phase === 'closed') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCake();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, closeCake]);

  // replaying the whole gift starts a fresh cake
  useEffect(() => {
    if (opened || !engine) return;
    engine.reset();
    engine.relight();
    firstCutDone.current = false;
  }, [opened, engine]);

  useEffect(
    () => () => {
      detector.current?.stop();
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const startMic = async () => {
    if (detector.current) {
      detector.current.stop();
      detector.current = null;
      setMic('off');
      return;
    }
    try {
      const { startBlowDetector } = await import('@/lib/cake/mic');
      setMic('listening');
      detector.current = await startBlowDetector({
        onLevel: (l) => setLevel(l),
        onBlow: () => {
          detector.current = null;
          setMic('off');
          setLevel(0);
          engineRef.current?.blow();
        },
      });
    } catch {
      setMic('denied');
      showToast('no mic? just tap the button ♡', 2400);
    }
  };

  const shown = phase !== 'closed';
  const live = phase === 'open';
  const canvasOn = live || (phase === 'opening' && ready && !cakeBridge.rect());
  const hint = lit
    ? 'make a wish… then blow out the candles'
    : cuts === 0
      ? story.cake.cutHint
      : grabbing
        ? 'drop it on the plate ♡'
        : served
          ? 'double-tap the slice to put it back'
          : 'hold a slice, then drag it onto the plate';

  return (
    <>
      {/* navy app background (+ the book's soft shadow) behind everything of ours */}
      <div
        aria-hidden
        className="fixed inset-0 z-[70]"
        style={{
          background: 'radial-gradient(ellipse 60% 22% at 50% 88%, rgba(47,53,85,0.55), rgba(47,53,85,0) 70%), linear-gradient(#474d6f, #394065)',
          opacity: shown ? 1 : 0,
          visibility: shown ? 'visible' : 'hidden',
          transition: `opacity 480ms ${EASE}, visibility 0s linear ${shown ? 0 : 480}ms`,
        }}
      />

      {/* the live 3D cake */}
      <div
        className="fixed inset-0 z-[72]"
        role="dialog"
        aria-modal="true"
        aria-label="The cake"
        aria-hidden={!shown}
        style={{
          opacity: canvasOn ? 1 : 0,
          transform: canvasOn ? 'scale(1)' : 'scale(0.965)',
          visibility: shown ? 'visible' : 'hidden',
          pointerEvents: live ? 'auto' : 'none',
          transition: `opacity ${canvasOn ? 420 : 300}ms ${EASE}, transform 620ms ${EASE}, visibility 0s linear ${shown ? 0 : 520}ms`,
        }}
      >
        <CakeCanvas mode="live" polaroid={polaroid} onEvent={onEvent} onEngine={onEngine} />
      </div>

      {/* lens vignette over the photo (not over the chrome) */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[72]"
        style={{
          background: 'radial-gradient(ellipse 75% 70% at 50% 52%, rgba(12,14,30,0) 55%, rgba(12,14,30,0.22) 100%)',
          opacity: canvasOn ? 1 : 0,
          visibility: shown ? 'visible' : 'hidden',
          transition: `opacity 420ms ${EASE}`,
        }}
      />

      {/* the page preview flying into place */}
      {fly && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={PREVIEW_SRC}
          alt=""
          aria-hidden
          className="pointer-events-none fixed z-[73] select-none"
          style={{
            left: fly.rect.x,
            top: fly.rect.y,
            width: fly.rect.w,
            height: fly.rect.h,
            opacity: fly.opacity,
            transition: fly.animate ? `left 540ms ${EASE}, top 540ms ${EASE}, width 540ms ${EASE}, height 540ms ${EASE}, opacity 380ms ease-out 60ms` : 'none',
          }}
        />
      )}

      {/* chrome: title, hint, toasts, buttons */}
      <div
        className="pointer-events-none fixed inset-0 z-[74] flex flex-col items-center"
        style={{
          opacity: live ? 1 : 0,
          visibility: shown ? 'visible' : 'hidden',
          transition: `opacity ${live ? 520 : 220}ms ${EASE} ${live ? 140 : 0}ms`,
        }}
      >
        <div className="mt-[max(22px,4.5vh)] flex flex-col items-center px-6 text-center text-white">
          <h2 className="font-ui text-[clamp(30px,3.9vw,56px)] font-bold leading-none tracking-[-0.01em]">{story.cake.title}</h2>
          <p className="mt-[clamp(8px,1.2vh,14px)] font-display text-[clamp(17px,1.9vw,26px)] leading-tight text-white/95">six candles — one for every month</p>
          <div className="relative mt-[clamp(8px,1.4vh,16px)] h-[38px] w-[min(92vw,620px)]">
            <p
              key={toast ? `t${toast.id}` : hint}
              className="cake-fade-in absolute inset-x-0 top-0 font-hand text-[clamp(15px,1.45vw,20px)] leading-[1.6] text-white/90"
            >
              {toast ? toast.text : hint}
            </p>
          </div>
        </div>

        <div className="mt-auto mb-[max(20px,3.6vh)] flex flex-col items-center gap-[12px] px-4">
          {lit && (
            <div className="flex items-center gap-[10px]">
              <button
                type="button"
                onClick={() => engine?.blow()}
                className="pointer-events-auto flex h-[48px] items-center gap-2 whitespace-nowrap rounded-full bg-white px-[20px] font-ui text-[15px] font-semibold text-[#141414] shadow-[0_6px_18px_rgba(20,22,40,0.28)] transition-transform duration-200 hover:scale-[1.03] active:scale-95"
              >
                <IconBreath />
                {story.cake.wishButton.toLowerCase()}
              </button>
              <button
                type="button"
                aria-label={mic === 'listening' ? 'Stop listening' : 'Or blow into the microphone'}
                title={mic === 'listening' ? 'Stop listening' : 'Or blow into the microphone'}
                onClick={startMic}
                className="pointer-events-auto relative grid h-[48px] w-[48px] place-items-center rounded-full bg-white/15 text-white ring-[1.5px] ring-white/70 backdrop-blur-[2px] transition-transform duration-200 hover:scale-[1.04] active:scale-95"
              >
                <IconMic />
                {mic === 'listening' && (
                  <span
                    aria-hidden
                    className="absolute rounded-full border-2 border-white"
                    style={{ width: 40 + level * 18, height: 40 + level * 18, opacity: 0.3 + level * 0.7 }}
                  />
                )}
              </button>
            </div>
          )}
          <div className="flex items-center gap-[14px]">
            <WhiteButton label="Back to the book" onClick={closeCake}>
              <IconClose />
            </WhiteButton>
            <WhiteButton label="Undo" onClick={() => engine?.undo()} disabled={!canUndo}>
              <IconUndo />
            </WhiteButton>
            <WhiteButton
              label="Start over with a fresh cake"
              onClick={() => {
                engine?.reset();
                engine?.relight();
                firstCutDone.current = false;
              }}
            >
              <IconReset />
            </WhiteButton>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes cakeFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        .cake-fade-in { animation: cakeFadeIn 520ms cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>
    </>
  );
}
