import type { Ref } from 'react';

import { PAPER_BLACK } from './textures';

/**
 * The envelope, seen from the back, as layered SVGs in a shared 400 × 300 unit space.
 *   back wall (liner inside the envelope) → [card] → pocket (side + bottom flaps)
 *   → flap shadow → flap (outer black face / inner blush liner face)
 */

export const FLAP_BOX_H = 176; // flap element height in units (of 300)

// top flap: full-width fold at y = 0, softly rounded tip at (200, ~160)
const FLAP = 'M0 0H400L218.5 152.4Q200 168 181.5 152.4Z';
const FLAP_EDGES = 'M0 0L181.5 152.4Q200 168 218.5 152.4L400 0';
const FLAP_HAIR = 'M24.7 9L193.6 150.6Q200 155.6 206.4 150.6L375.3 9';
const FLAP_LINER = 'M15.6 5.5H384.4L215.4 146.2Q200 159 184.6 146.2Z';

// pocket: two side flaps meeting in a V at the centre, bottom flap on top of them
const SIDE_L = 'M0 0L200 150L0 300Z';
const SIDE_R = 'M400 0L200 150L400 300Z';
const BOTTOM = 'M0 300L186.5 167.5Q200 157.5 213.5 167.5L400 300Z';
const BOTTOM_EDGE = 'M0 300L186.5 167.5Q200 157.5 213.5 167.5L400 300';
const MOUTH_V = 'M0 0L200 150L400 0';
const POCKET_SHAPE = 'M0 0L200 150L400 0V300H0Z';
const OUTLINE_LRB = 'M0.6 0.6V299.4H399.4V0.6';

const HEART =
  'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

const scriptFont = { fontFamily: 'var(--ff-script), "Pinyon Script", cursive' } as const;

const idf = (uid: string) => (k: string) => `${uid}-${k}`;

function LinerTile() {
  return (
    <>
      <rect width="16" height="16" fill="#f3b6cc" />
      <path d={HEART} transform="translate(4 4.2) scale(0.23)" fill="#d8457f" opacity="0.42" />
      <path d={HEART} transform="translate(12 12.2) scale(0.23)" fill="#d8457f" opacity="0.42" />
      <circle cx="12" cy="4" r="0.5" fill="#c9a15c" opacity="0.75" />
      <circle cx="4" cy="12" r="0.5" fill="#c9a15c" opacity="0.75" />
    </>
  );
}

