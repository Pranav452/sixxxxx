'use client';

import { useId } from 'react';

import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW, SvgSoftShadow } from './shared/shadow';
import { r2, rngFrom } from './shared/rng';
import { heartPath } from './shared/shapes';
import { TEX } from './shared/tex';
import type { ObjectPhotoInput, ObjectPlacement } from './shared/types';

export type MatchTip = 'red' | 'green' | 'black' | 'blue' | 'white';

const TIP: Record<MatchTip, { hi: string; mid: string; lo: string; speck: string }> = {
  red: { hi: '#d8473c', mid: '#ab231f', lo: '#6c1210', speck: '#4a0b0a' },
  green: { hi: '#3f9a73', mid: '#1f6b4c', lo: '#0f3f2c', speck: '#0b2a1d' },
  black: { hi: '#55504c', mid: '#2a2725', lo: '#121110', speck: '#000' },
  blue: { hi: '#4c6fc0', mid: '#27428a', lo: '#152552', speck: '#0b1530' },
  white: { hi: '#fbf6ea', mid: '#e4dccb', lo: '#b8ab92', speck: '#8d7f66' },
};

/** shared <defs> for match sticks / heads inside one svg */
function MatchDefs({ id, tip }: { id: string; tip: MatchTip }) {
  const t = TIP[tip];
  return (
    <>
      <linearGradient id={`wood${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c9a56f" />
        <stop offset=".18" stopColor="#f3e2bf" />
        <stop offset=".55" stopColor="#e6cc9b" />
        <stop offset="1" stopColor="#b48c55" />
      </linearGradient>
      <radialGradient id={`head${id}`} cx="45%" cy="38%" r="70%">
        <stop offset="0" stopColor={t.hi} />
        <stop offset=".55" stopColor={t.mid} />
        <stop offset="1" stopColor={t.lo} />
      </radialGradient>
      <radialGradient id={`char${id}`} cx="45%" cy="40%" r="70%">
        <stop offset="0" stopColor="#3a3330" />
        <stop offset=".6" stopColor="#1a1716" />
        <stop offset="1" stopColor="#0b0a09" />
      </radialGradient>
    </>
  );
}

/** one wooden match along +x from (0,0): stick then head; drawn in local units */
function MatchGlyph({
  id,
  len,
  t,
  burnt = false,
  seed = 1,
  shadow = true,
}: {
  id: string;
  len: number;
  t: number;
  burnt?: boolean;
  seed?: number;
  shadow?: boolean;
}) {
  const rnd = rngFrom(seed);
  const hl = t * 3.1;
  const hx = len - hl;
  const bulge = 0.86 + rnd() * 0.12;
  const head = `M${r2(hx)} ${r2(-t * 0.5)} C${r2(hx + hl * 0.35)} ${r2(-t * bulge)} ${r2(len - hl * 0.12)} ${r2(-t * bulge)} ${r2(len)} ${r2(-t * 0.2)} C${r2(len + hl * 0.1)} 0 ${r2(len + hl * 0.1)} 0 ${r2(len)} ${r2(t * 0.2)} C${r2(len - hl * 0.12)} ${r2(t * bulge)} ${r2(hx + hl * 0.35)} ${r2(t * bulge)} ${r2(hx)} ${r2(t * 0.5)} Z`;
  const stick = `M0 ${r2(-t / 2)} H${r2(hx + hl * 0.2)} V${r2(t / 2)} H0 Z`;
  const specks = Array.from({ length: 5 }, () => [hx + hl * (0.2 + rnd() * 0.7), (rnd() - 0.5) * t * 1.1, t * (0.05 + rnd() * 0.07)]);
  return (
    <g>
      {shadow && (
        <>
          <SvgSoftShadow d={stick} dx={t * 0.15} dy={t * 0.45} blur={t * 0.55} opacity={0.3} steps={4} />
          <SvgSoftShadow d={head} dx={t * 0.15} dy={t * 0.5} blur={t * 0.6} opacity={0.35} steps={4} />
        </>
      )}
      <path d={stick} fill={`url(#wood${id})`} />
      {/* grain */}
      <path d={`M${r2(t * 0.6)} ${r2(-t * 0.12)} H${r2(hx * (0.55 + rnd() * 0.3))}`} stroke="rgba(120,80,30,.22)" strokeWidth={t * 0.06} />
      <path d={`M${r2(t * 2)} ${r2(t * 0.2)} H${r2(hx * (0.4 + rnd() * 0.4))}`} stroke="rgba(120,80,30,.16)" strokeWidth={t * 0.05} />
      {/* cut end */}
      <rect x="0" y={-t / 2} width={t * 0.25} height={t} fill="rgba(110,70,30,.35)" />
      {burnt ? (
        <>
          <path d={`M${r2(hx - hl * 0.8)} ${r2(-t / 2)} H${r2(hx + hl * 0.2)} V${r2(t / 2)} H${r2(hx - hl * 0.8)} Z`} fill="#2b211b" opacity=".9" />
          <path d={`M${r2(hx - hl * 1.4)} ${r2(-t / 2)} H${r2(hx - hl * 0.8)} V${r2(t / 2)} H${r2(hx - hl * 1.4)} Z`} fill="#7a5532" opacity=".6" />
          <path d={head} fill={`url(#char${id})`} transform={`scale(0.92 0.8) translate(${r2(len * 0.06)} 0)`} />
        </>
      ) : (
        <>
          <path d={head} fill={`url(#head${id})`} />
          {specks.map(([sx, sy, sr], k) => (
            <circle key={k} cx={r2(sx)} cy={r2(sy)} r={r2(sr)} fill={TIP.red.speck} opacity=".35" />
          ))}
          <ellipse cx={r2(hx + hl * 0.5)} cy={r2(-t * 0.38)} rx={r2(hl * 0.28)} ry={r2(t * 0.16)} fill="#fff" opacity=".38" />
          <path d={head} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth={t * 0.06} />
        </>
      )}
    </g>
  );
}

/* ───────────────────────────── single match ───────────────────────────── */

export interface MatchProps extends ObjectPlacement {
  /** length in design px (default 150) */
  length?: number;
  tip?: MatchTip;
  burnt?: boolean;
  /** handwriting along the stick (e.g. a date) */
  text?: string;
  ink?: string;
}

/** A single wooden match lying on the page — optionally with a date written along it. */
export function Match({ length: lengthIn, tip = 'red', burnt = false, text, ink = '#3b3a5a', ...place }: MatchProps) {
  const length = lengthIn ?? place.w ?? 150;
  const id = useId().replace(/:/g, '');
  const t = Math.max(3, length / 24);
  const H = t * 3;
  return (
    <div style={placeStyle(place, length, H)} aria-hidden>
      <svg width={length + t} height={H + t} viewBox={`0 ${-H / 2} ${length + t} ${H + t}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <defs>
          <MatchDefs id={id} tip={tip} />
        </defs>
        <MatchGlyph id={id} len={length} t={t} burnt={burnt} seed={length} />
      </svg>
      {text && (
        <div
          style={{
            position: 'absolute',
            left: t * 3,
            width: length - t * 7,
            top: H / 2 - t * 0.95,
            height: t * 1.6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-hand)',
            fontSize: t * 0.95,
            color: ink,
            whiteSpace: 'nowrap',
            letterSpacing: '0.04em',
            opacity: 0.82,
          }}
        >
          {text}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────── matchbox ───────────────────────────── */

export interface MatchboxProps extends ObjectPlacement {
  /** sleeve width in design px (default 140). The open drawer adds width on the left. */
  width?: number;
  /** sleeve height ÷ width (default 0.68; use ~0.28 for a long fireplace box, then rotate 90) */
  aspect?: number;
  /** how far the drawer is slid out, 0–1 (default 0.42) */
  open?: number;
  tip?: MatchTip;
  /** printed photo on the sleeve */
  photo?: ObjectPhotoInput;
  /** printed text on the sleeve (when no photo), e.g. '12.06.26' */
  label?: string;
  /** small second line */
  sub?: string;
  /** sleeve colour */
  cover?: string;
  /** label ink colour */
  ink?: string;
  /** label typeface */
  font?: 'script' | 'type' | 'display';
  /** number of matches in the drawer */
  count?: number;
  seed?: number;
}

/** A sliding matchbox, drawer half out, wooden matches inside; the sleeve carries a photo or a printed label. */
export function Matchbox({
  width: widthIn,
  aspect = 0.68,
  open = 0.5,
  tip = 'red',
  photo,
  label,
  sub,
  cover = '#1d1a18',
  ink = '#efe2c7',
  font = 'script',
  count,
  seed = 7,
  ...place
}: MatchboxProps) {
  const width = widthIn ?? place.w ?? 140;
  const id = useId().replace(/:/g, '');
  const Ws = width;
  const Hs = Math.round(width * aspect);
  const slide = Ws * 0.62 * Math.max(0, Math.min(1, open));
  const W = Ws + slide;
  const wall = Math.max(2, Hs * 0.045);
  const inner = Hs - wall * 2;
  // matches lie along the box; how many fit side by side depends on the box's short side
  const n = count ?? Math.max(4, Math.round(inner / Math.max(5.5, Math.min(11, Math.min(Hs, Ws * 0.7) / 10))));
  const pitch = inner / n;
  // a match head is ~1.8× the stick, so keep sticks at about half the pitch → heads just touch, sticks show gaps
  const t = Math.min(pitch * 0.5, Ws / 26);
  const rnd = rngFrom(seed);
  const len = Ws * 0.9;
  const matches = Array.from({ length: n }, (_, k) => ({
    y: wall + pitch * (k + 0.5) + (rnd() - 0.5) * pitch * 0.12,
    dx: (rnd() - 0.5) * t * 2.2,
    rot: (rnd() - 0.5) * 1.6,
    seed: Math.floor(rnd() * 1000),
  }));
  const fam = font === 'script' ? 'var(--font-script)' : font === 'type' ? 'var(--font-type)' : 'var(--font-display)';

  return (
    <div style={placeStyle(place, W, Hs)} aria-hidden>
      {/* drawer (tray) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: Hs * 0.02,
          width: Ws * 0.97,
          height: Hs * 0.96,
          background: '#cfc3ad',
          borderRadius: 1.5,
          boxShadow: OBJ_SHADOW.thin,
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${TEX.speckle})`, backgroundSize: '90px', opacity: 0.25 }} />
        {/* inner floor + walls */}
        <div
          style={{
            position: 'absolute',
            inset: wall,
            background: 'linear-gradient(180deg, #b9ab92, #cbbea6 30%, #c6b89e)',
            boxShadow: `inset ${wall * 0.4}px ${wall * 0.5}px ${wall}px rgba(60,40,20,.45)`,
          }}
        />
        <svg width={Ws} height={Hs} viewBox={`0 0 ${Ws} ${Hs}`} style={{ position: 'absolute', left: 0, top: -Hs * 0.02 }}>
          <defs>
            <MatchDefs id={id} tip={tip} />
          </defs>
          {matches.map((m, k) => (
            <g key={k} transform={`translate(${r2(wall + t * 0.4 + len + m.dx)} ${r2(m.y)}) rotate(${r2(180 + m.rot)})`}>
              <MatchGlyph id={id} len={len} t={t} seed={m.seed} />
            </g>
          ))}
        </svg>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: wall, background: 'linear-gradient(90deg, #d8ccb6, #bfb199)' }} />
      </div>

      {/* sleeve */}
      <div
        style={{
          position: 'absolute',
          left: slide,
          top: 0,
          width: Ws,
          height: Hs,
          borderRadius: 1.5,
          background: cover,
          boxShadow: `${OBJ_SHADOW.mid}, -${Ws * 0.012}px 0 ${Ws * 0.03}px rgba(0,0,0,.35)`,
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${TEX.fibre})`, backgroundSize: '160px', opacity: 0.14 }} />
        {/* striker strips peeking along the long edges */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(1.2, Hs * 0.018), background: '#4a2f22' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: Math.max(1.2, Hs * 0.018), background: '#4a2f22' }} />
        {photo ? (
          <ObjPhoto
            photo={photo}
            w={Ws - Hs * 0.1}
            h={Hs * 0.88}
            grade="vintage"
            grain={0.12}
            style={{ position: 'absolute', left: Hs * 0.05, top: Hs * 0.06, boxShadow: '0 0 0 0.6px rgba(0,0,0,.6)' }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: Math.min(Ws, Hs) * 0.07,
              border: `0.8px solid ${ink}`,
              outline: `0.5px solid ${ink}`,
              outlineOffset: Math.min(Ws, Hs) * 0.025,
              opacity: 0.85,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: ink,
              textAlign: 'center',
              gap: Hs * 0.02,
            }}
          >
            <svg width={Hs * 0.16} height={Hs * 0.14} viewBox="0 0 10 9">
              <path d={heartPath(0, 0, 10, 9)} fill={ink} opacity=".9" />
            </svg>
            {label && (
              <div style={{ fontFamily: fam, fontSize: Math.min(Ws * 0.16, Hs * 0.3), lineHeight: 1, whiteSpace: 'nowrap' }}>{label}</div>
            )}
            {sub && (
              <div style={{ fontFamily: 'var(--font-ui)', fontSize: Math.min(Ws, Hs) * 0.07, fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase' }}>
                {sub}
              </div>
            )}
          </div>
        )}
        {/* cardboard light + worn edges */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(255,255,255,.12), transparent 40%, rgba(0,0,0,.14))' }} />
        <div style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 0.7px rgba(255,255,255,.16), inset 0 0 2px rgba(255,255,255,.12)' }} />
      </div>
    </div>
  );
}

/* ───────────────────────────── matchbook ───────────────────────────── */

export interface MatchbookProps extends ObjectPlacement {
  /** width in design px (default 110; height = 1.42 × width) */
  width?: number;
  /** closed shows the printed cover; open shows the comb of paper matches */
  open?: boolean;
  /** cover text, e.g. '12.06.26' */
  label?: string;
  /** small line under the label */
  sub?: string;
  /** cover colour */
  color?: string;
  /** print colour (gold foil look by default) */
  ink?: string;
  tip?: MatchTip;
  photo?: ObjectPhotoInput;
  font?: 'script' | 'type' | 'display' | 'bodoni';
}

/** A folded paper matchbook — printed cover with striker strip and staple, or open on its comb of matches. */
export function Matchbook({
  width: widthIn,
  open = false,
  label = '12.06.26',
  sub = 'mimus & pranav',
  color = '#6b1219',
  ink = '#e7c98a',
  tip = 'red',
  photo,
  font = 'display',
  ...place
}: MatchbookProps) {
  const width = widthIn ?? place.w ?? 110;
  const id = useId().replace(/:/g, '');
  const W = width;
  const H = Math.round(W * 1.42);
  const flapH = H * 0.2;
  const fam =
    font === 'script' ? 'var(--font-script)' : font === 'type' ? 'var(--font-type)' : font === 'bodoni' ? 'var(--font-bodoni)' : 'var(--font-display)';
  const card = (extra: object = {}) => ({
    position: 'absolute' as const,
    background: color,
    overflow: 'hidden' as const,
    ...extra,
  });

  const flap = (
    <div style={card({ left: 0, right: 0, bottom: 0, height: flapH, borderRadius: '0 0 2px 2px', boxShadow: `0 -${H * 0.01}px ${H * 0.02}px rgba(0,0,0,.28)` })}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${TEX.fibre})`, backgroundSize: '140px', opacity: 0.14 }} />
      {/* striker */}
      <div
        style={{
          position: 'absolute',
          left: W * 0.06,
          right: W * 0.06,
          top: flapH * 0.3,
          height: flapH * 0.34,
          background: '#3d2a20',
          backgroundImage: `url(${TEX.speckle})`,
          backgroundSize: '60px',
          borderRadius: 1,
          boxShadow: 'inset 0 0.5px 1px rgba(0,0,0,.6)',
        }}
      />
      {/* staple */}
      <div
        style={{
          position: 'absolute',
          left: W * 0.5 - W * 0.09,
          top: flapH * 0.72,
          width: W * 0.18,
          height: Math.max(1.5, flapH * 0.1),
          borderRadius: 1,
          background: 'linear-gradient(180deg, #f4f3ef, #8f8d88)',
          boxShadow: '0 0.6px 0.8px rgba(0,0,0,.5)',
        }}
      />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,255,255,.1), rgba(0,0,0,.15))' }} />
    </div>
  );

  if (open) {
    const n = 10;
    const combTop = H * 0.3;
    const sw = (W * 0.84) / n;
    const missing = new Set([2, 7]);
    return (
      <div style={placeStyle(place, W, H)} aria-hidden>
        {/* inside of the cover, folded up */}
        <div style={card({ left: 0, right: 0, top: 0, height: H * 0.34, background: '#ece4d4', borderRadius: '2px 2px 0 0', boxShadow: OBJ_SHADOW.thin })}>
          <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${TEX.fibre})`, backgroundSize: '140px', opacity: 0.2 }} />
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.06, background: 'linear-gradient(180deg, transparent, rgba(0,0,0,.12))' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.09, textAlign: 'center', fontFamily: 'var(--font-hand)', fontSize: W * 0.08, color: '#3b3a5a' }}>
            {sub}
          </div>
        </div>
        {/* body behind the comb */}
        <div style={card({ left: 0, right: 0, top: H * 0.34, bottom: 0, boxShadow: OBJ_SHADOW.thin })}>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,.05) 40%)' }} />
        </div>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <MatchDefs id={id} tip={tip} />
            <linearGradient id={`pm${id}`} x1="0" x2="1">
              <stop offset="0" stopColor="#d9d2c4" />
              <stop offset=".5" stopColor="#f4efe4" />
              <stop offset="1" stopColor="#cfc7b7" />
            </linearGradient>
          </defs>
          {/* two combs: the back one sits a little higher and in shadow, the front one in light; two torn out */}
          {[1, 0].map((layer) =>
            Array.from({ length: n }, (_, k) => {
              const x = W * 0.08 + k * sw + (layer ? sw * 0.5 : 0);
              if (layer && k === n - 1) return null;
              const base = H - flapH - H * 0.01;
              if (!layer && missing.has(k))
                return (
                  <path
                    key={`${layer}-${k}`}
                    d={`M${r2(x + sw * 0.1)} ${r2(base)} V${r2(base - H * 0.05)} l${r2(sw * 0.2)} ${r2(H * 0.012)} l${r2(sw * 0.2)} -${r2(H * 0.016)} l${r2(sw * 0.2)} ${r2(H * 0.014)} l${r2(sw * 0.2)} -${r2(H * 0.01)} V${r2(base)} Z`}
                    fill={`url(#pm${id})`}
                  />
                );
              const top = combTop - (layer ? H * 0.035 : 0) + (((k * 7 + layer * 3) % 3) - 1) * H * 0.004;
              const hw = sw * 0.46;
              const cx = x + sw * 0.5;
              return (
                <g key={`${layer}-${k}`} opacity={layer ? 0.92 : 1}>
                  <rect x={r2(x + sw * 0.14)} y={r2(top)} width={r2(sw * 0.72)} height={r2(base - top)} fill={`url(#pm${id})`} stroke="rgba(0,0,0,.14)" strokeWidth=".35" />
                  {layer === 1 && <rect x={r2(x + sw * 0.14)} y={r2(top)} width={r2(sw * 0.72)} height={r2(base - top)} fill="rgba(40,25,15,.22)" />}
                  <ellipse cx={r2(cx + 0.3)} cy={r2(top + H * 0.008)} rx={r2(hw * 1.02)} ry={r2(H * 0.03)} fill="rgba(0,0,0,.25)" />
                  <ellipse cx={r2(cx)} cy={r2(top)} rx={r2(hw)} ry={r2(H * 0.03)} fill={`url(#head${id})`} />
                  <ellipse cx={r2(cx - hw * 0.25)} cy={r2(top - H * 0.012)} rx={r2(hw * 0.4)} ry={r2(H * 0.009)} fill="#fff" opacity=".4" />
                </g>
              );
            }),
          )}
        </svg>
        {flap}
      </div>
    );
  }

  return (
    <div style={placeStyle(place, W, H, { boxShadow: OBJ_SHADOW.thin, borderRadius: 2 })} aria-hidden>
      <div style={card({ inset: 0, borderRadius: 2 })}>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${TEX.fibre})`, backgroundSize: '140px', opacity: 0.16 }} />
        {photo ? (
          <ObjPhoto photo={photo} w={W * 0.8} h={H * 0.5} grade="vintage" grain={0.12} style={{ position: 'absolute', left: W * 0.1, top: H * 0.08, boxShadow: `0 0 0 ${W * 0.012}px ${ink}` }} />
        ) : (
          <div
            style={{
              position: 'absolute',
              left: W * 0.08,
              right: W * 0.08,
              top: H * 0.06,
              height: H * 0.62,
              border: `${Math.max(0.6, W * 0.008)}px solid ${ink}`,
              boxShadow: `inset 0 0 0 ${W * 0.02}px ${color}, inset 0 0 0 ${W * 0.028}px ${ink}`,
              opacity: 0.9,
            }}
          />
        )}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: photo ? H * 0.6 : H * 0.2,
            textAlign: 'center',
            color: ink,
            fontFamily: fam,
            fontStyle: font === 'display' ? 'italic' : undefined,
            fontWeight: font === 'display' ? 600 : 400,
            fontSize: W * (font === 'script' ? 0.24 : 0.19),
            lineHeight: 1,
            textShadow: '0 0.5px 0 rgba(0,0,0,.35)',
          }}
        >
          {!photo && (
            <svg width={W * 0.14} height={W * 0.13} viewBox="0 0 10 9" style={{ display: 'block', margin: `0 auto ${H * 0.04}px` }}>
              <path d={heartPath(0, 0, 10, 9)} fill={ink} />
            </svg>
          )}
          {label}
          {sub && (
            <div style={{ fontFamily: 'var(--font-ui)', fontStyle: 'normal', fontWeight: 700, fontSize: W * 0.055, letterSpacing: '0.2em', textTransform: 'uppercase', marginTop: H * 0.035 }}>
              {sub}
            </div>
          )}
        </div>
        {/* the cover tucks into the flap: a crease + shadow line */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: flapH, height: H * 0.03, background: 'linear-gradient(180deg, transparent, rgba(0,0,0,.25))' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(150deg, rgba(255,255,255,.12), transparent 45%, rgba(0,0,0,.12))' }} />
        {/* the board folds over the top of the matches: a rounded edge catching the light, a shade under it */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H * 0.045, background: 'linear-gradient(180deg, rgba(0,0,0,.18), rgba(255,255,255,.22) 35%, rgba(255,255,255,.05) 70%, rgba(0,0,0,.06))' }} />
        {/* board thickness along the right edge */}
        <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: Math.max(1, W * 0.012), background: 'linear-gradient(90deg, transparent, rgba(0,0,0,.18))' }} />
      </div>
      {flap}
      <div style={{ position: 'absolute', inset: 0, borderRadius: 2, boxShadow: 'inset 0 0 0 0.6px rgba(255,255,255,.14)', pointerEvents: 'none' }} />
    </div>
  );
}
