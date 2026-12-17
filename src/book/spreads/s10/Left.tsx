'use client';

import { memo } from 'react';

import type { PageProps } from '@/book/types';
import { story } from '@/content/story';
import { Handwriting, Match, Matchbook, Paper, Tape } from '@/kit';

import Candle from './Candle';

/** one candle for every month: June … November (a slight fan, the way you'd lay them down by hand) */
const CANDLES = [
  { m: 'jun', r: -6, dy: 8 },
  { m: 'jul', r: -2.5, dy: 2 },
  { m: 'aug', r: 1.5, dy: 6 },
  { m: 'sep', r: -1, dy: 0 },
  { m: 'oct', r: 3, dy: 5 },
  { m: 'nov', r: 6.5, dy: 1 },
];

/**
 * s10 · left — "make a wish": the last letter, a bookend to the first one (torn cream sheet over crumpled wine
 * paper). Six birthday candles taped down, one for every month; the finale lines; "I love you, Mimus."; a
 * matchbook and a spent match waiting beside it.
 */
const MakeAWish = memo(function MakeAWish() {
  const [down, thanks, love] = story.finale.lines;
  return (
    <div className="absolute inset-0">
      <Paper kind="wine" elevation={false} seed="s10-wine" />

      <Paper x={20} y={26} w={512} h={910} kind="rough" torn={{ right: 18, bottom: 14 }} depth={12} seed="s10-sheet" elevation={2} rotate={-0.8} z={1}>
        <div className="font-type" style={{ position: 'absolute', left: 42, top: 42, fontSize: 13.5, letterSpacing: '0.22em', color: '#5a1219', opacity: 0.85 }}>
          TONIGHT · 12 · 12 · 2026
        </div>
        <Handwriting x={30} y={50} font="script" size={124} ink="wine" seed="s10-title" drift={0}>
          make a wish
        </Handwriting>
        <Handwriting x={44} y={204} size={23} ink="black" seed="s10-six">
          six candles, one for every month —
        </Handwriting>

        {CANDLES.map((c, i) => (
          <Candle key={c.m} x={68 + i * 70} y={262 + c.dy} length={184} thick={16} rotate={c.r} stripe={i % 2 ? '#8b1a1f' : '#b3262d'} burnt />
        ))}
        {/* one strip of tape across all six */}
        <Tape x={44} y={352} w={446} h={32} rotate={-1.2} seed="s10-strip" z={2} />
        {CANDLES.map((c, i) => (
          <Handwriting key={`l${c.m}`} x={46 + i * 70} y={448 + (i % 2) * 4} w={60} align="center" font="marker" size={33} ink="wine" rotate={c.r * 0.6} seed={`s10-m${i}`} z={3}>
            {c.m}
          </Handwriting>
        ))}

        <Handwriting x={44} y={498} w={430} size={23} ink="black" seed="s10-down">
          {down}
        </Handwriting>
        <Handwriting x={44} y={556} w={436} size={22} lineHeight={1.62} ink="black" seed="s10-thanks">
          {thanks}
        </Handwriting>
        <Handwriting x={36} y={730} font="script" size={74} ink="cherry" seed="s10-love" drift={0.3}>
          {love}
        </Handwriting>
        <Handwriting x={52} y={834} size={20} ink="black" seed="s10-yours">
          {story.finale.signoff},
        </Handwriting>
        <Handwriting x={232} y={806} font="script" size={60} ink="black" seed="s10-name">
          {story.from}
        </Handwriting>
      </Paper>

      {/* the matches, waiting on the red paper */}
      <Matchbook x={516} y={616} width={112} open rotate={12} label="12.12.26" sub="make a wish" z={4} />
      <Match x={448} y={872} length={170} rotate={-24} burnt z={4} />
      <Match x={548} y={540} length={150} rotate={78} z={4} />
    </div>
  );
});

export default function S10Left(props: PageProps) {
  void props;
  return <MakeAWish />;
}
