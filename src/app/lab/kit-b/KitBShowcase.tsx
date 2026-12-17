'use client';

import type { StaticImageData } from 'next/image';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

import f0613 from '@/assets/photos/2026-06-13.jpg';
import f0711 from '@/assets/photos/2026-07-11.jpg';
import f0812 from '@/assets/photos/2026-08-12.jpg';
import f0912 from '@/assets/photos/2026-09-12.jpg';
import f1012 from '@/assets/photos/2026-10-12.jpg';
import f1112 from '@/assets/photos/2026-11-12.jpg';
import PageFrame from '@/book/PageFrame';
import { photo as photoById, photos as allPhotos, type PhotoMeta } from '@/content/photos';
import {
  BottleCap,
  Cassette,
  CdDisc,
  ChromeCharm,
  ChromeText,
  Clipboard,
  CrtTv,
  Dandiya,
  DigitalCamera,
  Diya,
  Envelope,
  HeartMap,
  Locket,
  Match,
  Matchbook,
  Matchbox,
  MessageBubbles,
  MusicPlayer,
  PhoneFaceTime,
  Rosette,
  SearchPage,
  TearOffCalendar,
  Vinyl,
  WaxSeal,
} from '@/kit/objects';
import { PhotoBoothStrip } from '@/kit/paper';

/* photos: PhotoMeta from @/content/photos when present (gives face crops), else the six stable files */
const P = (id: string, fb: StaticImageData): PhotoMeta | StaticImageData => photoById(id) ?? fb;
const ph = {
  hero: P('2026-06-13', f0613),
  kiss: P('2026-07-11', f0711),
  her: P('2026-08-12', f0812),
  snack: P('2026-09-12', f0912),
  cafe: P('2026-10-12', f1012),
  snap: P('2026-11-12', f1112),
  him: P('2026-10-10', f0613),
  heads: P('2026-09-26', f0912),
  garba: P('2026-10-20', f1012),
  bw: P('2026-11-25-2', f1112),
  bwKiss: P('2026-11-25', f1112),
  heart: P('2026-07-26', f0812),
  call: P('2026-08-18', f0812),
};
const cdPhotos = (() => {
  const tagged = allPhotos.filter((p) => p.bestFor.includes('cd'));
  return tagged.length >= 6 ? tagged.slice(0, 9) : [f0613, f0711, f0812, f0912, f1012, f1112, f0613, f0912];
})();
const gridPhotos = allPhotos.length >= 9 ? allPhotos.filter((p) => p.who !== 'none').slice(0, 12) : [f0613, f0812, f0912, f1012, f1112, f0711];

interface Entry {
  name: string;
  blurb: string;
  w: number;
  h: number;
  demo: ReactNode;
  code: string;
}

