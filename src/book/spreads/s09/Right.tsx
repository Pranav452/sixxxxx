'use client';

import { memo } from 'react';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import { Bow, Handwriting, Paper, Polaroid, Rosette, TearOffCalendar, Tape } from '@/kit';

import { BirthdayCard, Confetti, GiftTag } from './Party';
import { useTogether } from './useTogether';

const P = (id: string): PhotoMeta => photo(id) ?? photos[0];
const DEC = story.chapters.find((c) => c.id === 'december')!;

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const pad = (v: number) => String(v).padStart(2, '0');

/** rule spacing of the notebook page = the handwriting's line height */
const GAP = 35;

/** the desk calendar, counting our days live — the only part of the page that ticks (every second while open) */
function LiveCalendar({ active }: { active: boolean }) {
  const t = useTogether(active);
  const now = t.now;
  return (
    <TearOffCalendar
      x={404}
      y={58}
      width={196}
      rotate={4}
      month={now ? MONTHS[now.getMonth()] : 'DECEMBER'}
      year={now ? String(now.getFullYear()) : '2026'}
      weekday={now ? DAYS[now.getDay()] : 'SATURDAY'}
      value={<>{t.days}</>}
      tearKey={t.days}
      label="days together"
      sub={now ? `+ ${pad(t.hours)}h ${pad(t.minutes)}m ${pad(t.seconds)}s` : 'since 12 · 06 · 2026'}
      z={6}
    />
  );
}

/** everything that never changes, rendered once (an `active` flip or the clock never re-renders it) */
const Birthday = memo(function Birthday() {
  return (
    <>
      <Paper kind="blush" elevation={false} seed="s09-blush" />
      <Paper x={300} y={-30} w={380} h={330} kind="wine" torn={{ left: 22, bottom: 26 }} depth={16} seed="s09-wine" elevation={2} rotate={3} />

      {/* the letter: December, verbatim, on a page torn out of a notebook */}
      <Paper x={28} y={300} w={384} h={640} kind="lined" lineGap={GAP} firstLine={GAP * 2.6} marginX={52} torn={{ top: 14 }} seed="s09-letter" elevation={2} rotate={1.2} z={2}>
        <Handwriting x={250} y={GAP * 1.02} size={16} ink="navy" seed="dec-date" opacity={0.8}>
          12 · 12 · 2026
        </Handwriting>
        <Handwriting x={62} y={GAP * 1.6 - 2} w={306} size={22} lineHeight={GAP / 22} ink="navy" seed="dec-body" drift={0.5} wobble={2}>
          {DEC.body.join('\n')}
        </Handwriting>
        <Handwriting x={190} y={GAP * 15.3} font="script" size={50} ink="navy" seed="dec-sign">
          — {story.from}
        </Handwriting>
      </Paper>
      <Tape x={150} y={284} w={120} h={30} rotate={-3} seed="s09-tape" z={4} />

      <BirthdayCard x={28} y={40} w={300} h={262} rotate={-5} z={5} />
      <Bow x={6} y={20} w={104} color="cherry" rotate={-24} z={6} />

      <Rosette x={448} y={322} width={160} rotate={9} title="6" sub="months" top="of us" z={7} />

      <Polaroid x={418} y={600} w={196} src={P('2026-10-12-3')} rotate={5} caption="birthday month ♡" tape="top" seed="s09-pol" z={8} />

      <GiftTag x={428} y={852} w={196} h={88} rotate={-6} lines={['to: my babygirl', 'from: Pranav ♡']} z={9} />
      <Confetti x={330} y={230} w={90} h={90} n={8} seed="s09-confetti-2" z={3} />
    </>
  );
});

/**
 * s09 · right — her birthday month: a "happy birthday, babygirl" card, the December paragraphs handwritten on a
 * notebook page, a desk calendar counting our days live, the "6 months" rosette, a polaroid and a gift tag.
 */
export default function S09Right({ active }: PageProps) {
  return (
    <div className="absolute inset-0">
      <Birthday />
      <LiveCalendar active={active} />
    </div>
  );
}
