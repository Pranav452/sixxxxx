'use client';

import { useRef } from 'react';

import { Flourish } from '@/components/ui/Ornaments';
import { story } from '@/content/story';
import { useSite } from '@/lib/store';

import { gsap, MOTION_OK, MOTION_REDUCED, SplitText, useGSAP } from './gsap';
import LiveCounter from './LiveCounter';
import { afterFonts } from './reveal';
import s from './sections.module.css';

const { hero } = story;

/** "12 · 06 · 2026  —  12 · 12 · 2026" → ["12 · 06 · 2026", "12 · 12 · 2026"] */
const dates = hero.eyebrow.split(/\s+—\s+/);
const titleWords = hero.title.split(' ');

export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const opened = useSite((st) => st.opened);

  useGSAP(
    (_ctx, contextSafe) => {
      if (!opened) return; // CSS keeps everything hidden until the envelope opens
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      mm.add(MOTION_OK, () => {
        let split: SplitText | null = null;
        let cancelled = false;
        const play = contextSafe!(() => {
          if (cancelled) return;
          // un-hide the containers, then every from() below hides its own target again before paint
          gsap.set(q('[data-pre]'), { opacity: 1 });
          const sp = SplitText.create(q('[data-tagline]'), { type: 'lines', mask: 'lines', linesClass: 'pb-[0.08em]' });
          split = sp;
          gsap
            // with the real envelope, `opened` flips at the card's peak and the stage then dissolves:
            // start a beat later so the letters rise through the dissolve
            .timeline({ delay: useSite.getState().introDone ? 0.35 : 0.8, defaults: { ease: 'expo.out' }, onComplete: () => sp.revert() })
            .from(q('[data-eyebrow] > *'), { opacity: 0, y: 14, duration: 1.4, stagger: 0.12 }, 0)
            .from(q('[data-eyebrow-rule]'), { scaleX: 0, duration: 1.6, ease: 'power3.inOut', stagger: 0.1 }, 0.1)
            .from(q('[data-char]'), { yPercent: 118, rotate: 6, duration: 1.5, stagger: 0.035 }, 0.2)
            .fromTo(
              q('[data-name]'),
              { clipPath: 'inset(-30% 100% -30% -12%)', opacity: 0.2 },
              { clipPath: 'inset(-30% -12% -30% -12%)', opacity: 1, duration: 2.3, ease: 'power2.inOut' },
              0.55,
            )
            .fromTo(q('[data-name-glow]'), { opacity: 0 }, { opacity: 0.5, duration: 2.4, ease: 'power2.out' }, 1.2)
            .from(q('[data-flourish] [data-draw]'), { drawSVG: '50% 50%', duration: 1.8, ease: 'power3.inOut' }, 1.5)
            .from(q('[data-flourish] [data-heart], [data-flourish] circle'), { opacity: 0, scale: 0, transformOrigin: '50% 50%', duration: 0.9, stagger: 0.04 }, 2.1)
            .from(sp.lines, { yPercent: 110, duration: 1.3, stagger: 0.09 }, 1.7)
            .from(q('[data-counter]'), { opacity: 0, y: 26, duration: 1.4 }, 2.1)
            .from(q('[data-cue]'), { opacity: 0, y: -10, duration: 1.2 }, 2.6)
            .from(q('[data-glow]'), { opacity: 0, scale: 0.85, duration: 3, ease: 'power2.out' }, 0);
        });
        afterFonts(play);
        return () => {
          cancelled = true;
          split?.revert();
        };
      });

      mm.add(MOTION_REDUCED, () => {
        gsap.set(q('[data-pre]'), { opacity: 1 });
        gsap.set(q('[data-name-glow]'), { opacity: 0.5 });
        gsap.from(root.current, { opacity: 0, duration: 0.8 });
      });

      // gentle depth as the hero scrolls away
      mm.add(MOTION_OK, () => {
        gsap.to(q('[data-parallax-slow]'), {
          yPercent: 14,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
        });
        gsap.to(q('[data-parallax-fast]'), {
          yPercent: -30,
          opacity: 0,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: '80% top', scrub: true },
        });
      });
    },
    { scope: root, dependencies: [opened], revertOnUpdate: true },
  );

  return (
    <section ref={root} id="top" className="relative flex min-h-[100svh] flex-col items-center overflow-hidden px-5 text-center">
      {/* light: a soft pink bloom behind the title + a deep vignette */}
      <div aria-hidden data-glow className={`${s.pre} pointer-events-none absolute inset-0`} data-pre>
        <div className="absolute top-[30%] left-1/2 h-[70vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.2),rgba(255,46,136,0.07)_45%,transparent_75%)]" />
        <div className="absolute top-[34%] left-1/2 h-[30vmin] w-[60vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,211,228,0.09),transparent)]" />
      </div>
      {/* soft vignette — faded out toward the bottom so FX petals don't hit a brightness seam at the hero's edge */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_95%_at_50%_38%,transparent_55%,rgba(0,0,0,0.42)_100%)] [mask-image:linear-gradient(to_bottom,#000_45%,transparent_90%)]" />

      <div className="relative flex w-full flex-1 flex-col items-center justify-center pt-[clamp(4.75rem,10svh,7.5rem)]">
        {/* title block — keep generous room around it: the FX flower wreath lands here */}
        <div data-parallax-slow className="relative flex w-full flex-col items-center will-change-transform">
          <p data-eyebrow data-pre className={`${s.pre} ${s.eyebrow} flex items-center gap-4 text-champagne/75 md:gap-6`}>
            <span data-eyebrow-rule className="hidden h-px w-14 origin-right bg-gradient-to-l from-gold/70 to-transparent sm:block" />
            <span className="font-bodoni text-[11px] tracking-[0.32em] normal-case">{dates[0]}</span>
            <span className="text-rose/70">—</span>
            <span className="font-bodoni text-[11px] tracking-[0.32em] normal-case">{dates[1]}</span>
            <span data-eyebrow-rule className="hidden h-px w-14 origin-left bg-gradient-to-r from-gold/70 to-transparent sm:block" />
          </p>

          <h1 data-fx-wreath className="relative mt-[clamp(1.4rem,3.4svh,2.4rem)]" aria-label={`${hero.title}, ${hero.name}`}>
            <span
              aria-hidden
              data-pre
              className={`${s.pre} block font-display text-[clamp(1.75rem,min(5.4vw,8.6svh),5.1rem)] leading-[1.15] font-light tracking-[0.14em] text-blush uppercase md:tracking-[0.2em]`}
            >
              {titleWords.map((w, wi) => (
                <span key={wi} className="inline-block pt-[0.06em] pb-[0.12em] align-top [clip-path:inset(0_-0.4em)]">
                  {w.split('').map((ch, ci) => (
                    <span
                      key={ci}
                      data-char
                      className={/\d/.test(ch) ? 'inline-block px-[0.06em] font-bodoni text-[1.08em] font-normal text-rose italic' : 'inline-block'}
                    >
                      {ch}
                    </span>
                  ))}
                  {wi < titleWords.length - 1 && <span className="inline-block w-[0.42em]" />}
                </span>
              ))}
            </span>

            <span aria-hidden className="relative mt-[-0.14em] block font-script text-[clamp(7.2rem,min(17.5vw,29svh),16rem)] leading-[0.95]">
              {/* static blurred copy = the glow (cheap: never repaints) */}
              <span
                data-name-glow
                className={`${s.pre} pointer-events-none absolute inset-0 px-[0.28em] pt-[0.1em] pb-[0.03em] text-hotpink blur-[26px] select-none will-change-transform`}
              >
                {hero.name}
              </span>
              <span data-name data-pre className={`${s.pre} relative inline-block px-[0.28em] pt-[0.1em] pb-[0.03em]`}>
                <span className={s.foil}>{hero.name}</span>
              </span>
            </span>
          </h1>

          <div data-flourish data-pre className={`${s.pre} -mt-[clamp(0.4rem,1.2vw,1.1rem)] w-[min(76vw,330px)] text-gold/80`}>
            <Flourish className="h-auto w-full" />
          </div>
        </div>

        <div data-parallax-fast className="relative flex w-full flex-col items-center will-change-transform">
          <p
            data-tagline
            data-pre
            className={`${s.pre} mt-[clamp(1rem,2.6svh,1.8rem)] max-w-[37rem] font-display text-[clamp(1.08rem,1.4vw,1.32rem)] leading-[1.6] font-light text-balance text-blush/80 italic`}
          >
            {hero.tagline}
          </p>

          <div data-counter data-pre className={`${s.pre} mt-[clamp(1.6rem,4.4svh,2.8rem)]`}>
            <LiveCounter />
          </div>
        </div>
      </div>

      <a
        href="#chapters"
        data-cue
        data-pre
        className={`${s.pre} relative mt-[clamp(1.4rem,3.6svh,2.6rem)] mb-[clamp(1rem,2.6svh,2rem)] flex flex-col items-center gap-3 text-champagne/60 transition-colors duration-500 hover:text-blush`}
        onClick={(e) => {
          const lenis = (window as unknown as { __lenis?: { scrollTo: (t: string | number | Element, o?: object) => void } }).__lenis;
          if (lenis) {
            e.preventDefault();
            lenis.scrollTo('#chapters', { duration: 2.2 });
          }
        }}
      >
        <span className={s.eyebrow}>{hero.scrollCue}</span>
        <span className={s.cue} />
      </a>
    </section>
  );
}
