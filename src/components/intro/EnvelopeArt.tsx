import type { Ref } from 'react';

import {
  BOTTOM,
  BOTTOM_EDGE,
  EH,
  EW,
  FLAP,
  FLAP_EDGE,
  FLAP_LINER,
  MOUTH_V,
  POCKET_SHAPE,
  SIDE_L,
  SIDE_R,
} from './geometry';
import { TEX } from './textures';

/**
 * The envelope, seen from the back, as layered SVGs sharing one 420 × 300 unit space.
 *   back wall (wine liner inside) → [card] → pocket (side + bottom flaps) → flap shadow
 *   → [seal, lower half] → flap (cream outer face / wine-lined inner face) → stamp → seal
 * Cream wove stock from a baked texture, each flap cut from a different part of the sheet
 * (so the grain never runs continuously across a fold), lit from the top-left like the book.
 */

const HEART =
  'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

const idf = (uid: string) => (k: string) => `${uid}-${k}`;

const VB = `0 0 ${EW} ${EH}`;

/** flat colours under the textures, so the paper is never hollow while they load */
const PAPER_BASE = '#f1eadf';
const LINER_BASE = '#561118';

/** where the card sits inside (≈ 90 % of the width, just below the top fold) */
const CARD_IN = { x0: 22, y0: 18, x1: EW - 22, y1: 283 };

/** tiny inclusions in the stock (envelope paper is never perfectly clean) */
const SPECKS: [number, number, number, number][] = [
  [58, 236, 0.75, 0.3],
  [306, 206, 0.55, 0.26],
  [149, 271, 0.6, 0.24],
  [384, 128, 0.5, 0.22],
  [33, 152, 0.45, 0.22],
  [262, 287, 0.5, 0.2],
  [118, 196, 0.35, 0.2],
];

