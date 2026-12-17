import { r2 } from './rng';

/**
 * A classic, slightly full-bottomed heart in a unit box (0..1). Each segment: [cp1x, cp1y, cp2x, cp2y, x, y].
 * Starts at the bottom tip and runs up the left lobe.
 */
const HEART_START: [number, number] = [0.5, 0.94];
const HEART_SEGS: number[][] = [
  [0.2, 0.74, 0.02, 0.53, 0.03, 0.31],
  [0.04, 0.12, 0.2, 0.03, 0.33, 0.04],
  [0.43, 0.05, 0.49, 0.12, 0.5, 0.2],
  [0.51, 0.12, 0.57, 0.05, 0.67, 0.04],
  [0.8, 0.03, 0.96, 0.12, 0.97, 0.31],
  [0.98, 0.53, 0.8, 0.74, 0.5, 0.94],
];

/** SVG path for a heart filling the box (x, y, w, h) */
export function heartPath(x: number, y: number, w: number, h: number): string {
  const X = (v: number) => r2(x + v * w);
  const Y = (v: number) => r2(y + v * h);
  let d = `M${X(HEART_START[0])} ${Y(HEART_START[1])}`;
  for (const s of HEART_SEGS) d += ` C${X(s[0])} ${Y(s[1])} ${X(s[2])} ${Y(s[3])} ${X(s[4])} ${Y(s[5])}`;
  return d + 'Z';
}

/** trace the same heart on a canvas context */
export function heartCanvas(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.moveTo(x + HEART_START[0] * w, y + HEART_START[1] * h);
  for (const s of HEART_SEGS) ctx.bezierCurveTo(x + s[0] * w, y + s[1] * h, x + s[2] * w, y + s[3] * h, x + s[4] * w, y + s[5] * h);
  ctx.closePath();
}

/** five-point star (outer radius r, inner ratio k) around (cx, cy) as SVG path */
export function starPath(cx: number, cy: number, r: number, k = 0.45, points = 5, rot = -90): string {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = ((rot + (i * 180) / points) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * k;
    d += `${i === 0 ? 'M' : 'L'}${r2(cx + Math.cos(a) * rr)} ${r2(cy + Math.sin(a) * rr)} `;
  }
  return d + 'Z';
}

export function starCanvas(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, k = 0.45, points = 5, rot = -90) {
  for (let i = 0; i < points * 2; i++) {
    const a = ((rot + (i * 180) / points) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * k;
    if (i === 0) ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** rounded rectangle path (SVG) */
export function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w / 2, h / 2);
  return `M${r2(x + r)} ${r2(y)}H${r2(x + w - r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + w)} ${r2(y + r)}V${r2(y + h - r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + w - r)} ${r2(y + h)}H${r2(x + r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x)} ${r2(y + h - r)}V${r2(y + r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + r)} ${r2(y)}Z`;
}
