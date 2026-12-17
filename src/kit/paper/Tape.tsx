'use client';

import { useId, useMemo } from 'react';

import { Layer, placeStyle, ShadowPath, type Placement } from './lib/place';
import { hash01, n1, seedOf, type Seed } from './lib/rand';
import { tex } from './lib/tex';

export type TapeKind = 'masking' | 'washi' | 'clear' | 'kraft' | 'black' | 'red';
export type TapePattern = 'plain' | 'grid' | 'stripes' | 'dots' | 'gingham' | 'hearts' | 'text';

export interface TapeProps extends Placement {
  /** length × width in design px. default 120 × 30 */
  w?: number;
  h?: number;
  kind?: TapeKind;
  /** base tint (masking default warm beige, washi default dusty blue) */
  color?: string;
  /** washi print */
  pattern?: TapePattern;
  patternColor?: string;
  /** text printed along the tape (pattern="text") */
  text?: string;
  /** ends: 'torn' (default, hand-torn serration) · 'cut' (scissors) · 'zigzag' (dispenser teeth) */
  ends?: 'torn' | 'cut' | 'zigzag';
  /** override translucency 0–1 */
  opacity?: number;
  seed?: Seed;
}

const BASE: Record<TapeKind, { color: string; alpha: number; crepe: number }> = {
  masking: { color: '#e9dcbc', alpha: 0.86, crepe: 0.55 },
  kraft: { color: '#c49a62', alpha: 0.92, crepe: 0.35 },
  washi: { color: '#b9c7dc', alpha: 0.78, crepe: 0.15 },
  clear: { color: '#f4f2ec', alpha: 0.22, crepe: 0 },
  black: { color: '#262323', alpha: 0.92, crepe: 0.25 },
  red: { color: '#9c1d24', alpha: 0.88, crepe: 0.3 },
};

/** one torn end, from (x, 0) to (x, h): small irregular serration and a slight slant */
function endPoints(x: number, h: number, dir: 1 | -1, seed: number, style: 'torn' | 'cut' | 'zigzag'): [number, number][] {
  const pts: [number, number][] = [];
  if (style === 'cut') {
    const slant = (hash01(1, seed) - 0.5) * h * 0.08;
    return [
      [x - slant, 0],
      [x + slant, h],
    ];
  }
  const slant = (hash01(2, seed) - 0.5) * h * (style === 'zigzag' ? 0.1 : 0.42);
  const n = style === 'zigzag' ? Math.max(4, Math.round(h / 3.2)) : Math.max(6, Math.round(h / 2.1));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = t * h;
    const zig = style === 'zigzag' ? (i % 2 ? 1.6 : -1.2) : (hash01(i, seed) - 0.5) * 3.4 + (i % 2 ? 0.7 : -0.7);
    pts.push([x + dir * (slant * (t - 0.5) * 2 + zig), y]);
  }
  return pts;
}

