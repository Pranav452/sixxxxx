'use client';

import type { CSSProperties, ReactNode } from 'react';

import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story, type Chapter } from '@/content/story';
import { elevation, hash01, seedOf, SHADOW_RGB, svgShadow, type Seed } from '@/kit';

/**
 * Small helpers shared by the PAGES-B spreads (s04–s07). Everything is in page design px (640×960).
 */

/** a photo by id (falls back to the first photo so a typo can never crash a page) */
export const ph = (id: string): PhotoMeta => photo(id) ?? photos[0];

/** a month's chapter from story.ts (paragraphs are used verbatim) */
export const chapter = (id: string): Chapter => story.chapters.find((c) => c.id === id) ?? story.chapters[0];

/**
 * Layout ascent / descent (em) of the hand fonts, measured in the browser (canvas fontBoundingBox*).
 * CSS puts a line's baseline at  L/2 + (asc − desc)/2 · size  from the top of its line box.
 */
const METRICS = {
  hand: [1.3, 0.85],
  script: [0.91, 0.62],
  marker: [0.75, 0.25],
  type: [0.7, 0.3],
  display: [0.92, 0.29],
  news: [0.76, 0.24],
} as const;
export type MetricFont = keyof typeof METRICS;

/** distance from the top of a line box to the text baseline (design px) */
export function baselineOffset(font: MetricFont, size: number, lineHeightPx: number) {
  const [a, d] = METRICS[font];
  return lineHeightPx / 2 + ((a - d) / 2) * size;
}

/**
 * The `y` to give a <Handwriting> block so its first baseline lands on `ruleY` (ink sits a hair above the rule).
 * Use lineHeight = gap / size so every following line lands on the next rule.
 */
export function onRule(font: MetricFont, size: number, gap: number, ruleY: number, lift = 1.5) {
  return ruleY - baselineOffset(font, size, gap) - lift;
}

/** absolute box helper */
export const box = (x: number, y: number, w?: number, h?: number, extra?: CSSProperties): CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  width: w,
  height: h,
  ...extra,
});

/**
 * A wooden matchstick used as a label (pin spread 04: "04/01/05 – NEW YORK"): pale pine stick with grain,
 * a glossy red head, typewriter print along the stick, a soft shadow on the page.
 */
export function MatchLabel({
  x,
  y,
  w = 330,
  h = 24,
  rotate = 0,
  text,
  head = '#b3171d',
  z,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  rotate?: number;
  text: string;
  head?: string;
  z?: number;
}) {
  const hw = h * 1.32; // the head is a little fatter than the stick
  return (
    <div style={{ ...box(x, y, w, h), transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z }}>
      {/* stick */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: w - hw * 1.1,
          height: h,
          borderRadius: `${h * 0.18}px ${h * 0.1}px ${h * 0.1}px ${h * 0.18}px`,
          background: [
            'linear-gradient(180deg, rgba(255,255,255,.55) 0%, rgba(255,255,255,0) 30%, rgba(0,0,0,0) 62%, rgba(90,58,24,.28) 100%)',
            'repeating-linear-gradient(90deg, rgba(150,104,52,0) 0 23px, rgba(150,104,52,.16) 23px 24px, rgba(150,104,52,0) 24px 61px, rgba(150,104,52,.1) 61px 63px)',
            'linear-gradient(90deg, #e9cfa3, #f0dbb4 40%, #e6c998)',
          ].join(', '),
          boxShadow: elevation(2, rotate),
        }}
      />
      {/* print along the stick */}
      <div
        className="font-type"
        style={{
          position: 'absolute',
          left: h * 0.8,
          right: hw * 1.6,
          top: 0,
          height: h,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: h * 0.62,
          letterSpacing: '0.08em',
          color: 'rgba(48,36,26,.88)',
          whiteSpace: 'nowrap',
          textShadow: '0 0 .5px rgba(48,36,26,.6)',
        }}
      >
        {text}
      </div>
      {/* red head: an elongated, slightly rough dipped tip */}
      <div
        style={{
          position: 'absolute',
          right: 0,
          top: (h - hw) / 2,
          width: hw * 1.55,
          height: hw,
          borderRadius: '42% 58% 58% 42% / 50% 50% 50% 50%',
          backgroundColor: head,
          backgroundImage: [
            'radial-gradient(55% 40% at 42% 30%, rgba(255,235,225,.38) 0%, rgba(255,235,225,0) 60%)',
            'radial-gradient(120% 100% at 50% 40%, rgba(0,0,0,0) 45%, rgba(50,0,4,.55) 100%)',
            'url(/tex/grain.webp)',
          ].join(', '),
          backgroundSize: '100% 100%, 100% 100%, 90px 90px',
          backgroundBlendMode: 'normal, normal, overlay',
          boxShadow: `${elevation(2, rotate)}, inset 0 -1.5px 2px rgba(60,0,0,.3)`,
        }}
      />
    </div>
  );
}

/**
 * Rubber-stamp impression in slightly uneven ink (a boxed word like ADVENTURES / AIR MAIL), drawn as SVG with a
 * grain mask so the ink skips like a real stamp. No filters.
 */
