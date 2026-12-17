'use client';

import { useId, useMemo, type ReactNode } from 'react';

import { SHADOW_RGB, svgShadow } from './lib/elevation';
import { FONT_CLASS, type HandFont } from './lib/ink';
import { FILL, placeStyle, type Placement } from './lib/place';
import { n1, seedOf, type Seed } from './lib/rand';
import type { PaperKind } from './lib/tex';
import { Paper } from './Paper';
import { Photo, type Grade, type PhotoSource } from './Photo';

/* ───────────────────────── shapes (in px) ───────────────────────── */

export type StickerShape = 'heart' | 'star' | 'circle' | 'rounded' | 'cloud' | 'flower' | 'burst' | 'text';

function heartD(w: number, h: number): string {
  const pts: string[] = [];
  const N = 90;
  const raw: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    raw.push([16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
  }
  const xs = raw.map((p) => p[0]);
  const ys = raw.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const [x, y] of raw) pts.push(`${n1(((x - x0) / (x1 - x0)) * w)} ${n1(((y - y0) / (y1 - y0)) * h)}`);
  return `M${pts.join('L')}Z`;
}

function starD(w: number, h: number, points = 5, inner = 0.46): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? 1 : inner;
    pts.push(`${n1(w / 2 + Math.cos(a) * r * (w / 2))} ${n1(h * 0.53 + Math.sin(a) * r * (h / 2) * 1.04)}`);
  }
  return `M${pts.join('L')}Z`;
}

const ellipseD = (w: number, h: number) =>
  `M0 ${n1(h / 2)}A${n1(w / 2)} ${n1(h / 2)} 0 1 0 ${n1(w)} ${n1(h / 2)}A${n1(w / 2)} ${n1(h / 2)} 0 1 0 0 ${n1(h / 2)}Z`;

function roundedD(w: number, h: number, r: number): string {
  return `M${r} 0H${n1(w - r)}Q${w} 0 ${w} ${r}V${n1(h - r)}Q${w} ${h} ${n1(w - r)} ${h}H${r}Q0 ${h} 0 ${n1(h - r)}V${r}Q0 0 ${r} 0Z`;
}

