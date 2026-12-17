import { useEffect, useRef, type Ref } from 'react';

import { flowerSprite } from '@/lib/fx/flowers/pressed';

import { deckledRect } from './geometry';
import s from './intro.module.css';
import { TEX } from './textures';

/**
 * The invitation: heavy cream cotton card with hand-torn (deckled) edges, letterpress-style
 * wine double rule, typeset like a real invite (Cormorant + a wine script title + his hand).
 * Landscape (1000 × 700) on wide screens, portrait (700 × 1000) on phones — the layout is
 * chosen by the parent (`orient`), text sizes are container-relative so it scales cleanly.
 */

const HEART =
  'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

const SHAPES = {
  landscape: { w: 1000, h: 700, edge: deckledRect(1000, 700, 71, 3.2, 5), rim: deckledRect(1000, 700, 72, 3.6, 4, 0.35) },
  portrait: { w: 700, h: 1000, edge: deckledRect(700, 1000, 73, 3.2, 5), rim: deckledRect(700, 1000, 74, 3.6, 4, 0.35) },
};

export type CardOrient = keyof typeof SHAPES;

export default function InvitationCard({
  uid,
  orient,
  lead,
  title,
  date,
  foot,
  shadeRef,
}: {
  uid: string;
  orient: CardOrient;
  lead: string;
  title: string;
  date: string;
  foot: string;
  shadeRef?: Ref<HTMLDivElement>;
}) {
  const sh = SHAPES[orient];
  const id = (k: string) => `${uid}-${k}`;
  const inset = 34;
  // pressed flowers glued to the card: drawn straight into canvases on the client
  const flowerA = useRef<HTMLCanvasElement>(null);
  const flowerB = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = (el: HTMLCanvasElement | null, src: HTMLCanvasElement) => {
      if (!el) return;
      el.width = src.width;
      el.height = src.height;
      el.getContext('2d')?.drawImage(src, 0, 0);
    };
    try {
      paint(flowerA.current, flowerSprite('anemone', 'wine', 41, 260));
      paint(flowerB.current, flowerSprite('blossom', 'cream', 17, 160));
    } catch {
      /* decorative only */
    }
  }, []);
  return (
    <div className={s.cardInner} data-orient={orient}>
      <div className={s.cardDrop} />
      <svg className={s.cardPaper} viewBox={`0 0 ${sh.w} ${sh.h}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id={id('tex')} width="420" height="420" patternUnits="userSpaceOnUse">
            <image href={TEX.card} width="420" height="420" preserveAspectRatio="none" />
          </pattern>
          <radialGradient id={id('vig')} gradientUnits="userSpaceOnUse" cx={sh.w * 0.38} cy={sh.h * 0.3} r={Math.max(sh.w, sh.h) * 0.8}>
            <stop offset="0" stopColor="#fffdf7" stopOpacity="0.28" />
            <stop offset="0.55" stopColor="#fffdf7" stopOpacity="0" />
            <stop offset="1" stopColor="#6b5236" stopOpacity="0.1" />
          </radialGradient>
          <filter id={id('press')} x="-2%" y="-2%" width="104%" height="104%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="t" />
            <feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45" result="m" />
            <feComposite in="SourceGraphic" in2="m" operator="in" />
          </filter>
        </defs>
        {/* feathered torn rim (thinner, translucent fibres), then the card body */}
        <path d={sh.rim} fill="#f4eee4" opacity="0.5" />
        <path d={sh.rim} fill={`url(#${id('tex')})`} opacity="0.5" />
        <path d={sh.edge} fill="#f4eee4" />
        <path d={sh.edge} fill={`url(#${id('tex')})`} />
        <path d={sh.edge} fill={`url(#${id('vig')})`} />
        {/* letterpress double rule */}
        <g filter={`url(#${id('press')})`} fill="none" stroke="#7a1a22">
          <rect x={inset} y={inset} width={sh.w - inset * 2} height={sh.h - inset * 2} strokeWidth="2.2" />
          <rect x={inset + 9} y={inset + 9} width={sh.w - inset * 2 - 18} height={sh.h - inset * 2 - 18} strokeWidth="0.9" />
        </g>
      </svg>
      <canvas ref={flowerA} width={1} height={1} className={`${s.cardFlower} ${s.cardFlowerA}`} aria-hidden="true" />
      <canvas ref={flowerB} width={1} height={1} className={`${s.cardFlower} ${s.cardFlowerB}`} aria-hidden="true" />
      <div className={s.cardBody}>
        <p className={s.cardLead}>{lead}</p>
        <p className={s.cardTitle}>{title}</p>
        <div className={s.cardRule} aria-hidden="true">
          <span />
          <svg viewBox="-9 -11 18 18">
            <path d={HEART} fill="#7a1a22" />
          </svg>
          <span />
        </div>
        <p className={s.cardDate}>{date}</p>
        <p className={s.cardFoot}>{foot}</p>
      </div>
      <div ref={shadeRef} className={s.cardShade} />
    </div>
  );
}
