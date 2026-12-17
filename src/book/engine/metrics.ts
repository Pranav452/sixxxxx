import { PAGE_H, PAGE_W } from '../types';
import type { BookMode } from './faces';
import { PERSP, TILT } from './geometry';

/**
 * Screen layout, one-to-one with the pin (.ref/pin-screen.jpg, an iPad in portrait) and stretched
 * sensibly to landscape desktops and phones. Everything is derived from the viewport; only the
 * caption's wrapped height is measured (passed in as `titleBlockH`).
 */
export interface Metrics {
  vw: number;
  vh: number;
  mode: BookMode;
  /** page size at the hinge plane (px) and its scale from design px */
  W: number;
  H: number;
  k: number;
  /** book origin on screen: spine (spread) / page centre (single), vertical page centre */
  cx: number;
  cy: number;
  /** perspective distance (px) */
  P: number;
  /** visible book height (outer edges of an open spread come forward, so a touch taller than H) */
  Hv: number;
  /** chrome */
  pad: number;
  topBtn: number;
  titleSize: number;
  titleCenter: number;
  pagesSize: number;
  captionSize: number;
  btn: number;
  btnGap: number;
  btnCenter: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** spreads need room for two pages; narrow / very tall screens read one page at a time */
export const modeFor = (vw: number, vh: number): BookMode => (vw < 720 || vw / vh < 0.6 ? 'single' : 'spread');

/** projected height factor of an open spread's outer edges */
const OUTER = PERSP / (PERSP - Math.sin((TILT * Math.PI) / 180));
/** projected width of one tilted page, in page widths */
const TILTED_W = Math.cos((TILT * Math.PI) / 180) * OUTER;

export function computeMetrics(vw: number, vh: number, titleBlockH: number, safeTop = 0, safeBottom = 0): Metrics {
  const mode = modeFor(vw, vh);
  // 0 = landscape-ish … 1 = portrait-ish (the pin)
  const port = clamp((vh / vw - 0.75) / 0.5, 0, 1);

  const pad = vw < 560 ? 16 : 20;
  const topBtn = 44;
  const short = vh < 520; // landscape phones
  const titleSize = clamp(Math.min(0.0622 * vh, 0.087 * vw), short ? 24 : 30, 58);
  const pagesSize = clamp(titleSize * 0.232, 11, 13);
  const captionSize = clamp(titleSize * 0.5, short ? 13 : 16, 28);
  const btn = clamp(titleSize * 0.93, short ? 40 : 44, 52);
  const btnGap = vw < 560 ? 12 : 14;

  const topBar = safeTop + pad + topBtn;
  const titleCenter = Math.max(lerp(Math.max(topBar + titleSize * 0.3, 0.085 * vh), 0.125 * vh, port), topBar + titleSize * 0.3);
  const btnCenter = vh - Math.max(lerp(26 + btn / 2, 0.111 * vh, port), safeBottom + 14 + btn / 2);

  // the book lives between the caption and the bottom buttons
  const titleTop = titleCenter - titleSize * 0.62;
  const regionTop = titleTop + titleBlockH + Math.max(14, 0.02 * vh);
  const regionBottom = btnCenter - btn / 2 - Math.max(16, 0.025 * vh);
  const region = Math.max(120, regionBottom - regionTop);

  let H: number;
  let Hv: number;
  if (mode === 'spread') {
    const want = lerp(0.6, 0.43, port) * vh;
    Hv = Math.min(want, region, ((0.94 * vw) / (2 * TILTED_W)) * (PAGE_H / PAGE_W) * OUTER);
    H = Hv / OUTER;
  } else {
    Hv = Math.min(region, 0.76 * vw * (PAGE_H / PAGE_W), 0.6 * vh);
    H = Hv;
  }
  const W = (H * PAGE_W) / PAGE_H;
  const cy = regionTop + (region - Hv) * 0.42 + Hv / 2;

  return {
    vw,
    vh,
    mode,
    W,
    H,
    k: W / PAGE_W,
    cx: vw / 2,
    cy,
    P: PERSP * W,
    Hv,
    pad,
    topBtn,
    titleSize,
    titleCenter,
    pagesSize,
    captionSize,
    btn,
    btnGap,
    btnCenter,
  };
}
