/**
 * Shadows for objects lying on paper. Light comes from above, slightly left, so shadows fall down and a touch right.
 * Thicker objects throw longer, softer shadows. Everything is box-shadow or SVG geometry — no CSS filters.
 */
export const OBJ_SHADOW = {
  /** a sheet of paper / card */
  paper: '0 0.5px 0.6px rgba(36,24,16,.22), 0 1.5px 3px rgba(36,24,16,.10), 0 4px 10px -2px rgba(36,24,16,.08)',
  /** thin flat objects: envelope, CD case, matchbook, cards */
  thin: '0.4px 0.8px 0.8px rgba(30,20,12,.26), 0.8px 2.5px 4px rgba(30,20,12,.14), 2px 8px 14px -4px rgba(30,20,12,.16)',
  /** a few mm thick: cassette, matchbox, clipboard, calendar block */
  mid: '0.5px 1px 1px rgba(26,16,10,.30), 1px 3px 6px rgba(26,16,10,.18), 3px 12px 20px -6px rgba(26,16,10,.20)',
  /** chunky objects: TV, camera, phone */
  thick: '0.6px 1.2px 1.5px rgba(22,13,8,.34), 1.5px 5px 9px rgba(22,13,8,.20), 4px 16px 28px -8px rgba(22,13,8,.26)',
} as const;

export type ShadowLevel = keyof typeof OBJ_SHADOW;

/**
 * A soft shadow for any SVG path without filters: the shape is stacked with growing round strokes at low opacity,
 * which reads like a gaussian blur. Put it first inside an <svg> (or a <g>) so it sits under the object.
 */
export function SvgSoftShadow({
  d,
  dx = 1,
  dy = 3,
  blur = 6,
  opacity = 0.22,
  color = '#1e120a',
  steps = 7,
  transform,
}: {
  d: string;
  dx?: number;
  dy?: number;
  blur?: number;
  opacity?: number;
  color?: string;
  steps?: number;
  transform?: string;
}) {
  const layers = [];
  for (let i = steps; i >= 1; i--) {
    const sw = (blur * 2 * i) / steps;
    // each ring contributes a slice of the total darkness; the core gets the most
    const a = (opacity / steps) * (1.15 - (i - 1) / steps / 1.4);
    layers.push(
      <path
        key={i}
        d={d}
        fill={i === 1 ? color : 'none'}
        fillOpacity={i === 1 ? opacity * 0.55 : undefined}
        stroke={color}
        strokeOpacity={Math.max(0.004, a)}
        strokeWidth={sw}
        strokeLinejoin="round"
      />,
    );
  }
  return (
    <g transform={`${transform ?? ''} translate(${dx} ${dy})`} style={{ pointerEvents: 'none' }}>
      {layers}
    </g>
  );
}
