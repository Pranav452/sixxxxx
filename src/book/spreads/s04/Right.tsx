'use client';

import type { PageProps } from '@/book/types';
import { FilmStrip, Handwriting, Paper, Tape, Ticket, WaxSeal } from '@/kit';

import { RangefinderCamera } from './Camera';
import { Jeans } from './Jeans';
import { chapter, MatchLabel, onRule, ph, PullTab } from './lib';
import { QuotePrint } from './QuotePrint';
import { TicketStrip } from './TicketStrip';

/**
 * s04 · July — right page, one-to-one with pin spread 04 (right): a B&W film strip down the left edge, a wooden
 * match printed with the date, a darkroom print with the quote typed under it, a pull tab under gingham washi,
 * a ticket stub and a rangefinder camera cut off by the page edge, a pair of grey jeans across the bottom.
 * Ours: the July 4:3 photo is the print, five red day-tickets are tucked into the jeans pocket, and the July
 * paragraph is written on a page torn out of a notebook, sealed with a red wax heart.
 */
const july = chapter('july');
const heartHands = ph('2026-07-26');
const kiss = ph('2026-07-11');

// the notebook page: rules every GAP px, first rule (the title's) at RULE0
const GAP = 31;
const RULE0 = 80;
const BODY = 22;

export default function S04Right(props: PageProps) {
  void props;
  return (
    <>
      <Paper x={0} y={0} w={640} h={960} kind="cool" elevation={false} seed="s04r-page" />

      {/* a burst of four frames down the left edge, like the pin */}
      <FilmStrip
        photos={[heartHands]}
        crops={[
          { focus: '50% 36%', zoom: 1.05 },
          { focus: '44% 42%', zoom: 1.2 },
          { focus: '54% 35%', zoom: 1.32 },
        ]}
        direction="vertical"
        x={12}
        y={-34}
        frameW={116}
        frames={3}
        grade="bw"
        start={26}
        seed="s04-film"
        z={1}
      />

      <MatchLabel x={170} y={24} w={360} h={25} text="JULY 2026 — FIVE DAYS" rotate={-1.2} z={6} />

      {/* the July photo, a big silver print with the chapter's note typed under it */}
      <QuotePrint
        src={kiss}
        x={136}
        y={70}
        w={384}
        rotate={-1}
        grade="bw"
        focus="46% 48%"
        zoom={1.06}
        seed="s04-print"
        z={3}
        quote={
          <>
            &ldquo;Five days was all it took
            <br />
            to <b style={{ fontWeight: 400, textShadow: '0 0 .4px currentColor, .5px 0 0 currentColor' }}>stop wondering.</b>&rdquo;
          </>
        }
      />
      <Tape x={262} y={58} w={128} h={30} rotate={1.5} opacity={0.62} seed="s04-print-tape" z={6} />

      {/* pull tab under gingham washi, a ticket stub peeking off the edge */}
      <PullTab x={530} y={56} w={60} rotate={-26} z={5} />
      <Tape kind="washi" pattern="gingham" color="#d3d8e4" patternColor="#2f3a62" x={512} y={74} w={108} h={30} rotate={-56} seed="s04-gingham" z={7} />
      <Ticket
        x={545}
        y={118}
        w={150}
        h={60}
        kind="cream"
        title="ADMIT ONE"
        lines={['JUL · 2026']}
        number="Nº 0726"
        stub={0.3}
        stubSide="left"
        rotate={90}
        seed="s04-stub"
        z={2}
      />

      {/* the camera, stood on its end and cut off by the page */}
      <RangefinderCamera x={440} y={276} width={300} rotate={-90} z={4} />

      {/* jeans across the bottom, five day-tickets tucked in the pocket */}
      <Jeans
        x={-24}
        y={586}
        w={688}
        h={400}
        rotate={-1.2}
        fly={232}
        pocketL={104}
        pocketR={620}
        loops={[200, 652]}
        z={2}
        tucked={<TicketStrip x={44} y={-212} w={118} h={56} count={5} rotate={-5} />}
      />

      {/* July, handwritten on a page torn out of a notebook */}
      <Paper
        x={238}
        y={438}
        w={384}
        h={530}
        kind="lined"
        torn={{ top: 10 }}
        lineGap={GAP}
        marginX={54}
        firstLine={RULE0}
        rotate={1.6}
        elevation={2}
        seed="s04-note"
        z={6}
      >
        <Handwriting x={66} y={onRule('script', 60, 60 * 1.12, RULE0)} font="script" size={60} ink="navy" drift={0} wobble={0} seed="s04-july">
          July
        </Handwriting>
        <Handwriting
          x={64}
          y={onRule('hand', BODY, GAP, RULE0 + GAP * 2)}
          w={300}
          size={BODY}
          lineHeight={GAP / BODY}
          ink="navy"
          drift={0.25}
          wobble={1.5}
          seed="s04-body"
        >
          {july.body[0]}
        </Handwriting>
      </Paper>
      <WaxSeal x={540} y={430} size={78} color="red" motif="heart" seed="s04-wax" z={8} />
    </>
  );
}
