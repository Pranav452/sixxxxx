'use client';

import type { PageProps } from '@/book/types';
import { story } from '@/content/story';
import { Handwriting, Paper } from '@/kit';

import { DriedRoseStem, PressedCosmos } from './Botanicals';

/**
 * Spread 1, left — the opening letter (pin spread 01): the page is a sheet of rough watercolour paper written in
 * ink, torn down its right side and along the bottom. Under the tear: a strip of aged ruled paper running off the
 * page edge, a grid-paper scrap at the foot, and a sheet of crumpled wine paper torn along a diagonal. A pressed
 * red flower lies on the tear at the top, a dried rose on its stem below it.
 */
export default function S01Left({ active }: PageProps) {
  void active;
  const L = story.letter;
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* grid-paper scrap peeking out under the letter's torn foot */}
      <Paper x={-20} y={870} w={420} h={120} kind="grid" cell={30} torn={{ top: 8, right: 14 }} seed="s01l-grid" rotate={-0.8} z={1} />

      {/* aged ruled strip under the letter's torn right edge, running off the page */}
      <Paper
        x={470}
        y={70}
        w={230}
        h={640}
        kind="lined"
        tone="tea"
        torn={{ left: 12, top: 8, bottom: 16 }}
        seed="s01l-lined"
        marginX={-40}
        lineGap={27}
        rotate={1.2}
        z={1}
      />

      {/* the letter: the whole page, torn down the right and along the foot */}
      <Paper x={-12} y={-12} w={548} h={904} kind="rough" torn={{ right: 22, bottom: 12 }} depth={18} seed="s01l-letter-b" elevation={2} z={2}>
        <Handwriting x={78} y={100} size={22} ink="black" seed="date" drift={0.3} opacity={0.86}>
          {L.date}
        </Handwriting>
        <Handwriting x={70} y={130} font="script" size={74} ink="black" seed="greet" drift={0.25} opacity={0.9}>
          {L.greeting}
        </Handwriting>
        <Handwriting x={80} y={238} w={406} size={22} lineHeight={1.6} ink="black" seed="body" drift={0.45} wobble={2.5} opacity={0.86}>
          {L.body.join('\n\n')}
        </Handwriting>
        <Handwriting x={80} y={754} size={22} ink="black" seed="sign" drift={0.3} opacity={0.86}>
          {L.signoff}
        </Handwriting>
        <Handwriting x={100} y={794} font="script" size={72} ink="black" seed="name" drift={0.2} opacity={0.9}>
          {L.name}
        </Handwriting>
      </Paper>

      {/* crumpled wine paper over the bottom-right corner, torn along a diagonal */}
      <Paper x={392} y={606} w={640} h={640} kind="wine" torn={{ top: 30, left: 18 }} depth={18} seed="s01l-wine" rotate={-36} z={4} elevation={2} />

      <PressedCosmos x={452} y={52} w={214} rotate={-14} z={6} />
      <DriedRoseStem x={474} y={236} w={132} rotate={-7} z={3} />
    </div>
  );
}
