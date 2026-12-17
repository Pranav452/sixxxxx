'use client';

import { useMemo, type CSSProperties, type ReactNode } from 'react';

import { elevation as boxElevation, SHADOW_RGB, shadowOffset } from './lib/elevation';
import { FONT_CLASS, ink, type HandFont, type InkName } from './lib/ink';
import { FILL, placeStyle, ShadowPath, type Placement } from './lib/place';
import { hash01, n1, seedOf, type Seed } from './lib/rand';
import { faceBackground, kindDef, SHEET_LIGHT, tex, type PaperKind } from './lib/tex';
import type { TornSpec } from './lib/torn';
import { Paper } from './Paper';
import { Tape } from './Tape';
import type { TapeSpot } from './Prints';

/* ───────────────────────── NoteCard ───────────────────────── */

export interface NoteCardProps extends Placement {
  /** default 300 × 190 (a 5×3 index card) */
  w?: number;
  h?: number;
  /** 'lined' (default: blue rules + red header rule) · 'plain' · 'grid' · 'kraft' · 'cream' */
  variant?: 'lined' | 'plain' | 'grid' | 'kraft' | 'cream';
  lineGap?: number;
  torn?: TornSpec;
  tape?: TapeSpot;
  elevation?: number;
  seed?: Seed;
  /** inner margin (design px). default 22 — children's x/y are measured from this inset box */
  padding?: number;
  children?: ReactNode;
}

/**
 * White (or kraft) index card — lined like a recipe card by default. Put <Handwriting> inside.
 *
 * @example
 * <NoteCard x={300} y={420} w={300} h={210} rotate={-3} tape="top" seed="our-story">
 *   <Handwriting x={22} y={40} w={256} size={20}>…</Handwriting>
 * </NoteCard>
 */
export function NoteCard({
  w = 300,
  h = 190,
  variant = 'lined',
  lineGap = 24,
  torn,
  tape = false,
  elevation = 1,
  seed = 1,
  padding = 22,
  children,
  ...place
}: NoteCardProps) {
  const S = seedOf(seed);
  const kind: PaperKind = variant === 'kraft' ? 'kraft' : variant === 'cream' ? 'cream' : variant === 'grid' ? 'grid' : 'cool';
  const head = lineGap * 1.7;
  return (
    <div style={placeStyle(place, w, h)} className={place.className}>
      <Paper w={w} h={h} kind={kind} torn={torn} seed={S} elevation={elevation} cell={lineGap * 0.8}>
        {variant === 'lined' && (
          <div
            style={{
              ...FILL,
              backgroundImage: `linear-gradient(rgba(214,92,100,0.7), rgba(214,92,100,0.7)), repeating-linear-gradient(180deg, rgba(0,0,0,0) 0, rgba(0,0,0,0) ${lineGap - 1}px, rgba(112,152,206,0.55) ${lineGap - 1}px, rgba(112,152,206,0.55) ${lineGap}px)`,
              backgroundSize: `100% 1.3px, 100% ${h - head - lineGap * 0.5}px`,
              backgroundPosition: `0 ${head}px, 0 ${head + lineGap * 0.15}px`,
              backgroundRepeat: 'no-repeat',
            }}
          />
        )}
        <div style={{ position: 'absolute', inset: padding }}>{children}</div>
      </Paper>
      <TapeAt spot={tape} w={w} h={h} seed={S} />
    </div>
  );
}

function TapeAt({ spot, w, h, seed }: { spot: TapeSpot; w: number; h: number; seed: number }) {
  if (!spot) return null;
  const tw = Math.max(64, Math.min(124, w * 0.4));
  const th = Math.max(22, tw * 0.26);
  const r = (i: number, a: number) => (hash01(i, seed) - 0.5) * a;
  if (spot === 'top') return <Tape x={w / 2 - tw / 2 + r(1, 20)} y={-th * 0.5} w={tw} h={th} rotate={r(2, 12)} seed={seed + 1} z={5} />;
  if (spot === 'bottom') return <Tape x={w / 2 - tw / 2 + r(1, 20)} y={h - th * 0.5} w={tw} h={th} rotate={r(2, 12)} seed={seed + 2} z={5} />;
  if (spot === 'side') return <Tape x={w - tw * 0.3} y={h * 0.4} w={tw * 0.8} h={th} rotate={80 + r(3, 12)} seed={seed + 3} z={5} />;
  const cw = tw * 0.7;
  return (
    <>
      <Tape x={-cw * 0.3} y={-th * 0.15} w={cw} h={th} rotate={-40 + r(4, 10)} seed={seed + 4} z={5} />
      <Tape x={w - cw * 0.7} y={-th * 0.15} w={cw} h={th} rotate={40 + r(5, 10)} seed={seed + 5} z={5} />
    </>
  );
}