export function InkStamp({
  x,
  y,
  text,
  sub,
  w = 230,
  h = 64,
  rotate = -8,
  color = '#a3161c',
  opacity = 0.82,
  seed = 1,
  z,
  font = 'var(--font-news)',
}: {
  x: number;
  y: number;
  text: string;
  sub?: string;
  w?: number;
  h?: number;
  rotate?: number;
  color?: string;
  opacity?: number;
  seed?: Seed;
  z?: number;
  font?: string;
}) {
  const S = seedOf(seed);
  const id = `ink${S}`;
  const fs = sub ? h * 0.42 : h * 0.52;
  return (
    <div style={{ ...box(x, y, w, h), transform: `rotate(${rotate}deg)`, zIndex: z, opacity, pointerEvents: 'none' }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <mask id={id} maskUnits="userSpaceOnUse" x={-8} y={-8} width={w + 16} height={h + 16}>
            <rect x={-8} y={-8} width={w + 16} height={h + 16} fill="#fff" />
            <image
              href="/tex/grain.webp"
              x={-hash01(1, S) * 300}
              y={-hash01(2, S) * 300}
              width={700}
              height={700}
              opacity={0.75}
              style={{ mixBlendMode: 'multiply' }}
            />
            <rect x={-8} y={-8} width={w + 16} height={h + 16} fill={`url(#${id}g)`} />
          </mask>
          <linearGradient id={`${id}g`} x1={hash01(3, S)} y1="0" x2={1 - hash01(3, S)} y2="1">
            <stop offset="0" stopColor="#000" stopOpacity={0} />
            <stop offset="0.6" stopColor="#000" stopOpacity={0.12} />
            <stop offset="1" stopColor="#000" stopOpacity={0.42} />
          </linearGradient>
        </defs>
        <g mask={`url(#${id})`} fill={color} stroke={color}>
          <rect x={1.5} y={1.5} width={w - 3} height={h - 3} rx={h * 0.08} fill="none" strokeWidth={3} />
          <rect x={6.5} y={6.5} width={w - 13} height={h - 13} rx={h * 0.05} fill="none" strokeWidth={1.2} />
          <text
            x={w / 2}
            y={sub ? h * 0.5 : h * 0.5 + fs * 0.36}
            textAnchor="middle"
            stroke="none"
            style={{ fontFamily: font, fontSize: fs, fontWeight: 700, letterSpacing: `${fs * 0.12}px` }}
          >
            {text}
          </text>
          {sub && (
            <text
              x={w / 2}
              y={h * 0.8}
              textAnchor="middle"
              stroke="none"
              style={{ fontFamily: font, fontSize: h * 0.2, letterSpacing: `${h * 0.05}px` }}
            >
              {sub}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}

/** a plain absolutely-positioned layer (for page-level art) */
export function Layer({ style, children }: { style?: CSSProperties; children?: ReactNode }) {
  return <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...style }}>{children}</div>;
}

/**
 * An aluminium soda-can pull tab (pin spread 04 tapes one down with gingham washi): brushed metal with an
 * embossed rim, the rivet tongue and the finger hole cut through so the page shows, a small cast shadow.
 */
export function PullTab({ x, y, w = 66, rotate = 0, z }: { x: number; y: number; w?: number; rotate?: number; z?: number }) {
  const k = w / 64;
  const H = 104 * k;
  const outer = 'M32 0C50 0 60 10 60 26L62 70C64 92 50 104 32 104C14 104 0 92 2 70L4 26C4 10 14 0 32 0Z';
  const finger = 'M32 47C46 47 52 58 52 70C52 84 44 93 32 93C20 93 12 84 12 70C12 58 18 47 32 47Z';
  const slot = 'M20 22Q32 12 44 22L42 36Q32 30 22 36Z';
  const d = `${outer}${finger}${slot}`;
  const id = `pt${Math.round(x * 7 + y * 13)}`;
  const sh = svgShadow(2, rotate);
  return (
    <div style={{ ...box(x, y, w, H), transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}>
      <svg width={w} height={H} viewBox="0 0 64 104" style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f4f5f6" />
            <stop offset="0.28" stopColor="#b8bcc2" />
            <stop offset="0.5" stopColor="#e9ebee" />
            <stop offset="0.74" stopColor="#8e939a" />
            <stop offset="1" stopColor="#c9ccd1" />
          </linearGradient>
        </defs>
        <g transform={`translate(${(sh.dx / k).toFixed(2)} ${(sh.dy / k).toFixed(2)})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`} fillRule="evenodd">
          {sh.layers.map(([sw, a], i) =>
            sw === 0 ? (
              <path key={i} d={d} fillOpacity={a} stroke="none" />
            ) : (
              <path key={i} d={d} fill="none" strokeOpacity={a} strokeWidth={sw / k} strokeLinejoin="round" />
            ),
          )}
        </g>
        <path d={d} fill={`url(#${id}m)`} fillRule="evenodd" />
        {/* embossed rim: lit edge top-left, dark edge bottom-right */}
        <path d={outer} fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.2} transform="translate(-0.4 -0.4)" />
        <path d={outer} fill="none" stroke="#4d5157" strokeOpacity={0.45} strokeWidth={1} transform="translate(0.5 0.6)" />
        <path d={finger} fill="none" stroke="#3f4349" strokeOpacity={0.55} strokeWidth={1.6} />
        <path d={finger} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.9} transform="translate(0.6 0.8)" />
        <path d={slot} fill="none" stroke="#3f4349" strokeOpacity={0.5} strokeWidth={1.2} />
        <path d="M8 40Q32 34 56 40" fill="none" stroke="#5a5f66" strokeOpacity={0.35} strokeWidth={1.4} />
        <circle cx={32} cy={8} r={2.4} fill="#8f949b" />
      </svg>
    </div>
  );
}
