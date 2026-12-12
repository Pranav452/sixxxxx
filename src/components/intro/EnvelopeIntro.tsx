'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useCallback, useEffect, useId, useLayoutEffect, useRef } from 'react';

import { story } from '@/content/story';
import { sfx } from '@/lib/audio/sfx';
import { bus } from '@/lib/bus';
import { useSite } from '@/lib/store';

import { BackWall, EnvelopeDefs, FlapInner, FlapOuter, FlapShadow, Pocket } from './EnvelopeArt';
import InvitationCard from './InvitationCard';
import Motes from './Motes';
import Petals, { type PetalsHandle } from './Petals';
import PostageStamp from './PostageStamp';
import { mulberry32 } from './geometry';
import s from './intro.module.css';
import { VELVET, cssUrl } from './textures';
import { CrackLines, SEAL_PIECES, WaxSealArt } from './WaxSeal';

gsap.registerPlugin(useGSAP);

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

type IntroWindow = Window & {
  __lenis?: { stop?: () => void; start?: () => void; scrollTo?: (y: number, o?: object) => void };
  __intro?: unknown;
};

const CRUMBS = Array.from({ length: 12 }, (_, i) => {
  const r = mulberry32(300 + i);
  const a = r() * Math.PI * 2;
  return { a, d: 0.35 + r() * 0.55, s: 0.6 + r() * 0.9, rot: r() * 360, fall: 0.4 + r() * 0.9 };
});