/* ───────────────────────── StickyNote ───────────────────────── */

const STICKY: Record<string, string> = {
  yellow: '#f2e08e',
  cream: '#f3e9c8',
  pink: '#efc3c4',
  blue: '#c3d4ea',
  green: '#cfe0bf',
  red: '#c8484d',
  kraft: '#cdb489',
};

export interface StickyNoteProps extends Placement {
  /** square size (design px). default 170 */
  w?: number;
  h?: number;
  /** yellow · cream · pink · blue · green · red · kraft, or a CSS colour */
  color?: string;
  /** how much the bottom edge lifts (0–1). default .5 */
  curl?: number;
  padding?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * A sticky note: adhesive band at the top stays flat, the free bottom edge curls up and casts a longer shadow.
 *
 * @example
 * <StickyNote x={380} y={700} w={170} color="pink" rotate={4}><Handwriting x={16} y={30} font="marker" size={30}>miss you</Handwriting></StickyNote>
 */
export function StickyNote({ w = 170, h, color = 'cream', curl = 0.5, padding = 16, seed = 1, children, ...place }: StickyNoteProps) {
  const S = seedOf(seed);
  const hh = h ?? w;
  const c = STICKY[color] ?? color;
  const rot = place.rotate ?? 0;
  const [sx, sy] = shadowOffset(4 + curl * 9, rot);
  const corner = (side: 'left' | 'right'): CSSProperties => ({
    position: 'absolute',
    [side]: '5%',
    bottom: '9%',
    width: '46%',
    height: '22%',
    transform: `rotate(${side === 'left' ? -3.5 : 3.5}deg)`,
    boxShadow: `${sx.toFixed(1)}px ${sy.toFixed(1)}px ${(8 + curl * 10).toFixed(1)}px rgba(${SHADOW_RGB}, ${(0.18 + curl * 0.24).toFixed(2)})`,
  });
  return (
    <div style={placeStyle(place, w, hh)} className={place.className}>
      {/* the free bottom edge lifts: its corners cast a longer shadow than the glued top */}
      <div style={corner('left')} />
      <div style={corner('right')} />
      <div
        style={{
          ...FILL,
          backgroundColor: c,
          backgroundImage: [
            // curled corners catch the light
            `radial-gradient(55% 38% at 100% 100%, rgba(255,255,255,${(0.1 + curl * 0.12).toFixed(2)}) 0%, rgba(255,255,255,0) 100%)`,
            `radial-gradient(50% 34% at 0% 100%, rgba(255,255,255,${(0.06 + curl * 0.08).toFixed(2)}) 0%, rgba(255,255,255,0) 100%)`,
            // adhesive band, then the sheet bending away towards the bottom
            `linear-gradient(180deg, rgba(0,0,0,0.04) 0%, rgba(0,0,0,0.04) 16%, rgba(255,255,255,0.1) 16.6%, rgba(255,255,255,0) 42%, rgba(0,0,0,0) 70%, rgba(0,0,0,${(0.04 + curl * 0.06).toFixed(3)}) 100%)`,
            `url(${tex('paper-fibre')})`,
          ].join(', '),
          backgroundSize: `100% 100%, 100% 100%, 100% 100%, 300px 300px`,
          backgroundPosition: `0 0, 0 0, 0 0, ${Math.round(-hash01(1, S) * 300)}px 0`,
          backgroundBlendMode: 'normal, normal, normal, overlay',
          boxShadow: `${boxElevation(0, rot)}, inset 0 -0.8px 0 rgba(255,255,255,0.3)`,
          borderRadius: `1px 1px ${2 + curl * 6}px ${2 + curl * 6}px / 1px 1px ${1 + curl * 3}px ${1 + curl * 3}px`,
        }}
      >
        <div style={{ position: 'absolute', inset: padding }}>{children}</div>
      </div>
    </div>
  );
}

/* ───────────────────────── Receipt ───────────────────────── */

export type ReceiptLine = string | [string, string] | { text: string; align?: 'left' | 'center' | 'right'; bold?: boolean; size?: number };

export interface ReceiptProps extends Placement {
  /** width (design px). default 220 */
  w?: number;
  /** height — default fits the lines */
  h?: number;
  title?: string;
  subtitle?: string;
  /** rows: 'text' or ['left', 'right'] or { text, align, bold, size }; '---' = dashed rule */
  lines?: ReceiptLine[];
  /** bold last row */
  total?: [string, string];
  footer?: string;
  barcode?: boolean;
  fontSize?: number;
  /** which ends have the serrated tear. default 'both' */
  edges?: 'top' | 'bottom' | 'both';
  /** thermal print fading 0–1. default .25 */
  faded?: number;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * Thermal-paper bar receipt: cool white paper, serrated tear at the ends, faded monospaced print, dashed rules,
 * optional barcode. (For the September "darubazi" page.)
 *
 * @example
 * <Receipt x={330} y={80} w={230} rotate={3} title="THE LATE BAR" subtitle="table 6 · 2 guests"
 *   lines={[['2× old monk & coke', '640'], ['1× fries', '220'], '---']} total={['TOTAL', '₹ 860']} footer="thank you, come again ♡" />
 */
export function Receipt({
  w = 220,
  h,
  title,
  subtitle,
  lines = [],
  total,
  footer,
  barcode = true,
  fontSize = 12.5,
  edges = 'both',
  faded = 0.25,
  elevation = 1,
  seed = 1,
  children,
  ...place
}: ReceiptProps) {
  const lh = fontSize * 1.5;
  const pad = 18;
  const auto =
    pad * 2 +
    14 +
    (title ? fontSize * 2.1 : 0) +
    (subtitle ? lh : 0) +
    (title || subtitle ? lh * 0.6 : 0) +
    lines.length * lh +
    (total ? lh * 1.4 : 0) +
    (footer ? lh * 1.6 : 0) +
    (barcode ? 46 : 0);
  const H = h ?? Math.round(auto);
  const torn = edges === 'both' ? (['top', 'bottom'] as const) : ([edges] as const);
  const col = `rgba(38, 36, 40, ${(0.88 - faded * 0.35).toFixed(2)})`;
  const S = seedOf(seed);
  const row = (l: ReceiptLine, i: number) => {
    if (l === '---')
      return <div key={i} style={{ height: lh, borderTop: `1.2px dashed ${col}`, marginTop: lh * 0.45, opacity: 0.8 }} />;
    if (Array.isArray(l))
      return (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, height: lh }}>
          <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'clip' }}>{l[0]}</span>
          <span>{l[1]}</span>
        </div>
      );
    if (typeof l === 'string') return <div key={i} style={{ height: lh, whiteSpace: 'nowrap' }}>{l}</div>;
    return (
      <div key={i} style={{ minHeight: lh, textAlign: l.align, fontWeight: l.bold ? 700 : undefined, fontSize: l.size }}>
        {l.text}
      </div>
    );
  };
  return (
    <Paper
      {...place}
      w={w}
      h={H}
      kind="cool"
      torn={[...torn]}
      edge="zigzag"
      rim={0}
      seed={S}
      elevation={elevation}
      depth={4}
    >
      <div className="font-type" style={{ ...FILL, padding: `${pad + 6}px ${pad}px ${pad}px`, fontSize, lineHeight: `${lh}px`, color: col }}>
        {title && (
          <div style={{ textAlign: 'center', fontSize: fontSize * 1.45, lineHeight: `${fontSize * 1.8}px`, letterSpacing: '0.08em', fontWeight: 700 }}>
            {title}
          </div>
        )}
        {subtitle && <div style={{ textAlign: 'center', height: lh, opacity: 0.85 }}>{subtitle}</div>}
        {(title || subtitle) && <div style={{ borderTop: `1.2px dashed ${col}`, margin: `${lh * 0.3}px 0`, opacity: 0.8 }} />}
        {lines.map(row)}
        {total && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: fontSize * 1.15, marginTop: lh * 0.2 }}>
            <span>{total[0]}</span>
            <span>{total[1]}</span>
          </div>
        )}
        {footer && <div style={{ textAlign: 'center', marginTop: lh * 0.6, opacity: 0.9 }}>{footer}</div>}
        {barcode && (
          <div
            style={{
              height: 30,
              margin: `${lh * 0.5}px auto 0`,
              width: '78%',
              backgroundImage: `repeating-linear-gradient(90deg, ${col} 0 1.4px, transparent 1.4px 3px, ${col} 3px 3.6px, transparent 3.6px 5.4px, ${col} 5.4px 7.6px, transparent 7.6px 9px)`,
              opacity: 0.85,
            }}
          />
        )}
        {children}
      </div>
      {/* uneven thermal fade + the curl of receipt paper */}
      <div
        style={{
          ...FILL,
          pointerEvents: 'none',
          background: `linear-gradient(${n1(80 + hash01(2, S) * 30)}deg, rgba(255,255,255,${(faded * 0.5).toFixed(2)}) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(0,0,0,0.05), rgba(0,0,0,0) 12%, rgba(0,0,0,0) 88%, rgba(0,0,0,0.06))`,
        }}
      />
    </Paper>
  );
}

