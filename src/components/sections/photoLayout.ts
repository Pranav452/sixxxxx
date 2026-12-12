import type { StaticImageData } from 'next/image';

/**
 * Some photos are phone screenshots with app chrome baked in (status bar, "Send chat" bar…).
 * We trim ONLY that chrome — never the photo itself — so the frame hugs the real picture.
 * Keyed by the photo's file name so it keeps working if photos are swapped between chapters.
 * Values are fractions of the image height / width, measured from the pixels.
 */
const TRIMS: { match: string; top: number; bottom: number; left?: number; right?: number; radius?: number }[] = [
  // Snapchat screenshot (924×2000): black status bar 0–111 px, chat bar 1746–2000 px, rounded 35 px corners
  { match: '2026-11-12', top: 112 / 2000, bottom: (2000 - 1745) / 2000, radius: 35 / 924 },
];

export interface PhotoLayout {
  /** visible aspect ratio (width / height) of the window after trimming chrome */
  ar: number;
  kind: 'landscape' | 'portrait' | 'tall';
  /** image placement inside the window, in % of the window */
  img: { top: number; height: number; left: number; width: number };
  /** border radius of the window as "x% / y%" (only for trimmed screenshots with rounded corners) */
  radius?: string;
}

export function photoLayout(photo: StaticImageData): PhotoLayout {
  const t = TRIMS.find((tr) => photo.src.includes(tr.match));
  const top = t?.top ?? 0;
  const bottom = t?.bottom ?? 0;
  const left = t?.left ?? 0;
  const right = t?.right ?? 0;
  const visW = photo.width * (1 - left - right);
  const visH = photo.height * (1 - top - bottom);
  const ar = visW / visH;
  const kind = ar >= 1.12 ? 'landscape' : ar >= 0.68 ? 'portrait' : 'tall';
  const img = {
    top: (-top / (1 - top - bottom)) * 100,
    height: (1 / (1 - top - bottom)) * 100,
    left: (-left / (1 - left - right)) * 100,
    width: (1 / (1 - left - right)) * 100,
  };
  const radius = t?.radius ? `${(t.radius * photo.width * 100) / visW}% / ${(t.radius * photo.width * 100) / visH}%` : undefined;
  return { ar, kind, img, radius };
}

/** max rendered width of the photo window on desktop, by shape (px) */
export const DESKTOP_MAX_W: Record<PhotoLayout['kind'], number> = {
  landscape: 620,
  portrait: 450,
  tall: 370,
};
