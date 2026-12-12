/** Tunables for the physical cake cutter (units: cake rest space ≈ decimetres). */
export const CUT = {
  /** width of the material the blade removes — thin enough to read as a hairline */
  kerf: 0.006,
  /** stroke resampling step in XZ */
  resample: 0.01,
  /** Ramer–Douglas–Peucker tolerance */
  rdpEps: 0.004,
  /** max polyline points per brush */
  maxPoints: 48,
  /** extend strokes that start/end outside the cake so the blade fully exits */
  extend: 0.2,
  /** split a stroke into separate brushes at turns sharper than this */
  splitTurnDeg: 100,
  miterLimit: 2.5,
  /** brush vertical extent: from (piece bottom − below) to (piece top + above) */
  below: 0.1,
  above: 0.3,
  /** each side of a through-cut springs this far away from the stroke (total gap ≈ 2× + kerf) */
  separation: 0.011,
  /** strokes shorter than this (XZ) are treated as taps */
  minStroke: 0.03,
  undoDepth: 24,
  /** per-frame budget for background CSG work (ms) */
  frameBudget: 9,
} as const;

export type Vec2 = { x: number; z: number };
