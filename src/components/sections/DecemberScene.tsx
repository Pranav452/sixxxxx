'use client';

import { useRef } from 'react';

import { Flourish, Heart, RoseSprig, Sparkle } from '@/components/ui/Ornaments';
import { type Chapter, story } from '@/content/story';

import { gsap, MOTION_OK, MOTION_REDUCED, SplitText, useGSAP } from './gsap';
import { revealOnce } from './reveal';
import s from './sections.module.css';

// "2026-12-12T00:00:00+05:30" → day "12", month "12", year "2026" (read from the string: no timezone drift)
const [year, month, day] = story.anniversary.slice(0, 10).split('-');

/**
 * December has no photo: a typographic centrepiece (huge 12·12) and the chapter
 * set as a letter on blush paper — it hands over to the cake.
 */
export default function DecemberScene({ chapter }: { chapter: Chapter }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    (_ctx, contextSafe) => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const HEAD = '[data-numeral], [data-rule], [data-kicker], [data-date-inner], [data-date-glow], [data-twinkle], [data-dflourish], [data-title]';
        gsap.set(q(HEAD), { autoAlpha: 0 });
        gsap.set(q('[data-paper]'), { autoAlpha: 0 });
        const splits: SplitText[] = [];

        const playHead = contextSafe!(() => {
          gsap.set(q(HEAD), { autoAlpha: 1 });
          const title = SplitText.create(q('[data-title]'), { type: 'lines', mask: 'lines', linesClass: 'pb-[0.1em] -mb-[0.1em]' });
          splits.push(title);
          gsap
            .timeline({ defaults: { ease: 'expo.out' }, onComplete: () => title.revert() })
            .from(q('[data-numeral]'), { yPercent: 105, duration: 1.4 }, 0)
            .from(q('[data-rule]'), { scaleX: 0, duration: 1.4, ease: 'power3.inOut' }, 0.15)
            .from(q('[data-kicker]'), { opacity: 0, y: 12, duration: 1.2 }, 0.3)
            .from(q('[data-digit]'), { yPercent: 108, duration: 1.8, stagger: 0.09 }, 0.35)
            .from(q('[data-date-heart]'), { scale: 0, opacity: 0, duration: 1.4, ease: 'elastic.out(1, 0.45)' }, 0.95)
            .from(q('[data-date-glow]'), { opacity: 0, duration: 2.6, ease: 'power2.out' }, 0.5)
            .from(q('[data-twinkle]'), { opacity: 0, scale: 0, duration: 1, stagger: 0.12 }, 1.1)
            .from(q('[data-dflourish] [data-draw]'), { drawSVG: '50% 50%', duration: 2, ease: 'power3.inOut' }, 1)
            .from(q('[data-dflourish] [data-heart], [data-dflourish] circle'), { opacity: 0, scale: 0, transformOrigin: '50% 50%', duration: 0.8, stagger: 0.04 }, 1.7)
            .from(title.lines, { yPercent: 112, duration: 1.4, stagger: 0.1 }, 1.2);
        });

        const playLetter = contextSafe!(() => {
          gsap.set(q('[data-paper]'), { autoAlpha: 1 });
          gsap
            .timeline({ defaults: { ease: 'expo.out' } })
            .from(q('[data-paper]'), { y: 140, rotate: -5, opacity: 0, duration: 2, transformOrigin: '50% 100%' }, 0)
            .from(q('[data-letter-line]'), { opacity: 0, y: 16, filter: 'blur(4px)', duration: 1.4, stagger: 0.14, clearProps: 'filter' }, 0.55)
            .from(q('[data-sprig] [data-draw]'), { drawSVG: 0, duration: 2.4, stagger: 0.05, ease: 'power2.inOut' }, 0.9);
        });

        revealOnce(q('[data-head]')[0], playHead, 'top 72%');
        revealOnce(q('[data-letter]')[0], playLetter, 'top 80%');

        gsap.fromTo(
          q('[data-date]'),
          { yPercent: 10 },
          { yPercent: -14, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'center top', scrub: true } },
        );
        return () => splits.forEach((sp) => sp.revert());
      });
      mm.add(MOTION_REDUCED, () => {
        gsap.from(q('[data-head], [data-paper]'), {
          opacity: 0,
          duration: 0.9,
          stagger: 0.15,
          scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
        });
      });
    },
    { scope: root },
  );

  const [first, ...rest] = chapter.body;

  return (
    <article ref={root} id={chapter.id} aria-labelledby={`${chapter.id}-title`} className="relative pt-[14svh] pb-[6svh]">
      {/* the last node of the thread */}
      <span
        aria-hidden
        data-node
        className={`${s.node} absolute top-[calc(14svh-2.6rem)] left-[1.2rem] z-[2] block h-[11px] w-[11px] -translate-x-1/2 rotate-45 border border-rose/60 bg-ink md:left-1/2`}
      />

      <header data-head className="relative flex flex-col items-center px-5 text-center">
        <div className="flex items-center gap-5">
          <span data-rule className="block h-px w-[clamp(2.5rem,6vw,5rem)] origin-right bg-gradient-to-l from-gold/70 to-gold/0" />
          <span className="block overflow-hidden px-[0.1em] pb-[0.04em]">
            <span data-numeral className={`${s.foilNum} block font-bodoni text-[clamp(3rem,5vw,5rem)] leading-[0.92] italic`}>
              {chapter.numeral}
            </span>
          </span>
          <span data-rule className="block h-px w-[clamp(2.5rem,6vw,5rem)] origin-left bg-gradient-to-r from-gold/70 to-gold/0" />
        </div>
        <p data-kicker className={`${s.eyebrow} mt-6 text-champagne/70`}>
          {chapter.kicker}
        </p>

        {/* 12 ♥ 12 */}
        <div data-date className="relative mt-[clamp(0.5rem,2vw,1.5rem)] will-change-transform" aria-label={`${day}.${month}.${year}`}>
          <div
            aria-hidden
            data-date-glow
            className="pointer-events-none absolute top-1/2 left-1/2 h-[120%] w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.26),rgba(255,46,136,0.08)_50%,transparent)]"
          />
          <div aria-hidden data-date-inner className="relative flex items-center font-bodoni text-[clamp(7.5rem,24vw,23rem)] leading-[0.86] font-normal tracking-[-0.03em]">
            {[day, month].map((pair, pi) => (
              <span key={pi} className="flex">
                {pair.split('').map((d, di) => (
                  <span key={di} className="block overflow-hidden pb-[0.06em]">
                    <span data-digit className={`${s.foilDigits} block px-[0.02em]`}>
                      {d}
                    </span>
                  </span>
                ))}
                {pi === 0 && (
                  <span className="relative mx-[0.06em] flex w-[0.3em] items-center justify-center self-center">
                    <span data-date-heart className="block">
                      <Heart className={`${s.heartbeat} h-[0.17em] w-[0.17em] text-hotpink drop-shadow-[0_0_18px_rgba(255,46,136,0.9)]`} />
                    </span>
                  </span>
                )}
              </span>
            ))}
          </div>
          <span data-twinkle className="absolute top-[8%] -left-[6%] block">
            <Sparkle className={`${s.twinkle} h-5 w-5 text-champagne/80`} />
          </span>
          <span data-twinkle className="absolute top-[-4%] right-[4%] block">
            <Sparkle className={`${s.twinkle} h-3 w-3 text-blush [animation-delay:-1.1s]`} />
          </span>
          <span data-twinkle className="absolute right-[-7%] bottom-[18%] block">
            <Sparkle className={`${s.twinkle} h-4 w-4 text-gold/80 [animation-delay:-2.2s]`} />
          </span>
        </div>

        <div data-dflourish className="-mt-[clamp(0.2rem,1vw,0.8rem)] w-[min(84vw,460px)] text-gold/80">
          <Flourish className="h-auto w-full" />
        </div>

        <h2
          id={`${chapter.id}-title`}
          data-title
          className="mt-[clamp(1.2rem,3vw,2.2rem)] max-w-[22ch] font-display text-[clamp(2.3rem,4.6vw,4.6rem)] leading-[1.04] font-light text-balance text-blush italic"
        >
          {chapter.title}
        </h2>
      </header>

      {/* the letter */}
      <div data-letter className="relative mx-auto mt-[clamp(3rem,8svh,5.5rem)] w-[min(47rem,calc(100vw_-_1.75rem))] pl-[1.6rem] md:pl-0">
        <div aria-hidden className="pointer-events-none absolute -inset-[12%] rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.18),transparent)]" />
        <div data-paper className={`${s.paper} relative rotate-[-0.7deg] rounded-[3px] px-[clamp(1.5rem,6vw,5rem)] pt-[clamp(2.2rem,6vw,4.4rem)] pb-[clamp(2.4rem,6vw,4.2rem)]`}>
          <div aria-hidden className={`${s.paperFoil} pointer-events-none absolute inset-[11px] rounded-[2px] md:inset-[14px]`} />

          <div data-sprig aria-hidden className="pointer-events-none absolute right-[3%] -bottom-[2%] w-[clamp(4.5rem,11vw,7.5rem)] rotate-[14deg] text-[#c2185b]/40">
            <RoseSprig className="h-auto w-full" stroke={1} />
          </div>

          <p data-letter-line className="text-right font-bodoni text-[12px] tracking-[0.26em] text-[#7a3550]/75 italic">
            {day} · {month} · {year}
          </p>
          <p data-letter-line className="mt-3 font-script text-[clamp(2.5rem,5.4vw,3.6rem)] leading-none text-[#c2185b]">
            {story.petName},
          </p>
          <div className="mt-7 space-y-5 font-display text-[clamp(1.16rem,1.65vw,1.42rem)] leading-[1.78] font-medium text-[#3b1526] italic">
            <p data-letter-line className={s.dropcap}>
              {first}
            </p>
            {rest.map((p, i) => (
              <p data-letter-line key={i}>
                {p}
              </p>
            ))}
          </div>
          <p data-letter-line className="mt-9 text-center font-script text-[clamp(1.9rem,3.7vw,2.75rem)] leading-tight text-[#c2185b]">
            {chapter.note}
          </p>
          <div data-letter-line className="mt-6 flex items-center justify-end gap-3 pr-[clamp(3.6rem,10vw,6rem)] md:pr-[9.5rem]">
            <span className="mt-[0.4rem] block h-px w-8 bg-[#3b1526]/35" />
            <span className="font-script text-[clamp(2.4rem,4.6vw,3.4rem)] leading-[1.2] text-[#3b1526]">{story.from}</span>
          </div>
        </div>
      </div>

      {/* hand-over to the cake */}
      <div aria-hidden className="mx-auto mt-[clamp(4rem,12svh,8rem)] flex flex-col items-center">
        <span className="block h-[clamp(5rem,14svh,9rem)] w-px bg-gradient-to-b from-gold/0 via-gold/50 to-rose/70" />
        <span className="mt-2 block h-[7px] w-[7px] rotate-45 border border-rose/70" />
      </div>
    </article>
  );
}