const ENTRIES: Entry[] = [
  {
    name: 'CrtTv',
    blurb: 'Vintage TV, photo on a curved CRT with glass glare + faint scanlines. finish: silver (80s silver-face, the pin\'s — default) | walnut | charcoal | ivory.',
    w: 640,
    h: 220,
    demo: (
      <>
        <CrtTv photo={ph.hero} x={24} y={20} width={250} />
        <CrtTv photo={ph.bw} x={300} y={50} width={190} finish="charcoal" grade="bw" osd="CH 12" />
        <CrtTv photo={ph.cafe} x={510} y={70} width={110} finish="ivory" rotate={-4} />
      </>
    ),
    code: `<CrtTv photo={photo('2026-06-13')} x={40} y={60} width={190} />
<CrtTv photo={p} finish="charcoal" grade="bw" osd="CH 12" rotate={-3} />`,
  },
  {
    name: 'Vinyl',
    blurb: 'Record sliding out of its sleeve: grooves, two-wedge sheen, paper centre label, ring wear. spin = slowly turning label.',
    w: 640,
    h: 230,
    demo: (
      <>
        <Vinyl cover={ph.garba} title="our song" subtitle="mimus & pranav" x={24} y={20} width={180} />
        <Vinyl cover={ph.hero} x={330} y={40} width={150} peek={0.3} label="12 · 06 · 26" labelColor="#22305a" />
        <Vinyl x={520} y={60} width={100} label="side B" spin />
      </>
    ),
    code: `<Vinyl cover={photo('2026-10-20')} title="our song" subtitle="mimus & pranav" x={230} y={250} width={160} />
<Vinyl width={110} label="side B" spin={active} />  // bare record`,
  },
  {
    name: 'Cassette',
    blurb: 'C-60 cassette: black (or white/smoke) shell, screws, handwritten label, smoked window with reels. spin turns the reels.',
    w: 640,
    h: 240,
    demo: (
      <>
        <Cassette x={24} y={24} width={300} title="mimus mix" />
        <Cassette x={360} y={50} width={240} title="garba nights '26" shell="white" band="#22305a" side="B" rotate={4} />
      </>
    ),
    code: `<Cassette title="mimus mix" x={350} y={770} width={260} spin={active} />
<Cassette title="garba nights" shell="white" band="#22305a" side="B" rotate={4} />`,
  },
  {
    name: 'CdDisc',
    blurb: 'Printed CD in a clear jewel case — up to ~12 photos tiled into the print, iridescent centre ring and rim. case={false} for a bare disc.',
    w: 640,
    h: 330,
    demo: (
      <>
        <CdDisc photos={cdPhotos} x={24} y={16} width={330} />
        <CdDisc photos={[ph.garba]} case={false} x={390} y={60} width={220} rotate={8} />
      </>
    ),
    code: `<CdDisc photos={photosFor('november').map(p => p)} x={60} y={250} width={520} />
<CdDisc photos={[p]} case={false} width={200} rotate={8} />`,
  },
  {
    name: 'ChromeText · ChromeCharm',
    blurb: 'Y2K inflated chrome foil: balloon letters ("PHOTO DUMP") and puffy charms — star | heart | sparkle | star4. finish: silver | gold | rose | pink | blue.',
    w: 640,
    h: 300,
    demo: (
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, #dedede, #cbcbcb)' }}>
        <ChromeText text="PHOTO" x={24} y={20} size={96} width={420} />
        <ChromeText text="DUMP" x={110} y={150} size={96} width={330} />
        <ChromeText text="xoxo" x={470} y={36} size={56} width={150} finish="pink" />
        <ChromeCharm x={480} y={130} size={70} />
        <ChromeCharm x={560} y={140} size={56} shape="heart" finish="pink" />
        <ChromeCharm x={470} y={220} size={44} shape="sparkle" finish="gold" />
        <ChromeCharm x={530} y={214} size={56} shape="star4" />
      </div>
    ),
    code: `<ChromeText text="PHOTO" x={60} y={60} size={120} width={520} />   // size = letter height
<ChromeCharm shape="heart" finish="pink" size={64} x={70} y={250} />    // star | heart | sparkle | star4`,
  },
  {
    name: 'Matchbox · Matchbook · Match',
    blurb: 'Sliding matchbox (photo or printed label, red/green/black tips), folded paper matchbook (closed or open), single matches with handwriting.',
    w: 640,
    h: 330,
    demo: (
      <>
        <Matchbox photo={ph.heads} x={20} y={16} width={200} />
        <Matchbox label="12.06.26" sub="the first one" tip="green" x={290} y={16} width={170} />
        <Matchbox label="12 · 06 · 26" cover="#3a2a24" aspect={0.28} open={0.32} x={455} y={180} width={230} rotate={-90} />
        <Matchbook x={24} y={170} width={100} />
        <Matchbook x={140} y={170} width={100} open tip="blue" sub="mimus & pranav" />
        <Match x={260} y={176} length={190} text="12 / 06 / 2026" />
        <Match x={260} y={214} length={190} text="our first kiss" />
        <Match x={270} y={262} length={130} burnt rotate={-8} />
      </>
    ),
    code: `<Matchbox photo={photo('2026-09-26')} x={40} y={360} width={200} />          // drawer: open={0.5}
<Matchbox label="12.06.26" sub="the first one" tip="green" />
<Matchbox label="12 · 06 · 26" aspect={0.28} rotate={90} width={230} />   // long box, stood up
<Matchbook label="12.06.26" sub="mimus & pranav" width={100} />            // open tip="blue"
<Match text="12 / 06 / 2026" length={190} />                               // burnt`,
  },
  {
    name: 'Locket',
    blurb: 'Open heart locket (gold | silver | rose) with two photos; PhotoMeta faces are used to crop (left = her, right = him).',
    w: 640,
    h: 230,
    demo: (
      <>
        <Locket left={ph.her} right={ph.heads} x={24} y={60} width={300} />
        <Locket left={ph.heart} right={ph.heads} metal="silver" x={360} y={80} width={250} pick={['her', 'him']} />
      </>
    ),
    code: `<Locket left={photo('2026-08-12')} right={photo('2026-09-26')} x={30} y={540} width={230} />
<Locket left={a} right={b} metal="silver" chain={false} pick={['her','him']} />`,
  },
  {
    name: 'WaxSeal',
    blurb: 'Glossy sealing wax with an embossed stamp: heart | star | flower | any 1–3 letters (serif | script | bodoni).',
    w: 640,
    h: 170,
    demo: (
      <>
        <WaxSeal x={24} y={24} size={120} />
        <WaxSeal x={170} y={30} size={110} motif="M" color="cherry" />
        <WaxSeal x={305} y={34} size={100} motif="P" font="script" color="rosewood" />
        <WaxSeal x={430} y={40} size={90} motif="star" color="gold" />
        <WaxSeal x={545} y={50} size={70} motif="flower" color="navy" />
      </>
    ),
    code: `<WaxSeal x={270} y={60} size={110} />                 // wine, heart
<WaxSeal motif="M" color="cherry" /> <WaxSeal motif="P" font="script" color="rosewood" />`,
  },
  {
    name: 'Envelope',
    blurb: 'Small sealed envelope (back: flap + wax seal + note) or front (name, stamp, postmark). paper: cream | ivory | kraft | blush | red | airmail.',
    w: 640,
    h: 400,
    demo: (
      <>
        <Envelope x={20} y={20} width={210} note="open when you miss me" />
        <Envelope x={250} y={30} width={190} side="front" to="Mimus" note="Fanaswadi, Mumbai" rotate={-3} />
        <Envelope x={460} y={40} width={160} paper="kraft" seal="M" sealColor="cherry" />
        <Envelope x={30} y={210} width={240} side="front" paper="airmail" to="Mimus" note="together, differently" rotate={-2} />
        <Envelope x={300} y={230} width={200} paper="airmail" seal="heart" sealColor="red" />
      </>
    ),
    code: `<Envelope x={400} y={50} width={210} note="open when you miss me" />
<Envelope side="front" to="Mimus" note="Fanaswadi, Mumbai" /> <Envelope paper="kraft" seal="M" sealColor="cherry" />
<Envelope side="front" paper="airmail" to="Mimus" note="together, differently" width={240} />   // August`,
  },
  {
    name: 'Clipboard',
    blurb: 'Hardboard clipboard with a riveted metal clip. children are laid on the sheet (0,0 = sheet top-left) under the clip.',
    w: 640,
    h: 310,
    demo: (
      <>
        <Clipboard x={24} y={16} width={170}>
          <PhotoBoothStrip photos={[ph.heads, ph.hero, ph.bwKiss, ph.heart]} w={58} x={10} y={22} rotate={-9} />
          <PhotoBoothStrip photos={[ph.bw, ph.her, ph.heads, ph.hero]} w={58} x={76} y={30} rotate={7} />
        </Clipboard>
        <Clipboard x={230} y={16} width={170} board="kraft" paper="lined" clip="gold">
          <div style={{ position: 'absolute', left: 14, top: 46, fontFamily: 'var(--font-hand)', fontSize: 15, lineHeight: '28px', color: '#2b2a4a' }}>
            to do:
            <br />— garba every night
            <br />— 60 more years
          </div>
        </Clipboard>
        <Clipboard x={440} y={30} width={150} board="black" paper="grid" />
      </>
    ),
    code: `<Clipboard x={30} y={700} width={160}>
  <PhotoBoothStrip photos={[a, b, c, d]} w={58} x={10} y={22} rotate={-9} />
</Clipboard>
<Clipboard board="kraft" paper="lined" clip="gold" />`,
  },
  {
    name: 'MusicPlayer',
    blurb: "'card' = printed now-playing card (album art + sound-wave code); 'overlay' = white player controls to lay over a full-bleed photo. live advances time.",
    w: 640,
    h: 240,
    demo: (
      <>
        <MusicPlayer x={24} y={20} width={140} cover={ph.hero} title="our song" artist="Mimus & Pranav" />
        <MusicPlayer x={186} y={20} width={140} cover={ph.garba} title="garba nights" artist="Navratri 2026" tint="#5b6b7a" />
        <div style={{ position: 'absolute', left: 350, top: 20, width: 270, height: 200, borderRadius: 6, overflow: 'hidden', background: 'linear-gradient(#7d9a5a, #4b6a32)' }}>
          <MusicPlayer variant="overlay" x={20} y={30} width={230} title="Love Story" artist="Mimus & Pranav" />
        </div>
      </>
    ),
    code: `<MusicPlayer cover={photo('2026-06-13')} title="our song" artist="Mimus & Pranav" x={210} y={760} width={135} />
<MusicPlayer variant="overlay" title="Love Story" artist="Mimus & Pranav" width={300} live={active} />`,
  },
  {
    name: 'PhoneFaceTime · MessageBubbles',
    blurb: 'iPhone mid-FaceTime (call card with running timer, self-view, Dynamic Island) + iMessage bubbles (screen | stickers | bare).',
    w: 640,
    h: 540,
    demo: (
      <>
        <PhoneFaceTime photo={ph.her} self={ph.heads} x={24} y={10} width={250} />
        <MessageBubbles
          x={300}
          y={20}
          width={310}
          header="Today 11:42 PM"
          receipt="Read 11:52 PM"
          messages={[
            { from: 'them', text: 'miss you' },
            { from: 'them', text: 'call me??' },
            { from: 'me', text: 'calling in 2 mins' },
            { from: 'me', text: 'together, differently ♡' },
          ]}
        />
        <MessageBubbles
          x={320}
          y={340}
          width={290}
          look="stickers"
          messages={[
            { from: 'them', text: 'miss you' },
            { from: 'me', text: 'miss you more' },
          ]}
        />
      </>
    ),
    code: `<PhoneFaceTime photo={photo('2026-08-12')} self={photo('2026-09-26')} name="Mimus" live={active} x={40} y={120} />
<MessageBubbles messages={[{ from: 'them', text: 'miss you' }, { from: 'me', text: 'together, differently' }]}
  header="Today 11:42 PM" receipt="Read 11:52 PM" width={300} look="stickers" />`,
  },
  {
    name: 'SearchPage',
    blurb: 'Full-page phone search parody: "Mimus" logo in our own playful colours, the query, chips, masonry image results. Default size = a whole page.',
    w: 640,
    h: 500,
    demo: (
      <div style={{ position: 'absolute', left: 24, top: 10, transform: 'scale(.5)', transformOrigin: '0 0' }}>
        <SearchPage photos={gridPhotos} />
      </div>
    ),
    code: `<SearchPage query="how to know she's the one" photos={photosFor('july')} />   // fills the 640×960 page
<SearchPage photos={ps} width={420} height={620} x={110} y={170} rotate={-2} />`,
  },
  {
    name: 'TearOffCalendar',
    blurb: 'Desk tear-off calendar: header, twin-wire binding, torn stubs, today\'s sheet. value accepts live content; change tearKey to tear a sheet off.',
    w: 640,
    h: 280,
    demo: <CalendarDemo />,
    code: `<TearOffCalendar value={<>{days}</>} tearKey={days} label="days together" sub="12 jun — 12 dec" x={420} y={520} />
<TearOffCalendar month="DECEMBER" weekday="12 DEC" value="6" label="months" color="#22305a" ink="#8b1a1f" />`,
  },
  {
    name: 'DigitalCamera',
    blurb: '2000s compact digicam from the back: photo on the LCD with orange date stamp. silver | pink | black | white; landscape | portrait.',
    w: 640,
    h: 330,
    demo: (
      <>
        <DigitalCamera photo={ph.heads} x={20} y={20} width={250} />
        <DigitalCamera photo={ph.heart} color="pink" x={20} y={190} width={200} rotate={-3} />
        <DigitalCamera photo={ph.garba} orientation="portrait" x={300} y={10} width={190} />
        <DigitalCamera photo={ph.snack} color="black" stamp={false} x={500} y={120} width={130} rotate={6} />
      </>
    ),
    code: `<DigitalCamera photo={photo('2026-09-26')} x={40} y={80} width={250} />
<DigitalCamera photo={p} orientation="portrait" color="pink" stamp="12 12 '26" width={220} />`,
  },
  {
    name: 'HeartMap',
    blurb: 'Heart cut out of a printed street map of South Mumbai (Back Bay, Marine Drive, Girgaon) with a marker on Fanaswadi and a push pin.',
    w: 640,
    h: 360,
    demo: (
      <div style={{ position: 'absolute', inset: 0, background: '#c2a97d' }}>
        <HeartMap x={150} y={20} width={340} />
      </div>
    ),
    code: `<HeartMap x={110} y={300} width={420} label="Fanaswadi" />   // pin={{ x: .6, y: .5 }} pushPin`,
  },
  {
    name: 'Diya · Dandiya',
    blurb: 'Lit clay diya (painted | clay; live = flickering flame) and a pair of decorated garba sticks (festive | red-gold | mirror).',
    w: 640,
    h: 260,
    demo: (
      <>
        <Diya x={24} y={40} width={170} live />
        <Diya x={200} y={90} width={110} variant="clay" />
        <Dandiya x={330} y={20} length={280} />
      </>
    ),
    code: `<Diya x={60} y={700} width={150} live={active} />  <Diya variant="clay" lit={false} />
<Dandiya x={300} y={80} length={260} palette="festive" />`,
  },
  {
    name: 'BottleCap · Rosette',
    blurb: 'Crimped crown caps (paint worn off the crests, printed top) and a pleated "6 months" prize rosette with gold-foil centre.',
    w: 640,
    h: 300,
    demo: (
      <>
        <BottleCap x={24} y={30} size={90} />
        <BottleCap x={130} y={40} size={80} color="gold" label="darubazi" rotate={20} />
        <BottleCap x={60} y={140} size={70} color="green" label="sept" />
        <BottleCap x={150} y={150} size={66} color="cream" label="us" />
        <Rosette x={260} y={10} width={170} />
        <Rosette x={460} y={40} width={140} color="navy" title="183" sub="days" />
      </>
    ),
    code: `<BottleCap x={420} y={600} size={70} color="gold" label="darubazi" rotate={20} />
<Rosette x={430} y={40} width={170} title="6" sub="months" top="of us" />`,
  },
];

