/**
 * Shared shadow language of the scrapbook. One soft key light from the upper-left (like the pin), so every
 * shadow falls down and slightly right — in PAGE space. A piece rotated by `rotate` degrees gets its shadow
 * offsets counter-rotated, so a tilted photo still casts its shadow straight down the page.
 *
 *   0 glued     – paper pasted flat (newspaper strip, label printed on the page)
 *   1 paper     – loose sheet / photo print / tape-down note
 *   2 card      – polaroid, index card, thick photo paper
 *   3 object    – ticket booklet, CD, fabric, felt letter, stacked prints
 *   4 thick     – bows, pressed flowers lifted at the petals, stickers on foam
 *   5 floating  – something held above the page (drag ghost, hero objects)
 *
 * No CSS `filter` anywhere (pages are 3D-transformed): use `elevation()` for rectangles (box-shadow) and
 * `svgShadow()` for torn / die-cut outlines (stacked strokes, see <ShadowPath/>).
 */

export type ElevationLevel = 0 | 1 | 2 | 3 | 4 | 5;

/** warm umber shadow ink — paper on paper never casts a neutral black shadow */
export const SHADOW_RGB = '38, 26, 18';

/** shadow direction in page space (down, a touch right) */
const DIR = (() => {
  const x = 0.26;
  const y = 1;
  const l = Math.hypot(x, y);
  return [x / l, y / l] as const;
})();

interface Layer {
  /** offset distance along DIR (design px) */
  d: number;
  /** blur radius */
  b: number;
  /** spread (negative tightens wide blurs) */
  s: number;
  /** alpha */
  a: number;
}

const LEVELS: Layer[][] = [
  [
    { d: 0.4, b: 0.7, s: 0, a: 0.2 },
    { d: 1, b: 2.2, s: 0, a: 0.09 },
  ],
  [
    { d: 0.6, b: 1, s: 0, a: 0.24 },
    { d: 2, b: 4, s: 0, a: 0.13 },
    { d: 5, b: 11, s: -1, a: 0.07 },
  ],
  [
    { d: 0.9, b: 1.4, s: 0, a: 0.28 },
    { d: 3, b: 6, s: -0.5, a: 0.16 },
    { d: 8, b: 17, s: -2, a: 0.09 },
  ],
  [
    { d: 1.3, b: 2, s: 0, a: 0.3 },
    { d: 4.5, b: 9, s: -1, a: 0.19 },
    { d: 12, b: 24, s: -3, a: 0.11 },
  ],
  [
    { d: 2, b: 3, s: 0, a: 0.3 },
    { d: 7, b: 13, s: -1.5, a: 0.2 },
    { d: 19, b: 36, s: -5, a: 0.12 },
  ],
  [
    { d: 3, b: 5, s: 0, a: 0.28 },
    { d: 12, b: 22, s: -3, a: 0.2 },
    { d: 32, b: 56, s: -8, a: 0.12 },
  ],
];

/** page-space offset of length `d`, expressed in the local frame of an element rotated by `rotate` degrees */
export function shadowOffset(d: number, rotate = 0): [number, number] {
  const r = (-rotate * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [DIR[0] * d * c - DIR[1] * d * s, DIR[0] * d * s + DIR[1] * d * c];
}

const f = (v: number) => (Math.round(v * 100) / 100).toString();

/**
 * CSS box-shadow for a rectangular piece at `level`, correct for its rotation.
 * `strength` scales the alpha (e.g. .6 for a light piece of tissue, 1.3 on dark pages).
 */
export function elevation(level: number, rotate = 0, strength = 1): string {
  const L = LEVELS[Math.max(0, Math.min(5, Math.round(level)))];
  return L.map(({ d, b, s, a }) => {
    const [x, y] = shadowOffset(d, rotate);
    return `${f(x)}px ${f(y)}px ${f(b)}px ${f(s)}px rgba(${SHADOW_RGB}, ${f(Math.min(1, a * strength))})`;
  }).join(', ');
}

/** inset rim light + edge darkening that makes a flat rectangle read as a physical sheet with thickness */
export const PAPER_EDGE = 'inset 0 0 0 0.5px rgba(60, 40, 25, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.5)';

export interface SvgShadow {
  dx: number;
  dy: number;
  /** stacked strokes approximating a gaussian blur: [stroke width, alpha] — width 0 = plain fill */
  layers: [number, number][];
}

/**
 * Shadow recipe for arbitrary outlines (torn paper, die-cut stickers, tape): the outline is drawn several times,
 * offset, with widening low-alpha strokes — a blur without filters.
 */
export function svgShadow(level: number, rotate = 0, strength = 1): SvgShadow {
  const lv = Math.max(0, Math.min(5, Math.round(level)));
  const L = LEVELS[lv];
  // key (contact) layer + soft ambient layer collapse into one stack offset by a blend of the two
  const d = L[0].d * 0.55 + L[1].d * 0.45;
  const [dx, dy] = shadowOffset(d, rotate);
  const B = L[1].b * 1.15 + (L[2]?.b ?? 0) * 0.25;
  const A = (L[0].a * 0.9 + 0.05) * strength;
  const layers: [number, number][] = [
    [0, A * 0.85],
    [B * 0.22, A * 0.45],
    [B * 0.5, A * 0.32],
    [B * 0.85, A * 0.22],
    [B * 1.3, A * 0.15],
    [B * 1.9, A * 0.09],
  ];
  if (lv >= 3) layers.push([B * 2.7, A * 0.06]);
  return { dx, dy, layers };
}
