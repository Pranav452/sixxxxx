'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

import { Divider } from '@/components/ui/Ornaments';
import { story } from '@/content/story';
import { useSite } from '@/lib/store';

import CakeSkeleton from './CakeSkeleton';
import { gsap, MOTION_OK, SplitText, useGSAP } from './gsap';
import { revealOnce } from './reveal';
import s from './sections.module.css';

const loadCake = () => import('@/components/cake/CakeExperience');
const CakeExperience = dynamic(loadCake, { ssr: false, loading: () => <CakeSkeleton /> });

const { cake } = story;

export default function CakeSection() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState(false);

  const introDone = useSite((st) => st.introDone);

  // warm the (heavy) cake chunk once the intro is over and the browser is idle
  useEffect(() => {
    if (!introDone) return;
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const t = window.setTimeout(() => (ric ? ric(() => void loadCake(), { timeout: 4000 }) : void loadCake()), 2500);
    return () => window.clearTimeout(t);
  }, [introDone]);

  /* Mount the 3D scene (it stays mounted afterwards) — building it costs a few hundred ms, so:
     once the stage is within ~2.5 viewports, wait for a pause in scrolling (she's reading the letter);
     if it gets within ~0.7 viewport first, mount right away. */
  useEffect(() => {
    const el = stage.current;
    if (!el || mount) return;
    let idle: number | undefined;
    let unsub: (() => void) | undefined;
    // QA: ?skeleton=1 keeps the loading state on screen instead of mounting the cake
    const go = () => !new URLSearchParams(window.location.search).has('skeleton') && setMount(true);
    const armIdle = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(go, 420);
    };
    const far = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || unsub) return;
        armIdle();
        window.addEventListener('scroll', armIdle, { passive: true });
        unsub = () => window.removeEventListener('scroll', armIdle);
      },
      { rootMargin: '250% 0px 250% 0px' },
    );
    const near = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && go(), {
      rootMargin: '70% 0px 70% 0px',
    });
    far.observe(el);
    near.observe(el);
    return () => {
      far.disconnect();
      near.disconnect();
      unsub?.();
      window.clearTimeout(idle);
    };
  }, [mount]);

  useGSAP(
    (_ctx, contextSafe) => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const REVEAL = '[data-eyebrow], [data-divider], [data-ctitle], [data-sub]';
        gsap.set(q(REVEAL), { autoAlpha: 0 });
        gsap.set(stage.current, { autoAlpha: 0 });
        const splits: SplitText[] = [];
        const play = contextSafe!(() => {
          gsap.set(q(REVEAL), { autoAlpha: 1 });
          gsap.set(stage.current, { autoAlpha: 1 });
          const split = SplitText.create(q('[data-sub]'), { type: 'lines', mask: 'lines' });
          splits.push(split);
          gsap
            .timeline({ defaults: { ease: 'expo.out' }, onComplete: () => split.revert() })
            .from(q('[data-eyebrow]'), { opacity: 0, y: 12, duration: 1.2 }, 0)
            .from(q('[data-divider] [data-draw]'), { drawSVG: '50% 50%', duration: 1.6, ease: 'power3.inOut' }, 0.1)
            .from(q('[data-ctitle] [data-w]'), { yPercent: 110, duration: 1.5, stagger: 0.08 }, 0.2)
            .from(split.lines, { yPercent: 110, duration: 1.3, stagger: 0.08 }, 0.5)
            .from(stage.current, { y: 80, opacity: 0, scale: 0.97, duration: 1.8, clearProps: 'transform,opacity,visibility' }, 0.45);
        });
        revealOnce(root.current, play, 'top 70%');
        return () => splits.forEach((sp) => sp.revert());
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="cake" aria-labelledby="cake-title" className="relative pt-[8svh] pb-[10svh]">
      <div aria-hidden className="pointer-events-none absolute top-[45%] left-1/2 h-[90vmin] w-[140vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.12),transparent)]" />

      <header className="relative flex flex-col items-center px-6 text-center">
        <p data-eyebrow className={`${s.eyebrow} text-champagne/70`}>
          {cake.eyebrow}
        </p>
        <div data-divider className="mt-5 text-gold/55">
          <Divider className="h-3 w-[min(56vw,220px)]" />
        </div>
        <h2 id="cake-title" data-ctitle className="mt-5 font-display text-[clamp(3rem,7.2vw,7.2rem)] leading-[1] font-light text-blush">
          {cake.title.split(' ').map((w, i, all) => (
            <span key={i} className="inline-block overflow-hidden pt-[0.04em] pb-[0.14em] align-top">
              <span data-w className={`inline-block ${i === all.length - 1 ? 'pr-[0.06em] text-rose italic' : ''}`}>
                {w}
              </span>
              {i < all.length - 1 && <span className="inline-block w-[0.26em]" />}
            </span>
          ))}
        </h2>
        <p data-sub className="mt-5 max-w-[38rem] font-display text-[clamp(1.1rem,1.5vw,1.34rem)] leading-[1.65] text-blush/75 italic">
          {cake.sub}
        </p>
      </header>

      <div
        ref={stage}
        data-cake-stage
        className={`${s.stageGlow} relative mx-3 mt-[clamp(2.2rem,6svh,4rem)] h-[72svh] overflow-hidden rounded-[22px] bg-black md:mx-auto md:h-[min(86vh,900px)] md:w-[min(1400px,calc(100%_-_3rem))] md:rounded-[28px]`}
      >
        {mount ? <CakeExperience /> : <CakeSkeleton />}
        <div aria-hidden className={`${s.stageRing} pointer-events-none absolute inset-0 rounded-[inherit]`} />
      </div>
    </section>
  );
}
