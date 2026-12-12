'use client';

import { useRef } from 'react';

import { Heart } from '@/components/ui/Ornaments';
import type { Chapter } from '@/content/story';

import { gsap, MOTION_OK, MOTION_REDUCED, SplitText, useGSAP } from './gsap';
import PhotoFrame from './PhotoFrame';
import { revealOnce } from './reveal';
import s from './sections.module.css';

/** font-size (vw) for the giant outlined month so long names still fit ≈ 88vw */
const monthSize = (m: string) => Math.min(25, 88 / (m.length * 0.47));

export default function ChapterScene({ chapter, index }: { chapter: Chapter; index: number }) {
  const root = useRef<HTMLElement>(null);
  const photoLeft = index % 2 === 0;
  const side = photoLeft ? 'left' : 'right';

  useGSAP(
    (_ctx, contextSafe) => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      const REVEAL = '[data-frame], [data-numeral], [data-rule], [data-kicker], [data-title], [data-body], [data-note], [data-month]';

      mm.add(MOTION_OK, () => {
        gsap.set(q(REVEAL), { autoAlpha: 0 }); // hidden until the scene scrolls in
        const splits: SplitText[] = [];

        const play = contextSafe!(() => {
          gsap.set(q(REVEAL), { autoAlpha: 1 });
          const title = SplitText.create(q('[data-title]'), { type: 'lines', mask: 'lines', linesClass: 'pb-[0.1em] -mb-[0.1em]' });
          const body = SplitText.create(q('[data-body] p'), { type: 'lines', mask: 'lines' });
          splits.push(title, body);
          gsap
            .timeline({ defaults: { ease: 'expo.out' }, onComplete: () => splits.forEach((sp) => sp.revert()) })
            .from(q('[data-frame]'), { y: 90, rotate: photoLeft ? -2.2 : 2.2, opacity: 0, duration: 1.6 }, 0)
            .fromTo(q('[data-window]'), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.7, ease: 'expo.inOut' }, 0.1)
            .from(q('[data-img]'), { scale: 1.35, duration: 2.4 }, 0.1)
            .from(q('[data-frame-glow]'), { opacity: 0, duration: 2.4, ease: 'power2.out' }, 0.5)
            .from(q('[data-caption]'), { opacity: 0, x: photoLeft ? 20 : -20, duration: 1.4 }, 1.2)
            .from(q('[data-numeral]'), { yPercent: 105, duration: 1.5 }, 0.25)
            .from(q('[data-rule]'), { scaleX: 0, duration: 1.4, ease: 'power3.inOut' }, 0.4)
            .from(q('[data-kicker]'), { opacity: 0, y: 14, duration: 1.2 }, 0.5)
            .from(title.lines, { yPercent: 112, duration: 1.4, stagger: 0.1 }, 0.55)
            .from(body.lines, { yPercent: 105, opacity: 0, duration: 1.3, stagger: 0.055 }, 0.8)
            .from(q('[data-note]'), { opacity: 0, y: 18, duration: 1.4 }, 1.3)
            .from(q('[data-month]'), { opacity: 0, duration: 2.4, ease: 'power2.out' }, 0);
        });
        revealOnce(root.current, play, 'top 66%');

        gsap.fromTo(
          q('[data-month-drift]'),
          { yPercent: 38 },
          { yPercent: -38, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
        gsap.fromTo(
          q('[data-photo-cell]'),
          { y: 50 },
          { y: -50, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
        return () => splits.forEach((sp) => sp.revert());
      });

      mm.add(MOTION_REDUCED, () => {
        gsap.from(q('[data-frame], [data-text]'), {
          opacity: 0,
          duration: 0.9,
          stagger: 0.1,
          scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
        });
      });
    },
    { scope: root },
  );

  if (!chapter.photo) return null;

  return (
    <article
      ref={root}
      id={chapter.id}
      aria-labelledby={`${chapter.id}-title`}
      className="relative grid grid-cols-1 content-center gap-y-10 py-[9svh] pr-5 pl-[3.4rem] md:min-h-[100svh] md:grid-cols-[minmax(0,1fr)_9rem_minmax(0,1fr)] md:gap-y-0 md:px-[4vw] md:py-[12svh]"
    >
      {/* giant outlined month, drifting slower than the page */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-[6%] flex select-none md:top-[14%] ${
          photoLeft ? 'justify-end pr-[2vw] md:pr-[4vw]' : 'justify-start pl-[8vw] md:pl-[4vw]'
        }`}
      >
        <span data-month-drift className="block will-change-transform">
          <span data-month className={`${s.outline} block font-display leading-none font-light italic`} style={{ fontSize: `${monthSize(chapter.month)}vw` }}>
            {chapter.month.toLowerCase()}
          </span>
        </span>
      </div>

      {/* thread node (the travelling heart lights it up) */}
      <span
        aria-hidden
        data-node
        className={`${s.node} absolute top-[calc(9svh+1.6rem)] left-[1.2rem] z-[2] block h-[11px] w-[11px] -translate-x-1/2 rotate-45 border border-rose/60 bg-ink md:top-1/2 md:left-1/2 md:-translate-y-1/2`}
      />

      {/* photo */}
      <div
        data-photo-cell
        className={`relative order-2 justify-self-center will-change-transform md:order-none md:row-start-1 ${
          photoLeft ? 'md:col-start-1 md:justify-self-end' : 'md:col-start-3 md:justify-self-start'
        }`}
      >
        <PhotoFrame photo={chapter.photo} alt={chapter.photoAlt} side={side} caption={`${chapter.numeral} · ${chapter.month} ${chapter.year}`} />
      </div>

      {/* words */}
      <div
        className={`contents md:relative md:row-start-1 md:block md:max-w-[34rem] md:self-center ${
          photoLeft ? 'md:col-start-3 md:justify-self-start' : 'md:col-start-1 md:justify-self-end'
        }`}
      >
        <header data-text className="relative order-1">
          <div className="flex items-end gap-5">
            <span className="block overflow-hidden pr-[0.12em] pb-[0.04em]">
              <span data-numeral className={`${s.foilNum} block font-bodoni text-[clamp(3.4rem,6.2vw,6.4rem)] leading-[0.92] font-normal italic`}>
                {chapter.numeral}
              </span>
            </span>
            <span data-rule className="mb-[0.9rem] block h-px w-[clamp(3rem,6vw,5.5rem)] origin-left bg-gradient-to-r from-gold/70 to-gold/0" />
          </div>
          <p data-kicker className={`${s.eyebrow} mt-5 text-champagne/70`}>
            {chapter.kicker}
          </p>
          <h2
            id={`${chapter.id}-title`}
            data-title
            className="mt-4 font-display text-[clamp(2.35rem,4.4vw,4.5rem)] leading-[1.02] font-light tracking-[-0.005em] text-balance text-blush"
          >
            {chapter.title}
          </h2>
        </header>

        <div data-text className="relative order-3 md:mt-8">
          <div data-body className="max-w-[32rem] space-y-5 font-display text-[clamp(1.19rem,1.42vw,1.34rem)] leading-[1.7] text-blush/80">
            {chapter.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <p data-note className="mt-8 flex max-w-[30rem] items-start gap-3 font-display text-[clamp(1.2rem,1.6vw,1.45rem)] leading-snug text-rose italic">
            <Heart className="mt-[0.42em] h-[0.62em] w-[0.62em] shrink-0 text-hotpink/80" />
            <span>{chapter.note}</span>
          </p>
        </div>
      </div>
    </article>
  );
}