function CalendarDemo() {
  const [n, setN] = useState(183);
  return (
    <>
      <TearOffCalendar x={40} y={30} value={<>{n}</>} tearKey={n} sub="12 jun — 12 dec" />
      <TearOffCalendar x={260} y={50} width={140} value="6" label="months" weekday="12 DEC" color="#22305a" ink="#8b1a1f" />
      <button
        onClick={() => setN((v) => v + 1)}
        style={{ position: 'absolute', left: 440, top: 120, padding: '8px 14px', borderRadius: 20, border: '1px solid #ccc', background: '#fff', fontSize: 13, cursor: 'pointer' }}
      >
        tear a page (+1 day)
      </button>
    </>
  );
}

/** a full page built only from KIT-B objects — the study for spread 1's right page */
function S01RightStudy() {
  const cap = (x: number, y: number, t: string, r = -4, s = 15) => (
    <div style={{ position: 'absolute', left: x, top: y, fontFamily: 'var(--font-hand)', fontSize: s, color: '#3a3550', transform: `rotate(${r}deg)`, whiteSpace: 'nowrap' }}>{t}</div>
  );
  return (
    <PageFrame side="right">
      {cap(56, 40, 'you and me')}
      <CrtTv photo={ph.hero} x={40} y={66} width={196} />
      <WaxSeal x={262} y={72} size={116} />
      <Envelope x={404} y={60} width={204} note="for the girl who said yes" />
      <Matchbook x={44} y={248} width={96} label="12.06.26" />
      <Vinyl cover={ph.garba} title="our song" subtitle="mimus & pranav" x={160} y={240} width={170} />
      {cap(172, 420, 'our song', -2, 14)}
      <Matchbox label="12 · 06 · 26" cover="#3a2a24" aspect={0.27} open={0.3} x={428} y={330} width={300} rotate={-90} />
      <Matchbox photo={ph.heads} x={36} y={398} width={196} />
      {cap(300, 452, 'the night we said it', -3, 14)}
      <Match x={262} y={486} length={200} text="12 / 06 / 2026" />
      <Match x={262} y={522} length={200} text="183 days later" />
      <Locket left={ph.her} right={ph.heads} x={24} y={586} width={236} />
      {cap(34, 744, 'I want to wear your initial on a chain', -1, 12)}
      <Matchbox photo={ph.bwKiss} tip="green" x={300} y={596} width={226} open={0.42} />
      <Clipboard x={30} y={772} width={150} height={168}>
        <PhotoBoothStrip photos={[ph.heads, ph.hero, ph.bwKiss, ph.heart]} w={46} x={12} y={16} rotate={-9} frames={3} />
        <PhotoBoothStrip photos={[ph.bw, ph.her, ph.heads, ph.hero]} w={46} x={66} y={22} rotate={8} frames={3} />
      </Clipboard>
      <MusicPlayer cover={ph.hero} title="our song" artist="Mimus & Pranav" x={196} y={772} width={124} />
      <Cassette title="mimus mix" x={336} y={782} width={276} />
    </PageFrame>
  );
}