function patternFor(p: TapePattern, color: string, pc: string, id: string, h: number, text?: string) {
  const s = Math.max(4, h / 4.4);
  switch (p) {
    case 'grid':
      return (
        <pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse">
          <path d={`M0 0H${s}M0 0V${s}`} stroke={pc} strokeWidth={s * 0.22} strokeOpacity={0.5} />
        </pattern>
      );
    case 'gingham':
      return (
        <pattern id={id} width={s * 2} height={s * 2} patternUnits="userSpaceOnUse">
          <rect width={s} height={s * 2} fill={pc} fillOpacity={0.35} />
          <rect width={s * 2} height={s} fill={pc} fillOpacity={0.35} />
        </pattern>
      );
    case 'stripes':
      return (
        <pattern id={id} width={s * 1.6} height={s * 1.6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={s * 0.6} height={s * 1.6} fill={pc} fillOpacity={0.55} />
        </pattern>
      );
    case 'dots':
      return (
        <pattern id={id} width={s * 1.5} height={s * 1.5} patternUnits="userSpaceOnUse">
          <circle cx={s * 0.75} cy={s * 0.75} r={s * 0.24} fill={pc} fillOpacity={0.7} />
        </pattern>
      );
    case 'hearts':
      return (
        <pattern id={id} width={s * 2.4} height={s * 2.2} patternUnits="userSpaceOnUse">
          <path
            transform={`translate(${s * 0.6} ${s * 0.55}) scale(${s / 20})`}
            d="M10 18C4 13 0 9.5 0 5.5 0 2 2.6 0 5.3 0 7.4 0 9 1.3 10 3 11 1.3 12.6 0 14.7 0 17.4 0 20 2 20 5.5 20 9.5 16 13 10 18Z"
            fill={pc}
            fillOpacity={0.75}
          />
        </pattern>
      );
    case 'text':
      return (
        <pattern id={id} width={Math.max(60, (text?.length ?? 6) * h * 0.42 + h)} height={h} patternUnits="userSpaceOnUse">
          <text x={h * 0.4} y={h * 0.62} fontSize={h * 0.4} fill={pc} fillOpacity={0.8} className="font-type" letterSpacing={h * 0.03}>
            {text}
          </text>
        </pattern>
      );
    default:
      void color;
      return null;
  }
}

/**
 * Masking / washi / clear tape with hand-torn ends, translucency (what's under it shows through), crepe texture,
 * a whisper of a shadow and a sheen line along its edges.
 *
 * @example
 * <Tape x={120} y={88} w={110} h={28} rotate={-8} seed="t1" />                       // masking tape over a photo corner
 * <Tape x={300} y={40} kind="washi" pattern="grid" color="#c9d3e6" patternColor="#2b3a66" w={140} h={30} rotate={4} />
 */
export function Tape({
  w = 120,
  h = 30,
  kind = 'masking',
  color,
  pattern,
  patternColor,
  text,
  ends = 'torn',
  opacity,
  seed = 1,
  ...place
}: TapeProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = seedOf(seed);
  const b = BASE[kind];
  const fill = color ?? b.color;
  const pat = pattern ?? (kind === 'washi' ? 'grid' : 'plain');
  const pc = patternColor ?? (kind === 'washi' ? '#2f3d68' : '#8b1a1f');
  const alpha = opacity ?? b.alpha;

  const d = useMemo(() => {
    const left = endPoints(3.5, h, -1, S + 1, ends);
    const right = endPoints(w - 3.5, h, 1, S + 2, ends);
    const pts = [...left.reverse(), ...right];
    // gently wavy long edges (tape is never perfectly straight)
    let s = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
    for (const [x, y] of pts.slice(1)) s += `L${n1(x)} ${n1(y)}`;
    return `${s}Z`;
  }, [w, h, S, ends]);

  const crepe = b.crepe;
  return (
    <div style={placeStyle(place, w, h)} className={place.className}>
      <ShadowPath d={d} w={w} h={h} level={0} rotate={place.rotate ?? 0} strength={kind === 'clear' ? 0.35 : 0.55} />
      <Layer w={w} h={h}>
        <defs>
          <clipPath id={`c${uid}`}>
            <path d={d} />
          </clipPath>
          {pat !== 'plain' && patternFor(pat, fill, pc, `p${uid}`, h, text)}
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={kind === 'clear' ? 0.55 : 0.28} />
            <stop offset="0.14" stopColor="#fff" stopOpacity={0.06} />
            <stop offset="0.8" stopColor="#000" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={kind === 'clear' ? 0.1 : 0.12} />
          </linearGradient>
        </defs>
        <g clipPath={`url(#c${uid})`} style={{ isolation: 'isolate' }}>
          <rect x={-2} y={-2} width={w + 4} height={h + 4} fill={fill} fillOpacity={alpha} />
          {crepe > 0 && (
            <image
              href={tex('crepe')}
              x={-hash01(5, S) * 200}
              y={-hash01(6, S) * 200}
              width={512}
              height={512}
              opacity={crepe}
              preserveAspectRatio="none"
              style={{ mixBlendMode: 'overlay' }}
            />
          )}
          {pat !== 'plain' && <rect x={-2} y={-2} width={w + 4} height={h + 4} fill={`url(#p${uid})`} />}
          <rect x={-2} y={-2} width={w + 4} height={h + 4} fill={`url(#g${uid})`} />
          {kind === 'clear' && (
            <path d={`M0 ${h * 0.3} L${w} ${h * 0.18}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={h * 0.12} />
          )}
        </g>
        {/* the long edges catch a little light */}
        <path d={d} fill="none" stroke="#fff" strokeOpacity={kind === 'clear' ? 0.5 : 0.18} strokeWidth={0.6} />
      </Layer>
    </div>
  );
}

export default Tape;
