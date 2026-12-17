import type { CSSProperties } from 'react';

import type { PhotoMeta } from '@/content/photos';

export interface FaceCrop {
  /** for KIT-A <Photo imgStyle={…}> — places the faces where we want them in the frame */
  imgStyle: CSSProperties;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Crop a photo into a fw × fh frame so its faces land at `at` (fractions of the frame, default a little above
 * centre), zoomed by `zoom` about that point. Uses the PhotoMeta face boxes (their union), else its focus.
 * Returns an `imgStyle` for KIT-A's <Photo> (object-position + transform-origin; Photo applies the zoom).
 */
export function faceCrop(p: PhotoMeta, fw: number, fh: number, at: [number, number] = [0.5, 0.42], who?: 'her' | 'him'): FaceCrop {
  const iw = p.src.width || 1000;
  const ih = p.src.height || 1000;
  const s = Math.max(fw / iw, fh / ih);
  const dw = iw * s;
  const dh = ih * s;
  let cx = 0.5;
  let cy = 0.5;
  const faces = who ? p.faces.filter((f) => f.who === who) : p.faces;
  if (faces.length) {
    const x0 = Math.min(...faces.map((f) => f.x));
    const y0 = Math.min(...faces.map((f) => f.y));
    const x1 = Math.max(...faces.map((f) => f.x + f.w));
    const y1 = Math.max(...faces.map((f) => f.y + f.h));
    cx = (x0 + x1) / 200;
    cy = (y0 + y1) / 200;
  } else {
    const [a, b] = p.focus.split(/\s+/).map((v) => parseFloat(v) / 100);
    cx = Number.isFinite(a) ? a : 0.5;
    cy = Number.isFinite(b) ? b : 0.5;
  }
  // object-position fraction that puts image point (cx, cy) at frame point `at` (clamped to stay covered)
  const px = dw > fw + 0.5 ? clamp01((at[0] * fw - cx * dw) / (fw - dw)) : 0.5;
  const py = dh > fh + 0.5 ? clamp01((at[1] * fh - cy * dh) / (fh - dh)) : 0.5;
  // where the faces actually ended up (after clamping) — zoom about that point keeps them there
  const fx = ((fw - dw) * px + cx * dw) / fw;
  const fy = ((fh - dh) * py + cy * dh) / fh;
  const pct = (v: number) => `${(Math.round(v * 1000) / 10).toString()}%`;
  return {
    imgStyle: {
      objectPosition: `${pct(px)} ${pct(py)}`,
      transformOrigin: `${pct(clamp01(fx))} ${pct(clamp01(fy))}`,
    },
  };
}
