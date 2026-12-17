'use client';

import type { CSSProperties } from 'react';

import { shadowOffset } from './lib/elevation';
import { FILL, placeStyle, type Placement } from './lib/place';
import { tex } from './lib/tex';

interface CutoutProps extends Placement {
  /** width in design px (height follows the cut-out's aspect) */
  w?: number;
  /** how far it stands off the page: 0 = pressed flat, 1 (default), 2 = a little lifted */
  lift?: number;
  /** recolour (multiplied over the cut-out), e.g. '#7a1020' for a deeper wine flower */
  tint?: string;
  opacity?: number;
}

function Cutout({
  name,
  aspect,
  w,
  lift = 1,
  tint,
  opacity = 1,
  ...place
}: CutoutProps & { name: string; aspect: number; w: number }) {
  const h = w * aspect;
  const [dx, dy] = shadowOffset(1.2 + lift * 2.4, place.rotate ?? 0);
  const img: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', userSelect: 'none' };
  const mask = `url(${tex(name)}) 0 0 / 100% 100% no-repeat`;
  return (
    <div style={placeStyle(place, w, h, { opacity, pointerEvents: 'none' })} className={place.className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={tex(`${name}-shadow`)}
        alt=""
        draggable={false}
        style={{ ...img, transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${1 + lift * 0.004})`, opacity: 0.5 + lift * 0.12 }}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={tex(name)} alt="" draggable={false} style={img} />
      {tint && (
        <div
          style={{
            ...FILL,
            background: tint,
            mixBlendMode: 'multiply',
            WebkitMask: mask,
            mask,
          }}
        />
      )}
    </div>
  );
}

export interface PressedFlowerProps extends CutoutProps {
  /** only 'cosmos' for now (eight crimson petals, dark centre) */
  kind?: 'cosmos';
}

/**
 * A pressed red cosmos: translucent overlapping petals with veins and notched tips, dark stamen centre —
 * pre-rendered (public/tex/flower-cosmos.webp) with a separate soft shadow that always falls down the page.
 *
 * Height = 0.956 × width.
 *
 * @example
 * <PressedFlower x={360} y={40} w={180} rotate={-14} />
 */
export function PressedFlower({ w = 160, kind = 'cosmos', ...rest }: PressedFlowerProps) {
  void kind;
  return <Cutout name="flower-cosmos" aspect={838 / 877} w={w} lift={rest.lift ?? 0.6} {...rest} />;
}

export type DriedRoseProps = CutoutProps;

/**
 * A dried rosebud on its long stem with two curled leaves and thorns (the pin's letter page).
 * Height = 4.25 × width (the bud is about half the width).
 *
 * @example
 * <DriedRose x={420} y={300} w={100} rotate={-8} />
 */
export function DriedRose({ w = 100, ...rest }: DriedRoseProps) {
  return <Cutout name="rose-dried" aspect={1278 / 301} w={w} lift={rest.lift ?? 1.4} {...rest} />;
}
