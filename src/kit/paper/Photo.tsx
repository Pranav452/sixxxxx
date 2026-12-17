'use client';

import Image, { type StaticImageData } from 'next/image';
import type { CSSProperties, ReactNode } from 'react';

import type { PhotoMeta } from '@/content/photos';

import { elevation as boxElevation } from './lib/elevation';
import { FILL, placeStyle, type Placement } from './lib/place';
import { hash01, seedOf, type Seed } from './lib/rand';
import { tex } from './lib/tex';

/** a photo from `@/content/photos` (PhotoMeta), a static import, or a /public path */
export type PhotoSource = PhotoMeta | StaticImageData | string;

/**
 * vintage – warm, lifted blacks, faded highlights, grain (default: makes phone photos sit in paper)
 * bw      – silver black & white, grain
 * sepia   – toned print
 * faded   – sun-faded, low saturation (old polaroid)
 * halftone– newspaper dot screen, B&W
 * warm    – just a little warmth + grain
 * none    – untouched
 */
export type Grade = 'vintage' | 'bw' | 'sepia' | 'faded' | 'halftone' | 'warm' | 'none';

export function photoSrc(src: PhotoSource): StaticImageData | string {
  if (typeof src === 'string') return src;
  if ('id' in src && typeof (src as PhotoMeta).src === 'object') return (src as PhotoMeta).src;
  return src as StaticImageData;
}
export function photoFocus(src: PhotoSource, focus?: string): string {
  if (focus) return focus;
  if (typeof src === 'object' && 'focus' in src && src.focus) return src.focus;
  return '50% 50%';
}
export function photoAlt(src: PhotoSource, alt?: string): string {
  if (alt != null) return alt;
  if (typeof src === 'object' && 'desc' in src && src.desc) return src.desc;
  return '';
}

export interface PhotoProps extends Placement {
  src: PhotoSource;
  /** frame size in design px — the photo is cover-cropped into it */
  w: number;
  h: number;
  /** CSS object-position, e.g. '50% 30%'. Defaults to the photo's own `focus`. */
  focus?: string;
  /** scale inside the frame (> 1 crops in on `focus`, e.g. a face for a locket) */
  zoom?: number;
  grade?: Grade;
  /** film grain 0–1. default .5 (0 for 'none') */
  grain?: number;
  /** darkened corners 0–1. default .35 */
  vignette?: number;
  /** subtle gloss sweep of a print. default false */
  gloss?: boolean;
  /** corner radius (design px) */
  radius?: number;
  /** shadow level (see elevation()); default none — frames/polaroids carry the shadow */
  elevation?: number | false;
  alt?: string;
  /** next/image sizes override (default derived from w) */
  sizes?: string;
  priority?: boolean;
  seed?: Seed;
  /** stuff on top of the photo (stickers, scribbles) */
  children?: ReactNode;
  imgStyle?: CSSProperties;
}

/** overlay stack per grade (each a blend layer inside an isolated group — no CSS filters) */
function gradeLayers(grade: Grade, vignette: number): CSSProperties[] {
  const L: CSSProperties[] = [];
  const vig = vignette > 0 && {
    background: `radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 55%, rgba(40,24,14,${(0.55 * vignette).toFixed(3)}) 100%)`,
    mixBlendMode: 'multiply' as const,
  };
  switch (grade) {
    case 'vintage':
      L.push({ background: '#ffe9d1', mixBlendMode: 'multiply', opacity: 0.55 });
      L.push({ background: '#2a211b', mixBlendMode: 'lighten', opacity: 0.85 });
      L.push({ background: '#7a5a46', mixBlendMode: 'soft-light', opacity: 0.22 });
      L.push({ background: '#000', mixBlendMode: 'saturation', opacity: 0.12 });
      break;
    case 'warm':
      L.push({ background: '#ffe7cc', mixBlendMode: 'multiply', opacity: 0.4 });
      L.push({ background: '#1e1814', mixBlendMode: 'lighten', opacity: 0.6 });
      break;
    case 'faded':
      L.push({ background: '#000', mixBlendMode: 'saturation', opacity: 0.38 });
      L.push({ background: '#f3dcc0', mixBlendMode: 'multiply', opacity: 0.6 });
      L.push({ background: '#4a3c33', mixBlendMode: 'lighten', opacity: 0.85 });
      L.push({ background: '#fff4e4', mixBlendMode: 'screen', opacity: 0.12 });
      break;
    case 'bw':
      L.push({ background: '#000', mixBlendMode: 'saturation' });
      L.push({ background: '#1b1a19', mixBlendMode: 'lighten', opacity: 0.9 });
      L.push({ background: '#f2efe8', mixBlendMode: 'multiply', opacity: 0.6 });
      break;
    case 'sepia':
      L.push({ background: '#000', mixBlendMode: 'saturation' });
      L.push({ background: '#a77a4e', mixBlendMode: 'color', opacity: 0.55 });
      L.push({ background: '#2b2018', mixBlendMode: 'lighten', opacity: 0.9 });
      L.push({ background: '#f4e4cc', mixBlendMode: 'multiply', opacity: 0.5 });
      break;
    case 'halftone':
      L.push({ background: '#000', mixBlendMode: 'saturation' });
      L.push({ background: '#2d2a26', mixBlendMode: 'lighten', opacity: 0.9 });
      L.push({
        backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,.55) 0 36%, rgba(0,0,0,0) 60%)',
        backgroundSize: '3.2px 3.2px',
        mixBlendMode: 'multiply',
        opacity: 0.7,
      });
      L.push({ background: '#e8e1d0', mixBlendMode: 'multiply', opacity: 0.85 });
      break;
    default:
      break;
  }
  if (vig && grade !== 'none') L.push(vig);
  return L;
}

