'use client';

import type { CSSProperties } from 'react';

import { shadowOffset } from '@/kit';

import cosmos from './pressed-cosmos.webp';
import cosmosShadow from './pressed-cosmos-shadow.webp';
import rose from './dried-rose.webp';
import roseShadow from './dried-rose-shadow.webp';

/*
 * The letter page's botanicals, pre-rendered offline (SVG painting + lighting/displacement filters, rendered in
 * Chrome, see *.source.*) as transparent WebP with a separate soft shadow that always falls down the page — so
 * nothing here needs a runtime filter inside the 3D book.
 */

const IMG: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
  userSelect: 'none',
};

function Cutout({
  src,
  shadow,
  x,
  y,
  w,
  h,
  rotate = 0,
  z,
  lift,
  shadowOpacity,
}: {
  src: string;
  shadow: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate?: number;
  z?: number;
  lift: number;
  shadowOpacity: number;
}) {
  const [dx, dy] = shadowOffset(1.2 + lift * 2.2, rotate);
  return (
    <div
      aria-hidden
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z, pointerEvents: 'none' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shadow} alt="" draggable={false} style={{ ...IMG, transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`, opacity: shadowOpacity }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} style={IMG} />
    </div>
  );
}

/**
 * A dried rose on its stem — a half-open bud of crinkled wine petals, curled sepals, two dried leaves.
 * Canvas 220 × 650 (h = 2.95 w); the bud is ≈ 0.65 w wide.
 */
export function DriedRoseStem({ x, y, w, rotate = 0, z, lift = 1.6 }: { x: number; y: number; w: number; rotate?: number; z?: number; lift?: number }) {
  return <Cutout src={rose.src} shadow={roseShadow.src} x={x} y={y} w={w} h={(w * 650) / 220} rotate={rotate} z={z} lift={lift} shadowOpacity={0.62} />;
}

/**
 * A pressed crimson cosmos: eight thin, uneven, toothed petals overlapping translucently, fine veins, a crinkled
 * dried surface and a dark seed head. Square canvas (the flower fills ≈ 0.9 of it).
 */
export function PressedCosmos({ x, y, w, rotate = 0, z, lift = 0.5 }: { x: number; y: number; w: number; rotate?: number; z?: number; lift?: number }) {
  return <Cutout src={cosmos.src} shadow={cosmosShadow.src} x={x} y={y} w={w} h={w} rotate={rotate} z={z} lift={lift} shadowOpacity={0.5} />;
}
