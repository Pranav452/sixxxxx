'use client';

import type { StaticImageData } from 'next/image';
import { memo } from 'react';

import type { PageProps } from '@/book/types';
import { photo, photos } from '@/content/photos';
import { CdDisc, ChromeCharm, ChromeText, LabelTape, type ObjectPhotoInput } from '@/kit';

import Foil from './Foil';

/** a November photo with an explicit crop for the disc print (falls back to any photo so the page never breaks) */
const nov = (id: string, crop: { focus?: string; zoom?: number; face?: { x: number; y: number; w: number; h: number } } = {}): ObjectPhotoInput => {
  const p = photo(id) ?? photos[0];
  return { src: p.src as StaticImageData, focus: crop.focus ?? p.focus, zoom: crop.zoom, face: crop.face };
};

/**
 * the November photo dump, in print order. The disc prints rows of 3 · 2 · 3 · 2 tiles; the circle eats the outer
 * corners and the hub covers the middle of row 3, so the best photos go where the print shows most.
 */
const DUMP: ObjectPhotoInput[] = [
  nov('2026-11-28', { focus: '62% 70%', zoom: 1.6 }),
  nov('2026-11-25', { focus: '52% 40%' }),
  nov('2026-11-04', { focus: '46% 52%', zoom: 1.5 }),
  nov('2026-11-21', { focus: '45% 30%' }),
  nov('2026-11-26', { focus: '40% 34%' }),
  nov('2026-11-28-3', { focus: '45% 47%' }),
  nov('2026-11-12', { face: { x: 12, y: 9, w: 72, h: 34 } }),
  nov('2026-11-21-2', { focus: '40% 50%' }),
  nov('2026-11-28-2', { focus: '50% 52%' }),
  nov('2026-11-25-2', { focus: '55% 40%' }),
];

/**
 * s08 · left — "PHOTO DUMP": the pin's silver page. Inflated chrome letters, a clear jewel case holding a CD
 * printed with November's photos, puffy chrome charms scattered over the case.
 */
const PhotoDump = memo(function PhotoDump() {
  return (
    <div className="absolute inset-0">
      <Foil />

      <ChromeText text="PHOTO" x={32} y={56} size={100} width={420} z={2} />

      <CdDisc photos={DUMP} x={64} y={204} width={548} z={1} />

      {/* charms, like the pin: gold twinkles + pink heart top-left, pink heart + dark twinkle bottom-right */}
      <ChromeCharm shape="sparkle" finish="gold" x={128} y={206} size={56} z={3} />
      <ChromeCharm shape="sparkle" finish="gold" x={176} y={194} size={28} z={3} />
      <ChromeCharm shape="heart" finish="pink" x={66} y={256} size={62} rotate={-14} z={3} />
      <ChromeCharm shape="heart" finish="pink" x={546} y={590} size={50} rotate={12} z={3} />
      <ChromeCharm shape="sparkle" finish="silver" x={498} y={640} size={66} z={3} />
      <ChromeCharm shape="sparkle" finish="silver" x={480} y={694} size={26} z={3} />

      <ChromeText text="DUMP" x={226} y={752} size={100} width={392} z={2} />

      <LabelTape text="november 2026" x={46} y={884} size={30} rotate={-3} seed="s08-dymo" z={2} />
    </div>
  );
});

export default function S08Left(props: PageProps) {
  void props;
  return <PhotoDump />;
}
