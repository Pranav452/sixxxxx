'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';

import { story } from '@/content/story';
import { sfx } from '@/lib/audio/sfx';
import { bus } from '@/lib/bus';
import { fxOccluder } from '@/lib/fx/occluder';
import { useSite } from '@/lib/store';

import { BackWall, EnvelopeDefs, FlapInner, FlapOuter, FlapShadow, Pocket } from './EnvelopeArt';
import { EH, FLAP_TIP_Y, mulberry32 } from './geometry';
import InvitationCard, { type CardOrient } from './InvitationCard';
import s from './intro.module.css';
import Petals, { type PetalsHandle } from './Petals';
import PostageStamp from './PostageStamp';
import { TEX } from './textures';
import { CrackLines, WaxSealArt } from './WaxSeal';

gsap.registerPlugin(useGSAP);

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

type IntroWindow = Window & { __intro?: unknown };

/** base rest angle of the envelope on the "table" */
const REST_ROT = -1.4;
/** how long the card stays up for reading before the book takes over (s) */
const HOLD = 2.5;

/** wax chips that snap off along the crack and skitter a little way over the paper */
const CRUMBS = Array.from({ length: 7 }, (_, i) => {
  const r = mulberry32(300 + i);
  const x = 0.18 + (i / 6) * 0.64 + (r() - 0.5) * 0.06; // along the crack, 0..1 across the seal
  const side = x < 0.5 ? -1 : 1;
  return {
    x,
    // the crack is a V: higher toward the sides
    y: 0.1 - Math.abs(x - 0.5) * 0.6,
    dx: side * (0.08 + r() * 0.22),
    dy: (r() - 0.35) * 0.22,
    s: 0.55 + r() * 0.7,
    rot: r() * 360,
  };
});

export interface EnvelopeIntroProps {
  /** called right before `introDone` flips (the overlay keeps fading out after that) */
  onExitStart?: () => void;
  /** called once the overlay is fully gone */
  onExited?: () => void;
}

