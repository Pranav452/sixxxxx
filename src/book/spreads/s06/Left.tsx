'use client';

import type { PageProps } from '@/book/types';
import { Doodle, FilmStrip, Handwriting, Paper, PhotoBoothStrip, Tape, type PhotoSource } from '@/kit';

import { InkStamp, ph } from '../s04/lib';

/**
 * s06 · September — left page, one-to-one with pin spread 07 (right): 35 mm strips crossing the page on the
 * diagonal edge to edge, each a burst of one moment, with one strip running straight down the right side.
 * Ours: every adventure of September, a colour strip down the side, "back at it" torn from a page, a photo-booth
 * strip scribbled with red stars (pin spread 06) and an ADVENTURES rubber stamp.
 */
const angry = ph('2026-09-01');
const hug = ph('2026-09-09');
const snack = ph('2026-09-12');
const swing = ph('2026-09-16');
const silly = ph('2026-09-26');

type Crop = { focus?: string; zoom?: number };
interface Diag {
  /** centre of the strip on the page */
  cx: number;
  cy: number;
  deg: number;
  frameW: number;
  frames: number;
  photos: PhotoSource[];
  crops: Crop[];
  start: number;
  z: number;
}

/** a horizontal FilmStrip turned about its centre so it runs uphill across the page */
function DiagStrip({ cx, cy, deg, frameW, frames, photos, crops, start, z, seed }: Diag & { seed: string }) {
  const k = frameW / 36;
  const L = frames * 38 * k + 0.3 * 38 * k * 2;
  const T = 35 * k;
  return (
    <FilmStrip
      photos={photos}
      crops={crops}
      x={cx - L / 2}
      y={cy - T / 2}
      frameW={frameW}
      frames={frames}
      rotate={deg}
      grade="bw"
      start={start}
      elevation={2}
      seed={seed}
      z={z}
    />
  );
}

const burst = (focus: [number, number], n: number, z0 = 1.08): Crop[] =>
  Array.from({ length: n }, (_, i) => ({
    focus: `${focus[0] + ((i * 7) % 9) - 4}% ${focus[1] + ((i * 5) % 7) - 3}%`,
    zoom: z0 + ((i * 0.11) % 0.3),
  }));

const STRIPS: (Diag & { seed: string })[] = [
  { seed: 's06-a', cx: 160, cy: 236, deg: -37, frameW: 158, frames: 6, photos: [silly], crops: burst([48, 42], 6), start: 3, z: 1 },
  { seed: 's06-e', cx: 520, cy: 96, deg: -35, frameW: 150, frames: 4, photos: [angry], crops: burst([50, 38], 4, 1.15), start: 31, z: 1 },
  { seed: 's06-b', cx: 300, cy: 500, deg: -38, frameW: 158, frames: 7, photos: [hug], crops: burst([60, 32], 7), start: 9, z: 3 },
  { seed: 's06-c', cx: 236, cy: 772, deg: -35, frameW: 158, frames: 6, photos: [swing], crops: burst([52, 42], 6, 1.25), start: 16, z: 2 },
  { seed: 's06-d', cx: 150, cy: 990, deg: -40, frameW: 158, frames: 5, photos: [snack], crops: burst([30, 64], 5, 1.7), start: 23, z: 3 },
];

export default function S06Left(props: PageProps) {
  void props;
  return (
    <>
      <Paper x={0} y={0} w={640} h={960} kind="cool" elevation={false} seed="s06l-page" />

      {STRIPS.map((s) => (
        <DiagStrip key={s.seed} {...s} />
      ))}

      {/* one strip straight down the right side, in colour */}
      <FilmStrip
        photos={[silly, swing, hug, snack, angry, silly]}
        crops={[
          { focus: '50% 42%' },
          { focus: '52% 40%', zoom: 1.4 },
          { focus: '58% 32%' },
          { focus: '30% 64%', zoom: 1.8 },
          { focus: '50% 38%', zoom: 1.2 },
          { focus: '40% 45%', zoom: 1.3 },
        ]}
        direction="vertical"
        x={452}
        y={-70}
        frameW={164}
        frames={6}
        grade="vintage"
        start={20}
        elevation={2}
        seed="s06-v"
        z={4}
      />

      {/* the title, torn from a page */}
      <Paper x={22} y={36} w={392} h={104} kind="cream" torn="all" depth={7} rotate={-6} elevation={3} seed="s06-title" z={8}>
        <Handwriting x={34} y={8} font="marker" size={80} ink="black" drift={0} wobble={0} seed="s06-t">
          back at it
        </Handwriting>
      </Paper>
      <Doodle kind="underline" x={80} y={140} w={230} h={26} ink="cherry" stroke={3.2} rotate={-6} seed="s06-ul" z={9} />

      {/* a booth strip laid over the film, red stars scribbled on it (pin spread 06) */}
      <PhotoBoothStrip
        photos={[silly, angry, swing, hug]}
        crops={[{ focus: '45% 40%', zoom: 1.35 }, { focus: '50% 36%' }, { focus: '53% 44%', zoom: 1.5 }, { focus: '64% 28%', zoom: 1.25 }]}
        x={44}
        y={392}
        w={150}
        rotate={-5}
        stamp="SEPT · 2026"
        elevation={3}
        seed="s06-booth"
        z={9}
      />
      <Tape x={74} y={372} w={98} h={28} rotate={-8} seed="s06-booth-tape" z={10} />
      <Doodle kind="scribble-star" x={150} y={470} w={70} h={70} ink="cherry" stroke={3.6} rotate={-8} seed="s06-st1" z={10} />
      <Doodle kind="scribble-star" x={18} y={640} w={60} h={60} ink="cherry" stroke={3.4} rotate={14} seed="s06-st2" z={10} />
      <Doodle kind="scribble-star" x={160} y={790} w={56} h={56} ink="cherry" stroke={3.2} rotate={6} seed="s06-st3" z={10} />

      {/* ADVENTURES, rubber-stamped on a torn scrap */}
      <Paper x={290} y={822} w={322} h={108} kind="cream" torn="all" depth={6} rotate={-7} elevation={3} seed="s06-stamp-paper" z={8}>
        <InkStamp x={18} y={16} text="ADVENTURES" sub="SEPT · 2026" w={286} h={72} rotate={-2} opacity={0.88} seed="s06-stamp" />
      </Paper>
    </>
  );
}