export default function EnvelopeIntro() {
  const uid = `iv${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const env = story.envelope;

  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const motesWrap = useRef<HTMLDivElement>(null);
  const eyebrowWrap = useRef<HTMLDivElement>(null);
  const hintWrap = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const breath = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const haloWrap = useRef<HTMLDivElement>(null);
  const contact = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLDivElement>(null);
  const backWall = useRef<HTMLDivElement>(null);
  const pocket = useRef<HTMLDivElement>(null);
  const flapShadow = useRef<HTMLDivElement>(null);
  const flap = useRef<HTMLDivElement>(null);
  const flapOuterFace = useRef<HTMLDivElement>(null);
  const flapInnerFace = useRef<HTMLDivElement>(null);
  const flapOuterShade = useRef<SVGPathElement>(null);
  const flapInnerShade = useRef<SVGPathElement>(null);
  const sheen = useRef<HTMLDivElement>(null);
  const sheenBand = useRef<HTMLDivElement>(null);
  const stampBtn = useRef<HTMLButtonElement>(null);
  const sealBtn = useRef<HTMLButtonElement>(null);
  const sealPress = useRef<HTMLSpanElement>(null);
  const sealGlow = useRef<HTMLSpanElement>(null);
  const sealShadow = useRef<HTMLSpanElement>(null);
  const sealWhole = useRef<HTMLSpanElement>(null);
  const crack = useRef<HTMLSpanElement>(null);
  const pieces = useRef<(HTMLSpanElement | null)[]>([]);
  const crumbs = useRef<(HTMLSpanElement | null)[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const cardShade = useRef<HTMLDivElement>(null);
  const cardGlow = useRef<HTMLDivElement>(null);
  const cardTitle = useRef<HTMLParagraphElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const petalsWrap = useRef<HTMLDivElement>(null);
  const petalsBackWrap = useRef<HTMLDivElement>(null);
  const petals = useRef<PetalsHandle>(null);
  const petalsBack = useRef<PetalsHandle>(null);

  const tl = useRef<gsap.core.Timeline | null>(null);
  const started = useRef(false);
  const startedAt = useRef(0);
  const finished = useRef(false);
  const burstDone = useRef(false);

  /* ── lock page scroll while the invitation is on screen ─────────────── */
  useEffect(() => {
    const w = window as IntroWindow;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    w.__lenis?.scrollTo?.(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    w.__lenis?.stop?.();
    // Lenis may be created after us — keep it parked while we're up.
    const iv = window.setInterval(() => w.__lenis?.stop?.(), 400);
    return () => {
      window.clearInterval(iv);
      html.style.overflow = prev;
      w.__lenis?.start?.();
    };
  }, []);

  /* ── park the card inside the envelope (scaled down to its slot) ─────── */
  const layoutCard = useCallback(() => {
    if (started.current) return;
    const e = envelope.current;
    const c = card.current;
    if (!e || !c) return;
    const W = e.offsetWidth;
    const H = e.offsetHeight;
    const s0 = (0.9 * W) / c.offsetWidth;
    const y0 = 0.095 * H + (s0 * c.offsetHeight) / 2 - H / 2;
    gsap.set(c, { x: 0, y: y0, scale: s0, opacity: 1 });
  }, []);

  useIsoLayoutEffect(() => {
    layoutCard();
    window.addEventListener('resize', layoutCard);
    return () => window.removeEventListener('resize', layoutCard);
  }, [layoutCard]);

  /* ── idle: tilt toward the cursor, sheen follows ────────────────────── */
  const { contextSafe } = useGSAP(
    () => {
      const t = tilt.current;
      const band = sheenBand.current;
      if (!t || !band) return;
      gsap.set(t, { transformPerspective: 1500 });
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const rx = gsap.quickTo(t, 'rotationX', { duration: 1.5, ease: 'power3.out' });
      const ry = gsap.quickTo(t, 'rotationY', { duration: 1.5, ease: 'power3.out' });
      const bx = gsap.quickTo(band, 'xPercent', { duration: 1.5, ease: 'power3.out' });
      const onMove = (e: PointerEvent) => {
        if (started.current) return;
        const px = e.clientX / window.innerWidth - 0.5;
        const py = e.clientY / window.innerHeight - 0.5;
        rx(-py * 9);
        ry(px * 12);
        bx(-px * 11);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      return () => window.removeEventListener('pointermove', onMove);
    },
    { scope: root },
  );

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    const st = useSite.getState();
    if (!st.opened) st.setOpened(true);
    if (!burstDone.current) {
      burstDone.current = true;
      bus.emit({ type: 'flowers:burst' });
    }
    st.setIntroDone(true);
  }, []);

  /** setOpened + the flower burst from the envelope mouth (+ chime, light flash) */
  const burst = useCallback(() => {
    if (burstDone.current) return;
    burstDone.current = true;
    const r = pocket.current?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : window.innerWidth / 2;
    const y = r ? r.top + r.height * 0.08 : window.innerHeight / 2;
    useSite.getState().setOpened(true);
    bus.emit({ type: 'intro:opened' });
    bus.emit({ type: 'flowers:burst', x, y });
    // behind the card (the mouth is behind it) so the petals frame it instead of covering it
    petalsBack.current?.burst(x, y, window.innerWidth < 700 ? 64 : 96);
    sfx.play('chime');
    sfx.play('sparkle', { volume: 0.5, delay: 0.12 });
    if (flash.current) gsap.set(flash.current, { x, y });
    if (root.current) root.current.style.pointerEvents = 'none';
  }, []);

  const applyFlap = useCallback((a: number) => {
    const f = flap.current;
    if (!f) return;
    f.style.zIndex = a > 90 ? '2' : '6';
    const up = Math.sin((Math.min(a, 90) * Math.PI) / 180);
    flapOuterShade.current?.setAttribute('opacity', (up * 0.12).toFixed(3));
    const t = Math.max(0, Math.min(1, (a - 90) / 90));
    flapInnerShade.current?.setAttribute('opacity', (0.06 + 0.8 * Math.pow(1 - t, 1.5)).toFixed(3));
  }, []);

  /* ── the opening sequence ───────────────────────────────────────────── */
  const open = contextSafe(() => {
    const now = performance.now();
    if (started.current) {
      // a second click fast-forwards
      if (now - startedAt.current > 350 && tl.current) tl.current.timeScale(3.2);
      return;
    }
    const e = envelope.current;
    const c = card.current;
    const pl = place.current;
    if (!e || !c || !pl) return;
    started.current = true;
    startedAt.current = now;
    try {
      sfx.unlock();
    } catch {
      /* audio is optional */
    }
    window.setTimeout(finish, 11000); // never strand her behind the overlay

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vh = window.innerHeight;
    const H = e.offsetHeight;
    const s0 = Number(gsap.getProperty(c, 'scale')) || 0.8;
    const hs = s0 * c.offsetHeight;
    const pr = pl.getBoundingClientRect();
    const rigCY = pr.top + pr.height / 2;
    const targetCY = vh * 0.47;

    const faces = [flapOuterFace.current, flapInnerFace.current];
    const envLayers = [backWall.current, pocket.current, flapShadow.current, ...faces, sheen.current, stampBtn.current, sealBtn.current];
    const stageBits = [stage.current, motesWrap.current, eyebrowWrap.current, hintWrap.current];

    if (breath.current) breath.current.style.animationPlayState = 'paused';

    const T = gsap.timeline({ onComplete: finish });
    tl.current = T;

    if (reduced) {
      T.to(envLayers, { opacity: 0, duration: 0.5, ease: 'power1.out' }, 0)
        .to([haloWrap.current, contact.current, hintWrap.current], { opacity: 0, duration: 0.5 }, 0)
        .set(c, { zIndex: 12, y: targetCY - rigCY, scale: 1, opacity: 0 }, 0)
        .set(cardShade.current, { opacity: 0 }, 0)
        .to(c, { opacity: 1, duration: 0.5 }, 0.25)
        .call(burst, undefined, 0.6)
        .to(stageBits, { opacity: 0, duration: 0.7 }, 1.3)
        .to(c, { opacity: 0, duration: 0.6 }, 1.9)
        .to([petalsWrap.current, petalsBackWrap.current], { opacity: 0, duration: 0.5 }, 2.0);
      return;
    }

    // calm the idle motion
    T.to(tilt.current, { rotationX: 0, rotationY: 0, duration: 0.6, ease: 'power2.out' }, 0)
      .to(hintWrap.current, { opacity: 0, y: 8, duration: 0.45, ease: 'power2.out' }, 0)
      // the open flap rises over the eyebrow line → let it go as the flap lifts
      .to(eyebrowWrap.current, { opacity: 0, y: -8, duration: 0.5, ease: 'power2.in' }, 0.36)
      .to(sheen.current, { opacity: 0, duration: 0.7 }, 0.3);

    // 1 · the seal is pressed…
    T.to(sealPress.current, { scale: 0.91, duration: 0.13, ease: 'power2.in' }, 0)
      .to(sealShadow.current, { scale: 0.9, x: '-2%', y: '-3%', duration: 0.13, ease: 'power2.in' }, 0)
      .to(e, { y: 2.5, duration: 0.13, ease: 'power2.in' }, 0);

    // 2 · …and cracks
    T.call(() => sfx.play('seal'), undefined, 0.13)
      .to(crack.current, { opacity: 1, duration: 0.04, ease: 'none' }, 0.13)
      .to(sealPress.current, { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.42)' }, 0.15)
      .to(e, { y: 0, duration: 0.6, ease: 'elastic.out(1, 0.5)' }, 0.15)
      .to(sealGlow.current, { opacity: 0, duration: 0.25 }, 0.13);

    const sealPx = sealBtn.current?.offsetWidth ?? 120;
    crumbs.current.forEach((el, i) => {
      if (!el) return;
      const k = CRUMBS[i];
      T.fromTo(
        el,
        { opacity: 1, x: 0, y: 0, scale: k.s, rotation: k.rot },
        {
          x: Math.cos(k.a) * sealPx * k.d,
          y: Math.sin(k.a) * sealPx * k.d * 0.6 + sealPx * k.fall,
          rotation: k.rot + 240,
          opacity: 0,
          duration: 0.75 + k.fall * 0.3,
          ease: 'power2.out',
        },
        0.15,
      );
    });

    // 3 · it splits into three pieces that tumble away
    T.set([sealWhole.current, crack.current], { opacity: 0 }, 0.22)
      .set(pieces.current, { opacity: 1 }, 0.22)
      .to(sealShadow.current, { opacity: 0, duration: 0.25 }, 0.2);
    pieces.current.forEach((p, i) => {
      if (!p) return;
      const [dx, dy] = SEAL_PIECES[i].dir;
      const side = dx >= 0 ? 1 : -1;
      T.set(p, { transformPerspective: 500 }, 0.22)
        .to(p, { x: dx * sealPx * 0.1, y: dy * sealPx * 0.1, rotation: side * 9, duration: 0.2, ease: 'power2.out' }, 0.22)
        .to(
          p,
          {
            x: `+=${dx * sealPx * (0.7 + i * 0.25)}`,
            y: `+=${vh * 0.95}`,
            rotation: `+=${side * (110 + i * 60)}`,
            rotationX: 55 + i * 30,
            rotationY: side * (20 + i * 15),
            duration: 1.05,
            ease: 'power1.in',
          },
          0.38 + i * 0.04,
        );
    });

    // 4 · the flap swings open
    T.call(() => sfx.play('paper'), undefined, 0.42)
      .to(
        flap.current,
        {
          rotationX: 180,
          duration: 1.0,
          ease: 'power2.inOut',
          onUpdate: () => applyFlap(Number(gsap.getProperty(flap.current, 'rotationX')) || 0),
        },
        0.42,
      )
      .to(flapShadow.current, { opacity: 0, y: 10, duration: 0.45, ease: 'power1.in' }, 0.42)
      .call(
        () => {
          const r = pocket.current?.getBoundingClientRect();
          if (r) petals.current?.spill(r.left + r.width / 2, r.top + r.height * 0.04, r.width, window.innerWidth < 700 ? 12 : 18);
        },
        undefined,
        0.98,
      );

    // 5 · the card rises out; the envelope sinks to make room
    const T_RISE = 1.12;
    const A = 0.42 * H;
    const c1 = -H / 2 + 0.025 * H - hs / 2;
    T.to([e, haloWrap.current, contact.current], { y: A, duration: 1.1, ease: 'power2.inOut' }, T_RISE)
      .to(c, { y: c1, duration: 1.1, ease: 'power2.inOut' }, T_RISE)
      .to(c, { rotation: -0.7, duration: 0.55, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T_RISE)
      .to(cardShade.current, { opacity: 0, duration: 1.0, ease: 'power1.in' }, T_RISE + 0.1)
      .call(() => sfx.play('paper', { volume: 0.5, detune: 350 }), undefined, T_RISE + 0.08);

    // 6 · free of the envelope → flowers burst from its mouth, the card comes to her
    //     (the envelope parts fall away on their own transforms so the card's path stays clean)
    const T_FWD = T_RISE + 1.1;
    const cT = targetCY - rigCY - A;
    const fallers = [
      backWall.current,
      pocket.current,
      flapShadow.current,
      flap.current,
      sheen.current,
      stampBtn.current,
      sealBtn.current,
      haloWrap.current,
      contact.current,
    ];
    T.set(c, { zIndex: 12 }, T_FWD)
      .call(burst, undefined, T_FWD + 0.06)
      .fromTo(flash.current, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' }, T_FWD + 0.06)
      .to(flash.current, { opacity: 0, duration: 1.3, ease: 'power2.inOut' }, T_FWD + 0.5)
      .to(c, { y: cT, scale: 1, duration: 0.95, ease: 'power3.inOut' }, T_FWD)
      .to(fallers, { y: `+=${0.75 * H}`, duration: 1.0, ease: 'power2.in' }, T_FWD + 0.05)
      .to(envLayers, { opacity: 0, duration: 0.8, ease: 'power1.in' }, T_FWD + 0.2)
      .to([haloWrap.current, contact.current], { opacity: 0, duration: 0.7 }, T_FWD)
      .to(cardGlow.current, { opacity: 1, duration: 0.9, ease: 'power2.out' }, T_FWD + 0.2)
      .to(cardTitle.current, { backgroundPosition: '100% 50%', duration: 1.7, ease: 'power2.inOut' }, T_FWD + 0.45);

    // 7 · the stage dissolves into the site; the card drifts toward her and melts away
    const T_PEAK = T_FWD + 0.95;
    T.to(motesWrap.current, { opacity: 0, duration: 0.8 }, T_PEAK - 0.4)
      .to(stage.current, { opacity: 0, scale: 1.07, duration: 1.25, ease: 'power2.inOut' }, T_PEAK)
      .to(cardGlow.current, { opacity: 0, duration: 0.5 }, T_PEAK + 0.55)
      .to(c, { scale: 1.5, y: `-=${vh * 0.16}`, rotationX: 14, duration: 0.9, ease: 'power2.in' }, T_PEAK + 0.6)
      .to(c, { filter: 'blur(18px)', duration: 0.6, ease: 'power1.in' }, T_PEAK + 0.68)
      .to(c, { opacity: 0, duration: 0.62, ease: 'power2.in' }, T_PEAK + 0.86)
      .to([petalsWrap.current, petalsBackWrap.current], { opacity: 0, duration: 0.6, ease: 'power1.in' }, T_PEAK + 1.0);
  });

  /* Enter / Space anywhere opens it too */
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        if (document.activeElement && document.activeElement !== document.body && document.activeElement !== sealBtn.current) return;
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

  const onStageClick = () => {
    if (started.current) open();
  };

  return (
    <div
      ref={root}
      className={s.root}
      role="dialog"
      aria-modal="true"
      aria-label={`An invitation for ${env.to}`}
      onClick={onStageClick}
    >
      <div ref={stage} className={s.stage}>
        <div className={s.velvet} style={{ backgroundImage: cssUrl(VELVET) }} />
        <div className={s.spot} />
        <div className={s.spotBreath} />
        <div className={s.beamWrap}>
          <div className={s.beam} />
        </div>
        <div className={s.vignette} />
      </div>

      <div ref={motesWrap} className={s.fadeWrap}>
        <Motes className={s.motes} />
      </div>

      <div ref={flash} className={s.flash} />

      <div ref={petalsBackWrap} className={s.fadeWrap}>
        <Petals className={s.motes} ref={petalsBack} />
      </div>

      <div ref={eyebrowWrap} className={s.fadeWrap}>
        <p className={s.eyebrow}>{env.toLine}</p>
      </div>

      <div ref={place} className={s.place}>
        <div className={s.enter}>
          <div ref={breath} className={s.breath}>
            <div ref={tilt} className={s.tilt}>
              <div ref={haloWrap} className={s.haloWrap}>
                <div className={s.halo} />
              </div>
              <div ref={contact} className={s.contact} />

              <div ref={envelope} className={s.envelope} onClick={(ev) => (ev.stopPropagation(), open())}>
                <EnvelopeDefs uid={uid} />

                <div ref={backWall} className={`${s.layer} ${s.backWall}`}>
                  <BackWall uid={uid} className={s.layer} />
                </div>

                <div ref={card} className={s.card}>
                  <div ref={cardGlow} className={s.cardGlow} />
                  <InvitationCard
                    uid={`${uid}-card`}
                    lead={env.card.lead}
                    title={env.card.title}
                    date={env.card.date}
                    foot={env.card.foot}
                    shadeRef={cardShade}
                    titleRef={cardTitle}
                  />
                </div>

                <div ref={pocket} className={`${s.layer} ${s.pocket}`}>
                  <Pocket uid={uid} className={s.layer} />
                </div>

                <div ref={flapShadow} className={`${s.layer} ${s.flapShadow}`}>
                  <FlapShadow uid={uid} className={s.layer} />
                </div>

                <div ref={flap} className={s.flap}>
                  <div ref={flapOuterFace} className={s.face}>
                    <FlapOuter uid={uid} className={s.layer} name={env.to} shadeRef={flapOuterShade} />
                  </div>
                  <div ref={flapInnerFace} className={`${s.face} ${s.faceInner}`}>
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
                  aria-label="Open the invitation"
                  onClick={(ev) => (ev.stopPropagation(), open())}
                >
                  <PostageStamp
                    uid={`${uid}-st`}
                    value={env.stamp.value}
                    label={env.stamp.label}
                    postmark={env.stamp.postmark}
                  />
                </button>

                <button
                  ref={sealBtn}
                  type="button"
                  className={s.seal}
                  aria-label="Open the invitation"
                  onClick={(ev) => (ev.stopPropagation(), open())}
                >
                  <span className={s.sealEnter}>
                    <span className={s.sealHover}>
                      <span ref={sealPress} className={s.sealPress}>
                        <span ref={sealGlow} className={s.sealGlow}>
                          <span className={s.sealGlowPulse} />
                        </span>
                        <span ref={sealShadow} className={s.sealShadow} />
                        <span ref={sealWhole} className={s.sealArt}>
                          <WaxSealArt uid={`${uid}-w`} text={env.seal} />
                        </span>
                        <span ref={crack} className={s.crack}>
                          <CrackLines uid={`${uid}-c`} />
                        </span>
                        {SEAL_PIECES.map((p, i) => (
                          <span
                            key={i}
                            ref={(el) => {
                              pieces.current[i] = el;
                            }}
                            className={s.piece}
                            style={{ transformOrigin: p.origin }}
                          >
                            <WaxSealArt uid={`${uid}-p${i}`} text={env.seal} piece={i} />
                          </span>
                        ))}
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
        <Petals className={s.motes} ref={petals} />
      </div>

      <div ref={hintWrap} className={s.fadeWrap}>
        <div className={s.hint}>
          <span className={s.hintDot} />
          <p className={s.hintText}>{env.hint}</p>
        </div>
      </div>
    </div>
  );
}