/** the pin's spread-8 left page ("PHOTO DUMP") rebuilt from KIT-B objects */
function S08LeftStudy() {
  return (
    <PageFrame side="left" style={{ background: 'linear-gradient(160deg, #dcdcdc, #c9c9c9)' }}>
      <ChromeText x={60} y={60} text="PHOTO" size={120} width={520} />
      <CdDisc photos={cdPhotos} x={60} y={240} width={520} />
      <ChromeCharm x={70} y={250} size={64} shape="heart" finish="pink" />
      <ChromeCharm x={128} y={220} size={44} shape="sparkle" finish="gold" />
      <ChromeCharm x={500} y={650} size={70} shape="heart" finish="pink" />
      <ChromeCharm x={460} y={700} size={50} shape="sparkle" />
      <ChromeText x={170} y={780} text="DUMP" size={120} width={420} />
    </PageFrame>
  );
}

export default function KitBShowcase() {
  const search = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => null,
  );
  if (search === null) return null;
  const sp0 = new URLSearchParams(search);
  const q = { only: sp0.get('only'), zoom: Number(sp0.get('zoom') ?? 2), demo: sp0.get('demo') };

  // ?bake=wax|matchbook|matchbox|cap|charm&scale=4 — one object alone on a transparent page (texture baking:
  // node scripts/shot.mjs "http://localhost:3000/lab/kit-b?bake=wax&scale=4" out.png --w 520 --h 520 --transparent)
  const bake = sp0.get('bake');
  if (bake) {
    const sc = Number(sp0.get('scale') ?? 4);
    // objects are rendered AT the scaled size (so relief bitmaps are generated sharp, not upscaled)
    const obj: Record<string, [ReactNode, number, number]> = {
      wax: [<WaxSeal key="w" size={96 * sc} />, 96, 96],
      matchbook: [<Matchbook key="m" width={110 * sc} />, 110, 156],
      'matchbook-open': [<Matchbook key="mo" width={110 * sc} open />, 110, 156],
      matchbox: [<Matchbox key="mb" width={140 * sc} label="12.06.26" sub="the first one" />, 210, 95],
      cap: [<BottleCap key="c" size={64 * sc} />, 64, 64],
      charm: [<ChromeCharm key="ch" size={56 * sc} shape="heart" finish="pink" />, 56, 56],
    };
    const [node, w, h] = obj[bake] ?? obj.wax;
    return (
      <>
        <style>{'html,body{background:transparent!important}'}</style>
        <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center' }}>
          <div style={{ position: 'relative', width: w * sc, height: h * sc }}>{node}</div>
        </div>
      </>
    );
  }

  if (q.demo === 's08') {
    return (
      <div style={{ position: 'fixed', inset: 0, overflow: 'auto', background: 'linear-gradient(#474d6f, #394065)', display: 'grid', placeItems: 'center' }}>
        <S08LeftStudy />
      </div>
    );
  }

  if (q.demo === 's01') {
    const scale = Number(sp0.get('scale') ?? 1);
    // ?tilt=-35 renders the page mid-turn inside a 3D context (like the book) to check masks/clips/bitmaps
    const tilt = Number(sp0.get('tilt') ?? 0);
    return (
      <div style={{ position: 'fixed', inset: 0, overflow: 'auto', background: 'linear-gradient(#474d6f, #394065)', display: 'grid', placeItems: 'center', perspective: tilt ? 1600 : undefined }}>
        <div style={{ width: 640 * scale, height: 960 * scale, transformStyle: 'preserve-3d', transform: tilt ? `rotateY(${tilt}deg)` : undefined, transformOrigin: '0 50%', willChange: tilt ? 'transform' : undefined }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: 640 }}>
            <S01RightStudy />
          </div>
        </div>
      </div>
    );
  }

  const list = q.only ? ENTRIES.filter((e) => e.name.toLowerCase().includes(q.only!.toLowerCase())) : ENTRIES;
  const z = q.only ? q.zoom : 1;

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'auto', background: '#e9e3d9', color: '#1d1a1a' }}>
      <div style={{ maxWidth: q.only ? 'none' : 1440, margin: '0 auto', padding: '40px 24px 80px' }}>
        {!q.only && (
          <header style={{ marginBottom: 28 }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 44, fontWeight: 600, margin: 0 }}>KIT-B · vintage objects</h1>
            <p style={{ fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: 1.6, maxWidth: 900, opacity: 0.8 }}>
              <code>import {'{ CrtTv, Vinyl, … }'} from &apos;@/kit&apos;</code> — sizes in page design px (pages are 640×960) via <code>width</code> /{' '}
              <code>size</code> / <code>length</code> (or <code>w</code>, same as KIT-A); place with <code>x</code>, <code>y</code>, <code>rotate</code>, <code>z</code> (omit x/y to
              sit in flow). Photos: a <code>PhotoMeta</code> from <code>@/content/photos</code> (focus + faces used), a static import, or{' '}
              <code>{'{ src, focus, zoom, face }'}</code>. Every object casts its own shadow; no CSS filters. Animated bits move only with <code>live</code> /{' '}
              <code>spin</code> (pass the page&apos;s <code>active</code>). Each stage below is drawn at 1:1 design px. Full-page studies:{' '}
              <a href="/lab/kit-b?demo=s01">?demo=s01</a> (spread-1 right page) · <a href="/lab/kit-b?demo=s08">?demo=s08</a> (PHOTO DUMP) ·{' '}
              <a href="/lab/kit-b?demo=s01&tilt=-38&scale=0.8">mid-turn 3D check</a>.
            </p>
          </header>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: q.only ? '1fr' : 'repeat(auto-fill, minmax(660px, 1fr))', gap: 24 }}>
          {list.map((e) => (
            <section key={e.name} style={{ background: '#f7f3ec', borderRadius: 14, padding: 10, boxShadow: '0 1px 3px rgba(0,0,0,.08)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '4px 6px 10px' }}>
                <h2 style={{ fontFamily: 'var(--font-ui)', fontSize: 18, fontWeight: 700, margin: 0 }}>{e.name}</h2>
                <span style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, opacity: 0.7 }}>{e.blurb}</span>
              </div>
              <div style={{ width: e.w * z, height: e.h * z, overflow: 'hidden', borderRadius: 8 }}>
                <div
                  style={{
                    position: 'relative',
                    width: e.w,
                    height: e.h,
                    transform: z !== 1 ? `scale(${z})` : undefined,
                    transformOrigin: '0 0',
                    background: '#f4efea',
                  }}
                >
                  {e.demo}
                </div>
              </div>
              {!q.only && (
                <pre style={{ margin: '10px 4px 2px', padding: 10, borderRadius: 8, background: '#2a2622', color: '#f3e9d8', fontSize: 11.5, lineHeight: 1.5, overflowX: 'auto' }}>
                  {e.code}
                </pre>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
