'use client';

import { useRef } from 'react';

import { Divider, Heart } from '@/components/ui/Ornaments';
import { story } from '@/content/story';

import ChapterScene from './ChapterScene';
import DecemberScene from './DecemberScene';
import { gsap, ScrollTrigger, useGSAP } from './gsap';
import s from './sections.module.css';

/**
 * Seven chapters, June → December, strung on a thin glowing pink thread.
 * A heart rides the thread with scroll progress and lights each chapter's node as it passes.
 */
export default function Timeline() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const sec = root.current;
      if (!sec) return;
      const thread = sec.querySelector<HTMLElement>('[data-thread]');
      const fill = sec.querySelector<HTMLElement>('[data-thread-fill]');
      const heart = sec.querySelector<HTMLElement>('[data-thread-heart]');
      if (!thread || !fill || !heart) return;
      const nodes = gsap.utils.toArray<HTMLElement>('[data-node]', sec);
      let len = 1;

      // the thread runs from the first chapter's node to December's
      const measure = () => {
        if (nodes.length < 2) return;
        const top = sec.getBoundingClientRect().top;
        const a = nodes[0].getBoundingClientRect();
        const b = nodes[nodes.length - 1].getBoundingClientRect();
        const y0 = a.top + a.height / 2 - top;
        const y1 = b.top + b.height / 2 - top;
        len = Math.max(1, y1 - y0);
        thread.style.top = `${y0}px`;
        thread.style.height = `${len}px`;
      };
      measure();

      const setP = (p: number) => {
        fill.style.transform = `scaleY(${p})`;
        heart.style.transform = `translate3d(-50%, ${p * len}px, 0)`;
      };

      ScrollTrigger.create({
        trigger: thread,
        start: 'top 55%',
        end: 'bottom 55%',
        onRefreshInit: measure,
        onRefresh: (self) => setP(self.progress),
        onUpdate: (self) => setP(self.progress),
      });

      nodes.forEach((n) => {
        ScrollTrigger.create({
          trigger: n,
          start: 'center 55%',
          onEnter: () => n.classList.add(s.nodeOn),
          onLeaveBack: () => n.classList.remove(s.nodeOn),
        });
      });

      // intro ornament
      gsap.from(sec.querySelectorAll('[data-open] [data-draw]'), {
        drawSVG: '50% 50%',
        duration: 1.8,
        ease: 'power3.inOut',
        scrollTrigger: { trigger: sec, start: 'top 85%', once: true },
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="chapters" aria-label="Our story" className="relative">
      {/* the thread */}
      <div aria-hidden data-thread className="pointer-events-none absolute left-[1.2rem] z-[1] w-px md:left-1/2" style={{ top: 0, height: 0 }}>
        <div className="absolute inset-0 -translate-x-1/2 bg-gradient-to-b from-rose/0 via-rose/18 to-rose/18" />
        <div
          data-thread-fill
          className="absolute inset-x-0 top-0 h-full origin-top -translate-x-1/2 bg-gradient-to-b from-rose/0 via-rose/80 to-hotpink shadow-[0_0_10px_1px_rgba(255,46,136,0.65)]"
          style={{ transform: 'scaleY(0)' }}
        />
        <div data-thread-heart className="absolute top-0 left-0 will-change-transform" style={{ transform: 'translate3d(-50%,0,0)' }}>
          <div className="-translate-y-1/2">
            <div className="absolute top-1/2 left-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.55),transparent)]" />
            <Heart className={`${s.heartbeat} relative h-[15px] w-[16px] text-hotpink drop-shadow-[0_0_8px_rgba(255,46,136,0.95)]`} />
          </div>
        </div>
      </div>

      <div data-open className="flex justify-center pt-[6svh] text-gold/60">
        <Divider className="h-3 w-[min(60vw,260px)]" />
      </div>

      {story.chapters.map((c, i) =>
        c.photo ? <ChapterScene key={c.id} chapter={c} index={i} /> : <DecemberScene key={c.id} chapter={c} />,
      )}
    </section>
  );
}
