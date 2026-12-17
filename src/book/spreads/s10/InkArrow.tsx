'use client';

import { useEffect, useRef } from 'react';

import { ink as inkColor, type InkName } from '@/kit';

type Pt = [number, number];

/**
 * A hand-drawn ink arrow along a cubic curve (page design px): a slightly uneven pen line (a second, thinner pass
 * a hair off the first, like a pen pressed harder in places) and an open arrowhead aligned with the curve's end.
 * `draw` (pass the page's `active`): each time it turns on, the pen draws the arrow again — a small flourish; the
 * arrow is always complete otherwise (and under reduced motion).
 */
export default function InkArrow({
  from,
  c1,
  c2,
  to,
  ink = 'black',
  stroke = 2.4,
  head = 15,
  draw = false,
  z,
}: {
  from: Pt;
  c1: Pt;
  c2: Pt;
  to: Pt;
  ink?: InkName | string;
  stroke?: number;
  head?: number;
  draw?: boolean;
  z?: number;
}) {
  const color = inkColor(ink, 'black');
  const d = `M${from[0]} ${from[1]}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${to[0]} ${to[1]}`;
  // tangent at the end of the curve → the two barbs of the arrowhead
  const a = Math.atan2(to[1] - c2[1], to[0] - c2[0]);
  const barb = (s: number): Pt => [to[0] - head * Math.cos(a + s * 0.5), to[1] - head * Math.sin(a + s * 0.5)];
  const [l, r] = [barb(1), barb(-1)];
  const headD = `M${l[0].toFixed(1)} ${l[1].toFixed(1)}L${to[0]} ${to[1]}L${r[0].toFixed(1)} ${r[1].toFixed(1)}`;

  const g = useRef<SVGGElement>(null);
  useEffect(() => {
    const el = g.current;
    if (!draw || !el || typeof el.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const anims: Animation[] = [];
    el.querySelectorAll('path').forEach((p, i) => {
      const len = p.getTotalLength();
      const isHead = i === 2;
      anims.push(
        p.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], {
          duration: isHead ? 220 : 760,
          delay: isHead ? 1020 : 280,
          easing: isHead ? 'ease-out' : 'cubic-bezier(.45,.05,.35,1)',
          fill: 'backwards',
        }),
      );
    });
    return () => anims.forEach((x) => x.cancel());
  }, [draw]);

  return (
    <svg aria-hidden width={640} height={960} viewBox="0 0 640 960" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', zIndex: z }}>
      <g ref={g} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" opacity={0.9}>
        <path d={d} strokeWidth={stroke} />
        <path d={d} strokeWidth={stroke * 0.45} transform="translate(0.6 0.5)" opacity={0.55} />
        <path d={headD} strokeWidth={stroke} />
      </g>
    </svg>
  );
}