/** Shared gradients / patterns / filters. Rendered once, referenced by every layer. */
export function EnvelopeDefs({ uid }: { uid: string }) {
  const id = idf(uid);
  const tile = (key: string, href: string, size: number, transform?: string) => (
    <pattern id={id(key)} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={transform}>
      <image href={href} width={size} height={size} preserveAspectRatio="none" />
    </pattern>
  );
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
      <defs>
        {tile('paperFlap', TEX.envelope, 300)}
        {tile('paperSide', TEX.envelope, 300, 'translate(131 57) rotate(90)')}
        {tile('paperBottom', TEX.envelope, 300, 'translate(-77 143)')}
        {tile('paperInner', TEX.envelope, 300, 'translate(41 -19) rotate(-90)')}
        {tile('paperWall', TEX.envelope, 300, 'translate(200 90)')}
        {tile('liner', TEX.liner, 120)}
        {tile('linerFlap', TEX.liner, 120, 'translate(37 11)')}
        {/* tone-on-tone print on the liner: tiny hearts, offset rows */}
        <pattern id={id('linerPrint')} width="22" height="19" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
          <path d={HEART} transform="translate(5.5 5) scale(0.32)" fill="#8c2a32" opacity="0.5" />
          <path d={HEART} transform="translate(16.5 14.5) scale(0.32)" fill="#8c2a32" opacity="0.5" />
        </pattern>

        {/* key light from the top-left, falling off toward the bottom-right */}
        <radialGradient id={id('light')} gradientUnits="userSpaceOnUse" cx="40" cy="-10" r="520">
          <stop offset="0" stopColor="#fffaf0" stopOpacity="0.22" />
          <stop offset="0.42" stopColor="#fffaf0" stopOpacity="0" />
          <stop offset="0.78" stopColor="#5a4028" stopOpacity="0.05" />
          <stop offset="1" stopColor="#4a3424" stopOpacity="0.13" />
        </radialGradient>
        {/* the outer folds are rounded: the left one turns toward the light, the right and bottom away */}
        <linearGradient id={id('foldL')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="7" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('foldR')} gradientUnits="userSpaceOnUse" x1={EW} y1="0" x2={EW - 8} y2="0">
          <stop offset="0" stopColor="#4a3424" stopOpacity="0.16" />
          <stop offset="1" stopColor="#4a3424" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('foldB')} gradientUnits="userSpaceOnUse" x1="0" y1={EH} x2="0" y2={EH - 8}>
          <stop offset="0" stopColor="#4a3424" stopOpacity="0.13" />
          <stop offset="1" stopColor="#4a3424" stopOpacity="0" />
        </linearGradient>
        {/* each flap sits at a hair's different angle → a slightly different value */}
        <linearGradient id={id('sideToneL')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={EW / 2} y2="0">
          <stop offset="0" stopColor="#3a2c22" stopOpacity="0.035" />
          <stop offset="1" stopColor="#3a2c22" stopOpacity="0.075" />
        </linearGradient>
        <linearGradient id={id('sideToneR')} gradientUnits="userSpaceOnUse" x1={EW} y1="0" x2={EW / 2} y2="0">
          <stop offset="0" stopColor="#3a2c22" stopOpacity="0.07" />
          <stop offset="1" stopColor="#3a2c22" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={id('bottomTone')} gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2={EH}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#3a2c22" stopOpacity="0.035" />
        </linearGradient>
        <linearGradient id={id('flapTone')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="170">
          <stop offset="0" stopColor="#3a2c22" stopOpacity="0.05" />
          <stop offset="0.06" stopColor="#ffffff" stopOpacity="0.07" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.02" />
        </linearGradient>
        {/* deep inside the envelope */}
        <linearGradient id={id('inside')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="200">
          <stop offset="0" stopColor="#170a10" stopOpacity="0.12" />
          <stop offset="0.55" stopColor="#170a10" stopOpacity="0.42" />
          <stop offset="1" stopColor="#0c0509" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={id('linerShade')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="170">
          <stop offset="0" stopColor="#1a0508" stopOpacity="0.32" />
          <stop offset="0.5" stopColor="#1a0508" stopOpacity="0.1" />
          <stop offset="1" stopColor="#1a0508" stopOpacity="0.04" />
        </linearGradient>

        <filter id={id('soft')} x="-10%" y="-10%" width="120%" height="130%">
          <feGaussianBlur stdDeviation="2.3" />
        </filter>
        <filter id={id('soft1')} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        {/* fountain-pen ink on wove paper: a hair of bleed + uneven flow */}
        <filter id={id('ink')} x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="0.9" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="8" result="flow" />
          <feColorMatrix in="flow" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 0.45" result="fa" />
          <feComposite in="d" in2="fa" operator="in" />
        </filter>
        <clipPath id={id('pocketClip')}>
          <path d={POCKET_SHAPE} />
        </clipPath>
        <clipPath id={id('flapClip')}>
          <path d={FLAP} />
        </clipPath>
        {/* the thick card inside presses a faint ridge through the paper: lit on top/left, shaded below/right */}
        <g id={id('ridge')} filter={`url(#${id('soft1')})`} fill="none" strokeWidth="1.6">
          <path d={`M${CARD_IN.x0} ${CARD_IN.y1}V${CARD_IN.y0}H${CARD_IN.x1}`} stroke="#ffffff" strokeOpacity="0.32" />
          <path d={`M${CARD_IN.x1} ${CARD_IN.y0 + 2}V${CARD_IN.y1}H${CARD_IN.x0 + 2}`} stroke="#4a3424" strokeOpacity="0.1" />
        </g>
      </defs>
    </svg>
  );
}

/** inside of the envelope (visible through the mouth once the flap is up) */
export function BackWall({ uid, className }: { uid: string; className: string }) {
  const id = idf(uid);
  return (
    <svg viewBox={VB} preserveAspectRatio="none" className={className} aria-hidden="true">
      <rect width={EW} height={EH} fill={PAPER_BASE} />
      <rect width={EW} height={EH} fill={`url(#${id('paperWall')})`} />
      <rect x="7" y="7" width={EW - 14} height={EH - 7} fill={LINER_BASE} />
      <rect x="7" y="7" width={EW - 14} height={EH - 7} fill={`url(#${id('liner')})`} />
      <rect x="7" y="7" width={EW - 14} height={EH - 7} fill={`url(#${id('linerPrint')})`} />
      <rect width={EW} height={EH} fill={`url(#${id('inside')})`} />
      {/* the liner's cut edge */}
      <path d={`M7 ${EH}V7H${EW - 7}V${EH}`} fill="none" stroke="#1d0a0c" strokeOpacity="0.35" strokeWidth="0.6" />
    </svg>
  );
}

export function Pocket({ uid, className }: { uid: string; className: string }) {
  const id = idf(uid);
  return (
    <svg viewBox={VB} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={POCKET_SHAPE} fill={PAPER_BASE} />
      <path d={SIDE_L} fill={`url(#${id('paperSide')})`} />
      <path d={SIDE_R} fill={`url(#${id('paperSide')})`} />
      <path d={SIDE_L} fill={`url(#${id('sideToneL')})`} />
      <path d={SIDE_R} fill={`url(#${id('sideToneR')})`} />
      {/* the side flaps' upper edges catch the light along the mouth */}
      <path d={MOUTH_V} fill="none" stroke="#fffdf8" strokeOpacity="0.55" strokeWidth="0.55" />
      {/* bottom flap lifts a hair off the side flaps → a soft shadow along its edges */}
      <path d={BOTTOM_EDGE} transform="translate(0.9 1.8)" fill="none" stroke="#2a1d14" strokeOpacity="0.32" strokeWidth="2.4" filter={`url(#${id('soft1')})`} />
      <path d={BOTTOM} fill={PAPER_BASE} />
      <path d={BOTTOM} fill={`url(#${id('paperBottom')})`} />
      <path d={BOTTOM} fill={`url(#${id('bottomTone')})`} />
      <g clipPath={`url(#${id('pocketClip')})`}>
        <rect width={EW} height={EH} fill={`url(#${id('light')})`} />
      </g>
      {/* paper edges: lit rim on the bottom flap, faint fold at the outer edges */}
      <path d={BOTTOM_EDGE} fill="none" stroke="#fffdf8" strokeOpacity="0.75" strokeWidth="0.6" />
      <path d={BOTTOM_EDGE} transform="translate(0 0.9)" fill="none" stroke="#6b5440" strokeOpacity="0.12" strokeWidth="0.5" />
      {SPECKS.map(([x, y, r, o], i) => (
        <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.8} fill="#5a4a3e" opacity={o} />
      ))}
      <g clipPath={`url(#${id('pocketClip')})`}>
        <use href={`#${id('ridge')}`} />
      </g>
      <rect width="8" height={EH} fill={`url(#${id('foldL')})`} />
      <rect x={EW - 8} width="8" height={EH} fill={`url(#${id('foldR')})`} />
      <rect y={EH - 8} width={EW} height="8" fill={`url(#${id('foldB')})`} />
      <path d={`M0.4 0.4V${EH - 0.4}H${EW - 0.4}V0.4`} fill="none" stroke="#7d6550" strokeOpacity="0.28" strokeWidth="0.8" />
    </svg>
  );
}

/** the closed flap's shadow on the pocket (fades as the flap lifts) */
export function FlapShadow({ uid, className }: { uid: string; className: string }) {
  const id = idf(uid);
  return (
    <svg viewBox={VB} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={FLAP} transform="translate(1.2 2.6)" fill="#2b1d12" opacity="0.34" filter={`url(#${id('soft')})`} />
      <path d={FLAP} transform="translate(0.4 0.9)" fill="#2b1d12" opacity="0.22" filter={`url(#${id('soft1')})`} />
    </svg>
  );
}

export function FlapOuter({
  uid,
  className,
  note,
  shadeRef,
}: {
  uid: string;
  className: string;
  note: string;
  shadeRef?: Ref<SVGPathElement>;
}) {
  const id = idf(uid);
  return (
    <svg viewBox={VB} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={FLAP} fill={PAPER_BASE} />
      <path d={FLAP} fill={`url(#${id('paperFlap')})`} />
      <path d={FLAP} fill={`url(#${id('flapTone')})`} />
      <path d={FLAP} fill={`url(#${id('light')})`} />
      <g clipPath={`url(#${id('flapClip')})`}>
        <use href={`#${id('ridge')}`} />
      </g>
      <rect width="8" height="12" fill={`url(#${id('foldL')})`} />
      <rect x={EW - 8} width="8" height="12" fill={`url(#${id('foldR')})`} />
      {/* the fold along the top edge */}
      <path d={`M0 0.7H${EW}`} stroke="#fffdf8" strokeOpacity="0.8" strokeWidth="0.9" />
      <path d={`M0 2.4H${EW}`} stroke="#5d4838" strokeOpacity="0.07" strokeWidth="2.2" />
      {/* handwritten on the flap, fountain pen */}
      <g filter={`url(#${id('ink')})`}>
        <text
          x={EW / 2}
          y="80"
          textAnchor="middle"
          fontSize="16.5"
          fill="#2a211d"
          fillOpacity="0.9"
          transform={`rotate(-3.5 ${EW / 2} 80)`}
          style={{ fontFamily: 'var(--ff-hand), "Homemade Apple", cursive' }}
        >
          {note}
        </text>
        <path
          d="M158 93.5c14-3.6 46-5.6 92-2.8c-8.6 1.4-17.4 3.4-23.2 5.9"
          transform={`rotate(-3.5 ${EW / 2} 80)`}
          fill="none"
          stroke="#2a211d"
          strokeOpacity="0.75"
          strokeWidth="0.75"
          strokeLinecap="round"
        />
      </g>
      {/* paper edge catching the light, then a sliver of shade just inside it */}
      <path d={FLAP_EDGE} fill="none" stroke="#fffdf8" strokeOpacity="0.9" strokeWidth="0.7" strokeLinejoin="round" />
      <path d={FLAP_EDGE} transform="translate(0 -1)" fill="none" stroke="#6b5440" strokeOpacity="0.07" strokeWidth="1.2" />
      <path ref={shadeRef} d={FLAP} fill="#fffaf2" opacity="0" />
    </svg>
  );
}

export function FlapInner({ uid, className, shadeRef }: { uid: string; className: string; shadeRef?: Ref<SVGPathElement> }) {
  const id = idf(uid);
  return (
    <svg viewBox={VB} preserveAspectRatio="none" className={className} aria-hidden="true">
      {/* a tight contact shadow where the open flap lies on the table (drawn flipped: it lands below-right) */}
      <path d={FLAP} transform="translate(-1.6 -3)" fill="#151831" opacity="0.32" filter={`url(#${id('soft')})`} />
      <path d={FLAP} fill={PAPER_BASE} />
      <path d={FLAP} fill={`url(#${id('paperInner')})`} />
      <path d={FLAP_LINER} fill={LINER_BASE} />
      <path d={FLAP_LINER} fill={`url(#${id('linerFlap')})`} />
      <path d={FLAP_LINER} fill={`url(#${id('linerPrint')})`} />
      <path d={FLAP_LINER} fill={`url(#${id('linerShade')})`} />
      <path d={FLAP_LINER} fill="none" stroke="#1d0a0c" strokeOpacity="0.4" strokeWidth="0.55" />
      <path d={FLAP_EDGE} fill="none" stroke="#fffdf8" strokeOpacity="0.6" strokeWidth="0.6" strokeLinejoin="round" />
      <path ref={shadeRef} d={FLAP} fill="#141629" opacity="0.8" />
    </svg>
  );
}
