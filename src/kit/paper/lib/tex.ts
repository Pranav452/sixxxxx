import type { CSSProperties } from 'react';

import { hash01, seedOf, type Seed } from './rand';

/** URL of a generated texture in public/tex (see scripts/make-textures.mjs) */
export const tex = (name: string) => `/tex/${name}.webp`;

/**
 * Every material a `<Paper>` can be made of.
 *  - papers: cream (default, letter paper), rough (watercolour), cool / white, kraft, newsprint, cardboard
 *  - crumpled (light baked in): wine (the pin's deep-red crumpled paper), crumpled-white, crumpled-black, crumpled-kraft
 *  - coloured stock (fibre texture over a flat colour): black, navy, blue, sky, bottle, cherry, rosewood, blush, red,
 *    mustard, sage, pink — or pass any `color`
 *  - printed: grid, lined, lined-holes (true punched holes)
 *  - textiles (no white core when torn — they fray): gingham-red, gingham-navy, denim, bandhani, linen,
 *    felt-navy, felt-bottle, felt-wine, felt-cream
 */
export type PaperKind =
  | 'cream'
  | 'rough'
  | 'cool'
  | 'white'
  | 'kraft'
  | 'newsprint'
  | 'cardboard'
  | 'wine'
  | 'crumpled-white'
  | 'crumpled-black'
  | 'crumpled-kraft'
  | 'black'
  | 'navy'
  | 'blue'
  | 'sky'
  | 'bottle'
  | 'cherry'
  | 'rosewood'
  | 'blush'
  | 'red'
  | 'mustard'
  | 'sage'
  | 'pink'
  | 'grid'
  | 'lined'
  | 'lined-holes'
  | 'gingham-red'
  | 'gingham-navy'
  | 'denim'
  | 'bandhani'
  | 'linen'
  | 'felt-navy'
  | 'felt-bottle'
  | 'felt-wine'
  | 'felt-cream';

export interface KindDef {
  /** average colour — used for the half-torn flakes along a rip and as the CSS fallback */
  color: string;
  /** colour of the paper's core exposed by a rip */
  rim: string;
  /** tiled texture + tile size in design px */
  image?: string;
  tile?: number;
  /** a large non-tiling texture (crumpled sheets): rendered at `cover` design px, offset by seed */
  cover?: number;
  /** neutral detail map blended (overlay) over `color` */
  overlay?: string;
  /** ruled notebook sheet */
  sheet?: boolean;
  /** lighting is baked into the texture (no extra sheet gradient) */
  lit?: boolean;
  /** textile: frays instead of showing a white core */
  fabric?: boolean;
  /** text colour that reads on it */
  ink?: string;
}

/** mix two #rrggbb colours */
export function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

const coloured = (color: string, rim = '#f6f2ea', ink = '#f4efea'): KindDef => ({
  color,
  // the exposed core of dyed stock is pale but carries a little of the dye
  rim: /^#[0-9a-f]{6}$/i.test(color) && /^#[0-9a-f]{6}$/i.test(rim) ? mix(rim, color, 0.12) : rim,
  overlay: 'paper-fibre',
  tile: 460,
  ink,
});

export const KINDS: Record<PaperKind, KindDef> = {
  cream: { color: '#f4efe8', rim: '#fffdf9', image: 'paper-cream', tile: 520, ink: '#1d1a1a' },
  rough: { color: '#f3eee6', rim: '#fffdf8', image: 'paper-rough', tile: 560, ink: '#1d1a1a' },
  cool: { color: '#f6f6f4', rim: '#ffffff', image: 'paper-cool', tile: 520, ink: '#1d1a1a' },
  white: { color: '#f6f6f4', rim: '#ffffff', image: 'paper-cool', tile: 520, ink: '#1d1a1a' },
  kraft: { color: '#c4a679', rim: '#ecdcbf', image: 'kraft', tile: 560, ink: '#2a1d12' },
  newsprint: { color: '#e8e1d0', rim: '#f8f4ea', image: 'newsprint', tile: 520, ink: '#1f1b17' },
  cardboard: { color: '#ad9473', rim: '#ddcdb2', image: 'cardboard', tile: 560, ink: '#2a1d12' },
  wine: { color: '#5a1419', rim: '#f2e5df', image: 'crumpled-wine', cover: 980, lit: true, ink: '#f4efea' },
  'crumpled-white': { color: '#efe9e1', rim: '#ffffff', image: 'crumpled-white', cover: 980, lit: true, ink: '#1d1a1a' },
  'crumpled-black': { color: '#262323', rim: '#dedad4', image: 'crumpled-black', cover: 980, lit: true, ink: '#f4efea' },
  'crumpled-kraft': { color: '#bda276', rim: '#efe3cb', image: 'crumpled-kraft', cover: 980, lit: true, ink: '#2a1d12' },
  black: coloured('#1f1d1d', '#dcd8d1'),
  navy: coloured('#1f2a54', '#eceef4'),
  blue: coloured('#3c5794', '#eef1f6'),
  sky: coloured('#9db2d6', '#f5f7fb', '#1f2a54'),
  bottle: coloured('#2e4135', '#eef0ea'),
  cherry: coloured('#8b1a1f', '#f7ebe7'),
  rosewood: coloured('#64272a', '#f5e9e5'),
  blush: coloured('#e8cfc8', '#fdf7f4', '#551116'),
  red: coloured('#b3262d', '#fbefec'),
  mustard: coloured('#d6a443', '#fbf3e0', '#2a1d12'),
  sage: coloured('#a7b39a', '#f6f7f2', '#2a3326'),
  pink: coloured('#e7b3b6', '#fdf5f4', '#551116'),
  grid: { color: '#f5f3ee', rim: '#ffffff', image: 'grid', tile: 352, ink: '#1d1a1a' },
  lined: { color: '#f7f6f1', rim: '#ffffff', image: 'lined', sheet: true, ink: '#1d1a1a' },
  'lined-holes': { color: '#f7f6f1', rim: '#ffffff', image: 'lined-holes', sheet: true, ink: '#1d1a1a' },
  'gingham-red': { color: '#d98f90', rim: '#f4efe6', image: 'gingham-red', tile: 290, fabric: true, ink: '#1d1a1a' },
  'gingham-navy': { color: '#8e95b5', rim: '#f3f1ea', image: 'gingham-navy', tile: 290, fabric: true, ink: '#1d1a1a' },
  denim: { color: '#3b5582', rim: '#d9dbd8', image: 'denim', tile: 820, fabric: true, ink: '#f4efea' },
  bandhani: { color: '#9b1820', rim: '#f1e2c2', image: 'bandhani', tile: 620, fabric: true, ink: '#f4efea' },
  linen: { color: '#5e1218', rim: '#e8d6cf', image: 'linen-red', tile: 640, fabric: true, ink: '#e9d3a8' },
  'felt-navy': { color: '#1f2648', rim: '#1f2648', image: 'felt-navy', tile: 300, fabric: true, ink: '#f4efea' },
  'felt-bottle': { color: '#243a2c', rim: '#243a2c', image: 'felt-bottle', tile: 300, fabric: true, ink: '#f4efea' },
  'felt-wine': { color: '#5a1218', rim: '#5a1218', image: 'felt-wine', tile: 300, fabric: true, ink: '#f4efea' },
  'felt-cream': { color: '#f1ebdf', rim: '#f1ebdf', image: 'felt-cream', tile: 300, fabric: true, ink: '#1d1a1a' },
};

