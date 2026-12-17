import { useId, type CSSProperties, type ReactNode } from 'react';

import { SHADOW_RGB, svgShadow } from './elevation';

/**
 * Common placement props, all in PAGE DESIGN PX (a page is 640×960).
 * Every piece is absolutely positioned: `x`/`y` = top-left of the UNrotated piece (default 0, 0) inside the
 * nearest positioned parent (the page, or the paper / frame it sits on); `rotate` turns it about its centre
 * (degrees, clockwise); `z` is its stacking order. (Pass style={{ position: 'relative' }} to put one in flow.)
 */
export interface Placement {
  x?: number;
  y?: number;
  rotate?: number;
  z?: number;
  className?: string;
  style?: CSSProperties;
}

export function placeStyle(p: Placement, w?: number, h?: number, extra?: CSSProperties): CSSProperties {
  return {
    position: 'absolute',
    left: p.x ?? 0,
    top: p.y ?? 0,
    width: w,
    height: h,
    transform: p.rotate ? `rotate(${p.rotate}deg)` : undefined,
    zIndex: p.z,
    flex: 'none',
    ...extra,
    ...p.style,
  };
}

/** absolutely-fill helper */
export const FILL: CSSProperties = { position: 'absolute', inset: 0 };

/**
 * A soft shadow for any outline, drawn as stacked translucent strokes (no CSS filter — safe inside the
 * 3D-transformed book). `d` is in the piece's local design px.
 */
export function ShadowPath({
  d,
  w,
  h,
  level = 1,
  rotate = 0,
  strength = 1,
  evenOdd,
}: {
  d: string;
  w: number;
  h: number;
  level?: number;
  rotate?: number;
  strength?: number;
  evenOdd?: boolean;
}) {
  const id = `sh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      aria-hidden
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}
    >
      <defs>
        <path id={id} d={d} />
      </defs>
      <ShadowUses href={`#${id}`} level={level} rotate={rotate} strength={strength} evenOdd={evenOdd} />
    </svg>
  );
}

/**
 * The stacked-stroke shadow as <use> references of one path (the outline is stored once per piece).
 * Put it inside an <svg> that defines `href`.
 */
export function ShadowUses({
  href,
  level = 1,
  rotate = 0,
  strength = 1,
  evenOdd,
  scale = 1,
}: {
  href: string;
  level?: number;
  rotate?: number;
  strength?: number;
  evenOdd?: boolean;
  /** viewBox units per design px (when the svg is scaled) */
  scale?: number;
}) {
  const s = svgShadow(level, rotate, strength);
  return (
    <g
      transform={`translate(${(s.dx * scale).toFixed(2)} ${(s.dy * scale).toFixed(2)})`}
      fill={`rgb(${SHADOW_RGB})`}
      stroke={`rgb(${SHADOW_RGB})`}
      strokeLinejoin="round"
      fillRule={evenOdd ? 'evenodd' : undefined}
    >
      {s.layers.map(([sw, a], i) =>
        sw === 0 ? (
          <use key={i} href={href} fillOpacity={a.toFixed(3)} stroke="none" />
        ) : (
          <use key={i} href={href} fill="none" strokeWidth={(sw * scale).toFixed(2)} strokeOpacity={a.toFixed(3)} />
        ),
      )}
    </g>
  );
}

/** an svg layer the size of the piece, overflow visible, ignores pointer */
export function Layer({ w, h, children, style }: { w: number; h: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', ...style }}
    >
      {children}
    </svg>
  );
}
