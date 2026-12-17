'use client';

/**
 * KIT-A showcase. Every board is a 640×960 page — exactly what a spread page is — so the JSX below is also the
 * usage reference: copy a line into your page and move it. Read the `docs` next to each board for props.
 */
import { useEffect, useState, type ReactNode } from 'react';

import { photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import {
  Bow,
  Doodle,
  DriedRose,
  FabricSwatch,
  FilmStrip,
  Handwriting,
  InstantPrint,
  LabelTape,
  NewsColumns,
  NewspaperClipping,
  NewspaperPage,
  NoteCard,
  Paper,
  PaperHeart,
  Photo,
  PhotoBoothStrip,
  Polaroid,
  Postmark,
  PressedFlower,
  Receipt,
  Stamp,
  Sticker,
  StickyNote,
  Tape,
  Ticket,
  VarsityLetter,
  type DoodleKind,
  type Grade,
  type PaperKind,
} from '@/kit';

const W = 640;
const H = 960;

const ph = (i: number): PhotoMeta => photos[((i % photos.length) + photos.length) % photos.length];

/** pencil annotation on a board */
function Note({ x, y, children, w }: { x: number; y: number; children: ReactNode; w?: number }) {
  return (
    <div
      className="font-type"
      style={{ position: 'absolute', left: x, top: y, width: w, fontSize: 11, lineHeight: 1.3, color: 'rgba(60,52,46,.75)', zIndex: 50 }}
    >
      {children}
    </div>
  );
}

function Board({ children, kind = 'cream' }: { children: ReactNode; kind?: PaperKind }) {
  return (
    <div style={{ position: 'relative', width: W, height: H, borderRadius: 20, overflow: 'hidden', background: '#f4efea' }}>
      <Paper kind={kind} elevation={false} seed="board" />
      {children}
    </div>
  );
}

interface BoardDef {
  title: string;
  docs: string[];
  render: () => ReactNode;
}

const BOARDS: BoardDef[] = [
  /* 1 ─ the pin's letter page, rebuilt from the kit: shows how pieces layer */
  {
    title: 'Composition — the letter page (pin spread 01, left)',
    docs: [
      '<Paper w={640} h={960} kind="cream" elevation={false} />                      // page background',
      '<Paper x={300} y={330} w={340} h={630} kind="wine" torn={{ top: 30, left: 12 }} />   // crumpled red',
      '<Paper x={330} y={70} w={150} h={470} kind="lined" tone="aged" torn={["left","right"]} marginX={-40} rotate={1.5} />',
      '<Paper x={0} y={0} w={392} h={960} kind="rough" torn={{ right: 18 }} elevation={2} />  // the letter sheet',
      '<Handwriting x={40} y={200} w={318} size={19} lineHeight={1.75}>{body}</Handwriting>  (font="script" for the greeting)',
      '<PressedFlower x={360} y={30} w={230} rotate={-12} /> · <DriedRose x={418} y={250} w={104} rotate={6} />',
    ],
    render: () => (
      <Board>
        <Paper x={0} y={810} w={360} h={150} kind="grid" torn="top" seed="grid" cell={30} z={1} />
        <Paper x={300} y={330} w={340} h={630} kind="wine" torn={{ top: 30, left: 12 }} seed="wine" z={2} />
        <Paper x={330} y={70} w={150} h={470} kind="lined" tone="aged" torn={['left', 'right']} seed="lined" marginX={-40} lineGap={24} rotate={1.5} z={3} />
        <Paper x={0} y={0} w={392} h={960} kind="rough" torn={{ right: 18 }} seed="letter" elevation={2} z={4}>
          <Handwriting x={40} y={64} size={20} ink="black" seed="d">
            {story.letter.date}
          </Handwriting>
          <Handwriting x={34} y={104} font="script" size={64} ink="black" seed="g">
            {story.letter.greeting}
          </Handwriting>
          <Handwriting x={40} y={200} w={318} size={19} lineHeight={1.75} ink="black" seed="b">
            {story.letter.body.slice(0, 2).join(' ')}
          </Handwriting>
          <Handwriting x={40} y={800} size={20} seed="s">
            {story.letter.signoff}
          </Handwriting>
          <Handwriting x={60} y={836} font="script" size={56} seed="n">
            {story.letter.name}
          </Handwriting>
        </Paper>
        <PressedFlower x={360} y={30} w={230} rotate={-12} z={6} />
        <DriedRose x={418} y={250} w={104} rotate={6} z={6} />
      </Board>
    ),
  },

  /* 1b ─ the pin's "A Alice Harrison" page, rebuilt: layered torn stock, newsprint strips, varsity letter */
  {
    title: 'Composition — layered torn stock (pin spread 02, left)',
    docs: [
      'Layer torn papers of 2–3 shades (navy → blue → sky), each with its own seed: the white cores stack up like the pin.',
      'Newsprint strips: <Paper kind="newsprint" torn={["top","bottom"]} depth={14}> with <NewsColumns> inside.',
      'A torn-circle photo: <Paper shape="circle" kind="cool"><Photo x={8} y={8} … radius={…} /></Paper>',
      'Names circled with <Doodle kind="circle">, notes with <Doodle kind="curly-arrow">, <Bow> overlapping the photo corner.',
    ],
    render: () => (
      <Board kind="cool">
        <Paper x={-20} y={-10} w={250} h={520} kind="sky" torn={{ right: 30, bottom: 20 }} seed="l1" z={1} />
        <Paper x={-20} y={-10} w={190} h={430} kind="blue" torn={{ right: 26, bottom: 18 }} seed="l2" z={2} />
        <Paper x={-20} y={-10} w={120} h={330} kind="navy" torn={{ right: 22, bottom: 16 }} seed="l3" z={3} />
        <Paper x={470} y={560} w={190} h={420} kind="navy" torn={{ left: 26, top: 20 }} seed="l4" z={1} />
        <Paper x={150} y={30} w={500} h={110} kind="newsprint" torn={['top', 'bottom', 'left']} depth={14} seed="n1" rotate={-1.5} z={4}>
          <NewsColumns x={18} y={14} w={470} h={84} columns={3} size={9} seed="nn1" />
        </Paper>
        <Paper x={-10} y={850} w={520} h={120} kind="newsprint" torn={['top', 'right']} depth={14} seed="n2" rotate={1} z={4}>
          <NewsColumns x={22} y={22} w={470} h={90} columns={3} size={9} seed="nn2" />
        </Paper>
        <Paper x={90} y={130} w={470} h={740} kind="cool" torn="all" depth={12} seed="w1" z={5}>
          <Photo src={ph(10)} x={120} y={150} w={250} h={400} grade="vintage" />
        </Paper>
        <VarsityLetter letter="M" x={60} y={150} size={150} color="navy" rotate={-4} z={8} />
        <Handwriting x={232} y={196} font="hand" size={40} ink="navy" z={8}>
          Mimus
        </Handwriting>
        <Doodle kind="circle" x={212} y={178} w={190} h={92} ink="navy" stroke={2.4} z={8} seed={3} />
        <Handwriting x={430} y={300} w={150} size={18} ink="navy" lineHeight={1.5} z={8} seed="h1">
          {story.us.her.notes.slice(0, 2).join('\n')}
        </Handwriting>
        <Doodle kind="curly-arrow" x={386} y={318} w={70} h={56} ink="navy" flip="x" z={8} seed={5} />
        <Handwriting x={110} y={410} w={110} size={17} ink="navy" lineHeight={1.5} z={8} seed="h2">
          {story.us.her.notes.slice(2).join('\n')}
        </Handwriting>
        <Paper x={360} y={560} w={190} h={210} shape="ellipse" kind="cool" seed="c1" z={9}>
          <Photo src={ph(11)} x={9} y={9} w={172} h={192} radius={96} />
        </Paper>
        <Bow x={300} y={680} w={120} color="navy" rotate={-6} z={10} />
        <Photo src={ph(12)} x={110} y={620} w={110} h={86} elevation={1} rotate={-5} z={9} zoom={1.6} />
        <Photo src={ph(13)} x={190} y={640} w={96} h={86} elevation={1} rotate={4} z={9} />
        <Tape x={150} y={604} w={80} h={22} rotate={-3} seed="tp" z={11} />
        <Handwriting x={120} y={770} font="hand" size={34} ink="navy" z={8} seed="g">
          {story.us.her.label}
        </Handwriting>
      </Board>
    ),
  },

  /* 2 ─ Paper: tears, shapes, kinds */
  {
    title: 'Paper — torn edges, shapes, ruled & grid',
    docs: [
      'torn: true | "all" | "right" | ["top","left"] | { top: 24 }   (number = depth of that tear)',
      'edge: "rip" (default) | "deckle" | "zigzag" | "pinked" | "cut"',
      'shape: "rect" | "circle" | "ellipse" | "heart" | "blob" — always torn all round',
      'rim (white core width, default 4.4) · depth (wander, 10) · rough (jaggies, 1.1) · seed (vary every piece!)',
      'kind="lined" → lineGap, marginX, firstLine · kind="grid" → cell · color="#hex" → any dyed paper',
      'children are clipped to the face: put Handwriting / Photo inside and position in piece px',
    ],
    render: () => (
      <Board>
        <Paper x={36} y={40} w={250} h={160} kind="navy" torn="all" seed="a1" rotate={-3}>
          <Handwriting x={24} y={52} font="marker" size={40} ink="white">
            {'torn="all"'}
          </Handwriting>
        </Paper>
        <Paper x={330} y={30} w={270} h={170} kind="kraft" torn={['top', 'bottom']} seed="a2" rotate={2}>
          <Note x={20} y={70}>torn=[&quot;top&quot;,&quot;bottom&quot;]</Note>
        </Paper>
        <Paper x={40} y={240} w={180} h={180} shape="circle" kind="cool" seed="a3" z={2}>
          <Photo src={ph(2)} x={10} y={10} w={160} h={160} radius={80} />
        </Paper>
        <Note x={44} y={428}>shape=&quot;circle&quot; + Photo</Note>
        <Paper x={250} y={236} w={170} h={150} shape="heart" kind="wine" seed="a4" />
        <Note x={270} y={392}>shape=&quot;heart&quot; kind=&quot;wine&quot;</Note>
        <Paper x={440} y={230} w={170} h={210} kind="lined-holes" torn="right" seed="a5" lineGap={22} marginX={78} rotate={3} />
        <Note x={452} y={446}>kind=&quot;lined-holes&quot;</Note>
        <Paper x={36} y={480} w={260} h={190} kind="grid" torn={{ right: 14, bottom: 10 }} seed="a6" cell={22} rotate={-2}>
          <Note x={20} y={20}>kind=&quot;grid&quot; cell=22</Note>
        </Paper>
        <Paper x={320} y={490} w={280} h={120} kind="newsprint" edge="deckle" torn="all" seed="a7">
          <Note x={20} y={48}>edge=&quot;deckle&quot; (handmade)</Note>
        </Paper>
        <Paper x={330} y={640} w={130} h={280} kind="cool" edge="zigzag" torn={['top', 'bottom']} rim={0} seed="a8" rotate={4}>
          <Note x={16} y={120}>edge=&quot;zigzag&quot;</Note>
        </Paper>
        <Paper x={36} y={700} w={260} h={220} color="#3c5794" torn={{ top: 18, right: 22 }} seed="a9" rotate={-1}>
          <Note x={20} y={150} w={200}>
            <span style={{ color: '#fff' }}>color=&quot;#3c5794&quot; (any dyed stock)</span>
          </Note>
        </Paper>
        <Paper x={490} y={700} w={120} h={220} kind="blush" torn="left" depth={16} seed="a10" />
      </Board>
    ),
  },

  /* 3 ─ coloured & crumpled stock swatches */
  {
    title: 'Paper kinds — every material',
    docs: [
      'papers: cream · rough · cool/white · kraft · newsprint · cardboard',
      'crumpled (light baked in): wine · crumpled-white · crumpled-black · crumpled-kraft',
      'dyed stock: black · navy · blue · sky · bottle · cherry · rosewood · blush · red · mustard · sage · pink',
      'printed: grid · lined · lined-holes   textiles: gingham-red · gingham-navy · denim · bandhani · linen · felt-*',
    ],
    render: () => {
      const kinds: PaperKind[] = [
        'cream', 'rough', 'cool', 'kraft', 'newsprint', 'cardboard',
        'wine', 'crumpled-white', 'crumpled-black', 'crumpled-kraft', 'black', 'navy',
        'blue', 'sky', 'bottle', 'cherry', 'rosewood', 'blush',
        'red', 'mustard', 'sage', 'pink', 'grid', 'lined',
        'gingham-red', 'gingham-navy', 'denim', 'bandhani', 'linen', 'felt-navy',
      ];
      return (
        <Board>
          {kinds.map((k, i) => {
            const cx = 26 + (i % 5) * 120;
            const cy = 26 + Math.floor(i / 5) * 152;
            return (
              <div key={k}>
                <Paper x={cx} y={cy} w={108} h={118} kind={k} torn="all" depth={6} seed={`k${i}`} rotate={(i % 3) - 1} />
                <Note x={cx + 2} y={cy + 124}>{k}</Note>
              </div>
            );
          })}
        </Board>
      );
    },
  },

  /* 4 ─ tape */
  {
    title: 'Tape — masking, washi, clear',
    docs: [
      '<Tape x y w={120} h={30} rotate seed />          masking (default): translucent, crepe texture, hand-torn ends',
      'kind: masking · washi · clear · kraft · black · red     ends: torn · cut · zigzag',
      'washi pattern: grid · stripes · dots · gingham · hearts · text (with text="…") + color / patternColor',
      'Polaroid / InstantPrint / NoteCard / PhotoBoothStrip take tape="top" | "corners" | "side" | "bottom"',
    ],
    render: () => (
      <Board>
        <Photo src={ph(5)} x={60} y={60} w={240} h={300} elevation={1} rotate={-2} />
        <Tape x={110} y={44} w={130} h={32} rotate={-5} seed="t1" />
        <Tape x={240} y={330} w={110} h={30} rotate={-38} seed="t2" />
        <Note x={340} y={70} w={260}>masking over a photo: the photo shows through</Note>
        {(['grid', 'stripes', 'dots', 'gingham', 'hearts'] as const).map((p, i) => (
          <div key={p}>
            <Tape x={340} y={120 + i * 52} w={170} h={30} kind="washi" pattern={p} color={['#c9d3e6', '#ecd9d4', '#dfe6d6', '#efe3cf', '#f0d6d6'][i]} patternColor={['#2b3a66', '#8b1a1f', '#35513f', '#8b1a1f', '#9c1d24'][i]} rotate={(i % 2 ? 2 : -2)} seed={`w${i}`} />
            <Note x={520} y={128 + i * 52}>{p}</Note>
          </div>
        ))}
        <Tape x={60} y={430} w={200} h={36} kind="clear" seed="c1" rotate={3} />
        <Note x={70} y={474}>clear</Note>
        <Tape x={330} y={420} w={220} h={30} kind="washi" pattern="text" text="mimus & pranav · 12.06.26 ·" color="#efe6d4" patternColor="#551116" seed="tx" />
        <Tape x={60} y={540} w={150} h={30} kind="kraft" seed="k1" rotate={-4} />
        <Note x={70} y={578}>kraft</Note>
        <Tape x={250} y={540} w={150} h={26} kind="black" seed="b1" rotate={2} />
        <Note x={260} y={574}>black</Note>
        <Tape x={440} y={540} w={150} h={26} kind="red" seed="r1" rotate={-3} ends="zigzag" />
        <Note x={450} y={574}>red · ends=&quot;zigzag&quot;</Note>
        <NoteCard x={80} y={650} w={300} h={190} rotate={-3} tape="corners" seed="nc">
          <Handwriting x={4} y={30} size={20} ink="navy">tape=&quot;corners&quot;</Handwriting>
        </NoteCard>
        <Polaroid src={ph(6)} x={420} y={640} w={170} rotate={5} tape="top" caption="tape=&quot;top&quot;" seed="pt" />
      </Board>
    ),
  },

  /* 5 ─ photos & instant prints */
  {
    title: 'Photos — grades, Polaroid, InstantPrint',
    docs: [
      '<Photo src={photosFor("june")[0]} x y w h grade="vintage" elevation={1} />   cover-cropped, quality 90',
      'grade: vintage (default) · bw · sepia · faded · halftone · warm · none   focus="50% 30%" · zoom={2} (face crops)',
      '<Polaroid src x y w={220} caption="12·06·26" captionFont="marker" ink="black" tape="top" aged />',
      '<InstantPrint src w={170} format="mini" | "square" | "wide" caption … />  (wide = for 4:3 landscape photos)',
    ],
    render: () => {
      const grades: Grade[] = ['vintage', 'bw', 'sepia', 'faded', 'halftone', 'warm', 'none'];
      return (
        <Board>
          {grades.map((g, i) => (
            <div key={g}>
              <Photo src={ph(0)} x={24 + (i % 4) * 150} y={24 + Math.floor(i / 4) * 190} w={136} h={160} grade={g} elevation={1} seed={i} />
              <Note x={26 + (i % 4) * 150} y={188 + Math.floor(i / 4) * 190}>{g}</Note>
            </div>
          ))}
          <Photo src={ph(0)} x={474} y={214} w={136} h={160} zoom={2.2} grade="vintage" elevation={1} />
          <Note x={476} y={378}>zoom=2.2 (crop)</Note>
          <Polaroid src={ph(1)} x={30} y={420} w={230} rotate={-4} caption="where it began" seed="p1" />
          <Polaroid src={ph(7)} x={60} y={700} w={190} rotate={3} caption="aged" aged captionFont="hand" seed="p2" />
          <InstantPrint src={ph(3)} x={290} y={430} w={150} rotate={4} caption="mini" seed="i1" />
          <InstantPrint src={ph(4)} x={460} y={420} w={150} format="square" rotate={-3} caption="square" seed="i2" />
          <InstantPrint src={ph(8)} x={290} y={700} w={320} format="wide" rotate={-1.5} caption="wide — five days" captionFont="hand" seed="i3" />
        </Board>
      );
    },
  },

  /* 6 ─ strips */
  {
    title: 'Strips — FilmStrip, PhotoBoothStrip',
    docs: [
      '<FilmStrip photos={[a,b,c]} x y frameW={140} frames={4} rotate={-30} grade="bw" />   true see-through sprockets',
      'direction="vertical" · base="black" (amber edge print) | "amber" · start={12} (frame numbers) · crops=[{focus,zoom}]',
      '<PhotoBoothStrip photos={[a,b,c,d]} x y w={120} stamp="12 JUN 2026" tape="top" grade="bw" />',
    ],
    render: () => (
      <Board>
        <FilmStrip photos={[ph(9), ph(10), ph(11), ph(12)]} x={-90} y={130} frameW={150} frames={5} rotate={-28} grade="bw" seed="f1" z={2} />
        <FilmStrip photos={[ph(13), ph(14), ph(15), ph(16)]} x={-60} y={430} frameW={150} frames={5} rotate={-28} seed="f2" z={1} />
        <FilmStrip photos={[ph(17), ph(18), ph(19)]} x={500} y={-20} frameW={110} frames={6} direction="vertical" grade="bw" seed="f3" z={3} />
        <PhotoBoothStrip photos={[ph(20), ph(21), ph(22), ph(23)]} x={60} y={600} w={120} rotate={-6} stamp="12 JUN 2026" tape="top" seed="b1" z={4} />
        <PhotoBoothStrip photos={[ph(1)]} crops={[{ focus: '50% 30%' }, { zoom: 1.4 }, { zoom: 1.2, focus: '30% 40%' }, { zoom: 1.6 }]} x={220} y={620} w={110} rotate={5} grade="sepia" seed="b2" z={4} />
        <FilmStrip photos={[ph(2), ph(3)]} x={360} y={720} frameW={120} frames={3} base="amber" rotate={8} seed="f4" z={4} />
        <Note x={364} y={690}>base=&quot;amber&quot;</Note>
      </Board>
    ),
  },

  /* 7 ─ notes, receipts, tickets, labels */
  {
    title: 'Notes — NoteCard, StickyNote, Receipt, Ticket, LabelTape',
    docs: [
      '<NoteCard x y w={300} h={190} variant="lined" | "plain" | "grid" | "kraft" | "cream" tape="top">…</NoteCard>',
      '<StickyNote x y w={170} color="cream" | "yellow" | "pink" | "blue" | "green" | "red" | "kraft" curl={0.5}>…</StickyNote>',
      '<Receipt x y w={230} title subtitle lines={[["item","₹"], "---", "text"]} total={["TOTAL","₹860"]} footer />',
      '<Ticket x y w={300} h={120} kind="red" title="GARBA NIGHT" lines={[…]} number="№ 000183" stubSide="right" tornOff />',
      '<LabelTape x y text="the day we said it — 12/06/2026" color="black" | "red" | "wine" | "navy" size={28} />',
    ],
    render: () => (
      <Board>
        <NoteCard x={30} y={40} w={300} h={190} rotate={-2} seed="n1">
          <Handwriting x={2} y={-4} font="marker" size={30} ink="navy">our love story</Handwriting>
          <Handwriting x={2} y={46} w={250} size={15} lineHeight={1.6} ink="navy">{story.chapters[0].note}</Handwriting>
        </NoteCard>
        <NoteCard x={350} y={50} w={250} h={160} variant="kraft" rotate={3} tape="top" seed="n2">
          <Handwriting x={4} y={30} font="marker" size={34}>kraft card</Handwriting>
        </NoteCard>
        <StickyNote x={30} y={270} w={150} color="cream" rotate={-4} seed="s1">
          <Handwriting x={0} y={30} font="marker" size={32} ink="red">miss you</Handwriting>
        </StickyNote>
        <StickyNote x={190} y={280} w={130} color="pink" rotate={5} curl={0.8} seed="s2" />
        <Receipt
          x={360}
          y={240}
          w={230}
          rotate={2}
          title="THE LATE BAR"
          subtitle="table 6 · 2 guests"
          lines={[['2 x old monk + coke', '640'], ['1 x masala fries', '220'], ['1 x one more?', '0'], '---']}
          total={['TOTAL', '₹ 860']}
          footer="darubazi, as always ♡"
          seed="r1"
        />
        <Ticket x={30} y={470} w={300} h={118} kind="red" title="GARBA NIGHT" lines={['NAVRATRI · OCT 2026', 'ADMIT TWO']} number="№ 000183" rotate={-4} seed="tk1" />
        <Ticket x={40} y={620} w={270} h={100} kind="cream" title="MUMBAI → ?" lines={['BOARDING · SEAT 12A']} number="№ 001206" stubSide="left" rotate={3} seed="tk2" />
        <Ticket x={60} y={750} w={220} h={90} kind="kraft" title="ADMIT ONE" tornOff seed="tk3" rotate={-2} />
        <LabelTape x={330} y={720} text="the day we said it — 12/06/2026" seed="l1" rotate={-2} />
        <LabelTape x={360} y={780} text="mimus mix" color="red" seed="l2" rotate={3} />
        <LabelTape x={360} y={840} text="183 days" color="navy" seed="l3" size={34} />
      </Board>
    ),
  },

  /* 8 ─ newspaper */
  {
    title: 'Newspaper — NewspaperPage, NewsColumns, NewspaperClipping',
    docs: [
      '<NewspaperPage masthead="The Daily Us" edition city volume date price>{children at y ≥ 188}</NewspaperPage>',
      '<NewsColumns x y w h text={paragraphs} columns={3} size={9.5} dropCap />   (no text = period filler)',
      '<NewspaperClipping x y w h headline kicker byline photo={p} caption torn="all" headlineFont="blackletter" />',
      'Photos in print: <Photo grade="halftone" />',
    ],
    render: () => (
      <Board>
        <NewspaperPage masthead="The Daily Us" edition="Special Edition" city="Mumbai" seed="np">
          <div className="font-news" style={{ position: 'absolute', left: 26, right: 26, top: 196, fontSize: 40, fontWeight: 700, lineHeight: 1, textAlign: 'center', color: '#1d1a1a' }}>
            Girlfriend Appreciation Post
          </div>
          <Photo src={ph(4)} x={26} y={258} w={300} h={230} grade="halftone" />
          <NewsColumns x={340} y={258} w={274} h={230} columns={2} size={9} dropCap seed="c1" />
          <NewsColumns x={26} y={500} w={588} h={150} columns={4} size={9} seed="c2" />
          <NewspaperClipping x={60} y={680} w={250} h={240} headline="LOVE" headlineSize={60} rotate={-4} seed="nc1" z={3} />
          <NewspaperClipping x={340} y={690} w={250} h={230} kicker="society" headline="Six Months, and Counting" headlineSize={24} photo={ph(6)} caption="the couple, December" rotate={3} seed="nc2" z={3} />
        </NewspaperPage>
      </Board>
    ),
  },

  /* 9 ─ marks */
  {
    title: 'Marks — Handwriting, Doodle, Sticker, PaperHeart',
    docs: [
      '<Handwriting x y w? size={24} font="hand" | "script" | "marker" | "type" ink="black" | "navy" | "red" … drift={0.7}>text\\nnext line</Handwriting>',
      '<Doodle kind="circle" | "underline" | "arrow" | "curly-arrow" | "heart" | "heart-fill" | "star" | "scribble-star" | "sparkle" | "x" | "squiggle" | "loops" | "check" | "hearts" | "scribble" | "double-underline" x y w h ink stroke />',
      '<Sticker shape="heart" | "star" | "circle" | "rounded" | "cloud" | "flower" | "burst" | "text" color text src border />',
      '<PaperHeart x y w={90} kind="cherry" fold torn />',
    ],
    render: () => {
      const kinds: DoodleKind[] = ['circle', 'underline', 'double-underline', 'arrow', 'curly-arrow', 'heart', 'heart-fill', 'hearts', 'star', 'scribble-star', 'sparkle', 'x', 'squiggle', 'loops', 'check', 'scribble'];
      return (
        <Board>
          <Handwriting x={30} y={24} font="script" size={60}>My dear Mimus,</Handwriting>
          <Handwriting x={30} y={104} size={22} ink="navy">handwriting in navy ink</Handwriting>
          <Handwriting x={30} y={146} font="marker" size={34} ink="red">marker, red</Handwriting>
          <Handwriting x={300} y={150} font="type" size={16} ink="black">typewriter · font=&quot;type&quot;</Handwriting>
          <Handwriting x={340} y={40} w={260} size={16} ink="pencil" lineHeight={1.7}>{'pencil ink,\nexplicit lines\ndrift a little each'}</Handwriting>
          {kinds.map((k, i) => (
            <div key={k}>
              <Doodle kind={k} x={30 + (i % 6) * 100} y={210 + Math.floor(i / 6) * 120} w={k.includes('underline') || k === 'squiggle' || k === 'loops' ? 90 : 72} h={k.includes('underline') ? 30 : 72} ink={i % 3 === 0 ? 'red' : i % 3 === 1 ? 'navy' : 'black'} seed={i} />
              <Note x={30 + (i % 6) * 100} y={290 + Math.floor(i / 6) * 120}>{k}</Note>
            </div>
          ))}
          <Sticker shape="heart" x={30} y={580} w={80} h={72} rotate={-10} />
          <Sticker shape="star" x={130} y={575} w={80} h={80} color="#c9a45c" rotate={8} />
          <Sticker shape="circle" src={ph(9)} x={230} y={570} w={100} h={100} />
          <Sticker shape="burst" x={350} y={575} w={90} h={90} color="#1f2a54" text="6 mo" font="varsity" textSize={22} rotate={-6} />
          <Sticker shape="cloud" x={460} y={580} w={120} h={80} color="#e8cfc8" text="xoxo" textColor="#8b1a1f" font="marker" textSize={30} />
          <Sticker shape="text" text="my love" font="marker" x={30} y={700} w={200} h={70} color="#8b1a1f" rotate={-4} />
          <Sticker shape="flower" x={250} y={700} w={80} h={80} color="#f2e08e" />
          <Sticker shape="rounded" x={350} y={700} w={120} h={60} color="#1d1a1a" text="183 days" font="type" textSize={16} rotate={3} />
          <PaperHeart x={40} y={810} w={90} rotate={-12} seed="h1" />
          <PaperHeart x={150} y={820} w={80} kind="wine" torn fold={false} seed="h2" rotate={9} />
          <PaperHeart x={250} y={815} w={84} kind="kraft" seed="h3" rotate={-4} />
          <PaperHeart x={350} y={820} w={76} kind="newsprint" torn seed="h4" rotate={14} />
          <PaperHeart x={450} y={812} w={100} kind="red" seed="h5" rotate={-6} />
        </Board>
      );
    },
  },

  /* 10 ─ post, flora, textiles */
  {
    title: 'Post, flora & textiles — Stamp, Postmark, PressedFlower, DriedRose, Bow, VarsityLetter, FabricSwatch',
    docs: [
      '<Stamp x y w={96} h={116} src={p} value="₹12" label="INDIA" theme="red" | "wine" | "blue" | "green" | "cream" | "gold" />',
      '<Postmark x y size={110} city="MUMBAI" date="12 JUN 2026" waves={5} ink="black" />',
      '<PressedFlower x y w={180} rotate /> · <DriedRose x y w={120} />  (lift={0..2}, tint="#hex")',
      '<Bow x y w={120} color="navy" | "bottle" | "wine" | "cherry" | "cream" | "black" material="satin" | "velvet" flip />',
      '<VarsityLetter letter="M" x y size={150} color="navy" | "bottle" | "wine" | "cream" backing="cream" />',
      '<FabricSwatch x y w h kind="gingham-red" | "gingham-navy" | "denim" | "bandhani" | "linen" | "felt-*" | "mirror" edges="pinked" | "frayed" | "cut" />',
    ],
    render: () => (
      <Board>
        <FabricSwatch x={330} y={690} w={290} h={250} kind="gingham-red" rotate={-3} seed="fs1" />
        <FabricSwatch x={20} y={780} w={200} h={160} kind="denim" edges="frayed" rotate={4} seed="fs2" />
        <FabricSwatch x={200} y={640} w={170} h={130} kind="bandhani" rotate={-6} seed="fs3" />
        <FabricSwatch x={470} y={520} w={150} h={150} kind="mirror" edges="frayed" rotate={5} seed="fs4" />
        <Stamp x={30} y={30} src={ph(0)} value="₹12" label="INDIA · 2026" seed="st1" rotate={-4} />
        <Stamp x={140} y={40} src={ph(3)} theme="blue" value="5" label="LOVE" seed="st2" rotate={5} grade="sepia" />
        <Postmark x={110} y={110} size={100} city="MUMBAI · FANASWADI" date="12 JUN 2026" rotate={-10} seed="pm" />
        <PressedFlower x={380} y={20} w={220} rotate={-10} />
        <DriedRose x={262} y={150} w={96} rotate={-14} />
        <Bow x={30} y={250} w={130} color="navy" rotate={-8} />
        <Bow x={30} y={400} w={120} color="bottle" material="velvet" rotate={6} />
        <Bow x={170} y={480} w={100} color="wine" rotate={-4} />
        <VarsityLetter letter="M" x={380} y={260} size={150} color="navy" rotate={-6} />
        <VarsityLetter letter="P" x={180} y={380} size={110} color="bottle" rotate={7} />
      </Board>
    ),
  },
];

export default function KitALab() {
  const [state, setState] = useState<{ b: number | null; scale: number; docs: boolean; tilt: boolean } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = q.get('b');
    const forced = q.get('scale');
    const docs = q.get('docs') !== '0';
    // ?tilt=1 renders the boards the way the book does (perspective, rotateY, will-change) to check 3D safety
    const tilt = q.get('tilt') === '1';
    const fit = () =>
      setState({
        b: b ? Number(b) : null,
        docs,
        tilt,
        scale: forced ? Number(forced) : b ? Math.min((window.innerHeight - 40) / H, (window.innerWidth - (docs ? 520 : 40)) / W) : 0.62,
      });
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  if (!state) return null;
  const list = state.b ? [BOARDS[state.b - 1]].filter(Boolean) : BOARDS;
  return (
    <div className="fixed inset-0 overflow-auto" style={{ background: 'linear-gradient(#474d6f, #394065)' }}>
      {!state.b && (
        <div className="px-6 pt-5 font-ui text-white">
          <div className="text-[28px] font-bold">KIT-A · the paper world</div>
          <div className="mt-1 max-w-[980px] text-[13px] text-white/75">
            import {'{ … }'} from &apos;@/kit&apos; — all props in page design px (640×960). x/y/rotate/z on everything; shadows are
            correct at any rotation; no CSS filters. ?b=N shows one board large, &amp;scale=1 at 1:1.
          </div>
        </div>
      )}
      <div className="flex flex-col gap-10 p-5">
        {list.map((B, i) => (
          <div key={i} className="flex flex-wrap items-start gap-6">
            <div style={{ width: W * state.scale, height: H * state.scale, flex: 'none', perspective: state.tilt ? 1600 : undefined }}>
              <div
                style={{
                  transform: `scale(${state.scale})${state.tilt ? ' rotateY(-28deg)' : ''}`,
                  transformOrigin: state.tilt ? '0 50%' : '0 0',
                  width: W,
                  height: H,
                  willChange: state.tilt ? 'transform' : undefined,
                  transformStyle: state.tilt ? 'preserve-3d' : undefined,
                }}
              >
                <B.render />
              </div>
            </div>
            {state.docs && (
              <div className="max-w-[460px] font-ui text-white">
                <div className="text-[17px] font-semibold">
                  {state.b ?? i + 1}. {B.title}
                </div>
                <ul className="mt-2 space-y-1.5 font-mono text-[11.5px] leading-snug text-white/80">
                  {B.docs.map((d, j) => (
                    <li key={j}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
