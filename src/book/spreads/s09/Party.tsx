'use client';

import type { CSSProperties } from 'react';

import { elevation, faceBackground, hash01, Paper, seedOf, ShadowPath, tex } from '@/kit';

/* ───────────────────────── birthday card ───────────────────────── */

const SPARKLE = 'M10 0C10.8 6 14 9.2 20 10 14 10.8 10.8 14 10 20 9.2 14 6 10.8 0 10 6 9.2 9.2 6 10 0Z';
const HEART = 'M17 28.6C15.7 27.3 2 19.5 2 10.2 2 5.3 5.6 2 9.6 2c3.2 0 5.6 1.8 7.4 4.4C18.8 3.8 21.2 2 24.4 2 28.4 2 32 5.3 32 10.2 32 19.5 18.3 27.3 17 28.6Z';

/** gold-foil sparkles + tiny printed hearts, placed in the card's margins (fractions of w / h) */
const FOILS: { kind: 'sparkle' | 'heart'; fx: number; fy: number; s: number; r?: number }[] = [
  { kind: 'sparkle', fx: 0.12, fy: 0.13, s: 17 },
  { kind: 'sparkle', fx: 0.2, fy: 0.08, s: 9 },
  { kind: 'sparkle', fx: 0.83, fy: 0.12, s: 12 },
  { kind: 'heart', fx: 0.9, fy: 0.24, s: 9, r: 12 },
  { kind: 'sparkle', fx: 0.85, fy: 0.8, s: 18 },
  { kind: 'sparkle', fx: 0.77, fy: 0.88, s: 8 },
  { kind: 'heart', fx: 0.1, fy: 0.84, s: 10, r: -14 },
  { kind: 'sparkle', fx: 0.16, fy: 0.74, s: 8 },
];

/**
 * A folded greeting card lying on the page: deckle-edged cream card stock, the inside sheet peeking out at the
 * fore-edge, a gold-foil double rule, hand-lettered "happy birthday, babygirl", gold-foil sparkles and tiny hearts.
 */
export function BirthdayCard({ x, y, w = 300, h = 340, rotate = 0, z }: { x: number; y: number; w?: number; h?: number; rotate?: number; z?: number }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: z }}>
      {/* the inside sheet, a hair larger, seen at the fore-edge */}
      <Paper x={5} y={4} w={w} h={h} kind="cool" seed="bday-inside" elevation={2} rotate={rotate} />
      <Paper w={w} h={h} kind="rough" torn={{ right: 4 }} edge="deckle" depth={3} rim={1.2} seed="bday-front" elevation={1} rotate={rotate} tone="#f8efe6">
        {/* fold at the spine (left): the card bends up a little */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(60,40,25,0.16) 0%, rgba(60,40,25,0.05) 3%, rgba(255,255,255,0.18) 5%, rgba(255,255,255,0) 14%)' }} />
        {/* gold foil double rule */}
        <div style={{ position: 'absolute', inset: 14, border: '1.6px solid #b8933f', borderRadius: 2, opacity: 0.85 }} />
        <div style={{ position: 'absolute', inset: 19, border: '0.7px solid #b8933f', borderRadius: 1, opacity: 0.75 }} />
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0 }} aria-hidden>
          <defs>
            <linearGradient id="bday-foil" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6e2a6" />
              <stop offset="0.45" stopColor="#c9a256" />
              <stop offset="0.7" stopColor="#f0d58f" />
              <stop offset="1" stopColor="#a67c33" />
            </linearGradient>
          </defs>
          {FOILS.map((f, i) =>
            f.kind === 'sparkle' ? (
              <path key={i} d={SPARKLE} fill="url(#bday-foil)" stroke="#8a6526" strokeOpacity={0.35} strokeWidth={0.6} transform={`translate(${(f.fx * w - f.s / 2).toFixed(1)} ${(f.fy * h - f.s / 2).toFixed(1)}) scale(${(f.s / 20).toFixed(3)})`} />
            ) : (
              <path key={i} d={HEART} fill="#b3262d" transform={`translate(${(f.fx * w - f.s / 2).toFixed(1)} ${(f.fy * h - f.s / 2).toFixed(1)}) rotate(${f.r ?? 0} ${f.s / 2} ${f.s / 2}) scale(${(f.s / 34).toFixed(3)})`} />
            ),
          )}
        </svg>
        <div className="font-script" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.17, textAlign: 'center', fontSize: w * 0.2, lineHeight: 1, color: '#5a1219', whiteSpace: 'nowrap' }}>
          happy birthday,
        </div>
        <div className="font-script" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.4, textAlign: 'center', fontSize: w * 0.31, lineHeight: 1, color: '#a3161c', whiteSpace: 'nowrap' }}>
          babygirl
        </div>
        <svg viewBox="0 0 100 40" width={w * 0.42} height={w * 0.168} style={{ position: 'absolute', left: w * 0.29, top: h * 0.74 }} aria-hidden>
          <path d="M4 22 C 24 14, 38 30, 50 20 C 62 10, 76 28, 96 18" fill="none" stroke="#b8933f" strokeWidth={1.4} strokeLinecap="round" />
          <path d="M50 30 C 47 27, 42 24, 42 20 C 42 17, 45 15.5, 47.5 16.5 C 49 17, 50 18.5, 50 18.5 C 50 18.5, 51 17, 52.5 16.5 C 55 15.5, 58 17, 58 20 C 58 24, 53 27, 50 30 Z" fill="#a3161c" />
        </svg>
      </Paper>
    </div>
  );
}

