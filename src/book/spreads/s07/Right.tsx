'use client';

import type { PageProps } from '@/book/types';
import { Dandiya, FabricSwatch, Handwriting, Paper, Polaroid, StickyNote, Sticker } from '@/kit';

import { chapter, ph } from '../s04/lib';
import { BinderPage, Sleeve, SleevedPhoto } from './BinderPage';
import { Sequins } from './Sequins';

/**
 * s07 · October — right page: garba nights. Pin spread 09 (right): a white ring-binder album page with a puffy
 * title sticker and photos in clear sleeves, a polaroid taped over its corner, the whole thing lying on a
 * full-bleed night with confetti. Ours lies on red bandhani with loose mirrors from the chaniya choli: one
 * sleeve holds us mid-garba, the other the tally of nine nights, the October paragraph is written on the page,
 * dandiya cross the corner, and the second photo is the polaroid.
 */
const october = chapter('october');
const selfie = ph('2026-10-19');
const hugging = ph('2026-10-20');

/** nine nights: a gate of five, three more strokes, and the ninth in red */
function Tally() {
  const stroke = { stroke: '#2a1d16', strokeWidth: 3.2, strokeLinecap: 'round' as const, fill: 'none' };
  const gate = (x0: number, n: number, slash: boolean) => (
    <g transform={`translate(${x0} 0)`}>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${i * 11 + 2} ${2 + (i % 2)} q ${i % 2 ? 1.5 : -1.5} 24 ${(i - 2) * 0.6} 48`} {...stroke} />
      ))}
      {slash && <path d="M-6 38 L52 10" {...stroke} />}
    </g>
  );
  return (
    <svg width={140} height={56} viewBox="0 0 140 56" style={{ position: 'absolute', left: 20, top: 92, overflow: 'visible' }}>
      {gate(4, 4, true)}
      {gate(74, 3, false)}
      <path d="M111 4 q -1 24 1 48" stroke="#a3161c" strokeWidth={3.4} strokeLinecap="round" fill="none" />
    </svg>
  );
}

export default function S07Right({ active }: PageProps) {
  return (
    <>
      <Paper x={0} y={0} w={640} h={960} kind="bandhani" elevation={false} texScale={0.9} seed="s07r-cloth" />
      {/* folds and falloff in the cloth */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: [
            'radial-gradient(120% 90% at 40% 40%, rgba(0,0,0,0) 40%, rgba(30,4,8,.42) 100%)',
            'linear-gradient(104deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.07) 38%, rgba(0,0,0,.12) 46%, rgba(255,255,255,0) 56%)',
          ].join(', '),
        }}
      />
      <Sequins
        areas={[
          [530, 140, 100, 560],
          [10, 20, 620, 60],
          [10, 790, 620, 160],
        ]}
        count={30}
        seed="s07-sequins"
        glint={active}
        z={1}
      />

      <FabricSwatch x={250} y={770} w={250} h={180} kind="mirror" edges="frayed" rotate={-7} seed="s07-mirror" z={2} />

      <BinderPage x={58} y={86} w={468} h={702} rotate={-2.5} z={3}>
        <Sticker shape="text" text="garba nights" font="script" w={330} h={84} textSize={76} color="#8f1820" border={4} x={74} y={10} rotate={-3} seed="s07-title" />
        <SleevedPhoto src={selfie} x={72} y={118} w={176} h={258} focus="50% 42%" />
        <Sleeve x={268} y={118} w={176} h={258}>
          <Paper x={0} y={0} w={176} h={258} kind="cream" elevation={1} seed="s07-tally">
            <Handwriting x={18} y={14} font="marker" size={34} ink="#8f1820" drift={0} seed="s07-tally-t">
              navratri &rsquo;26
            </Handwriting>
            <Handwriting x={18} y={56} font="type" size={11.5} ink="black" opacity={0.7} letterSpacing="0.12em" drift={0} wobble={0} seed="s07-tally-k">
              NIGHTS DANCED
            </Handwriting>
            <Tally />
            <Handwriting x={18} y={172} w={150} font="marker" size={28} lineHeight={1.05} ink="black" drift={0.6} seed="s07-tally-f">
              9 / 9 — every single night
            </Handwriting>
          </Paper>
        </Sleeve>
        <Handwriting x={70} y={414} w={374} size={22} lineHeight={1.6} ink="#3a1418" seed="s07-body" drift={0.45} wobble={2}>
          {october.body[0]}
        </Handwriting>
      </BinderPage>

      <Dandiya x={398} y={30} length={284} palette="festive" rotate={8} z={6} />

      {/* the other one, as a polaroid taped over the corner (the pin's "1.08.24") */}
      <Polaroid src={hugging} w={204} x={418} y={694} rotate={7} focus="50% 36%" caption="oye hoye hoye" captionFont="marker" tape="top" seed="s07-pol" z={7} />

      <StickyNote x={30} y={770} w={214} h={168} color="cream" rotate={-5} seed="s07-sticky" z={8}>
        <Handwriting x={0} y={-4} w={186} size={22} lineHeight={1.42} ink="#3a1418" seed="s07-note">
          {october.note}
        </Handwriting>
      </StickyNote>
    </>
  );
}
