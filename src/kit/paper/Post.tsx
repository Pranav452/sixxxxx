'use client';

import { useId, useMemo, type ReactNode } from 'react';

import { ink, type InkName } from './lib/ink';
import { FILL, placeStyle, ShadowPath, type Placement } from './lib/place';
import { hash01, n1, seedOf, type Seed } from './lib/rand';
import { tex } from './lib/tex';
import { Photo, type Grade, type PhotoSource } from './Photo';

/* ───────────────────────── Stamp ───────────────────────── */

const STAMP_THEMES = {
  red: { panel: '#9c1d24', print: '#f6eee2', frame: '#7d151b' },
  wine: { panel: '#5a1219', print: '#f2e5d6', frame: '#4a0e14' },
  blue: { panel: '#2c4a86', print: '#f3efe6', frame: '#203765' },
  green: { panel: '#35513f', print: '#f1ece0', frame: '#26392d' },
  cream: { panel: '#efe4cc', print: '#5a1219', frame: '#b89a6a' },
  gold: { panel: '#c9a45c', print: '#3a2414', frame: '#9c7c3c' },
} as const;

/** perforated outline: a rectangle whose edges are bitten by semicircles at `pitch` */
function perforated(w: number, h: number, pitch: number, r: number): string {
  const seg = (len: number) => {
    const n = Math.max(2, Math.round(len / pitch));
    const step = len / n;
    return { n, step };
  };
  let d = `M0 0`;
  // edges are walked clockwise, so sweep-flag 0 bends every bite into the stamp
  const edge = (len: number, fn: (t: number) => [number, number]) => {
    const { n, step } = seg(len);
    for (let i = 1; i < n; i++) {
      const c = i * step;
      const a = fn(c - r);
      const b = fn(c + r);
      d += `L${n1(a[0])} ${n1(a[1])}A${r} ${r} 0 0 0 ${n1(b[0])} ${n1(b[1])}`;
    }
    const e = fn(len);
    d += `L${n1(e[0])} ${n1(e[1])}`;
  };
  edge(w, (t) => [t, 0]);
  edge(h, (t) => [w, t]);
  edge(w, (t) => [w - t, h]);
  edge(h, (t) => [0, h - t]);
  return `${d}Z`;
}

export interface StampProps extends Placement {
  /** default 96 × 116 */
  w?: number;
  h?: number;
  /** a photo in the stamp's picture */
  src?: PhotoSource;
  focus?: string;
  grade?: Grade;
  /** denomination, e.g. '₹5' or '12' */
  value?: string;
  /** country / caption line, e.g. 'INDIA' · 'LOVE 2026' */
  label?: string;
  /** colour scheme: red · wine · blue · green · cream · gold */
  theme?: keyof typeof STAMP_THEMES;
  /** custom art instead of a photo (positioned inside the picture window) */
  children?: ReactNode;
  elevation?: number;
  seed?: Seed;
}

/**
 * Perforated postage stamp: white stamp paper with real perforation bites, coloured frame, picture (photo or
 * custom art), value and country line.
 *
 * @example
 * <Stamp x={480} y={40} src={junePhoto} value="₹12" label="INDIA · 12.06.26" theme="red" rotate={6} />
 */
export function Stamp({
  w = 96,
  h = 116,
  src,
  focus,
  grade = 'vintage',
  value = '₹12',
  label = 'INDIA',
  theme = 'red',
  children,
  elevation = 1,
  seed = 1,
  ...place
}: StampProps) {
  const S = seedOf(seed);
  const T = STAMP_THEMES[theme];
  const pitch = Math.max(6.5, w / 13);
  const r = pitch * 0.3;
  const outline = useMemo(() => perforated(w, h, pitch, r), [w, h, pitch, r]);
  const m = r + w * 0.06;
  const iw = w - m * 2;
  const ih = h - m * 2;
  const bar = ih * 0.2;
  return (
    <div style={placeStyle(place, w, h)} className={place.className}>
      <ShadowPath d={outline} w={w} h={h} level={elevation} rotate={place.rotate ?? 0} strength={0.9} />
      <div
        style={{
          ...FILL,
          clipPath: `path('${outline}')`,
          backgroundColor: '#f7f4ec',
          backgroundImage: `url(${tex('paper-cool')})`,
          backgroundSize: '300px 300px',
          backgroundPosition: `${Math.round(-hash01(1, S) * 300)}px 0`,
        }}
      >
        <div style={{ position: 'absolute', left: m, top: m, width: iw, height: ih, background: T.panel, boxShadow: `inset 0 0 0 1.2px ${T.frame}` }}>
          <div style={{ position: 'absolute', left: iw * 0.07, top: iw * 0.07, width: iw * 0.86, height: ih - bar - iw * 0.07, overflow: 'hidden' }}>
            {src ? <Photo src={src} w={iw * 0.86} h={ih - bar - iw * 0.07} focus={focus} grade={grade} seed={S} /> : children}
          </div>
          <div
            className="font-bodoni"
            style={{ position: 'absolute', left: iw * 0.1, top: iw * 0.08, fontSize: iw * 0.2, fontWeight: 700, color: T.print, textShadow: '0 0 2px rgba(0,0,0,0.35)', lineHeight: 1 }}
          >
            {value}
          </div>
          <div
            className="font-news"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: bar,
              display: 'grid',
              placeItems: 'center',
              fontSize: Math.min(bar * 0.48, (iw / Math.max(5, label.length)) * 1.5),
              letterSpacing: '0.12em',
              color: T.print,
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </div>
        </div>
        <div style={{ ...FILL, background: 'linear-gradient(150deg, rgba(255,255,255,0.12), rgba(255,255,255,0) 50%, rgba(0,0,0,0.05))' }} />
      </div>
    </div>
  );
}

