'use client';

import { memo } from 'react';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { Diya, PaperHeart } from '@/kit';

import NewsWall from './NewsWall';
import PhotoPocket, { POCKET } from './PhotoPocket';
import Story from './Story';

const P = (id: string): PhotoMeta => photo(id) ?? photos[0];

/** the pocket heart: pocket width, row pitch, left edge of the widest row, photo top of the lobes */
const U = 112;
const PITCH = U * POCKET.h;
const X0 = (640 - U * 5) / 2;
const T0 = 320;

interface Slot {
  row: number;
  /** column in pocket widths from X0 (halves allowed) */
  col: number;
  id: string;
  at?: [number, number];
  zoom?: number;
  who?: 'her' | 'him';
  flap?: boolean;
  grade?: 'vintage' | 'bw' | 'warm';
}

/**
 * June → October, one pocket each, laid out like the pin: two open envelopes for the lobes, then rows of
 * 5 · 4 · 3 · 1 (the middle of the widest row is an open envelope too). Faces sit in the slot above the V.
 */
const SLOTS: Slot[] = [
  { row: 0, col: 0.5, id: '2026-07-26', flap: true, at: [0.5, 0.33] },
  { row: 0, col: 3.5, id: '2026-08-12', flap: true, at: [0.5, 0.34] },
  { row: 1, col: 0, id: '2026-06-13', at: [0.5, 0.3] },
  { row: 1, col: 1, id: '2026-09-26', at: [0.5, 0.4] },
  { row: 1, col: 2, id: '2026-10-20', flap: true, at: [0.5, 0.34], zoom: 1.25 },
  { row: 1, col: 3, id: '2026-09-09', at: [0.55, 0.3] },
  { row: 1, col: 4, id: '2026-10-10', at: [0.5, 0.32] },
  { row: 2, col: 0.5, id: '2026-10-12', at: [0.5, 0.33], zoom: 1.5 },
  { row: 2, col: 1.5, id: '2026-09-12', at: [0.5, 0.32] },
  { row: 2, col: 2.5, id: '2026-10-19', at: [0.5, 0.36] },
  { row: 2, col: 3.5, id: '2026-08-18', at: [0.5, 0.33] },
  { row: 3, col: 1, id: '2026-09-16', at: [0.5, 0.34], zoom: 1.2 },
  { row: 3, col: 2, id: '2026-10-12-2', at: [0.5, 0.33], zoom: 1.5 },
  { row: 3, col: 3, id: '2026-09-01', at: [0.5, 0.12] },
  { row: 4, col: 2, id: '2026-10-12-3', at: [0.45, 0.34], zoom: 1.2 },
];

/** the newspaper, the story and the pocket heart: static, rendered once */
const Wall = memo(function Wall() {
  return (
    <>
      <NewsWall dy={14} />

      <Story x={20} y={20} w={600} h={270} z={3} />

      {SLOTS.map((s, i) => {
        const p = P(s.id);
        return (
          <PhotoPocket
            key={s.id}
            x={X0 + s.col * U}
            y={T0 + s.row * PITCH}
            u={U}
            src={p}
            at={s.at}
            zoom={s.zoom}
            who={s.who}
            grade={s.grade ?? 'vintage'}
            flap={s.flap}
            seed={`pk${i}`}
            z={10 - s.row}
          />
        );
      })}

      <PaperHeart x={24} y={330} w={50} h={46} kind="red" rotate={-14} seed="h1" z={12} />
      <PaperHeart x={300} y={328} w={40} h={37} kind="cherry" rotate={6} seed="h2" z={12} />
      <PaperHeart x={570} y={342} w={44} h={40} kind="red" rotate={12} seed="h3" z={12} />
      <PaperHeart x={30} y={596} w={36} h={33} kind="cherry" rotate={-6} seed="h4" z={12} />
      <PaperHeart x={572} y={600} w={40} h={37} kind="red" rotate={9} seed="h5" z={12} />
    </>
  );
});

/**
 * s08 · right — the pin's "LOVE" newspaper wall: the November story torn out of the front page at the top, and
 * under it a heart of red paper pockets holding a photo from every month so far. Diwali diyas burn on either
 * side of the heart's tip; a few red paper hearts.
 */
export default function S08Right({ active }: PageProps) {
  return (
    <div className="absolute inset-0">
      <Wall />
      {/* Diwali: diyas burning on either side of the heart's tip (flames move while the page is open) */}
      <Diya x={14} y={772} width={132} live={active} seed={3} z={12} />
      <Diya x={150} y={850} width={100} live={active} variant="clay" seed={5} z={12} />
      <Diya x={394} y={858} width={92} live={active} variant="clay" seed={11} z={12} />
      <Diya x={494} y={770} width={128} live={active} seed={7} z={12} />
    </div>
  );
}
