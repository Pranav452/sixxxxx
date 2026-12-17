'use client';

import type { PhotoMeta } from '@/content/photos';
import { faceBackground, Photo, ShadowPath, type Grade } from '@/kit';

import { faceCrop } from './crop';

/** proportions of one pocket, measured off the pin (fractions of the pocket width `u`) */
export const POCKET = {
  /** photo top → bottom of the red front */
  h: 1.08,
  /** the front's top corners */
  corner: 0.5,
  /** the bottom of the V cut */
  vee: 0.76,
  /** height of an open envelope's flap above the photo */
  flap: 0.24,
} as const;

export interface PhotoPocketProps {
  /** top-left of the PHOTO (the flap of an open envelope rises above it) */
  x: number;
  y: number;
  /** pocket width (design px) */
  u: number;
  src: PhotoMeta;
  /** where the faces should sit in the photo frame (fractions of its width / height). default [.5, .3] */
  at?: [number, number];
  zoom?: number;
  /** frame on one person's face instead of everyone in the photo */
  who?: 'her' | 'him';
  grade?: Grade;
  /** an open envelope: its triangular flap stands up behind the photo (the pin's "house" pockets) */
  flap?: boolean;
  /** red of the paper */
  color?: string;
  seed?: string | number;
  z?: number;
}

const n = (v: number) => Math.round(v * 10) / 10;

/**
 * A red paper pocket with a photo slid into it — the pin's photo wall. The pocket's front has a shallow V cut at
 * the top, so the photo shows above it (and a little deeper in the middle); pockets laid edge to edge make the
 * zig-zag rows. `flap` makes it an open envelope with the flap standing up behind the print.
 * Everything is drawn from one outline per part (shadows reuse it) — no CSS filters.
 */
export default function PhotoPocket({ x, y, u, src, at = [0.5, 0.3], zoom, who, grade = 'vintage', flap = false, color = '#c5161d', seed = 1, z }: PhotoPocketProps) {
  const H = u * POCKET.h;
  const c = u * POCKET.corner;
  const v = u * POCKET.vee;
  const f = flap ? u * POCKET.flap : 0;

  // local frame: the element's box starts at the flap tip (f above the photo)
  const top = f;
  const front = `M0 ${n(top + c)}L${n(u / 2)} ${n(top + v)}L${u} ${n(top + c)}L${u} ${n(top + H)}L0 ${n(top + H)}Z`;
  const outline = flap ? `M0 ${n(top)}L${n(u / 2)} 0L${u} ${n(top)}L${u} ${n(top + H)}L0 ${n(top + H)}Z` : `M0 0H${u}V${n(H)}H0Z`;
  const flapPath = `M0 ${n(top + 0.5)}L${n(u / 2)} 0L${u} ${n(top + 0.5)}Z`;

  const crop = faceCrop(src, u, H, at, who);
  const paper = (k: number) => faceBackground({ kind: 'red', color, w: u, h: H + f, seed: `${seed}-${k}`, texScale: 0.6 });

  return (
    <div style={{ position: 'absolute', left: x, top: y - f, width: u, height: H + f, zIndex: z }}>
      {/* the pocket sits on the newspaper: soft contact shadow of the whole piece */}
      <ShadowPath d={outline} w={u} h={H + f} level={1} strength={0.9} />

      {flap && (
        // the open flap: we see its inside, lit from the top, darker towards the fold
        <div style={{ position: 'absolute', inset: 0, clipPath: `path('${flapPath}')`, ...paper(1) }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) ${n((f / (H + f)) * 40)}%, rgba(40,0,0,0.22) ${n((f / (H + f)) * 100)}%)`,
            }}
          />
        </div>
      )}

      {/* the photo, slid in */}
      <Photo src={src} x={0} y={top} w={u} h={H} zoom={zoom} grade={grade} vignette={0.18} grain={0.4} seed={seed} imgStyle={crop.imgStyle} sizes={`${Math.ceil(u * 1.6)}px`} />

      {/* the front of the pocket: its cut edge throws a hair of shadow down into the slot */}
      <ShadowPath d={front} w={u} h={H + f} level={0} strength={1.5} />
      <div style={{ position: 'absolute', inset: 0, clipPath: `path('${front}')`, ...paper(2) }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            // a sheet folded at the bottom: a touch brighter along the cut, deeper red towards the fold
            background: `linear-gradient(180deg, rgba(255,240,235,0.10) ${n(((top + c) / (H + f)) * 100)}%, rgba(255,255,255,0) ${n(((top + v) / (H + f)) * 100)}%, rgba(60,0,4,0.10) 92%, rgba(60,0,4,0.2) 100%)`,
          }}
        />
        {/* the two side edges of the pocket catch a little light / shade */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 6%, rgba(0,0,0,0) 93%, rgba(50,0,4,0.16) 100%)' }} />
      </div>
      {/* the cut edge catches the light */}
      <svg aria-hidden width={u} height={H + f} viewBox={`0 0 ${u} ${n(H + f)}`} style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
        <path d={`M0.3 ${n(top + c + 0.7)}L${n(u / 2)} ${n(top + v + 0.7)}L${n(u - 0.3)} ${n(top + c + 0.7)}`} fill="none" stroke="#ffe9e4" strokeOpacity={0.34} strokeWidth={0.8} strokeLinejoin="round" />
      </svg>
    </div>
  );
}