export interface FaceOptions {
  kind?: PaperKind;
  /** any CSS colour → textured coloured paper (fibre overlay) */
  color?: string;
  w: number;
  h: number;
  seed?: Seed;
  /** multiply texture size (bigger fibres / checks) */
  texScale?: number;
  /** explicit texture offset in design px (else derived from seed) */
  texOffset?: [number, number];
  /** ruled paper: distance between rules (design px). default 26 */
  lineGap?: number;
  /** ruled paper: x of the red margin within the piece (design px). default 64; negative hides it */
  marginX?: number;
  /** ruled paper: y of the first rule within the piece. default lineGap * 1.6 */
  firstLine?: number;
  /** grid paper: cell size (design px). default 22 */
  cell?: number;
}

/** resolve a kind (+ optional custom colour) */
export function kindDef(kind: PaperKind = 'cream', color?: string): KindDef {
  const k = KINDS[kind] ?? KINDS.cream;
  if (!color) return k;
  return { ...coloured(color, k.overlay || !k.image ? k.rim : '#f6f2ea'), ink: k.ink };
}

/** CSS background for the face of a sheet */
export function faceBackground(o: FaceOptions): CSSProperties {
  const k = kindDef(o.kind, o.color);
  const s = seedOf(o.seed ?? 1);
  const sc = o.texScale ?? 1;
  if (k.sheet) {
    const gap = o.lineGap ?? 26;
    const scale = gap / 38;
    const sw = 1024 * scale;
    const shh = 1536 * scale;
    const mx = o.marginX ?? 64;
    const first = o.firstLine ?? gap * 1.6;
    // in the sheet: margin at x=150, first rule at y=152, punched holes centred at x=58
    const px = mx - 150 * scale;
    const py = first - 152 * scale;
    return {
      backgroundColor: k.color,
      backgroundImage: `url(${tex(k.image!)})`,
      backgroundSize: `${sw}px ${shh}px`,
      backgroundPosition: `${px}px ${py}px`,
      backgroundRepeat: 'no-repeat',
    };
  }
  if (k.cover && k.image) {
    const size = Math.max(k.cover * sc, o.w * 1.04, o.h * 1.04);
    const ox = -(size - o.w) * (o.texOffset ? 0 : hash01(1, s));
    const oy = -(size - o.h) * (o.texOffset ? 0 : hash01(2, s));
    return {
      backgroundColor: k.color,
      backgroundImage: `url(${tex(k.image)})`,
      backgroundSize: `${size}px ${size}px`,
      backgroundPosition: o.texOffset ? `${o.texOffset[0]}px ${o.texOffset[1]}px` : `${ox.toFixed(1)}px ${oy.toFixed(1)}px`,
      backgroundRepeat: 'no-repeat',
    };
  }
  const tile = (o.kind === 'grid' && o.cell ? o.cell * 16 : (k.tile ?? 512)) * sc;
  const [ox, oy] = o.texOffset ?? [-hash01(3, s) * tile, -hash01(4, s) * tile];
  if (k.overlay) {
    return {
      backgroundColor: k.color,
      backgroundImage: `url(${tex(k.overlay)})`,
      backgroundSize: `${tile}px ${tile}px`,
      backgroundPosition: `${ox.toFixed(1)}px ${oy.toFixed(1)}px`,
      backgroundBlendMode: 'overlay',
    };
  }
  return {
    backgroundColor: k.color,
    backgroundImage: `url(${tex(k.image!)})`,
    backgroundSize: `${tile}px ${tile}px`,
    backgroundPosition: `${ox.toFixed(1)}px ${oy.toFixed(1)}px`,
  };
}

/** soft light falloff across a flat sheet (lit from the upper-left) */
export const SHEET_LIGHT =
  'linear-gradient(152deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.02) 38%, rgba(0,0,0,0) 60%, rgba(40,25,15,0.05) 100%)';
