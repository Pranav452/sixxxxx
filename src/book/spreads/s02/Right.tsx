'use client';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import { Bow, Doodle, Handwriting, NewsColumns, Paper, Photo, Tape, VarsityLetter } from '@/kit';

import { CutSheet, GreenCanvas, PaperClip, TEA } from './parts';

/** the white sheet, cut in two long sweeps that let the green canvas show top-left and bottom-right */
const SHEET =
  'M304 -12 L652 -12 L652 566 C612 636 560 716 502 794 C452 860 404 916 356 972 L-12 972 L-12 346 C30 334 80 302 120 252 C170 190 220 120 258 62 C276 34 292 10 304 -12 Z';

const ph = (id: string): PhotoMeta => photo(id) ?? photos[0];
const INK = '#1f3027';

/**
 * Spread 2, right — "P" for Pranav (pin spread 02, the "D" page): torn bottle-green stock top-left and
 * bottom-right, yellowed newsprint strips, his photo, a chenille varsity P, his name circled, notes with arrows,
 * tiny taped prints, a torn oval photo on a clip, a dark velvet bow and "your boyfriend".
 */
export default function S02Right({ active }: PageProps) {
  void active;
  const him = story.us.him;
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* bottle-green canvas under a white sheet cut away top-left and bottom-right */}
      <GreenCanvas z={0} />
      <CutSheet d={SHEET} z={1} />

      {/* yellowed newsprint */}
      <Paper x={168} y={6} w={466} h={138} kind="newsprint" tone={TEA} torn={{ top: 10, bottom: 16, left: 14 }} depth={14} seed="s02r-news1" rotate={1.3} z={5}>
        <NewsColumns x={24} y={20} w={420} h={104} columns={3} size={9.5} seed="s02r-nc1" />
      </Paper>
      <Paper x={8} y={806} w={470} h={180} kind="newsprint" tone={TEA} torn={{ top: 14, right: 16, left: 12 }} depth={14} seed="s02r-news2" rotate={-1.2} z={5}>
        <NewsColumns x={30} y={24} w={420} h={136} columns={3} size={9.5} seed="s02r-nc2" />
      </Paper>

      {/* his photo */}
      <Photo src={ph('2026-11-28-2')} x={190} y={250} w={316} h={498} focus="77.6% 66%" zoom={1.5} grade="vintage" elevation={1} z={6} />

      {/* P + his name, circled */}
      <VarsityLetter letter={him.initial} x={66} y={172} size={150} color="bottle" rotate={4} seed="s02r-P" z={8} />
      <Handwriting x={250} y={182} font="hand" size={46} ink={INK} seed="s02r-name" drift={0.3} z={9}>
        {him.name}
      </Handwriting>
      <Doodle kind="circle" x={226} y={152} w={270} h={110} ink={INK} stroke={2.6} seed={9} z={9} />

      {/* notes + arrows */}
      <Handwriting x={512} y={318} size={20} ink={INK} lineHeight={1.45} seed="s02r-n1" z={9}>
        {'fell for\nyou in\nFanaswadi'}
      </Handwriting>
      <Doodle kind="curly-arrow" x={444} y={300} w={70} h={56} ink={INK} flip="x" seed={13} stroke={2.4} z={9} />
      <Handwriting x={24} y={420} size={20} ink={INK} lineHeight={1.45} seed="s02r-n2" z={9}>
        {"never thought\nhe'd do\na trip —\nwill preserve\nus, no\nmatter what"}
      </Handwriting>
      <Doodle kind="curly-arrow" x={136} y={366} w={80} h={60} ink={INK} seed={3} stroke={2.4} z={9} />

      {/* tiny taped prints */}
      <Photo src={ph('2026-10-19')} x={44} y={624} w={120} h={92} focus="72% 40%" zoom={2.3} grade="vintage" elevation={1} rotate={-4} z={10} />
      <Photo src={ph('2026-11-25-2')} x={138} y={606} w={96} h={104} focus="66% 30%" zoom={2.4} grade="bw" elevation={1} rotate={5} z={11} />
      <Tape x={118} y={594} w={84} h={24} rotate={3} seed="s02r-tape" z={12} />

      {/* torn oval photo on a clip */}
      <Paper x={412} y={496} w={194} h={292} shape="ellipse" kind="crumpled-white" seed="s02r-oval" depth={9} elevation={2} z={10}>
        <Photo src={ph('2026-10-10')} x={12} y={12} w={170} h={268} focus="14% 50%" zoom={1.25} grade="vintage" style={{ borderRadius: '50%' }} />
      </Paper>
      <PaperClip x={522} y={470} w={21} rotate={-5} z={12} />

      <Bow x={350} y={664} w={126} color="#1f2c24" material="velvet" rotate={5} z={13} />

      <Handwriting x={56} y={766} font="hand" size={42} ink={INK} seed="s02r-label" drift={0.4} rotate={-2} z={14}>
        {him.label}
      </Handwriting>
    </div>
  );
}
