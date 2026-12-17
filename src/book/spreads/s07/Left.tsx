'use client';

import type { PageProps } from '@/book/types';
import { Doodle, Handwriting, Paper, Photo, PressedFlower, Sticker, Ticket } from '@/kit';

import { ph } from '../s04/lib';
import { MapScrap } from './MapScrap';

/**
 * s07 · October — left page: the trip. Pin spread 09 (left): a full-bleed photo of the couple with "OUR FIRST"
 * in big white hand-cut capitals and "trip together" in script over the sky, sparkles and star stickers, a row of
 * three photos with torn white edges (rectangle, heart, circle), a gingham strip with flowers along the bottom.
 * Ours adds the boarding ticket, a scrap of map with our route, and an "oye hoye!" sticker.
 */
const hero = ph('2026-10-12-2');
const street = ph('2026-10-12');
const balloon = ph('2026-10-12-3');
const train = ph('2026-10-10');

const TITLE_SHADOW = '0 2px 10px rgba(20,12,10,.35), 0 1px 2px rgba(20,12,10,.4)';

export default function S07Left(props: PageProps) {
  void props;
  return (
    <>
      {/* full-bleed: us at the cafe counter */}
      <Photo src={hero} x={0} y={0} w={640} h={960} focus="46% 36%" grade="warm" vignette={0.45} priority={false} seed="s07-hero" />
      {/* the top darkens a touch so the white title sits in it like the pin's sky */}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(14,10,22,.42) 0%, rgba(14,10,22,.12) 26%, rgba(14,10,22,0) 40%)' }} />

      <div
        className="font-marker"
        style={{
          position: 'absolute',
          left: 46,
          top: 34,
          fontSize: 118,
          lineHeight: 1,
          color: '#fbf8f2',
          WebkitTextStroke: '7.5px #fbf8f2',
          paintOrder: 'stroke fill',
          letterSpacing: '0.09em',
          textShadow: TITLE_SHADOW,
          transform: 'rotate(-3deg)',
          whiteSpace: 'nowrap',
        }}
      >
        OUR FIRST
      </div>
      <div
        className="font-script"
        style={{
          position: 'absolute',
          left: 196,
          top: 128,
          fontSize: 92,
          lineHeight: 1,
          color: '#d7ead9',
          WebkitTextStroke: '1px #6f8f78',
          textShadow: TITLE_SHADOW,
          transform: 'rotate(-4deg)',
          whiteSpace: 'nowrap',
        }}
      >
        trip together
      </div>
      <div
        className="font-ui"
        style={{ position: 'absolute', left: 50, top: 172, fontSize: 13, fontWeight: 700, lineHeight: 1.3, letterSpacing: '0.16em', color: 'rgba(251,248,242,.85)' }}
      >
        OCTOBER
        <br />
        2026
      </div>

      {/* sparkles + star stickers, like the pin */}
      <Doodle kind="sparkle" x={46} y={262} w={88} h={88} ink="#fbf8f2" stroke={1.5} seed="s07-sp1" z={3} />
      <Doodle kind="sparkle" x={146} y={318} w={34} h={34} ink="#fbf8f2" stroke={1.2} seed="s07-sp2" z={3} />
      <Sticker shape="star" x={540} y={256} w={64} h={62} color="#2c3f7e" border={4} rotate={12} seed="s07-st1" z={3} />
      <Sticker shape="star" x={498} y={330} w={38} h={37} color="#efe2c4" border={3} rotate={-10} seed="s07-st2" z={3} />
      <Doodle kind="heart" x={292} y={238} w={40} h={36} ink="#f2a7b5" stroke={2.4} rotate={-12} seed="s07-hrt" z={3} />

      {/* three torn photos in a row */}
      <Paper x={18} y={606} w={244} h={184} kind="white" torn="all" rim={9} depth={7} rotate={-5} elevation={3} seed="s07-tp1" z={5}>
        <Photo src={train} x={0} y={0} w={244} h={184} focus="0% 42%" grade="warm" seed="s07-p1" />
      </Paper>
      <Paper x={232} y={588} w={210} h={194} kind="white" shape="heart" rim={9} depth={6} rotate={4} elevation={3} seed="s07-tp2" z={6}>
        <Photo src={balloon} x={0} y={0} w={210} h={194} focus="30% 38%" zoom={1.05} grade="warm" seed="s07-p2" />
      </Paper>
      <Paper x={430} y={598} w={196} h={196} kind="white" shape="circle" rim={9} depth={6} rotate={-3} elevation={3} seed="s07-tp3" z={5}>
        <Photo src={street} x={0} y={0} w={196} h={196} focus="54% 30%" zoom={1.6} grade="warm" seed="s07-p3" />
      </Paper>

      {/* navy gingham along the bottom, flowers tucked behind the photos */}
      <PressedFlower x={186} y={738} w={96} rotate={-20} z={4} />
      <PressedFlower x={398} y={756} w={78} rotate={24} z={4} />
      <Paper x={-20} y={800} w={680} h={190} kind="gingham-navy" torn={{ top: 16 }} depth={16} rotate={-1.5} elevation={3} texScale={1.15} seed="s07-ging" z={3} />

      <MapScrap x={20} y={822} w={226} h={150} rotate={-6} z={7} />
      <Ticket
        x={262}
        y={836}
        w={330}
        h={104}
        kind="cream"
        title="OUR FIRST TRIP"
        lines={['BOARDING · OCT 2026', 'COACH: US · SEATS 1 & 2']}
        number="Nº 1010"
        rotate={-3}
        seed="s07-ticket"
        z={7}
      />
      <Sticker shape="text" text="oye hoye!" font="marker" w={210} h={64} textSize={54} color="#a3161c" border={5} x={420} y={500} rotate={-7} z={8} />
      <Paper x={18} y={522} w={392} h={56} kind="white" torn={['left', 'right']} depth={5} rotate={-4} elevation={2} seed="s07-cap-paper" z={7}>
        <Handwriting x={22} y={5} font="marker" size={36} ink="black" seed="s07-cap">
          never thought I&rsquo;d do a trip…
        </Handwriting>
      </Paper>
    </>
  );
}