/**
 * A real photo (next/image, quality 90) cropped into a frame, graded so it sits in paper: warm vintage, B&W,
 * sepia, faded, halftone. Grain + vignette are blend layers (no filters, so it is safe in the 3D book).
 *
 * @example
 * <Photo src={photosFor('june')[0]} x={40} y={80} w={260} h={340} grade="bw" elevation={1} rotate={-2} />
 * <Photo src={p} w={90} h={90} focus="38% 30%" zoom={2.4} radius={45} />   // a face crop
 */
export function Photo({
  src,
  w,
  h,
  focus,
  zoom = 1,
  grade = 'vintage',
  grain,
  vignette = 0.35,
  gloss = false,
  radius,
  elevation = false,
  alt,
  sizes,
  priority,
  seed = 1,
  children,
  imgStyle,
  ...place
}: PhotoProps) {
  const fp = photoFocus(src, focus);
  const g = grain ?? (grade === 'none' ? 0 : grade === 'bw' || grade === 'halftone' ? 0.7 : 0.5);
  const S = seedOf(seed);
  const layers = gradeLayers(grade, vignette);
  const rot = place.rotate ?? 0;
  return (
    <div
      className={place.className}
      style={placeStyle(place, w, h, {
        overflow: 'hidden',
        isolation: 'isolate',
        borderRadius: radius,
        background: '#2a2622',
        boxShadow: elevation === false ? undefined : boxElevation(elevation, rot),
      })}
    >
      <Image
        src={photoSrc(src)}
        alt={photoAlt(src, alt)}
        fill
        quality={90}
        priority={priority}
        sizes={sizes ?? `${Math.ceil(Math.max(w, h) * Math.max(1, zoom) * 0.85)}px`}
        style={{
          objectFit: 'cover',
          objectPosition: fp,
          transform: zoom !== 1 ? `scale(${zoom})` : undefined,
          transformOrigin: fp,
          ...imgStyle,
        }}
        draggable={false}
      />
      {layers.map((l, i) => (
        <div key={i} style={{ ...FILL, pointerEvents: 'none', ...l }} />
      ))}
      {g > 0 && (
        <div
          style={{
            ...FILL,
            pointerEvents: 'none',
            backgroundImage: `url(${tex('grain')})`,
            backgroundSize: '220px 220px',
            backgroundPosition: `${Math.round(-hash01(1, S) * 220)}px ${Math.round(-hash01(2, S) * 220)}px`,
            mixBlendMode: 'overlay',
            opacity: Math.min(1, g * 0.55),
          }}
        />
      )}
      {gloss && (
        <div
          style={{
            ...FILL,
            pointerEvents: 'none',
            background:
              'linear-gradient(118deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.05) 28%, rgba(255,255,255,0) 46%, rgba(255,255,255,0) 72%, rgba(255,255,255,0.06) 100%)',
          }}
        />
      )}
      {children}
    </div>
  );
}

export default Photo;
