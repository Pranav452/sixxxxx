'use client';

import type { CSSProperties, ReactNode } from 'react';

import { FILL, placeStyle, type Placement } from './lib/place';
import { rng, seedOf, type Seed } from './lib/rand';
import type { EdgeStyle, TornSpec } from './lib/torn';
import { Paper } from './Paper';
import { Photo, type PhotoSource } from './Photo';

const INK = 'rgba(28, 24, 20, 0.9)';

/* filler copy: old-fashioned newsprint prose (tiny on the page, it reads as texture) */
const WORDS =
  'the of and a to in that it was for on as with his her they at by this had from or one were all we when there their an which she would been who will more no if out so said what up its about into than them can only other new some could time these two may then do first any my now such like our over man me even most made after also did many before must through back years where much your way well down should because each just those people how too little state good very make world still own see men work long get here between both life being under never day same another know while last might us great old year off come since against go came right used take three states himself few house use during without again place around however home small found thought went say part once general high upon school every does got united left number course war until always away something fact though water less public put think almost hand enough far took head yet government system better set told nothing night end why called did eyes find going look asked later knew point next program city business give group toward young days let room president side social given present several order national possible rather second face per among form often early white case john become large big need four within felt along children saw best church ever least power development light thing seemed family interest want members mind country area others done turned although open god service problem sense certain kind different thus began fine love letter garden evening morning summer rain music dance dinner walk sea promise remember quiet heart together happy laugh moment train station street window coffee letters'.split(
    ' ',
  );

/** deterministic newspaper-ish filler paragraphs */
export function newsFiller(paragraphs = 3, seed: Seed = 1, sentences = 4): string[] {
  const r = rng(seed);
  const out: string[] = [];
  for (let p = 0; p < paragraphs; p++) {
    const ss: string[] = [];
    for (let s = 0; s < sentences; s++) {
      const n = 7 + Math.floor(r() * 12);
      const ws: string[] = [];
      for (let i = 0; i < n; i++) ws.push(WORDS[Math.floor(r() * WORDS.length)]);
      if (r() < 0.3) ws.splice(2 + Math.floor(r() * (n - 3)), 0, ',');
      let t = ws.join(' ').replace(/ ,/g, ',');
      t = t[0].toUpperCase() + t.slice(1) + (r() < 0.12 ? '?' : '.');
      ss.push(t);
    }
    out.push(ss.join(' '));
  }
  return out;
}

/* ───────────────────────── NewsColumns ───────────────────────── */

export interface NewsColumnsProps extends Placement {
  w: number;
  h?: number;
  /** paragraphs (string or list). default: filler */
  text?: string | string[];
  columns?: number;
  gap?: number;
  /** body size (design px). default 9.5 */
  size?: number;
  /** thin rule between columns. default true */
  rule?: boolean;
  dropCap?: boolean;
  color?: string;
  seed?: Seed;
  style?: CSSProperties;
}

/** justified, hyphenated newspaper body copy in columns (Old Standard). */
export function NewsColumns({ w, h, text, columns = 2, gap = 12, size = 9.5, rule = true, dropCap = false, color = INK, seed = 1, ...place }: NewsColumnsProps) {
  const paras = text == null ? newsFiller(6, seed) : Array.isArray(text) ? text : text.split(/\n\s*\n/);
  return (
    <div
      lang="en"
      className="font-news"
      style={placeStyle(place, w, h, {
        columnCount: columns,
        columnGap: gap,
        columnRule: rule ? `0.6px solid rgba(28,24,20,0.35)` : undefined,
        columnFill: h ? 'auto' : 'balance',
        overflow: 'hidden',
        fontSize: size,
        lineHeight: 1.28,
        color,
        textAlign: 'justify',
        hyphens: 'auto',
      })}
    >
      {paras.map((p, i) => (
        <p key={i} style={{ margin: 0, textIndent: i === 0 ? 0 : '1.2em' }}>
          {i === 0 && dropCap ? (
            <>
              <span style={{ float: 'left', fontSize: size * 3.3, lineHeight: 0.82, padding: '2px 3px 0 0', fontWeight: 700 }}>{p[0]}</span>
              {p.slice(1)}
            </>
          ) : (
            p
          )}
        </p>
      ))}
    </div>
  );
}