/* ───────────────────────── Ticket ───────────────────────── */

export interface TicketProps extends Placement {
  /** default 300 × 120 */
  w?: number;
  h?: number;
  /** paper: default 'cream' (any PaperKind) — or a CSS colour via `color` */
  kind?: PaperKind;
  color?: string;
  /** ink for the print */
  ink?: InkName | string;
  /** main line, e.g. 'ADMIT ONE' / 'MUMBAI → GOA' */
  title?: string;
  /** small lines under the title */
  lines?: string[];
  /** serial number on the stub */
  number?: string;
  /** stub width as a fraction (0 = no stub). default .28 */
  stub?: number;
  stubSide?: 'left' | 'right';
  /** stub content (else the number, rotated) */
  stubContent?: ReactNode;
  /** semicircle notches at the perforation. default true */
  notches?: boolean;
  /** stub torn off along the perforation (ragged edge, no stub) */
  tornOff?: boolean;
  /** font for the print. default 'type' */
  font?: HandFont;
  elevation?: number;
  seed?: Seed;
  /** custom content for the main part (positioned in ticket px) */
  children?: ReactNode;
}

/**
 * Ticket stub: die-cut notches, real perforation holes, printed border, typewriter print, serial number.
 *
 * @example
 * <Ticket x={340} y={720} w={260} h={104} kind="red" title="GARBA NIGHT" lines={['NAVRATRI · OCT 2026', 'GATE 3 · ROW —']} number="№ 000183" rotate={-6} />
 */
