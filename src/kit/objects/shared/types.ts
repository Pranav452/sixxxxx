import type { StaticImageData } from 'next/image';
import type { CSSProperties } from 'react';

/**
 * Where an object sits on a page, in design px (pages are 640×960).
 * Give `x` and/or `y` to place it absolutely (top-left corner of its box); omit both to keep it in normal flow
 * (useful inside flex/grid layouts). `rotate` turns it about its centre.
 */
export interface ObjectPlacement {
  x?: number;
  y?: number;
  /** degrees, clockwise, about the object's centre */
  rotate?: number;
  z?: number;
  /** alias of the object's main size prop (`width` / `size` / `length`) — same meaning as KIT-A's `w` */
  w?: number;
  className?: string;
  style?: CSSProperties;
}

/** a box in % of the image (0–100), e.g. a face box from @/content/photos */
export interface ObjectFaceBox {
  x: number;
  y: number;
  w: number;
  h: number;
  who?: string;
}

/** A photo plus crop hints. */
export interface ObjectPhotoSpec {
  src: StaticImageData;
  /** CSS object-position, e.g. '50% 30%' (default: centre) */
  focus?: string;
  /** extra zoom on top of cover-fit (1 = plain cover) */
  zoom?: number;
  /** crop around this box (% of the image): it is centred and fills `faceFill` of the frame height */
  face?: ObjectFaceBox;
  /** fraction of the frame height the face box should fill (default 0.55) */
  faceFill?: number;
}

/**
 * Anything photo-like: a static image import, a `PhotoMeta` from `@/content/photos` (its `focus` and `faces`
 * are used), or an `ObjectPhotoSpec` with explicit crop hints.
 */
export type ObjectPhotoInput =
  | StaticImageData
  | ObjectPhotoSpec
  | { src: StaticImageData; focus?: string; faces?: ObjectFaceBox[] };

/** gentle colour treatments, done with plain overlays (no CSS filters except greyscale for 'bw') */
export type ObjectGrade = 'vintage' | 'warm' | 'faded' | 'sepia' | 'bw' | 'none';
