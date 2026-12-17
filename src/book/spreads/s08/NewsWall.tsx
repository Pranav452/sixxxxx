import type { CSSProperties, ReactNode } from 'react';

import { NewsColumns, tex } from '@/kit';

const INK = '#141210';

/** heavy condensed newspaper headline (Bodoni at 900, squeezed like a poster face) */
function Head({ x, y, w, size: max, children, squeeze = 0.8, rule = true, align = 'left' }: { x: number; y: number; w: number; size: number; children: string; squeeze?: number; rule?: boolean; align?: 'left' | 'center' }) {
  // fit the line into the column (Bodoni 900 caps ≈ 0.62 em per character)
  const size = Math.min(max, w / (children.length * 0.62 * squeeze));
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w }}>
      <div
        className="font-bodoni"
        style={{
          fontSize: size,
          fontWeight: 900,
          lineHeight: 0.98,
          letterSpacing: '-0.01em',
          color: INK,
          whiteSpace: 'nowrap',
          transform: `scaleX(${squeeze})`,
          transformOrigin: align === 'center' ? '50% 0' : '0 0',
          textAlign: align,
        }}
      >
        {children}
      </div>
      {rule && (
        <>
          <div style={{ height: 3.2, background: INK, marginTop: size * 0.1 }} />
          <div style={{ height: 1, background: INK, marginTop: 2.2, opacity: 0.85 }} />
        </>
      )}
    </div>
  );
}

/** blackletter section head, underlined */
function Gothic({ x, y, w, size, children }: { x: number; y: number; w: number; size: number; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, textAlign: 'center' }}>
      <div className="font-blackletter" style={{ fontSize: size, lineHeight: 1.05, color: INK, whiteSpace: 'nowrap' }}>
        {children}
      </div>
      <div style={{ height: 2.2, background: INK, margin: '2px auto 0', width: '86%' }} />
    </div>
  );
}

/** a pull-quote: italic, centred, between hairlines */
function Quote({ x, y, w, children, size = 10.5 }: { x: number; y: number; w: number; children: ReactNode; size?: number }) {
  return (
    <div
      className="font-news"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        padding: '6px 8px',
        fontSize: size,
        lineHeight: 1.3,
        fontStyle: 'italic',
        textAlign: 'center',
        color: INK,
        borderTop: `0.8px solid ${INK}`,
        borderBottom: `0.8px solid ${INK}`,
        background: 'rgba(255,255,255,0.35)',
      }}
    >
      {children}
    </div>
  );
}

const col = (x: number, y: number, w: number, h: number, seed: string, cols = 1): ReactNode => (
  <NewsColumns key={seed} x={x} y={y} w={w} h={h} columns={cols} size={6.9} gap={8} seed={seed} color="rgba(20,18,16,0.88)" />
);

/** the chapter notes from story.ts as pull-quotes (our words, never the pin's) */
const QUOTES = [
  '“Some days you just know will matter forever.”',
  '“Every plan was better because it had you in it.”',
  '“Turns out distance was just another way of getting closer.”',
  '“Spinning all night, and somehow my eyes always found you.”',
];

/** one 320 × 480 block of the printed newspaper; tiles 2 × 2 into a page */
function Tile({ x, y, v }: { x: number; y: number; v: number }) {
  const s = (k: string) => `nw-${v}-${k}`;
  const heads = v % 2 === 0 ? ['LOVE IS', 'LOVE, DEFINED', 'LOVE WISHES'] : ['LOVE', 'SIX MONTHS', 'LOVE IS'];
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: 320, height: 480, overflow: 'hidden' }}>
      <Head x={8} y={8} w={150} size={44}>
        {heads[0]}
      </Head>
      {col(8, 66, 150, 152, s('a'), 1)}
      {col(166, 8, 146, 64, s('b'), 2)}
      <Quote x={170} y={78} w={140}>
        {QUOTES[v % QUOTES.length]}
      </Quote>
      {col(166, 150, 146, 74, s('c'), 2)}
      <Gothic x={4} y={226} w={160} size={23}>
        Love Language
      </Gothic>
      {col(8, 262, 150, 112, s('d'), 1)}
      <Head x={166} y={232} w={146} size={30} squeeze={0.78}>
        {heads[1]}
      </Head>
      {col(166, 276, 146, 70, s('e'), 2)}
      <Quote x={170} y={352} w={140} size={9.6}>
        {QUOTES[(v + 2) % QUOTES.length]}
      </Quote>
      {col(166, 418, 146, 60, s('f'), 2)}
      <Head x={8} y={382} w={150} size={30} squeeze={0.78}>
        {heads[2]}
      </Head>
      {col(8, 426, 150, 52, s('g'), 1)}
    </div>
  );
}

/**
 * The pin's newspaper wallpaper: a printed "LOVE" broadsheet on bright newsprint — condensed headlines, thick
 * rules, blackletter section heads, italic pull-quotes, solid columns of tiny type. Full page.
 */
export default function NewsWall({ dy = 0, style }: { dy?: number; style?: CSSProperties }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        backgroundColor: '#f1eee7',
        backgroundImage: `url(${tex('newsprint')})`,
        backgroundSize: '520px 520px',
        backgroundBlendMode: 'luminosity',
        ...style,
      }}
    >
      {/* 2 × 2 tiles of print, shifted by dy (an extra row above / below keeps the page covered) */}
      {[-480, 0, 480, 960].map((ry, r) =>
        dy + ry < 960 && dy + ry + 480 > 0 ? (
          <div key={ry}>
            <Tile x={0} y={dy + ry} v={r % 2 ? 0 : 3} />
            <Tile x={320} y={dy + ry} v={r % 2 ? 1 : 2} />
          </div>
        ) : null,
      )}
      {/* faint cool print-paper wash + soft vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: 'radial-gradient(130% 110% at 45% 40%, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 50%, rgba(90,80,60,0.08) 100%)',
        }}
      />
    </div>
  );
}
