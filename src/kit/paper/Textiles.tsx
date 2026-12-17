'use client';

import { useId, type CSSProperties, type ReactNode, type SVGProps } from 'react';

import { SHADOW_RGB, shadowOffset, svgShadow } from './lib/elevation';
import { placeStyle, type Placement } from './lib/place';
import { hash01, n1, seedOf, type Seed } from './lib/rand';
import { mix, tex, type PaperKind } from './lib/tex';
import { Paper } from './Paper';

/* ───────────────────────── FabricSwatch ───────────────────────── */

export type FabricKind =
  | 'gingham-red'
  | 'gingham-navy'
  | 'denim'
  | 'bandhani'
  | 'linen'
  | 'felt-navy'
  | 'felt-bottle'
  | 'felt-wine'
  | 'felt-cream'
  | 'mirror';

export interface FabricSwatchProps extends Placement {
  /** default 180 × 130 */
  w?: number;
  h?: number;
  /** gingham-red · gingham-navy · denim · bandhani · linen · felt-* · mirror (mirror-work embroidery) */
  kind?: FabricKind;
  /** base colour for kind="mirror" (default deep maroon) */
  color?: string;
  /** 'pinked' (pinking shears, default) · 'frayed' (loose threads) · 'cut' */
  edges?: 'pinked' | 'frayed' | 'cut';
  /** bigger / smaller weave & checks */
  texScale?: number;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

const THREAD: Partial<Record<FabricKind, string>> = {
  'gingham-red': '#f1ece2',
  'gingham-navy': '#f1efe8',
  denim: '#d7d9d4',
  bandhani: '#c22a33',
  linen: '#8a3a3e',
  mirror: '#d9a441',
};

/**
 * A swatch of real cloth: woven gingham, twill denim, tie-dye bandhani, book linen, felt, or Gujarati mirror-work —
 * cut with pinking shears (zigzag) or frayed. Thicker than paper, so a deeper shadow.
 *
 * @example
 * <FabricSwatch x={20} y={760} w={300} h={180} kind="gingham-red" rotate={-4} />
 * <FabricSwatch x={360} y={520} w={220} h={160} kind="mirror" edges="frayed" />
 */
export function FabricSwatch({
  w = 180,
  h = 130,
  kind = 'gingham-red',
  color,
  edges = 'pinked',
  texScale,
  elevation = 2,
  seed = 1,
  children,
  ...place
}: FabricSwatchProps) {
  const S = seedOf(seed);
  const paperKind: PaperKind = kind === 'mirror' ? 'cherry' : kind;
  const thread = THREAD[kind] ?? '#e9e2d4';
  return (
    <Paper
      {...place}
      w={w}
      h={h}
      kind={paperKind}
      color={kind === 'mirror' ? (color ?? '#6e1420') : undefined}
      torn="all"
      edge={edges === 'pinked' ? 'pinked' : edges === 'frayed' ? 'deckle' : 'cut'}
      rim={edges === 'frayed' ? 0.6 : 0}
      rough={edges === 'frayed' ? 1.6 : undefined}
      depth={edges === 'frayed' ? 4 : 2}
      rimColor={thread}
      texScale={texScale}
      seed={S}
      elevation={elevation}
      shade
    >
      {kind === 'mirror' && <MirrorWork w={w} h={h} seed={S} />}
      {children}
    </Paper>
  );
}

/** Gujarati abhla: little round mirrors held by a ring of buttonhole stitches, chain-stitch vines between */
function MirrorWork({ w, h, seed }: { w: number; h: number; seed: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const sp = 46;
  const items: { x: number; y: number; r: number }[] = [];
  for (let y = sp * 0.5, row = 0; y < h + sp; y += sp * 0.86, row++)
    for (let x = (row % 2 ? sp * 0.5 : 0) + sp * 0.3; x < w + sp; x += sp)
      items.push({ x: x + (hash01(items.length, seed) - 0.5) * 3, y, r: 8.5 + (row % 2) * 1.5 });
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef1f4" />
          <stop offset="0.35" stopColor="#a9b0b9" />
          <stop offset="0.5" stopColor="#dfe3e8" />
          <stop offset="0.72" stopColor="#6e757f" />
          <stop offset="1" stopColor="#9aa1aa" />
        </linearGradient>
      </defs>
      {items.map((m, i) => (
        <g key={i}>
          {/* chain-stitch vine to the next mirror */}
          <path
            d={`M${n1(m.x + m.r + 3)} ${n1(m.y)}q${n1(sp * 0.22)} ${n1(-sp * 0.22)} ${n1(sp - m.r * 2 - 6)} 0`}
            fill="none"
            stroke="#e0b54d"
            strokeWidth={1.6}
            strokeDasharray="2.6 1.4"
            strokeOpacity={0.9}
          />
          <circle cx={m.x} cy={m.y} r={m.r + 3.6} fill="none" stroke="#2f5d46" strokeWidth={3.2} strokeDasharray="1.1 0.9" />
          <circle cx={m.x} cy={m.y} r={m.r + 1.4} fill="none" stroke="#e2b04a" strokeWidth={2.2} strokeDasharray="1.2 0.8" />
          <circle cx={m.x} cy={m.y} r={m.r} fill={`url(#m${uid})`} />
          <path d={`M${n1(m.x - m.r * 0.55)} ${n1(m.y - m.r * 0.1)}L${n1(m.x - m.r * 0.1)} ${n1(m.y - m.r * 0.55)}`} stroke="#fff" strokeOpacity={0.8} strokeWidth={1.3} strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

/* ───────────────────────── VarsityLetter ───────────────────────── */

const FELT: Record<string, { tex: string; color: string }> = {
  navy: { tex: 'felt-navy', color: '#1f2648' },
  bottle: { tex: 'felt-bottle', color: '#243a2c' },
  wine: { tex: 'felt-wine', color: '#5a1218' },
  cream: { tex: 'felt-cream', color: '#f1ebdf' },
};

export interface VarsityLetterProps extends Placement {
  /** the letter(s), e.g. 'M' */
  letter: string;
  /** cap size (design px). default 150 */
  size?: number;
  /** chenille colour: navy (default) · bottle · wine · cream */
  color?: keyof typeof FELT;
  /** felt backing colour. default cream */
  backing?: keyof typeof FELT;
  /** outer edge colour (thin felt rim). default = letter colour */
  edge?: keyof typeof FELT;
  /** thread colour of the stitches */
  thread?: string;
  elevation?: number;
  seed?: Seed;
}

/**
 * Chenille varsity patch: fuzzy felt letter on a cream felt backing with a coloured outer rim, zig-zag stitching
 * along the letter and the rim, a thick soft shadow.
 *
 * @example
 * <VarsityLetter letter="M" x={40} y={90} size={170} color="navy" rotate={-6} />
 */
export function VarsityLetter({
  letter,
  size = 150,
  color = 'navy',
  backing = 'cream',
  edge,
  thread,
  elevation = 3,
  seed = 1,
  ...place
}: VarsityLetterProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = seedOf(seed);
  const L = FELT[color];
  const B = FELT[backing];
  const E = FELT[edge ?? color];
  const band = size * 0.075; // cream felt band
  const rim = size * 0.035; // outer coloured rim
  const w = size * 0.82 * Math.max(1, letter.length) + (band + rim) * 2 + size * 0.1;
  const h = size * 1.04 + (band + rim) * 2;
  const sh = svgShadow(elevation, place.rotate ?? 0);
  const tx = w / 2;
  const ty = h / 2 + size * 0.36;
  const stitch = thread ?? mix(L.color, '#000000', 0.25);
  const t = (props: SVGProps<SVGTextElement>) => (
    <text x={tx} y={ty} textAnchor="middle" className="font-varsity" fontSize={size} {...props}>
      {letter}
    </text>
  );
  const tile = 220;
  const pat = (id: string, name: string) => (
    <pattern id={id} patternUnits="userSpaceOnUse" width={tile} height={tile} x={-hash01(1, S) * tile} y={-hash01(2, S) * tile}>
      <image href={tex(name)} width={tile} height={tile} />
    </pattern>
  );
  return (
    <div style={placeStyle(place, w, h, { pointerEvents: 'none' })} className={place.className}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          {pat(`l${uid}`, L.tex)}
          {pat(`b${uid}`, B.tex)}
          {pat(`e${uid}`, E.tex)}
          <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.16} />
            <stop offset="0.5" stopColor="#fff" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.18} />
          </linearGradient>
        </defs>
        {/* soft shadow of the thick patch */}
        <g transform={`translate(${n1(sh.dx)} ${n1(sh.dy)})`} fill="none" stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
          {sh.layers.map(([sw, a], i) => (
            <g key={i}>{t({ strokeWidth: (band + rim) * 2 + sw, strokeOpacity: a })}</g>
          ))}
        </g>
        {/* outer felt rim */}
        {t({ fill: `url(#e${uid})`, stroke: `url(#e${uid})`, strokeWidth: (band + rim) * 2, strokeLinejoin: 'round' })}
        {/* stitches on the rim */}
        {t({ fill: 'none', stroke: mix(E.color, '#ffffff', 0.35), strokeWidth: (band + rim * 0.5) * 2, strokeLinejoin: 'round', strokeDasharray: '2.2 2.4', strokeOpacity: 0.7 })}
        {t({ fill: 'none', stroke: `url(#e${uid})`, strokeWidth: (band + rim * 0.5) * 2 - 1.2, strokeLinejoin: 'round' })}
        {/* cream felt band */}
        {t({ fill: `url(#b${uid})`, stroke: `url(#b${uid})`, strokeWidth: band * 2, strokeLinejoin: 'round' })}
        {/* the chenille letter */}
        {t({ fill: `url(#l${uid})` })}
        {t({ fill: `url(#s${uid})` })}
        {/* zig-zag stitch where the letter is sewn on */}
        {t({ fill: 'none', stroke: stitch, strokeWidth: 1.7, strokeDasharray: '1.6 1.5', strokeOpacity: 0.85 })}
        {/* fuzzy edge of the chenille */}
        {t({ fill: 'none', stroke: L.color, strokeWidth: 1.2, strokeOpacity: 0.5, strokeDasharray: '0.6 0.8' })}
      </svg>
    </div>
  );
}

/* ───────────────────────── Bow ───────────────────────── */

const BOW_COLORS: Record<string, string> = {
  navy: '#26346a',
  bottle: '#244432',
  wine: '#6a1620',
  cherry: '#a81f28',
  cream: '#efe5d2',
  black: '#2a2729',
  blush: '#e8c2bb',
};

export interface BowProps extends Placement {
  /** width (design px). default 120 (height = 0.875 w) */
  w?: number;
  /** navy · bottle · wine · cherry · cream · black · blush, or any CSS colour */
  color?: string;
  /** 'satin' (glossy streaks, default) or 'velvet' (soft pile, bright rims) */
  material?: 'satin' | 'velvet';
  /** mirror the bow */
  flip?: boolean;
  /** how high it stands off the page (shadow distance). default 1.6 */
  lift?: number;
  seed?: Seed;
}

/**
 * A tied ribbon bow — the pin's navy satin and dark-green velvet bows. Rendered from pre-computed shading maps
 * (public/tex/bow-*) so it takes any colour: colour × diffuse (multiply) + sheen (screen), real soft shadow.
 *
 * @example
 * <Bow x={300} y={640} w={130} color="navy" rotate={-8} />
 * <Bow x={420} y={600} w={110} color="bottle" material="velvet" flip />
 */
export function Bow({ w = 120, color = 'navy', material = 'satin', flip = false, lift = 1.6, seed = 1, ...place }: BowProps) {
  void seed;
  const c = BOW_COLORS[color] ?? color;
  const h = w * (560 / 640);
  const [dx, dy] = shadowOffset(2 + lift * 3.2, place.rotate ?? 0);
  const m = material === 'velvet' ? 'bow-velvet' : 'bow-satin';
  const mask = `url(${tex(`${m}-d`)}) 0 0 / 100% 100% no-repeat`;
  const img: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', userSelect: 'none', pointerEvents: 'none' };
  const fl = flip ? ' scaleX(-1)' : '';
  return (
    <div style={placeStyle(place, w, h, { pointerEvents: 'none' })} className={place.className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={tex('bow-shadow')} alt="" draggable={false} style={{ ...img, transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)${fl}`, opacity: 0.62 }} />
      <div style={{ ...img, isolation: 'isolate', transform: flip ? 'scaleX(-1)' : undefined }}>
        <div style={{ ...img, background: c, WebkitMask: mask, mask }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tex(`${m}-d`)} alt="" draggable={false} style={{ ...img, mixBlendMode: 'multiply' }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tex(`${m}-s`)} alt="" draggable={false} style={{ ...img, mixBlendMode: 'screen' }} />
      </div>
    </div>
  );
}