/* ───────────────────────── Postmark ───────────────────────── */

export interface PostmarkProps extends Placement {
  /** circle diameter (design px). default 110 */
  size?: number;
  /** text round the top of the ring */
  city?: string;
  /** text round the bottom of the ring */
  country?: string;
  /** centre lines */
  date?: string;
  time?: string;
  /** wavy cancellation lines to the right (true / number of lines). default 5 */
  waves?: boolean | number;
  ink?: InkName | string;
  /** ink density 0–1. default .78 */
  opacity?: number;
  seed?: Seed;
}

/**
 * Circular date cancellation in slightly uneven ink, with text on the ring and wavy cancel lines.
 *
 * @example
 * <Postmark x={420} y={60} size={110} city="MUMBAI · FANASWADI" date="12 JUN 2026" rotate={-12} />
 */
export function Postmark({
  size = 110,
  city = 'MUMBAI',
  country = 'INDIA',
  date = '12 JUN 2026',
  time = '10 PM',
  waves = 5,
  ink: inkName = 'black',
  opacity = 0.78,
  seed = 1,
  ...place
}: PostmarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = seedOf(seed);
  const c = ink(inkName, 'black');
  const nW = waves === true ? 5 : waves === false ? 0 : waves;
  const R = size / 2;
  const waveLen = size * 1.5;
  const W = size + (nW ? waveLen : 0);
  const fs = size * 0.105;
  return (
    <div style={placeStyle(place, W, size, { pointerEvents: 'none', opacity })} className={place.className}>
      <svg width={W} height={size} viewBox={`0 0 ${W} ${size}`} style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <path id={`t${uid}`} d={`M${R - R * 0.74} ${R}A${R * 0.74} ${R * 0.74} 0 0 1 ${R + R * 0.74} ${R}`} />
          <path id={`b${uid}`} d={`M${R - R * 0.86} ${R}A${R * 0.86} ${R * 0.86} 0 0 0 ${R + R * 0.86} ${R}`} />
          <mask id={`m${uid}`} maskUnits="userSpaceOnUse" x={-10} y={-10} width={W + 20} height={size + 20}>
            <rect x={-10} y={-10} width={W + 20} height={size + 20} fill="#fff" />
            <image
              href={tex('grain')}
              x={-hash01(1, S) * 200}
              y={-hash01(2, S) * 200}
              width={512}
              height={512}
              opacity={0.75}
              style={{ mixBlendMode: 'multiply' }}
            />
            <rect x={-10} y={-10} width={W + 20} height={size + 20} fill={`url(#f${uid})`} />
          </mask>
          <linearGradient id={`f${uid}`} x1={hash01(3, S)} y1="0" x2={1 - hash01(3, S)} y2="1">
            <stop offset="0" stopColor="#000" stopOpacity={0} />
            <stop offset="0.6" stopColor="#000" stopOpacity={0.15} />
            <stop offset="1" stopColor="#000" stopOpacity={0.5} />
          </linearGradient>
        </defs>
        <g mask={`url(#m${uid})`} fill={c} stroke={c}>
          <circle cx={R} cy={R} r={R - 1.2} fill="none" strokeWidth={2} />
          <circle cx={R} cy={R} r={R * 0.6} fill="none" strokeWidth={1.3} />
          <text className="font-news" fontSize={fs} stroke="none" letterSpacing={fs * 0.18} textAnchor="middle">
            <textPath href={`#t${uid}`} startOffset="50%">
              {city}
            </textPath>
          </text>
          <text className="font-news" fontSize={fs} stroke="none" letterSpacing={fs * 0.22} textAnchor="middle" dominantBaseline="hanging">
            <textPath href={`#b${uid}`} startOffset="50%">
              {country}
            </textPath>
          </text>
          <text x={R} y={R - fs * 0.15} className="font-news" fontSize={fs * 1.08} stroke="none" textAnchor="middle" fontWeight={700}>
            {date}
          </text>
          <text x={R} y={R + fs * 1.05} className="font-news" fontSize={fs * 0.9} stroke="none" textAnchor="middle">
            {time}
          </text>
          {Array.from({ length: nW }, (_, i) => {
            const y = size * 0.2 + (i * size * 0.6) / Math.max(1, nW - 1);
            const ph = hash01(i, S) * Math.PI;
            let d = `M${n1(size * 0.98)} ${n1(y)}`;
            for (let x = 0; x <= waveLen; x += 4) d += `L${n1(size * 0.98 + x)} ${n1(y + Math.sin(x / (size * 0.12) + ph) * size * 0.045)}`;
            return <path key={i} d={d} fill="none" strokeWidth={1.6} strokeLinecap="round" />;
          })}
        </g>
      </svg>
    </div>
  );
}
