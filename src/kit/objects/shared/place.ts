import type { CSSProperties } from 'react';

import type { ObjectPlacement } from './types';

/**
 * Outer box style for an object of size w×h (design px) — absolute when x/y given, otherwise in flow.
 * `isolation: isolate` keeps every object's internal layering self-contained.
 */
export function placeStyle(p: ObjectPlacement, w: number, h: number | 'auto', extra?: CSSProperties): CSSProperties {
  const abs = p.x !== undefined || p.y !== undefined;
  return {
    position: abs ? 'absolute' : 'relative',
    left: abs ? (p.x ?? 0) : undefined,
    top: abs ? (p.y ?? 0) : undefined,
    width: w,
    height: h,
    flex: 'none',
    transform: p.rotate ? `rotate(${p.rotate}deg)` : undefined,
    zIndex: p.z,
    isolation: 'isolate',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    ...extra,
    ...p.style,
  };
}

/** absolutely positioned layer helper */
export const layer = (s: CSSProperties = {}): CSSProperties => ({ position: 'absolute', inset: 0, ...s });
