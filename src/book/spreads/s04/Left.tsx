'use client';

import { useEffect, useState } from 'react';

import type { PageProps } from '@/book/types';
import { Photo, SearchPage } from '@/kit';

import { ph } from './lib';

/**
 * s04 · July — left page, one-to-one with pin spread 04 (left): the whole page is a phone screenshot of a search
 * page. Ours knows exactly one answer to "how to know she's the one". The kit's SearchPage draws the chrome
 * (status bar, our own multi-colour logo, the search bar, chips); the results are laid out here as the pin's bento
 * grid — rows of different widths, one tall tile, big rounded corners, the last row running off the page.
 */
const SIDE = 26;
const GAP = 13;
const TOP = 286;
const R = 22;

type Tile = { id: string; x: number; y: number; w: number; h: number; focus?: string; zoom?: number };

const r1 = TOP;
const r2 = r1 + 186 + GAP;
const r3 = r2 + 166 + GAP;
const r4 = r3 + 232 + GAP;
const TILES: Tile[] = [
  // row 1: medium · wide · (tall, spans rows 1–2)
  { id: '2026-10-19', x: SIDE, y: r1, w: 170, h: 186, focus: '45% 45%' },
  { id: '2026-06-13', x: SIDE + 170 + GAP, y: r1, w: 224, h: 186, focus: '50% 30%', zoom: 1.05 },
  { id: '2026-07-26', x: SIDE + 170 + GAP + 224 + GAP, y: r1, w: 168, h: 186 + GAP + 166, focus: '50% 42%' },
  // row 2: wide · small
  { id: '2026-09-26', x: SIDE, y: r2, w: 238, h: 166, focus: '48% 40%' },
  { id: '2026-08-12', x: SIDE + 238 + GAP, y: r2, w: 156, h: 166, focus: '50% 22%' },
  // row 3: three tall-ish
  { id: '2026-10-12', x: SIDE, y: r3, w: 178, h: 232, focus: '52% 30%' },
  { id: '2026-11-21', x: SIDE + 178 + GAP, y: r3, w: 224, h: 232, focus: '45% 30%' },
  { id: '2026-09-16', x: SIDE + 178 + GAP + 224 + GAP, y: r3, w: 160, h: 232, focus: '52% 40%' },
  // row 4 runs off the page
  { id: '2026-09-09', x: SIDE, y: r4, w: 300, h: 200, focus: '60% 34%' },
  { id: '2026-11-28-2', x: SIDE + 300 + GAP, y: r4, w: 275, h: 200, focus: '50% 42%' },
];

const QUERY = "how to know she's the one";

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Entrance flourish: when the spread settles, the query types itself into the bar (a caret blinks while it does).
 * Inactive (and reduced motion) → the full query, so the page always looks complete.
 */
function useTyped(active: boolean, text: string) {
  const [prev, setPrev] = useState(active);
  const [n, setN] = useState(text.length);
  if (active !== prev) {
    setPrev(active);
    setN(active && !reducedMotion() ? 0 : text.length);
  }
  useEffect(() => {
    if (!active || n >= text.length) return;
    const t = window.setTimeout(() => setN((v) => v + 1), n === 0 ? 420 : 42 + ((n * 37) % 60));
    return () => window.clearTimeout(t);
  }, [active, n, text]);
  return n >= text.length ? text : `${text.slice(0, n)}|`;
}

export default function S04Left({ active }: PageProps) {
  const query = useTyped(active, QUERY);
  return (
    <>
      <SearchPage
        x={0}
        y={0}
        width={640}
        height={960}
        query={query}
        photos={[]}
        logo="Mimus"
        time="11:11 p.m."
        date="sun 26 jul"
        chips={['she is', 'five days', 'so sure']}
      />
      <div
        className="font-ui"
        style={{ position: 'absolute', left: SIDE + 4, top: TOP - 27, fontSize: 13, color: '#70757a', letterSpacing: '0.01em' }}
      >
        About 183 results (0.12 seconds)
      </div>
      {TILES.map((t) => (
        <Photo key={t.id} src={ph(t.id)} x={t.x} y={t.y} w={t.w} h={t.h} focus={t.focus} zoom={t.zoom} radius={R} grade="none" grain={0} vignette={0} seed={t.id} />
      ))}
    </>
  );
}