export default function EnvelopeIntro({ onExitStart, onExited }: EnvelopeIntroProps) {
  // the paper textures are the first thing she sees: fetch them with the HTML
  preload(TEX.envelope, { as: 'image', fetchPriority: 'high' });
  preload(TEX.liner, { as: 'image' });
  preload(TEX.card, { as: 'image' });
  const uid = `iv${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const env = story.envelope;
  const [orient, setOrient] = useState<CardOrient>('landscape');

  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const hintWrap = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const breath = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLDivElement>(null);
  const backWall = useRef<HTMLDivElement>(null);
  const pocket = useRef<HTMLDivElement>(null);
  const flapShadow = useRef<HTMLDivElement>(null);
  const sealLow = useRef<HTMLDivElement>(null);
  const flap = useRef<HTMLDivElement>(null);
  const flapOuterShade = useRef<SVGPathElement>(null);
  const flapInnerShade = useRef<SVGPathElement>(null);
  const sheen = useRef<HTMLDivElement>(null);
  const sheenBand = useRef<HTMLDivElement>(null);
  const stampBtn = useRef<HTMLButtonElement>(null);
  const sealBtn = useRef<HTMLButtonElement>(null);
  const sealPress = useRef<HTMLSpanElement>(null);
  const sealWhole = useRef<HTMLSpanElement>(null);
  const crack = useRef<HTMLSpanElement>(null);
  const pieceTop = useRef<HTMLSpanElement>(null);
  const pieceLow = useRef<HTMLSpanElement>(null);
  const crumbs = useRef<(HTMLSpanElement | null)[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const cardShade = useRef<HTMLDivElement>(null);
  const petalsWrap = useRef<HTMLDivElement>(null);
  const petals = useRef<PetalsHandle>(null);

  const tl = useRef<gsap.core.Timeline | null>(null);
  const safety = useRef(0);
  const started = useRef(false);
  const startedAt = useRef(0);
  const burstDone = useRef(false);
  const exitStarted = useRef(false);
  const exited = useRef(false);
  const orientRef = useRef<CardOrient>('landscape');
  const cbs = useRef({ onExitStart, onExited });
  useIsoLayoutEffect(() => {
    cbs.current = { onExitStart, onExited };
  });

  /* ── portrait phones get a portrait card (it turns upright as it comes out) ── */
  useIsoLayoutEffect(() => {
    const pick = () => {
      if (started.current) return;
      const o: CardOrient = window.innerWidth / Math.max(1, window.innerHeight) < 0.85 ? 'portrait' : 'landscape';
      orientRef.current = o;
      setOrient(o);
    };
    pick();
    window.addEventListener('resize', pick);
    return () => window.removeEventListener('resize', pick);
  }, []);

  /* ── park the card inside the envelope (scaled down to its slot) ─────── */
  const layoutCard = useCallback(() => {
    if (started.current) return;
    const e = envelope.current;
    const c = card.current;
    if (!e || !c) return;
    const W = e.offsetWidth;
    const H = e.offsetHeight;
    const portrait = orientRef.current === 'portrait';
    // visual (on-screen) size of the card while it lies in the envelope
    const long = portrait ? c.offsetHeight : c.offsetWidth;
    const s0 = (0.9 * W) / long;
    const visH = s0 * (portrait ? c.offsetWidth : c.offsetHeight);
    const y0 = 0.055 * H + visH / 2 - H / 2;
    gsap.set(c, { x: 0, y: y0, scale: s0, rotation: portrait ? -90 : 0, opacity: 1 });
  }, []);

  useIsoLayoutEffect(() => {
    layoutCard();
    window.addEventListener('resize', layoutCard);
    return () => window.removeEventListener('resize', layoutCard);
  }, [layoutCard, orient]);

  /* ── idle: the envelope leans toward the cursor, the room light slides over the paper ── */
  const { contextSafe } = useGSAP(
    () => {
      const t = tilt.current;
      const band = sheenBand.current;
      if (!t || !band) return;
      gsap.set(t, { transformPerspective: 1500, rotation: REST_ROT });
      gsap.set(band, { xPercent: 4 });
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const rx = gsap.quickTo(t, 'rotationX', { duration: 1.6, ease: 'power3.out' });
      const ry = gsap.quickTo(t, 'rotationY', { duration: 1.6, ease: 'power3.out' });
      const bx = gsap.quickTo(band, 'xPercent', { duration: 1.6, ease: 'power3.out' });
      const sx = gsap.quickTo(shadow.current, 'x', { duration: 1.6, ease: 'power3.out' });
      const sy = gsap.quickTo(shadow.current, 'y', { duration: 1.6, ease: 'power3.out' });
      const onMove = (e: PointerEvent) => {
        if (started.current) return;
        const px = e.clientX / window.innerWidth - 0.5;
        const py = e.clientY / window.innerHeight - 0.5;
        rx(-py * 7);
        ry(px * 9);
        bx(4 - px * 12);
        sx(-px * 10);
        sy(-py * 8);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      return () => window.removeEventListener('pointermove', onMove);
    },
    { scope: root },
  );

  /** the card has come to her: `opened`, pressed petals burst out from behind it, a soft chime */
  const burst = useCallback(() => {
    if (burstDone.current) return;
    burstDone.current = true;
    const o = fxOccluder.get();
    const r = card.current?.getBoundingClientRect();
    const x = o ? o.cx : r ? r.left + r.width / 2 : window.innerWidth / 2;
    const y = o ? o.cy : r ? r.top + r.height / 2 : window.innerHeight / 2;
    useSite.getState().setOpened(true);
    bus.emit({ type: 'intro:opened' });
    bus.emit({ type: 'flowers:burst', x, y });
    sfx.play('chime', { volume: 0.75 });
    // the overlay keeps catching taps until the hand-off (a tap hurries the card along, and nothing
    // reaches the still-hidden book underneath)
  }, []);

  /** hand over to the app screen: `introDone` now, the overlay finishes fading on its own */
  const handOff = useCallback(() => {
    if (exitStarted.current) return;
    exitStarted.current = true;
    const st = useSite.getState();
    if (!st.opened) st.setOpened(true);
    if (!burstDone.current) {
      burstDone.current = true;
      bus.emit({ type: 'flowers:burst' });
    }
    if (root.current) root.current.style.pointerEvents = 'none';
    cbs.current.onExitStart?.();
    st.setIntroDone(true);
  }, []);

  const finish = useCallback(() => {
    handOff();
    if (exited.current) return;
    exited.current = true;
    cbs.current.onExited?.();
  }, [handOff]);

  /* the card hides the petals that fly behind it (a depth-only plane in the FX scene) */
  const syncOccluder = useCallback(() => {
    const c = card.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const sc = Number(gsap.getProperty(c, 'scale')) || 1;
    const rot = (Number(gsap.getProperty(c, 'rotation')) || 0) + REST_ROT;
    fxOccluder.set({ cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: c.offsetWidth * sc * 0.975, h: c.offsetHeight * sc * 0.975, rot });
  }, []);
  const startOccluder = useCallback(() => {
    gsap.ticker.remove(syncOccluder);
    gsap.ticker.add(syncOccluder);
    syncOccluder();
  }, [syncOccluder]);
  const stopOccluder = useCallback(() => {
    gsap.ticker.remove(syncOccluder);
    fxOccluder.set(null);
  }, [syncOccluder]);
  useEffect(() => stopOccluder, [stopOccluder]);
  useEffect(() => () => window.clearTimeout(safety.current), []);

  const applyFlap = useCallback((a: number) => {
    const f = flap.current;
    if (!f) return;
    f.style.zIndex = a > 90 ? '2' : '7';
    const up = Math.sin((Math.min(a, 90) * Math.PI) / 180);
    flapOuterShade.current?.setAttribute('opacity', (up * 0.1).toFixed(3));
    const t = Math.max(0, Math.min(1, (a - 90) / 90));
    flapInnerShade.current?.setAttribute('opacity', (0.04 + 0.78 * Math.pow(1 - t, 1.6)).toFixed(3));
  }, []);

  /* ── the opening sequence ───────────────────────────────────────────── */
  // (built inside the gsap context at call time, so every tween is reverted if we unmount)
  const sequence = () => {
    const now = performance.now();
    if (started.current) {
      // a second tap hurries it along
      if (now - startedAt.current > 350 && tl.current) tl.current.timeScale(3);
      return;
    }
    const e = envelope.current;
    const c = card.current;
    const pl = place.current;
    if (!e || !c || !pl) return;
    started.current = true;
    startedAt.current = now;
    root.current?.setAttribute('data-busy', '');
    try {
      sfx.unlock();
    } catch {
      /* audio is optional */
    }
    safety.current = window.setTimeout(finish, 14000); // never strand her behind the overlay

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const portrait = orientRef.current === 'portrait';
    const vh = window.innerHeight;
    const H = e.offsetHeight;
    const s0 = Number(gsap.getProperty(c, 'scale')) || 0.7;
    const hs = s0 * (portrait ? c.offsetWidth : c.offsetHeight);
    const pr = pl.getBoundingClientRect();
    const rigCY = pr.top + pr.height / 2;
    const targetCY = vh * (portrait ? 0.5 : 0.49);
    // the open flap stands above the envelope: bring the envelope down just enough to keep it on screen
    const flapH = (FLAP_TIP_Y / EH) * H * 1.03;
    const lift = Math.max(0, Math.min(vh * 0.2, 22 - (pr.top - flapH)));

    const envLayers = [
      shadow.current,
      backWall.current,
      pocket.current,
      flapShadow.current,
      sealLow.current,
      flap.current,
      sheen.current,
      stampBtn.current,
      sealBtn.current,
    ];

    if (breath.current) breath.current.style.animationPlayState = 'paused';

    const T = gsap.timeline();
    tl.current = T;

    if (reduced) {
      T.to(envLayers, { opacity: 0, duration: 0.5, ease: 'power1.out' }, 0)
        .to(hintWrap.current, { opacity: 0, duration: 0.4 }, 0)
        .set(c, { zIndex: 12, y: targetCY - rigCY, scale: 1, rotation: -REST_ROT, opacity: 0 }, 0)
        .set(cardShade.current, { opacity: 0 }, 0)
        .to(c, { opacity: 1, duration: 0.6 }, 0.3)
        .call(startOccluder, undefined, 0.6)
        .call(burst, undefined, 0.7)
        .call(handOff, undefined, 0.7 + HOLD)
        .to(c, { opacity: 0, duration: 0.7 }, 0.7 + HOLD)
        .call(stopOccluder, undefined, 0.7 + HOLD + 0.35)
        .to(stage.current, { opacity: 0, duration: 0.8 }, 0.7 + HOLD)
        .call(finish, undefined, 0.7 + HOLD + 0.85);
      return;
    }

    // settle the idle motion
    T.to(tilt.current, { rotationX: 0, rotationY: 0, duration: 0.6, ease: 'power2.out' }, 0)
      .to(shadow.current, { x: 0, y: 0, duration: 0.6, ease: 'power2.out' }, 0)
      .to(hintWrap.current, { opacity: 0, y: 8, duration: 0.4, ease: 'power2.out' }, 0)
      .to(sheen.current, { opacity: 0, duration: 0.6 }, 0.2);

    // 1 · the seal is pressed…
    T.to(sealPress.current, { scale: 0.93, duration: 0.13, ease: 'power2.in' }, 0).to(e, { y: 2, duration: 0.13, ease: 'power2.in' }, 0);

    // 2 · …and cracks along the edge of the flap
    T.call(() => sfx.play('seal'), undefined, 0.13)
      .to(crack.current, { opacity: 1, duration: 0.04, ease: 'none' }, 0.13)
      .to(sealPress.current, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, 0.15)
      .to(e, { y: 0, duration: 0.55, ease: 'elastic.out(1, 0.5)' }, 0.15);

    const sealPx = sealBtn.current?.offsetWidth ?? 120;
    crumbs.current.forEach((el, i) => {
      if (!el) return;
      const k = CRUMBS[i];
      T.fromTo(
        el,
        { opacity: 1, x: (k.x - 0.5) * sealPx, y: k.y * sealPx, scale: k.s, rotation: k.rot },
        {
          x: (k.x - 0.5 + k.dx) * sealPx,
          y: (k.y + k.dy) * sealPx,
          rotation: k.rot + (k.dx > 0 ? 160 : -160),
          duration: 0.42,
          ease: 'power3.out',
        },
        0.14,
      ).to(el, { opacity: 0, duration: 0.5, ease: 'power1.in' }, 0.75);
    });

    // 3 · the seal is now two pieces: one on the flap, one on the envelope
    T.set([sealWhole.current, crack.current], { opacity: 0 }, 0.3).set([pieceTop.current, pieceLow.current], { opacity: 1 }, 0.3);

    // 4 · the flap swings open (the upper half of the seal rides along)
    if (lift > 0) T.to(tilt.current, { y: lift, duration: 1.0, ease: 'power2.inOut' }, 0.26);
    T.call(() => sfx.play('paper'), undefined, 0.34)
      .to(
        flap.current,
        {
          rotationX: 180,
          duration: 1.0,
          ease: 'power2.inOut',
          onUpdate: () => applyFlap(Number(gsap.getProperty(flap.current, 'rotationX')) || 0),
        },
        0.34,
      )
      .to(flapShadow.current, { opacity: 0, duration: 0.4, ease: 'power1.in' }, 0.34)
      .call(
        () => {
          const r = pocket.current?.getBoundingClientRect();
          if (r) petals.current?.spill(r.left + r.width / 2, r.top + r.height * 0.05, r.width, window.innerWidth < 700 ? 6 : 9);
        },
        undefined,
        0.95,
      );

    // 5 · the card slides up out of the envelope; the envelope sinks to make room
    const T_RISE = 1.22;
    const A = 0.42 * H;
    const c1 = -H / 2 + 0.02 * H - hs / 2;
    T.to(e, { y: A, duration: 1.1, ease: 'power2.inOut' }, T_RISE)
      .to(shadow.current, { y: A, duration: 1.1, ease: 'power2.inOut' }, T_RISE)
      .to(c, { y: c1, duration: 1.1, ease: 'power2.inOut' }, T_RISE)
      .to(c, { x: '+=1.5', duration: 0.55, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T_RISE)
      .to(cardShade.current, { opacity: 0, duration: 1.0, ease: 'power1.in' }, T_RISE + 0.1)
      .call(() => sfx.play('paper', { volume: 0.5, detune: 350 }), undefined, T_RISE + 0.08);

    // 6 · free of the envelope: petals, and the card comes to her (turning upright on phones)
    const T_FWD = T_RISE + 1.1;
    const cT = targetCY - rigCY - lift - A;
    T.set(c, { zIndex: 12 }, T_FWD)
      .call(startOccluder, undefined, T_FWD)
      .call(burst, undefined, T_FWD + 0.72)
      .to(c, { y: cT, scale: 1, rotation: -REST_ROT, duration: 1.0, ease: 'power3.inOut' }, T_FWD)
      .to(envLayers, { y: `+=${0.7 * H}`, duration: 1.0, ease: 'power2.in' }, T_FWD + 0.05)
      .to(envLayers, { opacity: 0, duration: 0.75, ease: 'power1.in' }, T_FWD + 0.2)
      // re-raster the card crisply at its final size
      .call(() => c.style.setProperty('will-change', 'auto'), undefined, T_FWD + 1.02);

    // 7 · a moment to read it (the card breathes in her hands), then the book takes over
    const T_OUT = T_FWD + 1.0 + HOLD;
    T.to(c, { y: `-=${Math.round(vh * 0.006)}`, rotation: `+=0.35`, duration: HOLD / 2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T_FWD + 1.0);
    T.call(handOff, undefined, T_OUT)
      .to(c, { scale: 0.92, y: `+=${vh * 0.015}`, opacity: 0, duration: 0.75, ease: 'power2.in' }, T_OUT)
      .call(stopOccluder, undefined, T_OUT + 0.68)
      .to(stage.current, { opacity: 0, duration: 0.8, ease: 'power1.inOut' }, T_OUT + 0.05)
      .to(petalsWrap.current, { opacity: 0, duration: 0.8 }, T_OUT + 0.4)
      .call(finish, undefined, T_OUT + 0.9);
  };
  const sequenceRef = useRef(sequence);
  useIsoLayoutEffect(() => {
    sequenceRef.current = sequence;
  });
  const open = useCallback(() => contextSafe(() => sequenceRef.current())(), [contextSafe]);

  /* Enter / Space anywhere opens it too */
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        const a = document.activeElement;
        if (a && a !== document.body && a !== sealBtn.current && !root.current?.contains(a)) return;
        ev.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  /* dev hook for QA */
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const w = window as IntroWindow;
    w.__intro = {
      open,
      seek: (t: number) => {
        if (!tl.current) open();
        tl.current?.pause();
        tl.current?.seek(t, false);
      },
      play: () => tl.current?.play(),
      duration: () => tl.current?.duration(),
    };
    return () => {
      delete w.__intro;
    };
  }, [open]);

  return (
    <div
      ref={root}
      className={s.root}
      data-orient={orient}
      role="dialog"
      aria-modal="true"
      aria-label={`A letter for ${env.to}`}
      onClick={() => started.current && open()}
    >
      <div ref={stage} className={s.stage} />

      <div ref={place} className={s.place}>
        <div className={s.enter}>
          <div ref={breath} className={s.breath}>
            <div ref={tilt} className={s.tilt}>
              <div ref={shadow} className={s.shadow} />
              <div ref={envelope} className={s.envelope} onClick={(ev) => (ev.stopPropagation(), open())}>
                <EnvelopeDefs uid={uid} />

                <div ref={backWall} className={`${s.layer} ${s.backWall}`}>
                  <BackWall uid={uid} className={s.layer} />
                </div>

                <div ref={card} className={s.card}>
                  <InvitationCard
                    uid={`${uid}-card`}
                    orient={orient}
                    lead={env.card.lead}
                    title={env.card.title}
                    date={env.card.date}
                    foot={env.card.foot}
                    shadeRef={cardShade}
                  />
                </div>

                <div ref={pocket} className={`${s.layer} ${s.pocket}`}>
                  <Pocket uid={uid} className={s.layer} />
                </div>

                <div ref={flapShadow} className={`${s.layer} ${s.flapShadow}`}>
                  <FlapShadow uid={uid} className={s.layer} />
                </div>

                <div ref={sealLow} className={`${s.layer} ${s.sealLow}`}>
                  <span ref={pieceLow} className={s.piece}>
                    <WaxSealArt uid={`${uid}-pl`} text={env.seal} piece="bottom" />
                  </span>
                </div>

                <div ref={flap} className={s.flap}>
                  <div className={s.face}>
                    <FlapOuter uid={uid} className={s.layer} note={env.toLine} shadeRef={flapOuterShade} />
                    <span ref={pieceTop} className={s.piece}>
                      <WaxSealArt uid={`${uid}-pt`} text={env.seal} piece="top" />
                    </span>
                  </div>
                  <div className={`${s.face} ${s.faceInner}`}>
                    <FlapInner uid={uid} className={s.layer} shadeRef={flapInnerShade} />
                  </div>
                </div>

                <div ref={sheen} className={s.sheen}>
                  <div ref={sheenBand} className={s.sheenBand} />
                </div>

                <button
                  ref={stampBtn}
                  type="button"
                  className={s.stamp}
                  tabIndex={-1}
                  aria-label="Open the letter"
                  onClick={(ev) => (ev.stopPropagation(), open())}
                >
                  <PostageStamp uid={`${uid}-st`} value={env.stamp.value} label={env.stamp.label} postmark={env.stamp.postmark} />
                </button>

                <button
                  ref={sealBtn}
                  type="button"
                  className={s.seal}
                  aria-label={`Break the seal: ${env.seal}`}
                  onClick={(ev) => (ev.stopPropagation(), open())}
                >
                  <span className={s.sealEnter}>
                    <span className={s.sealHover}>
                      <span ref={sealPress} className={s.sealPress}>
                        <span ref={sealWhole} className={s.sealArt}>
                          <WaxSealArt uid={`${uid}-w`} text={env.seal} />
                        </span>
                        <span ref={crack} className={s.crack}>
                          <CrackLines uid={`${uid}-c`} />
                        </span>
                        {CRUMBS.map((_, i) => (
                          <span
                            key={i}
                            ref={(el) => {
                              crumbs.current[i] = el;
                            }}
                            className={s.crumb}
                          />
                        ))}
                      </span>
                    </span>
                  </span>
                  <span className={s.sealRing} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div ref={petalsWrap} className={s.fadeWrap}>
        <Petals className={s.fill} ref={petals} />
      </div>

      <div ref={hintWrap} className={s.fadeWrap}>
        <p className={s.hint}>
          <svg className={s.hintArrow} viewBox="0 0 32 30" aria-hidden="true">
            <g transform="translate(32 0) scale(-1 1)">
              <path d="M28 26c-7.5-1.6-14.4-7.4-17.6-17.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path
                d="M5.6 13.6c1.6-2.6 3.2-5.6 4.6-9.2 2.2 2.8 5 4.8 8.2 6.2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
          <span className={s.hintText}>{env.hint}</span>
        </p>
      </div>
    </div>
  );
}