export function Ticket({
  w = 300,
  h = 120,
  kind = 'cream',
  color,
  ink: inkName,
  title,
  lines = [],
  number = '№ 001206',
  stub = 0.28,
  stubSide = 'right',
  stubContent,
  notches = true,
  tornOff = false,
  font = 'type',
  elevation = 1,
  seed = 1,
  children,
  ...place
}: TicketProps) {
  const S = seedOf(seed);
  const def = kindDef(kind, color);
  const fg = ink(inkName, def.ink && /^#(f|e)/i.test(def.ink) ? 'white' : 'black');
  const sw = tornOff ? 0 : stub * w;
  const px = stubSide === 'right' ? w - sw : sw;
  const nr = notches && sw > 0 ? Math.min(9, h * 0.08) : 0;
  const r = 4;
  const outline = useMemo(() => {
    let d = `M${r} 0`;
    if (nr) d += `H${n1(px - nr)}A${nr} ${nr} 0 0 0 ${n1(px + nr)} 0`;
    d += `H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}`;
    if (nr) d += `H${n1(px + nr)}A${nr} ${nr} 0 0 0 ${n1(px - nr)} ${h}`;
    d += `H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
    return d;
  }, [w, h, px, nr]);
  const perf = useMemo(() => {
    if (!sw) return '';
    let d = '';
    for (let y = nr + 6; y < h - nr - 4; y += 6.2) {
      const rr = 1.15;
      d += `M${n1(px - rr)} ${n1(y)}a${rr} ${rr} 0 1 0 ${n1(rr * 2)} 0a${rr} ${rr} 0 1 0 ${n1(-rr * 2)} 0Z`;
    }
    return d;
  }, [sw, px, h, nr]);
  const bg = faceBackground({ kind, color, w, h, seed: S });
  const mainL = stubSide === 'right' ? 0 : sw;
  const mainW = w - sw;
  const fc = FONT_CLASS[font];
  return (
    <div style={placeStyle(place, w, h)} className={place.className}>
      <ShadowPath d={outline} w={w} h={h} level={elevation} rotate={place.rotate ?? 0} />
      <div style={{ ...FILL, ...bg, clipPath: `path(evenodd, '${outline}${perf}')` }}>
        {!def.lit && <div style={{ ...FILL, background: SHEET_LIGHT }} />}
        {/* printed double border */}
        <div
          style={{
            position: 'absolute',
            left: mainL + 7,
            top: 7,
            width: mainW - 14,
            height: h - 14,
            border: `1.2px solid ${fg}`,
            outline: `0.6px solid ${fg}`,
            outlineOffset: 2.5,
            opacity: 0.55,
            borderRadius: 2,
          }}
        />
        <div
          className={fc}
          style={{
            position: 'absolute',
            left: mainL,
            top: 0,
            width: mainW,
            height: h,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: fg,
            textAlign: 'center',
            gap: h * 0.035,
            padding: '0 18px',
          }}
        >
          {title && (
            <div style={{ fontSize: Math.min(h * 0.24, (mainW / Math.max(6, title.length)) * 1.45), letterSpacing: '0.1em', lineHeight: 1.05, opacity: 0.9 }}>
              {title}
            </div>
          )}
          {lines.map((l, i) => (
            <div key={i} style={{ fontSize: h * 0.1, letterSpacing: '0.12em', opacity: 0.78, whiteSpace: 'nowrap' }}>
              {l}
            </div>
          ))}
        </div>
        {children && <div style={FILL}>{children}</div>}
        {sw > 0 && (
          <div
            className={fc}
            style={{
              position: 'absolute',
              left: stubSide === 'right' ? px : 0,
              top: 0,
              width: sw,
              height: h,
              display: 'grid',
              placeItems: 'center',
              color: fg,
            }}
          >
            {stubContent ?? (
              <div style={{ transform: 'rotate(-90deg)', fontSize: Math.min(h * 0.11, sw * 0.2), letterSpacing: '0.14em', whiteSpace: 'nowrap', opacity: 0.82 }}>
                {number}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── LabelTape (Dymo) ───────────────────────── */

const DYMO: Record<string, string> = {
  black: '#1b1a1c',
  red: '#a3161c',
  wine: '#5a1219',
  navy: '#1e2a55',
  blue: '#2c4f96',
  green: '#2f4a35',
};

export interface LabelTapeProps extends Placement {
  text: string;
  /** black (default) · red · wine · navy · blue · green, or a CSS colour */
  color?: string;
  /** tape height (design px). default 28 */
  size?: number;
  seed?: Seed;
  style?: CSSProperties;
}

/**
 * Embossed Dymo label: glossy plastic strip, raised stress-whitened capitals, uneven baseline, cut ends.
 * Width follows the text.
 *
 * @example
 * <LabelTape x={40} y={880} text="the day we said it — 12/06/2026" rotate={-2} />
 */
export function LabelTape({ text, color = 'black', size = 28, seed = 1, ...place }: LabelTapeProps) {
  const S = seedOf(seed);
  const c = DYMO[color] ?? color;
  const fs = size * 0.5;
  return (
    <div
      className={`font-ui ${place.className ?? ''}`}
      style={placeStyle(place, undefined, size, {
        display: 'inline-flex',
        alignItems: 'center',
        padding: `0 ${size * 0.55}px`,
        whiteSpace: 'nowrap',
        backgroundColor: c,
        backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 22%, rgba(255,255,255,0) 50%, rgba(0,0,0,0.12) 82%, rgba(0,0,0,0.22) 100%), url(${tex('grain')})`,
        backgroundSize: '100% 100%, 160px 160px',
        backgroundBlendMode: 'normal, soft-light',
        borderRadius: size * 0.08,
        boxShadow: `${boxElevation(1, place.rotate ?? 0)}, inset 0 0.5px 0 rgba(255,255,255,0.25)`,
        fontSize: fs,
        fontWeight: 700,
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
      })}
    >
      {Array.from(text).map((ch, i) => (
        <span
          key={i}
          style={{
            display: 'inline-block',
            whiteSpace: 'pre',
            color: 'rgba(250,248,244,0.93)',
            transform: `translateY(${n1((hash01(i, S) - 0.5) * size * 0.05)}px)`,
            textShadow: '0 1px 0 rgba(0,0,0,0.5), 0 -0.6px 0 rgba(255,255,255,0.35), 0 0 1px rgba(255,255,255,0.35)',
          }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}