/* ───────────────────────── NewspaperClipping ───────────────────────── */

export interface NewspaperClippingProps extends Placement {
  /** default 240 × 300 */
  w?: number;
  h?: number;
  headline?: string;
  /** small line above the headline */
  kicker?: string;
  byline?: string;
  headlineFont?: 'news' | 'blackletter' | 'bodoni' | 'display';
  headlineSize?: number;
  /** body paragraphs; default filler */
  text?: string | string[];
  columns?: number;
  /** body size. default 9 */
  size?: number;
  /** a halftone photo under the headline */
  photo?: PhotoSource;
  photoH?: number;
  photoFocus?: string;
  caption?: string;
  /** torn sides, default all round */
  torn?: TornSpec;
  edge?: EdgeStyle;
  /** yellowing 0–1. default .3 */
  aged?: number;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * A clipping torn out of an old newspaper: newsprint with fibres and a white core along the rips, headline,
 * justified columns, optional halftone photo.
 *
 * @example
 * <NewspaperClipping x={360} y={620} w={250} h={300} headline="LOVE" headlineSize={64} rotate={-3} seed="n1" />
 * <NewspaperClipping x={40} y={30} w={560} h={120} torn={['top','bottom']} columns={4} seed="strip" />  // a strip
 */
export function NewspaperClipping({
  w = 240,
  h = 300,
  headline,
  kicker,
  byline,
  headlineFont = 'news',
  headlineSize,
  text,
  columns = 2,
  size = 9,
  photo,
  photoH,
  photoFocus,
  caption,
  torn = 'all',
  edge,
  aged = 0.3,
  elevation = 1,
  seed = 1,
  children,
  ...place
}: NewspaperClippingProps) {
  const S = seedOf(seed);
  const pad = Math.max(12, Math.min(20, w * 0.06));
  const hs = headlineSize ?? Math.min(w * 0.12, 44);
  const hf = headlineFont === 'blackletter' ? 'font-blackletter' : headlineFont === 'bodoni' ? 'font-bodoni' : headlineFont === 'display' ? 'font-display' : 'font-news';
  const ph = photo ? (photoH ?? (h - pad * 2) * 0.42) : 0;
  return (
    <Paper {...place} w={w} h={h} kind="newsprint" torn={torn} edge={edge} seed={S} elevation={elevation} depth={8}>
      <div style={{ ...FILL, padding: pad, display: 'flex', flexDirection: 'column', gap: 6, color: INK }}>
        {kicker && (
          <div className="font-news" style={{ fontSize: size * 0.95, letterSpacing: '0.18em', textTransform: 'uppercase', textAlign: 'center', borderBottom: '0.8px solid rgba(28,24,20,.5)', paddingBottom: 3 }}>
            {kicker}
          </div>
        )}
        {headline && (
          <div className={hf} style={{ fontSize: hs, lineHeight: 0.98, fontWeight: headlineFont === 'news' ? 700 : 400, textAlign: 'center', letterSpacing: headlineFont === 'news' ? '-0.01em' : undefined }}>
            {headline}
          </div>
        )}
        {byline && (
          <div className="font-news" style={{ fontSize: size, fontStyle: 'italic', textAlign: 'center', opacity: 0.85 }}>
            {byline}
          </div>
        )}
        {headline && <div style={{ borderTop: '1.4px solid rgba(28,24,20,.75)', borderBottom: '0.6px solid rgba(28,24,20,.6)', height: 3 }} />}
        {photo && (
          <div style={{ position: 'relative', height: ph, flex: 'none' }}>
            <Photo src={photo} w={w - pad * 2} h={ph} grade="halftone" focus={photoFocus} seed={S} />
            {caption && (
              <div className="font-news" style={{ position: 'absolute', left: 0, right: 0, top: ph + 2, fontSize: size * 0.85, fontStyle: 'italic', textAlign: 'center' }}>
                {caption}
              </div>
            )}
          </div>
        )}
        <div style={{ position: 'relative', flex: 1, minHeight: 0, marginTop: caption ? size * 1.6 : 0 }}>
          <NewsColumns w={w - pad * 2} h={9999} text={text} columns={columns} size={size} seed={S} style={{ position: 'absolute', inset: 0, height: 'auto' }} />
        </div>
      </div>
      {/* yellowed edges */}
      {aged > 0 && (
        <div
          style={{
            ...FILL,
            pointerEvents: 'none',
            background: `radial-gradient(130% 110% at 50% 50%, rgba(0,0,0,0) 55%, rgba(170,130,70,${(aged * 0.35).toFixed(2)}) 100%)`,
          }}
        />
      )}
      {children}
    </Paper>
  );
}

/* ───────────────────────── NewspaperPage ───────────────────────── */

export interface NewspaperPageProps extends Placement {
  /** default: a full page 640 × 960 */
  w?: number;
  h?: number;
  masthead?: string;
  mastheadFont?: 'blackletter' | 'news' | 'bodoni';
  /** top-left / top-right small print */
  edition?: string;
  city?: string;
  /** info bar under the masthead */
  volume?: string;
  date?: string;
  price?: string;
  torn?: TornSpec;
  aged?: number;
  elevation?: number | false;
  seed?: Seed;
  /** everything below the masthead; positioned in page px (the masthead block ends at `contentTop` ≈ 190) */
  children?: ReactNode;
}

/** y where the body of a NewspaperPage starts (design px) */
export const NEWSPAPER_CONTENT_TOP = 188;

/**
 * A whole newspaper front page on newsprint: edition line, blackletter masthead, ruled info bar. Compose the
 * body with <NewsColumns>, headlines, <Photo grade="halftone">, etc. as children.
 *
 * @example
 * <NewspaperPage masthead="The Mimus Times" edition="Special Edition" city="Mumbai" date="Saturday, 12 December 2026">
 *   <div className="font-news" style={{ position:'absolute', left:30, top:200, fontSize:44 }}>Girlfriend Appreciation Post</div>
 * </NewspaperPage>
 */
export function NewspaperPage({
  w = 640,
  h = 960,
  masthead = 'The Daily Us',
  mastheadFont = 'blackletter',
  edition = 'Special Edition',
  city = 'Mumbai',
  volume = 'Vol. I — No. 183',
  date = '12 December 2026',
  price = 'Priceless',
  torn,
  aged = 0.35,
  elevation = false,
  seed = 1,
  children,
  ...place
}: NewspaperPageProps) {
  const mf = mastheadFont === 'blackletter' ? 'font-blackletter' : mastheadFont === 'bodoni' ? 'font-bodoni' : 'font-news';
  const ms = Math.min(76, (w - 60) / Math.max(8, masthead.length) * 1.85);
  return (
    <Paper {...place} w={w} h={h} kind="newsprint" torn={torn} seed={seed} elevation={elevation}>
      <div style={{ position: 'absolute', left: 26, right: 26, top: 22, color: INK }}>
        <div className="font-news" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontStyle: 'italic', letterSpacing: '0.04em' }}>
          <span>{edition}</span>
          <span style={{ fontStyle: 'normal', letterSpacing: '0.3em' }}>✦ ✦ ✦</span>
          <span>{city}</span>
        </div>
        <div style={{ borderTop: '0.8px solid rgba(28,24,20,.6)', marginTop: 6 }} />
        <div className={mf} style={{ fontSize: ms, lineHeight: 1.12, textAlign: 'center', marginTop: 6, whiteSpace: 'nowrap' }}>
          {masthead}
        </div>
        <div style={{ borderTop: '2px solid rgba(28,24,20,.85)', borderBottom: '0.8px solid rgba(28,24,20,.7)', height: 4, marginTop: 6 }} />
        <div className="font-news" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '4px 2px' }}>
          <span>{volume}</span>
          <span>{date}</span>
          <span>{price}</span>
        </div>
        <div style={{ borderTop: '0.8px solid rgba(28,24,20,.7)', borderBottom: '2px solid rgba(28,24,20,.85)', height: 4 }} />
      </div>
      {children}
      {aged > 0 && (
        <div
          style={{
            ...FILL,
            pointerEvents: 'none',
            background: `radial-gradient(140% 120% at 45% 40%, rgba(0,0,0,0) 55%, rgba(165,125,65,${(aged * 0.3).toFixed(2)}) 100%)`,
          }}
        />
      )}
    </Paper>
  );
}