/** Shared gradients / patterns / filters. Rendered once, referenced by every layer. */
export function EnvelopeDefs({ uid }: { uid: string }) {
  const id = idf(uid);
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
      <defs>
        <pattern id={id('paper')} width="120" height="120" patternUnits="userSpaceOnUse">
          <image href={PAPER_BLACK} width="120" height="120" preserveAspectRatio="none" />
        </pattern>
        <pattern id={id('liner')} width="16" height="16" patternUnits="userSpaceOnUse">
          <LinerTile />
        </pattern>
        <pattern id={id('linerInv')} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(180)">
          <LinerTile />
        </pattern>
        <linearGradient id={id('gilt')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="300">
          <stop offset="0" stopColor="#7a5524" />
          <stop offset="0.18" stopColor="#e8c48a" />
          <stop offset="0.3" stopColor="#fff1d4" />
          <stop offset="0.44" stopColor="#b88a45" />
          <stop offset="0.62" stopColor="#f3dfc1" />
          <stop offset="0.8" stopColor="#a47a3a" />
          <stop offset="1" stopColor="#e8c48a" />
        </linearGradient>
        <linearGradient id={id('foilText')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b7232" />
          <stop offset="0.35" stopColor="#f7e6c2" />
          <stop offset="0.55" stopColor="#d2a95f" />
          <stop offset="0.8" stopColor="#f3dfc1" />
          <stop offset="1" stopColor="#8a6428" />
        </linearGradient>
        {/* spotlight falling on the envelope from above */}
        <radialGradient id={id('light')} gradientUnits="userSpaceOnUse" cx="200" cy="40" r="330">
          <stop offset="0" stopColor="#ffe3ef" stopOpacity="0.085" />
          <stop offset="0.45" stopColor="#ffd0e3" stopOpacity="0.03" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </radialGradient>
        <linearGradient id={id('sideShade')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id={id('sideShadeR')} gradientUnits="userSpaceOnUse" x1="400" y1="0" x2="200" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id={id('bottomShade')} gradientUnits="userSpaceOnUse" x1="0" y1="160" x2="0" y2="300">
          <stop offset="0" stopColor="#ffe6f1" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id={id('flapLight')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="170">
          <stop offset="0" stopColor="#ffe6f1" stopOpacity="0.075" />
          <stop offset="1" stopColor="#ffe6f1" stopOpacity="0.0" />
        </linearGradient>
        <linearGradient id={id('inside')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="170">
          <stop offset="0" stopColor="#1a0610" stopOpacity="0.3" />
          <stop offset="0.5" stopColor="#1a0610" stopOpacity="0.62" />
          <stop offset="1" stopColor="#0d0308" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={id('linerShade')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="176">
          <stop offset="0" stopColor="#3a0b20" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#3a0b20" stopOpacity="0.12" />
          <stop offset="1" stopColor="#3a0b20" stopOpacity="0.05" />
        </linearGradient>
        <filter id={id('soft')} x="-10%" y="-10%" width="120%" height="130%">
          <feGaussianBlur stdDeviation="3.6" />
        </filter>
        <filter id={id('soft2')} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id={id('foil')} x="-5%" y="-20%" width="110%" height="140%">
          <feDropShadow dx="0" dy="-0.45" stdDeviation="0.25" floodColor="#000" floodOpacity="0.9" />
        </filter>
        <clipPath id={id('pocketClip')}>
          <path d={POCKET_SHAPE} />
        </clipPath>
      </defs>
    </svg>
  );
}

export function BackWall({ uid, className }: { uid: string; className: string }) {
  const id = idf(uid);
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" className={className} aria-hidden="true">
      <rect width="400" height="300" fill={`url(#${id('liner')})`} />
      <rect width="400" height="300" fill={`url(#${id('inside')})`} />
      {/* front panel's gilded top fold */}
      <path d="M0 0.6H400" stroke={`url(#${id('gilt')})`} strokeWidth="1.1" />
    </svg>
  );
}

export function Pocket({ uid, className, svgRef }: { uid: string; className: string; svgRef?: Ref<SVGSVGElement> }) {
  const id = idf(uid);
  const paper = `url(#${id('paper')})`;
  return (
    <svg ref={svgRef} viewBox="0 0 400 300" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={SIDE_L} fill={paper} />
      <path d={SIDE_R} fill={paper} />
      <path d={SIDE_L} fill={`url(#${id('sideShade')})`} />
      <path d={SIDE_R} fill={`url(#${id('sideShadeR')})`} />
      {/* contact shadow where the bottom flap overlaps the side flaps */}
      <path d={BOTTOM_EDGE} fill="none" stroke="#000" strokeWidth="6" opacity="0.55" filter={`url(#${id('soft2')})`} />
      <path d={BOTTOM} fill={paper} />
      <path d={BOTTOM} fill={`url(#${id('bottomShade')})`} />
      <g clipPath={`url(#${id('pocketClip')})`}>
        <rect width="400" height="300" fill={`url(#${id('light')})`} />
      </g>
      {/* paper edges catching the light */}
      <path d={BOTTOM_EDGE} fill="none" stroke="#ffe8f2" strokeOpacity="0.16" strokeWidth="0.7" />
      <path d={MOUTH_V} fill="none" stroke="#ffe8f2" strokeOpacity="0.14" strokeWidth="0.7" />
      <path d={OUTLINE_LRB} fill="none" stroke={`url(#${id('gilt')})`} strokeWidth="1.15" />
    </svg>
  );
}

export function FlapShadow({ uid, className }: { uid: string; className: string }) {
  const id = idf(uid);
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={FLAP} transform="translate(0 4.5)" fill="#000" opacity="0.9" filter={`url(#${id('soft')})`} />
    </svg>
  );
}

export function FlapOuter({
  uid,
  className,
  name,
  shadeRef,
}: {
  uid: string;
  className: string;
  name: string;
  shadeRef?: Ref<SVGPathElement>;
}) {
  const id = idf(uid);
  return (
    <svg viewBox={`0 0 400 ${FLAP_BOX_H}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={FLAP} fill={`url(#${id('paper')})`} />
      <path d={FLAP} fill={`url(#${id('flapLight')})`} />
      <path d={FLAP_HAIR} fill="none" stroke={`url(#${id('gilt')})`} strokeWidth="0.55" opacity="0.9" />
      <path d={FLAP_EDGES} fill="none" stroke={`url(#${id('gilt')})`} strokeWidth="1.2" strokeLinejoin="round" />
      <text
        x="200"
        y="66"
        textAnchor="middle"
        fontSize="33"
        fill={`url(#${id('foilText')})`}
        filter={`url(#${id('foil')})`}
        style={scriptFont}
      >
        {name}
      </text>
      <path d="M176 80.5c8-2.4 40-2.4 48 0" fill="none" stroke={`url(#${id('foilText')})`} strokeWidth="0.6" strokeLinecap="round" />
      <path ref={shadeRef} d={FLAP} fill="#ffe6f1" opacity="0" />
    </svg>
  );
}

export function FlapInner({ uid, className, shadeRef }: { uid: string; className: string; shadeRef?: Ref<SVGPathElement> }) {
  const id = idf(uid);
  return (
    <svg viewBox={`0 0 400 ${FLAP_BOX_H}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={FLAP} fill={`url(#${id('paper')})`} />
      <path d={FLAP_LINER} fill={`url(#${id('linerInv')})`} />
      <path d={FLAP_LINER} fill={`url(#${id('linerShade')})`} />
      <path d={FLAP_LINER} fill="none" stroke="#e8c48a" strokeOpacity="0.55" strokeWidth="0.6" />
      <path ref={shadeRef} d={FLAP} fill="#12040b" opacity="0.8" />
    </svg>
  );
}
