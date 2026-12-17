import Image, { type StaticImageData } from 'next/image';
import type { CSSProperties, ReactNode } from 'react';

import { texOverlay } from './tex';
import type { ObjectFaceBox, ObjectGrade, ObjectPhotoInput } from './types';

export interface ResolvedPhoto {
  src: StaticImageData;
  focus?: string;
  zoom: number;
  face?: ObjectFaceBox;
  faceFill: number;
}

function isStatic(p: ObjectPhotoInput): p is StaticImageData {
  return typeof (p as StaticImageData).src === 'string';
}

/**
 * Normalise any photo input. `pick` chooses a face from a PhotoMeta's `faces` (e.g. 'her' for the left half of a
 * locket) — when nothing matches, the largest face is used; with no faces the photo's focus point is used.
 */
export function resolvePhoto(p: ObjectPhotoInput, pick?: 'her' | 'him' | 'any'): ResolvedPhoto {
  if (isStatic(p)) return { src: p, zoom: 1, faceFill: 0.55 };
  const spec = p as { src: StaticImageData; focus?: string; zoom?: number; face?: ObjectFaceBox; faceFill?: number; faces?: ObjectFaceBox[] };
  let face = spec.face;
  if (!face && pick && spec.faces && spec.faces.length) {
    const byWho = pick === 'any' ? [] : spec.faces.filter((f) => f.who === pick);
    const pool = byWho.length ? byWho : spec.faces;
    face = pool.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a));
  }
  return { src: spec.src, focus: spec.focus, zoom: spec.zoom ?? 1, face, faceFill: spec.faceFill ?? 0.55 };
}

function parseFocus(focus?: string): [number, number] {
  if (!focus) return [0.5, 0.5];
  const kw: Record<string, number> = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
  const parts = focus.trim().split(/\s+/);
  const val = (s: string) => (s.endsWith('%') ? parseFloat(s) / 100 : s in kw ? kw[s] : 0.5);
  if (parts.length === 1) {
    const p = parts[0];
    if (p === 'top' || p === 'bottom') return [0.5, val(p)];
    return [val(p), 0.5];
  }
  let [a, b] = parts;
  // CSS allows "top left" order
  if ((a === 'top' || a === 'bottom') && (b === 'left' || b === 'right' || b === 'center')) [a, b] = [b, a];
  return [val(a), val(b)];
}

/** where to draw the image (design px) so it covers a w×h frame with the requested crop */
export function photoBox(r: ResolvedPhoto, fw: number, fh: number) {
  const iw = r.src.width || 1000;
  const ih = r.src.height || 1000;
  const s0 = Math.max(fw / iw, fh / ih);
  let s = s0 * r.zoom;
  let left: number;
  let top: number;
  if (r.face) {
    const faceH = (r.face.h / 100) * ih * s0;
    const faceW = (r.face.w / 100) * iw * s0;
    const z = Math.max(1, Math.min((r.faceFill * fh) / faceH, (r.faceFill * 1.25 * fw) / faceW)) * r.zoom;
    s = s0 * z;
    const dw = iw * s;
    const dh = ih * s;
    const cx = (r.face.x + r.face.w / 2) / 100;
    const cy = (r.face.y + r.face.h / 2) / 100;
    left = fw / 2 - cx * dw;
    top = fh * 0.47 - cy * dh;
    left = Math.min(0, Math.max(fw - dw, left));
    top = Math.min(0, Math.max(fh - dh, top));
    return { left, top, width: dw, height: dh };
  }
  const dw = iw * s;
  const dh = ih * s;
  const [px, py] = parseFocus(r.focus);
  left = (fw - dw) * px;
  top = (fh - dh) * py;
  return { left, top, width: dw, height: dh };
}

const GRADE_LAYERS: Record<ObjectGrade, CSSProperties[]> = {
  vintage: [
    { background: 'rgba(246, 232, 208, 0.11)' },
    { background: 'rgba(255, 158, 84, 0.07)' },
    { background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(48, 28, 14, 0.2) 100%)' },
  ],
  warm: [{ background: 'rgba(255, 166, 92, 0.08)' }, { background: 'rgba(246, 232, 208, 0.05)' }],
  faded: [
    { background: 'rgba(242, 232, 218, 0.18)' },
    { background: 'rgba(255, 170, 110, 0.05)' },
  ],
  bw: [{ background: 'rgba(236, 230, 222, 0.07)' }, { background: 'radial-gradient(ellipse at 50% 45%, transparent 60%, rgba(0,0,0,0.18) 100%)' }],
  sepia: [
    { background: 'rgba(150, 96, 40, 0.22)' },
    { background: 'rgba(244, 226, 196, 0.1)' },
    { background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(60,34,14,0.25) 100%)' },
  ],
  none: [],
};

export interface ObjPhotoProps {
  photo: ObjectPhotoInput;
  w: number;
  h: number;
  grade?: ObjectGrade;
  /** film grain overlay opacity (0 = none) */
  grain?: number;
  radius?: CSSProperties['borderRadius'];
  pick?: 'her' | 'him' | 'any';
  alt?: string;
  style?: CSSProperties;
  className?: string;
  /** extra layers drawn over the photo (UI, reflections…) */
  children?: ReactNode;
  loading?: 'eager' | 'lazy';
}

/** A photo cropped into a frame of w×h design px — next/image, gentle grade via plain overlays. */
export function ObjPhoto({
  photo,
  w,
  h,
  grade = 'vintage',
  grain = 0.1,
  radius,
  pick,
  alt = '',
  style,
  className,
  children,
  loading = 'eager',
}: ObjPhotoProps) {
  const r = resolvePhoto(photo, pick);
  const b = photoBox(r, w, h);
  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: w,
        height: h,
        overflow: 'hidden',
        borderRadius: radius,
        background: '#3a332d',
        ...style,
      }}
    >
      <Image
        src={r.src}
        alt={alt}
        sizes={`${Math.ceil(Math.min(b.width, 2400))}px`}
        quality={90}
        loading={loading}
        draggable={false}
        style={{
          position: 'absolute',
          left: b.left,
          top: b.top,
          width: b.width,
          height: b.height,
          maxWidth: 'none',
          objectFit: 'fill',
          filter: grade === 'bw' ? 'grayscale(1) contrast(1.06)' : grade === 'sepia' ? 'grayscale(1) contrast(1.04)' : undefined,
        }}
      />
      {GRADE_LAYERS[grade].map((s, i) => (
        <div key={i} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...s }} />
      ))}
      {grain > 0 && <div style={texOverlay('grain', grain, 128)} />}
      {children}
    </div>
  );
}
