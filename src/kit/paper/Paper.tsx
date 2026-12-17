'use client';

import { useId, useMemo, type CSSProperties, type ReactNode } from 'react';

import { PAGE_H, PAGE_W } from '@/book/types';

import { elevation as boxElevation, PAPER_EDGE } from './lib/elevation';
import { FILL, Layer, placeStyle, ShadowUses, type Placement } from './lib/place';
import type { Seed } from './lib/rand';
import { faceBackground, kindDef, SHEET_LIGHT, type PaperKind } from './lib/tex';
import { tornRect, tornShape, type EdgeStyle, type OutlineShape, type TornSpec } from './lib/torn';

export interface PaperProps extends Placement {
  /** size in design px — defaults to a full page (640×960) */
  w?: number;
  h?: number;
  /** material, see PaperKind. default 'cream' */
  kind?: PaperKind;
  /** any CSS colour → coloured paper with real fibre texture (overrides the kind's colour) */
  color?: string;
  /**
   * torn sides: true | 'all' | 'right' | ['top','bottom'] | { right: 16 } (number = how deep that tear wanders).
   * Torn edges get the white fibrous core real torn paper shows.
   */
  torn?: TornSpec;
  /** outline: rect (default) or a hand-torn circle / ellipse / heart / blob (always torn all round) */
  shape?: OutlineShape;
  /** edge style for torn sides: 'rip' (default) · 'deckle' · 'zigzag' (receipt) · 'pinked' · 'cut' */
  edge?: EdgeStyle;
  /** changes the tear and the texture crop. Give every piece on a page a different seed. */
  seed?: Seed;
  /** how far rips wander into the sheet (px). default 10 */
  depth?: number;
  /** fine jaggedness (px). default 1.1 */
  rough?: number;
  /** width of the white core along rips (px). default 4.4; 0 hides it */
  rim?: number;
  rimColor?: string;
  /** shadow level 0–5 (see elevation()), false = none. default 1 */
  elevation?: number | false;
  /** multiply shadow alpha */
  shadow?: number;
  /** subtle light falloff across the sheet. default true */
  shade?: boolean;
  texScale?: number;
  texOffset?: [number, number];
  /** ruled paper: rule spacing / margin x / first rule y (design px) */
  lineGap?: number;
  marginX?: number;
  firstLine?: number;
  /** grid paper: cell size (design px) */
  cell?: number;
  /** colour wash multiplied over the sheet: 'aged' (yellowed), 'tea', 'cool', or any CSS colour */
  tone?: 'aged' | 'tea' | 'cool' | string;
  /** padding for children (design px) */
  padding?: number | string;
  /** style for the content box */
  contentStyle?: CSSProperties;
  /** content printed / written on the sheet — clipped to the sheet's face. Absolutely position freely. */
  children?: ReactNode;
}

const TONES: Record<string, string> = {
  aged: 'radial-gradient(120% 120% at 40% 35%, #f3e6cc 0%, #e8d3ad 100%)',
  tea: 'radial-gradient(130% 120% at 50% 40%, #ecd9b8 0%, #d9bd90 100%)',
  cool: '#e9eef4',
};

/**
 * A sheet or scrap of paper (or fabric) at design size, optionally torn on any sides with a realistic rip:
 * feathered white fibrous core, half-torn flakes of the surface colour, hair fibres, soft contact shadow.
 *
 * @example
 * <Paper x={40} y={60} w={300} h={420} kind="wine" torn={['top', 'left']} rotate={-3} seed="s01-wine" />
 * <Paper x={0} y={0} w={330} h={960} kind="cream" torn="right" depth={14} seed="letter">…letter…</Paper>
 * <Paper x={60} y={500} w={220} h={220} shape="circle" kind="cool" seed={4}><Photo … /></Paper>
 */