function circlesD(cs: [number, number, number][]): string {
  return cs.map(([x, y, r]) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(r * 2)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-r * 2)} 0Z`).join('');
}

function burstD(w: number, h: number, n = 18): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n;
    const r = i % 2 === 0 ? 1 : 0.84;
    pts.push(`${n1(w / 2 + Math.cos(a) * r * (w / 2))} ${n1(h / 2 + Math.sin(a) * r * (h / 2))}`);
  }
  return `M${pts.join('L')}Z`;
}

export function stickerPath(shape: StickerShape, w: number, h: number): string {
  switch (shape) {
    case 'heart':
      return heartD(w, h);
    case 'star':
      return starD(w, h);
    case 'circle':
      return ellipseD(w, h);
    case 'cloud': {
      const r = h * 0.3;
      return circlesD([
        [w * 0.25, h * 0.6, r],
        [w * 0.45, h * 0.4, r * 1.25],
        [w * 0.68, h * 0.45, r * 1.1],
        [w * 0.78, h * 0.65, r * 0.9],
        [w * 0.5, h * 0.68, r],
      ]);
    }
    case 'flower': {
      const r = Math.min(w, h) * 0.22;
      const cs: [number, number, number][] = [[w / 2, h / 2, r * 1.1]];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        cs.push([w / 2 + Math.cos(a) * r * 1.25, h / 2 + Math.sin(a) * r * 1.25, r]);
      }
      return circlesD(cs);
    }
    case 'burst':
      return burstD(w, h);
    default:
      return roundedD(w, h, Math.min(w, h) * 0.2);
  }
}

/* ───────────────────────── Sticker ───────────────────────── */

export interface StickerProps extends Placement {
  /** heart · star · circle · rounded · cloud · flower · burst — or 'text' (a die-cut word) */
  shape?: StickerShape;
  /** box (design px). default 90 × 90 */
  w?: number;
  h?: number;
  /** body colour. default cherry */
  color?: string;
  text?: string;
  font?: HandFont;
  textColor?: string;
  textSize?: number;
  /** white die-cut border (design px). default 5 */
  border?: number;
  borderColor?: string;
  /** photo sticker (cut to the shape) */
  src?: PhotoSource;
  focus?: string;
  grade?: Grade;
  /** vinyl sheen. default true */
  gloss?: boolean;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * Die-cut vinyl sticker with the white border, a glossy sheen and a thin shadow. Shapes, photo stickers and
 * die-cut words.
 *
 * @example
 * <Sticker shape="heart" x={520} y={60} w={70} h={62} color="#9c1d24" rotate={-10} />
 * <Sticker shape="text" text="my love" font="marker" w={150} h={60} x={60} y={640} color="#8b1a1f" />
 * <Sticker shape="circle" src={p} w={120} h={120} x={400} y={300} />
 */
export function Sticker({
  shape = 'heart',
  w = 90,
  h = 90,
  color = '#9c1d24',
  text,
  font = 'marker',
  textColor,
  textSize,
  border = 5,
  borderColor = '#fbfaf6',
  src,
  focus,
  grade = 'vintage',
  gloss = true,
  elevation = 1,
  seed = 1,
  children,
  ...place
}: StickerProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = seedOf(seed);
  const d = useMemo(() => (shape === 'text' ? '' : stickerPath(shape, w, h)), [shape, w, h]);
  const sh = svgShadow(elevation, place.rotate ?? 0, 0.9);
  const tc = textColor ?? color;
  const ts = textSize ?? h * 0.62;
  void S;

  if (shape === 'text') {
    const t = (
      <text
        x={w / 2}
        y={h / 2}
        textAnchor="middle"
        dominantBaseline="central"
        className={FONT_CLASS[font]}
        fontSize={ts}
      >
        {text}
      </text>
    );
    return (
      <div style={placeStyle(place, w, h, { pointerEvents: 'none' })} className={place.className}>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block' }}>
          <g transform={`translate(${n1(sh.dx)} ${n1(sh.dy)})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
            {sh.layers.slice(1, 5).map(([sw, a], i) => (
              <g key={i} strokeWidth={border * 2 + sw} strokeOpacity={a * 1.2} fillOpacity={0}>
                {t}
              </g>
            ))}
          </g>
          <g fill={tc} stroke={borderColor} strokeWidth={border * 2} strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>
            {t}
          </g>
          {gloss && (
            <g fill="#fff" fillOpacity={0.14} stroke="none" style={{ clipPath: 'inset(0 0 52% 0)' }}>
              {t}
            </g>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div style={placeStyle(place, w, h)} className={place.className}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.38} />
            <stop offset="0.38" stopColor="#fff" stopOpacity={0.06} />
            <stop offset="0.55" stopColor="#fff" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.12} />
          </linearGradient>
        </defs>
        <g transform={`translate(${n1(sh.dx)} ${n1(sh.dy)})`} fill="none" stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
          {sh.layers.slice(1).map(([sw, a], i) => (
            <path key={i} d={d} strokeWidth={border * 2 + sw} strokeOpacity={a} />
          ))}
        </g>
        <path d={d} fill={color} stroke={borderColor} strokeWidth={border * 2} strokeLinejoin="round" style={{ paintOrder: 'stroke' }} />
      </svg>
      {src && (
        <div style={{ ...FILL, clipPath: `path('${d}')` }}>
          <Photo src={src} w={w} h={h} focus={focus} grade={grade} seed={seed} />
        </div>
      )}
      {(text || children) && (
        <div
          className={FONT_CLASS[font]}
          style={{ ...FILL, display: 'grid', placeItems: 'center', color: textColor ?? '#fbfaf6', fontSize: textSize ?? h * 0.26, textAlign: 'center', lineHeight: 1 }}
        >
          {children ?? text}
        </div>
      )}
      {gloss && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
          <path d={d} fill={`url(#g${uid})`} />
        </svg>
      )}
    </div>
  );
}

/* ───────────────────────── PaperHeart ───────────────────────── */

export interface PaperHeartProps extends Placement {
  /** default 90 × 80 */
  w?: number;
  h?: number;
  /** paper: default 'cherry' (deep red stock). Try 'wine', 'red', 'kraft', 'newsprint', 'pink'. */
  kind?: PaperKind;
  color?: string;
  /** folded down the middle (one half catches the light). default true */
  fold?: boolean;
  /** hand-torn instead of scissor-cut */
  torn?: boolean;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * A heart cut (or torn) from coloured paper, optionally folded down the middle so it stands up a little.
 *
 * @example
 * <PaperHeart x={40} y={300} w={80} h={72} rotate={-12} seed="h1" />
 * <PaperHeart x={500} y={760} w={110} h={100} kind="wine" torn fold={false} />
 */
export function PaperHeart({ w = 90, h, kind = 'cherry', color, fold = true, torn = false, elevation, seed = 1, children, ...place }: PaperHeartProps) {
  const hh = h ?? w * 0.9;
  return (
    <Paper
      {...place}
      w={w}
      h={hh}
      shape="heart"
      kind={kind}
      color={color}
      edge={torn ? 'rip' : 'cut'}
      rim={torn ? 2.4 : 0}
      depth={torn ? 5 : 0}
      seed={seed}
      elevation={elevation ?? (fold ? 2 : 1)}
      shade={!fold}
    >
      {fold && (
        <div
          style={{
            ...FILL,
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.05) 49.2%, rgba(0,0,0,0.16) 50.4%, rgba(0,0,0,0.06) 100%)',
          }}
        />
      )}
      {children}
    </Paper>
  );
}
