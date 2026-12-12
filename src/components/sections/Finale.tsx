'use client';

import { useEffect, useRef } from 'react';

import { Divider, EnvelopeIcon, FireworkIcon, Flourish, Heart } from '@/components/ui/Ornaments';
import { story } from '@/content/story';
import { sfx } from '@/lib/audio/sfx';
import { bus } from '@/lib/bus';
import { useSite } from '@/lib/store';

import { gsap, MOTION_OK, MOTION_REDUCED, ScrollTrigger, SplitText, useGSAP } from './gsap';
import { revealOnce } from './reveal';
import s from './sections.module.css';

const { finale } = story;
const titleWords = finale.title.split(' ');
const dates = story.hero.eyebrow.split(/\s+—\s+/);

type LenisLike = { scrollTo: (t: number, o?: object) => void };

export default function Finale() {
  const root = useRef<HTMLElement>(null);
  const fired = useRef(false);
  const opened = useSite((st) => st.opened);

  // a replay of the envelope re-arms the finale's fireworks
  useEffect(() => {
    if (!opened) fired.current = false;
  }, [opened]);

  useGSAP(
    (_ctx, contextSafe) => {
      const q = gsap.utils.selector(root);
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top 45%',
        onEnter: () => {
          if (fired.current || !useSite.getState().introDone) return;
          fired.current = true;
          bus.emit({ type: 'fireworks:show' });
          bus.emit({ type: 'balloons:release', count: 14 });
        },
      });

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const REVEAL = '[data-eyebrow], [data-fdivider], [data-ftitle], [data-line], [data-lovewrap], [data-ffl], [data-signoff], [data-signwrap], [data-actions], [data-foot]';
        gsap.set(q(REVEAL), { autoAlpha: 0 });
        const splits: SplitText[] = [];
        const play = contextSafe!(() => {
          gsap.set(q(REVEAL), { autoAlpha: 1 });
          const split = SplitText.create(q('[data-line]'), { type: 'lines', mask: 'lines', linesClass: 'pb-[0.06em]' });
          splits.push(split);
          gsap
            .timeline({ defaults: { ease: 'expo.out' }, onComplete: () => split.revert() })
            .from(q('[data-eyebrow]'), { opacity: 0, y: 12, duration: 1.2 }, 0)
            .from(q('[data-fdivider] [data-draw]'), { drawSVG: '50% 50%', duration: 1.6, ease: 'power3.inOut' }, 0.1)
            .from(q('[data-tw]'), { yPercent: 125, duration: 1.6, stagger: 0.1 }, 0.2)
            .from(split.lines, { yPercent: 110, duration: 1.4, stagger: 0.12 }, 0.6)
            .fromTo(q('[data-love]'), { clipPath: 'inset(-30% 100% -30% -10%)' }, { clipPath: 'inset(-30% -10% -30% -10%)', duration: 2.2, ease: 'power2.inOut' }, 1.1)
            .from(q('[data-love-glow]'), { opacity: 0, duration: 2.2, ease: 'power2.out' }, 1.6)
            .from(q('[data-ffl] [data-draw]'), { drawSVG: '50% 50%', duration: 1.8, ease: 'power3.inOut' }, 1.6)
            .from(q('[data-ffl] [data-heart], [data-ffl] circle'), { opacity: 0, scale: 0, transformOrigin: '50% 50%', duration: 0.8, stagger: 0.04 }, 2.2)
            .from(q('[data-signoff]'), { opacity: 0, y: 14, duration: 1.3 }, 2)
            .fromTo(q('[data-sign]'), { clipPath: 'inset(-40% 100% -40% -10%)' }, { clipPath: 'inset(-40% -10% -40% -10%)', duration: 1.9, ease: 'power2.inOut' }, 2.2)
            .from(q('[data-swash]'), { drawSVG: 0, duration: 1.2, ease: 'power2.inOut' }, 3.1)
            .from(q('[data-actions] > *'), { opacity: 0, y: 24, duration: 1.3, stagger: 0.12 }, 3)
            .from(q('[data-foot]'), { opacity: 0, duration: 1.4 }, 3.4);
        });
        revealOnce(root.current, play, 'top 62%');
        return () => splits.forEach((sp) => sp.revert());
      });
      mm.add(MOTION_REDUCED, () => {
        gsap.from(q('[data-fin]'), { opacity: 0, duration: 0.9, scrollTrigger: { trigger: root.current, start: 'top 70%', once: true } });
      });
    },
    { scope: root },
  );

  const relight = () => {
    sfx.unlock();
    bus.emit({ type: 'fireworks:show' });
  };

  const replay = () => {
    sfx.unlock();
    const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;
    lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    useSite.getState().replay();
  };

  const love = finale.lines[finale.lines.length - 1];
  const leading = finale.lines.slice(0, -1);

  return (
    <section ref={root} id="finale" aria-labelledby="finale-title" className="relative flex min-h-[100svh] flex-col items-center overflow-hidden px-6 pt-[16svh] pb-10 text-center">
      <div aria-hidden className="pointer-events-none absolute top-[42%] left-1/2 h-[100vmin] w-[150vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.16),rgba(255,46,136,0.05)_50%,transparent)]" />

      <div data-fin className="relative flex flex-col items-center">
        <p data-eyebrow className={`${s.eyebrow} text-champagne/70`}>
          {finale.eyebrow}
        </p>
        <div data-fdivider className="mt-5 text-gold/55">
          <Divider className="h-3 w-[min(56vw,220px)]" />
        </div>

        <h2 id="finale-title" data-ftitle className="mt-6 font-display text-[clamp(3.2rem,8vw,8rem)] leading-[1] font-light text-blush">
          {titleWords.map((w, i) => {
            const last = i === titleWords.length - 1;
            return (
              <span key={i} className={`inline-block [clip-path:inset(-0.05em_-0.3em_-0.24em_-0.3em)] ${last ? 'px-[0.1em]' : ''}`}>
                <span data-tw className={`inline-block ${last ? `px-[0.08em] font-script text-[1.32em] leading-[0.7] ${s.foil}` : ''}`}>
                  {w}
                </span>
                {!last && <span className="inline-block w-[0.24em]" />}
              </span>
            );
          })}
        </h2>

        <div className="mt-8 flex max-w-[40rem] flex-col items-center gap-5">
          {leading.map((l, i) => (
            <p
              key={i}
              data-line
              className={
                i === 0
                  ? 'font-display text-[clamp(1.5rem,2.5vw,2.25rem)] leading-[1.3] font-light text-blush'
                  : 'font-display text-[clamp(1.12rem,1.55vw,1.36rem)] leading-[1.7] text-blush/75 italic'
              }
            >
              {l}
            </p>
          ))}
        </div>

        <p data-lovewrap className="relative mt-8 font-script text-[clamp(3rem,7vw,6rem)] leading-[1.15]">
          <span aria-hidden data-love-glow className="pointer-events-none absolute inset-0 px-[0.3em] py-[0.1em] text-hotpink opacity-40 blur-[22px] select-none">
            {love}
          </span>
          <span data-love className="relative inline-block px-[0.3em] py-[0.1em]">
            <span className={s.foil}>{love}</span>
          </span>
        </p>

        <div data-ffl className="mt-1 w-[min(72vw,300px)] text-gold/75">
          <Flourish className="h-auto w-full" />
        </div>

        <p data-signoff className="mt-8 font-display text-[clamp(1.15rem,1.6vw,1.4rem)] text-champagne/80 italic">
          {finale.signoff}
        </p>
        <div data-signwrap className="relative mt-1">
          <span data-sign className="inline-block px-[0.3em] py-[0.05em] font-script text-[clamp(3.4rem,7vw,5.8rem)] leading-[1.1] text-blush">
            {story.from}
          </span>
          <svg viewBox="0 0 240 34" className="absolute -bottom-[0.3rem] left-1/2 w-[min(64vw,250px)] -translate-x-1/2 text-rose/80" aria-hidden>
            <path
              data-swash
              d="M6 22 C 52 31, 116 27, 174 15 C 196 10.5, 214 9, 234 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.1}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        <div data-actions className="mt-14 flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
          <button type="button" onClick={relight} className={`${s.btnPrimary} group inline-flex h-14 items-center gap-3 rounded-full px-8 font-sans text-[12px] font-semibold tracking-[0.2em] uppercase`}>
            <FireworkIcon className="h-[18px] w-[18px] transition-transform duration-700 ease-luxe group-hover:rotate-45" />
            {finale.replayFireworks}
          </button>
          <button type="button" onClick={replay} className={`${s.btnGhost} group inline-flex h-14 items-center gap-3 rounded-full px-8 font-sans text-[12px] font-semibold tracking-[0.2em] text-champagne uppercase`}>
            <EnvelopeIcon className="h-[18px] w-[18px] text-gold transition-transform duration-700 ease-luxe group-hover:-translate-y-0.5" />
            {finale.replayIntro}
          </button>
        </div>
      </div>

      <footer data-foot className="relative mt-auto flex items-center gap-4 pt-24 font-bodoni text-[11px] tracking-[0.3em] text-blush/35">
        <span>{dates[0]}</span>
        <Heart className="h-[9px] w-[10px] text-rose/60" />
        <span>{dates[1]}</span>
      </footer>
    </section>
  );
}
