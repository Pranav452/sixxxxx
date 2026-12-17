'use client';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import { Bow, Doodle, Handwriting, NewsColumns, Paper, Photo, Tape, VarsityLetter } from '@/kit';

import { CutSheet, PaperClip, TEA } from './parts';

/** the white sheet, cut in one long sweep that lets the torn blue stock show in the top-left corner */
const SHEET = 'M218 -12 L652 -12 L652 972 L-12 972 L-12 384 C20 370 56 344 92 302 C128 258 152 202 170 142 C184 94 198 40 218 -12 Z';

const ph = (id: string): PhotoMeta => photo(id) ?? photos[0];
const INK = '#1f2a5c';

/**
 * Spread 2, left — "M" for Mimus (pin spread 02, the "A" page): waves of torn blue stock in the top-left corner and
 * a blue strip down the bottom-right, yellowed newsprint strips, her photo, a chenille varsity M, her name circled,
 * notes with curly arrows, two tiny taped prints, a torn grid-paper oval on a clip, a navy satin bow and
 * "my girlfriend".
 */
export default function S02Left({ active }: PageProps) {
  void active;
  const her = story.us.her;
  return (
    <div className="absolute inset-0 overflow-hidden">

      {/* top-left: four torn layers, navy (largest) → periwinkle (smallest, on top) */}
      <Paper x={-435} y={-445} w={600} h={1000} color="#2b3d70" torn={{ right: 22 }} depth={20} seed="s02l-t1" rotate={29.6} z={1} />
      <Paper x={-490} y={-477} w={600} h={1000} color="#3e5288" torn={{ right: 24 }} depth={22} seed="s02l-t2" rotate={29.6} z={2} />
      <Paper x={-532} y={-500} w={600} h={1000} color="#5d77b0" torn={{ right: 22 }} depth={20} seed="s02l-t3" rotate={28.4} z={3} />
      <Paper x={-574} y={-524} w={600} h={1000} color="#8ea4cf" torn={{ right: 20 }} depth={18} seed="s02l-t4" rotate={30.8} z={4} />

      <CutSheet d={SHEET} z={5} />

      {/* bottom-right: a strip of blue, navy at the very edge */}
      <Paper x={518} y={600} w={300} h={700} color="#2d4f9b" torn={{ left: 26, top: 16 }} depth={20} seed="s02l-b1" rotate={13.6} z={5} />
      <Paper x={612} y={560} w={120} h={520} kind="navy" torn={{ left: 16 }} depth={12} seed="s02l-b2" rotate={6} z={5} />

      {/* yellowed newsprint, top and bottom */}
      <Paper x={170} y={8} w={474} h={130} kind="newsprint" tone={TEA} torn={{ top: 10, bottom: 16, left: 14 }} depth={14} seed="s02l-news1" rotate={-1.4} z={5}>
        <NewsColumns x={24} y={18} w={428} h={100} columns={3} size={9.5} seed="s02l-nc1" />
      </Paper>
      <Paper x={-18} y={828} w={504} h={160} kind="newsprint" tone={TEA} torn={{ top: 14, right: 16 }} depth={14} seed="s02l-news2" rotate={1.2} z={5}>
        <NewsColumns x={36} y={22} w={440} h={120} columns={3} size={9.5} seed="s02l-nc2" />
      </Paper>

      {/* her photo */}
      <Photo src={ph('2026-10-12-3')} x={192} y={262} w={322} h={502} focus="32% 50%" grade="vintage" elevation={1} z={6} />

      {/* M + her name, circled */}
      <VarsityLetter letter={her.initial} x={70} y={166} size={140} color="navy" rotate={-6} seed="s02l-M" z={8} />
      <Handwriting x={290} y={178} font="hand" size={50} ink={INK} seed="s02l-name" drift={0.3} z={9}>
        {her.name}
      </Handwriting>
      <Doodle kind="circle" x={262} y={148} w={250} h={116} ink={INK} stroke={2.6} seed={7} z={9} />

      {/* notes + arrows */}
      <Handwriting x={524} y={306} size={21} ink={INK} lineHeight={1.42} seed="s02l-n1" z={9}>
        {'my\nbabydoll,\ngarba\nqueen'}
      </Handwriting>
      <Doodle kind="curly-arrow" x={446} y={312} w={76} h={58} ink={INK} flip="x" seed={11} stroke={2.4} z={9} />
      <Handwriting x={26} y={438} size={21} ink={INK} lineHeight={1.42} seed="s02l-n2" z={9}>
        {'exactly me,\nin a female\nbody —\nmakes doing\nnothing the\nbest plan'}
      </Handwriting>
      <Doodle kind="curly-arrow" x={150} y={386} w={80} h={62} ink={INK} seed={5} stroke={2.4} z={9} />

      {/* two tiny prints, taped */}
      <Photo src={ph('2026-09-01')} x={48} y={636} w={122} h={94} focus="48% 59%" zoom={1.3} grade="vintage" elevation={1} rotate={-5} z={10} />
      <Photo src={ph('2026-07-26')} x={142} y={620} w={98} h={106} focus="50% 66%" zoom={1.5} grade="vintage" elevation={1} rotate={4} z={11} />
      <Tape x={122} y={608} w={88} h={24} rotate={-4} seed="s02l-tape" z={12} />

      {/* torn grid-paper oval on a clip */}
      <Paper x={420} y={484} w={200} h={304} shape="ellipse" kind="grid" cell={14} seed="s02l-oval" depth={9} elevation={2} z={10}>
        <Photo src={ph('2026-09-16')} x={13} y={13} w={174} h={278} focus="57% 42%" zoom={1.12} grade="vintage" style={{ borderRadius: '50%' }} />
      </Paper>
      <PaperClip x={538} y={458} w={21} rotate={8} metal="black" z={12} />

      {/* satin bow over the photo's corner */}
      <Bow x={330} y={680} w={140} color="navy" rotate={-8} z={13} />

      <Handwriting x={40} y={778} font="hand" size={42} ink={INK} seed="s02l-label" drift={0.4} rotate={-3} z={14}>
        {her.label}
      </Handwriting>
    </div>
  );
}