export function Paper({
  w = PAGE_W,
  h = PAGE_H,
  kind = 'cream',
  color,
  torn,
  shape = 'rect',
  edge,
  seed = 1,
  depth,
  rough,
  rim,
  rimColor,
  elevation = 1,
  shadow = 1,
  shade = true,
  texScale,
  texOffset,
  lineGap,
  marginX,
  firstLine,
  cell,
  padding,
  contentStyle,
  tone,
  children,
  ...place
}: PaperProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const def = kindDef(kind, color);
  const fabric = !!def.fabric;
  const isShape = shape !== 'rect';
  const hasTear = isShape || !!torn;
  const style: EdgeStyle = edge ?? (fabric ? 'cut' : 'rip');
  const rimW = rim ?? (fabric ? 0 : undefined);

  // inline torn={['top','left']} literals are new every render: key the geometry on their value instead
  const tornKey = typeof torn === 'object' ? JSON.stringify(torn) : torn;
  const geo = useMemo(() => {
    if (!hasTear) return null;
    const o = { depth, rough, rim: rimW, style };
    return isShape ? tornShape(shape, w, h, seed, o) : tornRect(w, h, torn, seed, o);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTear, isShape, shape, w, h, tornKey, seed, depth, rough, rimW, style]);

  const bg = faceBackground({ kind, color, w, h, seed, texScale, texOffset, lineGap, marginX, firstLine, cell });
  const rot = place.rotate ?? 0;
  const core = rimColor ?? def.rim;

  const toneBg = tone ? (TONES[tone] ?? tone) : null;
  const content = (
    <>
      {toneBg && <div style={{ ...FILL, background: toneBg, mixBlendMode: 'multiply', pointerEvents: 'none' }} />}
      {shade && !def.lit && <div style={{ ...FILL, background: SHEET_LIGHT, pointerEvents: 'none' }} />}
      {children != null && (
        <div style={{ ...FILL, padding, ...contentStyle }}>{children}</div>
      )}
    </>
  );

  if (!geo) {
    // plain cut rectangle: cheap box-shadow
    return (
      <div
        style={placeStyle(place, w, h, {
          ...bg,
          boxShadow: [elevation === false ? '' : boxElevation(elevation, rot, shadow), PAPER_EDGE].filter(Boolean).join(', '),
        })}
        className={place.className}
      >
        {content}
      </div>
    );
  }

  // every outline string is emitted once: shadows / rim reuse it via <use>
  const ring = !!def.sheet; // sheets with punched holes need true rings so the holes stay see-through
  return (
    <div style={placeStyle(place, w, h)} className={place.className}>
      <Layer w={w} h={h}>
        <defs>
          <path id={`o${uid}`} d={ring ? geo.outer + geo.inner : geo.outer} fillRule={ring ? 'evenodd' : undefined} />
        </defs>
        {elevation !== false && <ShadowUses href={`#o${uid}`} level={elevation} rotate={rot} strength={shadow} evenOdd={ring} />}
        {geo.torn && (
          <>
            {/* feathery fibre tips, then the solid white core of the sheet */}
            <path d={ring ? geo.tips + geo.inner : geo.tips} fillRule="evenodd" fill={core} fillOpacity={0.5} />
            <use href={`#o${uid}`} fill={core} />
            <path d={geo.fibres} fill="none" stroke={core} strokeWidth={0.45} strokeLinecap="round" strokeOpacity={0.85} />
            {/* half-torn flakes of the coloured surface */}
            <path d={ring ? geo.fringe + geo.inner : geo.fringe} fillRule="evenodd" fill={def.color} fillOpacity={0.42} />
            {/* the surface layer sits a hair above the core: faint contact line (the face covers its inner half) */}
            <path d={geo.inner} fill="none" stroke="rgb(70,45,30)" strokeOpacity={0.14} strokeWidth={1.1} />
          </>
        )}
      </Layer>
      <div style={{ ...FILL, ...bg, clipPath: `path('${geo.inner}')` }}>{content}</div>
    </div>
  );
}

export default Paper;