/* ───────────────────────── gift tag ───────────────────────── */

/**
 * A kraft gift tag on a loop of twine: clipped corners at the hole end, a white reinforcement ring round the
 * punched hole, handwriting on it. The twine wanders off the tag and lies on the page.
 */
export function GiftTag({ x, y, w = 172, h = 94, rotate = 0, z, lines }: { x: number; y: number; w?: number; h?: number; rotate?: number; z?: number; lines: [string, string] }) {
  const c = h * 0.3;
  const outline = `M${c} 0H${w}V${h}H${c}L0 ${h - c}V${c}Z`;
  const hx = h * 0.3;
  const hy = h / 2;
  const twine = `M${hx} ${hy}C${hx - 16} ${hy - 2} ${-26} ${hy - 22} ${-40} ${-6}C${-52} ${-22} ${-30} ${-52} ${-8} ${-40}C${10} ${-30} ${-6} ${-12} ${-26} ${-16}`;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: z, transform: rotate ? `rotate(${rotate}deg)` : undefined, pointerEvents: 'none' }}>
      <ShadowPath d={outline} w={w} h={h} level={1} rotate={rotate} />
      <div style={{ position: 'absolute', inset: 0, clipPath: `path('${outline}')`, ...faceBackground({ kind: 'kraft', w, h, seed: 'gift-tag' }) }}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(150deg, rgba(255,255,255,0.12), rgba(255,255,255,0) 50%, rgba(60,35,10,0.08))' }} />
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }} aria-hidden>
        {/* reinforcement ring + the punched hole (the page shows through) */}
        <circle cx={hx} cy={hy} r={h * 0.13} fill="#f4efe6" stroke="rgba(80,55,30,0.25)" strokeWidth={0.6} />
        <circle cx={hx} cy={hy} r={h * 0.065} fill="#e9d3cc" stroke="rgba(60,35,15,0.45)" strokeWidth={0.7} />
        {/* twine: two twisted strands */}
        <path d={twine} fill="none" stroke="rgba(38,26,18,0.18)" strokeWidth={3.2} strokeLinecap="round" transform="translate(0.8 2)" />
        <path d={twine} fill="none" stroke="#b08657" strokeWidth={2.4} strokeLinecap="round" />
        <path d={twine} fill="none" stroke="#e2c89f" strokeWidth={1} strokeDasharray="2.2 2.6" strokeLinecap="round" />
        <path d={`M${hx} ${hy}C${hx + 2} ${hy + 8} ${hx - 6} ${hy + 14} ${hx - 14} ${hy + 10}`} fill="none" stroke="#b08657" strokeWidth={2.2} strokeLinecap="round" />
      </svg>
      <div className="font-hand" style={{ position: 'absolute', left: h * 0.56, top: h * 0.14, fontSize: 15, lineHeight: 1.5, color: '#2b1d14', whiteSpace: 'nowrap', transform: 'rotate(-2deg)' }}>
        <div>{lines[0]}</div>
        <div style={{ marginLeft: 8 }}>{lines[1]}</div>
      </div>
    </div>
  );
}

/* ───────────────────────── paper confetti ───────────────────────── */

const CONFETTI = ['#a3161c', '#c9a45c', '#f4efea', '#1f2a54', '#e7b3b6', '#8b1a1f', '#d9b768'];

/** a scatter of punched paper confetti (dots, slips, tiny stars) lying flat with hairline shadows */
export function Confetti({ x, y, w, h, n = 28, seed = 'confetti', z, style }: { x: number; y: number; w: number; h: number; n?: number; seed?: string; z?: number; style?: CSSProperties }) {
  const S = seedOf(seed);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: z, pointerEvents: 'none', ...style }}>
      {Array.from({ length: n }, (_, i) => {
        const a = hash01(i, S);
        const b = hash01(i + 100, S);
        const k = hash01(i + 200, S);
        const r = Math.round(hash01(i + 300, S) * 180);
        const c = CONFETTI[i % CONFETTI.length];
        const kind = k < 0.45 ? 'dot' : k < 0.85 ? 'slip' : 'star';
        const s = 5 + hash01(i + 400, S) * 5;
        const base: CSSProperties = {
          position: 'absolute',
          left: a * w,
          top: b * h,
          transform: `rotate(${r}deg)`,
          boxShadow: elevation(0, r),
        };
        if (kind === 'dot') return <div key={i} style={{ ...base, width: s * 1.3, height: s * 1.3, borderRadius: '50%', background: c, backgroundImage: `url(${tex('paper-fibre')})`, backgroundSize: '80px', backgroundBlendMode: 'overlay' }} />;
        if (kind === 'slip') return <div key={i} style={{ ...base, width: s * 2.2, height: s * 0.85, background: c, backgroundImage: `url(${tex('paper-fibre')})`, backgroundSize: '80px', backgroundBlendMode: 'overlay' }} />;
        return (
          <svg key={i} viewBox="0 0 20 20" width={s * 1.8} height={s * 1.8} style={{ ...base, boxShadow: undefined, overflow: 'visible' }} aria-hidden>
            <path d="M10 1 L12.4 7.2 L19 7.6 L13.9 11.8 L15.6 18.3 L10 14.6 L4.4 18.3 L6.1 11.8 L1 7.6 L7.6 7.2 Z" fill="#c9a45c" stroke="rgba(60,40,10,.35)" strokeWidth={0.5} />
          </svg>
        );
      })}
    </div>
  );
}
