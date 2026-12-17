'use client';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import {
  Cassette,
  Clipboard,
  CrtTv,
  Envelope,
  Handwriting,
  LabelTape,
  Locket,
  Match,
  Matchbook,
  Matchbox,
  MusicPlayer,
  PhotoBoothStrip,
  Vinyl,
  WaxSeal,
} from '@/kit';

const ph = (id: string): PhotoMeta => photo(id) ?? photos[0];

/** thin handwritten caption next to an object (the pin's tiny script labels) */
function Cap({ x, y, children, r = -3, s = 15, w }: { x: number; y: number; children: string; r?: number; s?: number; w?: number }) {
  return (
    <Handwriting x={x} y={y} w={w} size={s} ink="#2c2a3a" rotate={r} drift={0.2} wobble={1} opacity={0.88} z={20}>
      {children}
    </Handwriting>
  );
}

/**
 * Spread 1, right — the pin's grid of vintage objects, each holding a piece of us: a CRT TV, a wax seal, a sealed
 * envelope, a matchbook, a record, a tall matchbox, a photo matchbox, matches with handwritten dates, a silver
 * locket, a Dymo label, a clipboard of photo-booth strips, a now-playing card and a mixtape.
 */
export default function S01Right({ active }: PageProps) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* ── row 1 ── */}
      <Cap x={62} y={24} r={-4} s={16}>
        you and me
      </Cap>
      <CrtTv photo={ph('2026-09-26')} x={38} y={54} width={198} z={2} />
      <WaxSeal x={260} y={70} size={112} seed="s01-seal" z={2} />
      <Envelope x={394} y={46} width={216} note={story.envelope.toLine} z={2} />

      {/* ── row 2 ── */}
      <Matchbook x={40} y={222} width={100} label="12.06.26" sub="mimus & pranav" z={2} />
      <Vinyl cover={ph('2026-10-20')} title="our song" subtitle="mimus & pranav" x={156} y={216} width={170} spin={active} z={3} />
      {/* the tall box stood on its end, right edge */}
      <Matchbox label="12 · 12 · 26" cover="#3a2a24" aspect={0.27} open={0.3} x={366} y={340} width={310} rotate={-90} z={2} />
      <Cap x={566} y={412} r={90} s={14}>
        six months
      </Cap>

      {/* ── row 3 ── */}
      <LabelTape x={152} y={398} text="the day we said it — 12/06/2026" size={24} rotate={-2} seed="s01-dymo" z={6} />
      <Matchbox photo={ph('2026-11-21')} x={34} y={440} width={196} open={0.42} z={4} />
      <Cap x={300} y={458} r={-3} s={15}>
        where &amp; when
      </Cap>
      <Match x={268} y={494} length={206} text="Fanaswadi, Mumbai" z={3} />
      <Match x={268} y={530} length={206} text="12 / 06 / 2026" z={3} />

      {/* ── row 4 ── */}
      <Locket left={ph('2026-08-12')} right={ph('2026-10-19')} metal="silver" x={24} y={588} width={252} rotate={-9} z={3} />
      <Cap x={34} y={744} r={-1.5} s={14}>
        close to my heart, always
      </Cap>
      <Matchbox photo={ph('2026-11-25')} tip="green" x={302} y={590} width={226} open={0.42} z={3} />

      {/* ── row 5 ── */}
      <Clipboard x={30} y={772} width={150} height={168} z={3}>
        <PhotoBoothStrip
          photos={[ph('2026-11-25-2'), ph('2026-09-26'), ph('2026-11-21-2'), ph('2026-10-19')]}
          w={46}
          x={12}
          y={16}
          rotate={-9}
          frames={3}
          grade="bw"
          seed="s01-pb1"
        />
        <PhotoBoothStrip
          photos={[ph('2026-11-28-2'), ph('2026-09-09'), ph('2026-06-13'), ph('2026-11-21')]}
          w={46}
          x={66}
          y={22}
          rotate={8}
          frames={3}
          grade="bw"
          seed="s01-pb2"
        />
      </Clipboard>
      <MusicPlayer cover={ph('2026-10-12')} title="our song" artist="Mimus & Pranav" x={196} y={764} width={118} live={active} z={3} />
      <Cassette title="mimus mix" x={336} y={774} width={270} spin={active} z={3} />
    </div>
  );
}
