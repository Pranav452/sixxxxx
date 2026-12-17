'use client';

import type { PageProps } from '@/book/types';
import { BottleCap, Doodle, Handwriting, InstantPrint, Paper, Receipt, Sticker, Tape, Ticket } from '@/kit';

import { chapter, ph } from '../s04/lib';
import { Coaster } from './Coaster';
import { HeartPaper } from './HeartPaper';
import { Napkin } from './Napkin';

/**
 * s06 · September — right page. Pin spread 06 (left): red hearts printed on greige paper, a torn "i love you"
 * strip, prints with red heart stickers, a kraft cloud with a little handwritten line and doodled stars. Ours is
 * a darubazi night: the September paragraph scribbled on the bar's cocktail napkin, the tab, bottle caps, a beer
 * mat with a glass ring, the last-round ticket, a print of us at the table — and the chapter's note on the kraft.
 */
const sept = chapter('september');
const snack = ph('2026-09-12');

export default function S06Right(props: PageProps) {
  void props;
  return (
    <>
      <HeartPaper seed="s06r-hearts" brush={['right', 'bottom']} />

      {/* the torn title strip, like the pin's "i love you" */}
      <Paper x={24} y={36} w={378} h={92} kind="cream" torn="all" depth={7} rotate={-5} elevation={3} seed="s06r-title" z={6}>
        <Handwriting x={26} y={6} font="marker" size={64} ink="black" drift={0} wobble={0} seed="s06r-t">
          darubazi, again
        </Handwriting>
      </Paper>

      <Receipt
        x={408}
        y={44}
        w={212}
        rotate={5}
        fontSize={15}
        title="THE TAB"
        subtitle="table for two · sept"
        lines={[['new adventures', '∞'], ['darubazi', 'too much'], ['fun, again', '100%'], '---']}
        total={['TOTAL', 'worth it']}
        footer="come again soon ♡"
        elevation={2}
        seed="s06-receipt"
        z={3}
      />

      <Napkin x={24} y={150} size={374} rotate={-4} logo="table for two" logoAt="top" z={4}>
        <Handwriting x={44} y={36} font="marker" size={42} ink="cherry" drift={0} seed="s06-date">
          sept &rsquo;26
        </Handwriting>
        <Handwriting x={46} y={100} w={290} size={25} lineHeight={1.62} ink="blue" seed="s06-body" drift={0.6} wobble={2.5}>
          {sept.body[0]}
        </Handwriting>
      </Napkin>

      {/* caps off the table */}
      <BottleCap x={322} y={486} size={80} color="red" label="cheers" spin={-12} seed={11} z={6} />
      <BottleCap x={574} y={392} size={70} color="green" label="sept" spin={-20} seed={13} z={2} />
      <BottleCap x={36} y={834} size={86} color="gold" label="darubazi" spin={8} seed={12} z={7} />
      <BottleCap x={210} y={872} size={62} color="silver" label="" seed={15} z={7} />

      {/* us, at the table */}
      <InstantPrint src={snack} format="mini" x={412} y={404} w={192} rotate={6} focus="40% 62%" caption="one more?" captionFont="marker" seed="s06-print" z={5} />
      <Tape x={466} y={388} w={88} h={26} rotate={-4} seed="s06-print-tape" z={6} />
      <Sticker shape="heart" x={572} y={626} w={46} h={42} color="#b3141d" border={4} rotate={14} seed="s06-hs1" z={7} />

      {/* the chapter's note on a scrap of kraft, doodled stars round it */}
      <Paper x={34} y={556} w={330} h={196} kind="kraft" shape="blob" depth={8} rim={4} rotate={-3} elevation={3} seed="s06-kraft" z={5}>
        <Handwriting x={46} y={44} w={240} size={34} font="marker" lineHeight={1.08} ink="black" align="center" drift={0.6} seed="s06-note">
          {sept.note}
        </Handwriting>
        <Doodle kind="star" x={20} y={40} w={26} h={26} ink="black" stroke={1.4} rotate={-10} seed="s06-ds1" />
        <Doodle kind="sparkle" x={280} y={30} w={28} h={28} ink="black" stroke={1.3} seed="s06-ds2" />
        <Doodle kind="star" x={270} y={140} w={22} h={22} ink="black" stroke={1.3} rotate={12} seed="s06-ds3" />
        <Doodle kind="sparkle" x={30} y={142} w={22} h={22} ink="black" stroke={1.2} seed="s06-ds4" />
      </Paper>

      <Coaster x={396} y={742} size={196} rotate={12} z={4} />
      <Ticket x={120} y={760} w={236} h={88} kind="red" title="LAST ROUND" lines={['NO REFUNDS · SEPT 2026']} tornOff rotate={-9} seed="s06-t2" z={6} />
    </>
  );
}
