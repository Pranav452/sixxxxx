/**
 * The cake's real-world dimensions and its ANALYTIC shape. 1 unit = 10 cm.
 * Everything that has to line up exactly (the body lathe, the cut caps, the top decorations) is built from
 * the functions in this file — the JS and GLSL versions must stay identical.
 */

/** outer radius of the frosted cake (an 8-inch cake) */
export const R = 1.0;
/** total height of the frosted cake */
export const H = 0.95;
/** radius of the rounded top edge */
export const EDGE = 0.045;
/** thickness of the outer buttercream (sides and top) */
export const CRUST = 0.05;

/** world height of the cake base (it stands on the doily on the paper) */
export const BASE_Y = 0.0035;

/** top surface height at radius r (flat, then the rounded edge, then the vertical side) */
export function topY(r: number): number {
  const a = R - EDGE;
  if (r <= a) return H;
  const d = Math.min(r - a, EDGE);
  return H - EDGE + Math.sqrt(Math.max(0, EDGE * EDGE - d * d));
}

/** interior layer boundaries (cake-local y), bottom → top: crumb, filling, crumb, filling, crumb, filling, crumb */
export const INNER_TOP = H - CRUST;
export const LAYERS = (() => {
  const fill = 0.058;
  const crumb = (INNER_TOP - 3 * fill) / 4;
  const out: { y0: number; y1: number; kind: 'crumb' | 'fill' }[] = [];
  let y = 0;
  for (let i = 0; i < 7; i++) {
    const k = i % 2 === 0 ? 'crumb' : 'fill';
    const h = k === 'crumb' ? crumb : fill;
    out.push({ y0: y, y1: y + h, kind: k });
    y += h;
  }
  return out;
})();

export const DIMS_GLSL = /* glsl */ `
#define CK_R ${R.toFixed(5)}
#define CK_H ${H.toFixed(5)}
#define CK_EDGE ${EDGE.toFixed(5)}
#define CK_CRUST ${CRUST.toFixed(5)}
#define CK_INNER_TOP ${INNER_TOP.toFixed(5)}
#define CK_CRUMB ${((INNER_TOP - 3 * 0.058) / 4).toFixed(5)}
#define CK_FILL 0.05800
float ck_topY(float r) {
  float a = CK_R - CK_EDGE;
  if (r <= a) return CK_H;
  float d = min(r - a, CK_EDGE);
  return CK_H - CK_EDGE + sqrt(max(0.0, CK_EDGE * CK_EDGE - d * d));
}
`;

/* ───────────── layout of the decorations (cake-local, y up, the camera looks from +z) ───────────── */

/** candles: a gentle arc across the back half of the top, so "6 months" stays readable in front */
export const CANDLES = (() => {
  const out: { x: number; z: number; h: number; lean: number; seed: number }[] = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = ((210 + i * 24) * Math.PI) / 180;
    const r = 0.6 + (i === 0 || i === n - 1 ? -0.02 : 0);
    out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: 0.46 + ((i * 37) % 5) * 0.004, lean: ((i * 53) % 7) / 7 - 0.5, seed: i * 1.7 + 0.3 });
  }
  return out;
})();
export const CANDLE_R = 0.022;

/** cherries sit on cream rosettes in a ring just inside the shell border */
export const CHERRY_RING_R = 0.79;
export const CHERRIES = (() => {
  const out: { x: number; z: number; a: number; seed: number }[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = ((22.5 + i * 45) * Math.PI) / 180;
    out.push({ x: Math.cos(a) * CHERRY_RING_R, z: Math.sin(a) * CHERRY_RING_R, a, seed: i * 2.31 + 0.7 });
  }
  return out;
})();

/** "6 months" lettering region on the top (centre + size, cake-local xz) */
export const TEXT_BOX = { cx: 0, cz: 0.17, w: 1.34, h: 0.58 };

/** side swags */
export const SWAG_COUNT = 8;
export const SWAG_TOP_Y = H - 0.16;
export const SWAG_SAG = 0.17;
