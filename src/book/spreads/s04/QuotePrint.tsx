'use client';

import type { ReactNode } from 'react';

import { elevation, Photo, type Grade, type PhotoSource } from '@/kit';

/**
 * A darkroom print on glossy fibre paper with a wide white border, the quote typed in the deep bottom margin
 * (pin spread 04: the B&W kiss with "said be true…" under it). The image sits a hair below the border's
 * surface; the paper has the slight cool white of photo stock and a gloss sweep.
 */
export function QuotePrint({
  src,
  x,
  y,
  w = 390,
  ratio = 0.75,
  rotate = 0,
  z,
  grade = 'bw',
  focus,
  zoom,
  quote,
  seed = 'qprint',
  children,
}: {
  src: PhotoSource;
  x: number;
  y: number;
  w?: number;
  /** image height / width */
  ratio?: number;
  rotate?: number;
  z?: number;
  grade?: Grade;
  focus?: string;
  zoom?: number;
  /** the typed caption (any nodes — wrap words in <b> for the heavier strike) */
  quote?: ReactNode;
  seed?: string;
  children?: ReactNode;
}) {
  const b = w * 0.042;
  const iw = w - b * 2;
  const ih = iw * ratio;
  const bottom = w * 0.19;
  const h = b + ih + bottom;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
        zIndex: z,
        backgroundColor: '#f8f8f5',
        backgroundImage:
          'linear-gradient(165deg, rgba(255,255,255,.7) 0%, rgba(255,255,255,0) 38%, rgba(0,0,0,.035) 100%), url(/tex/paper-cool.webp)',
        backgroundSize: '100% 100%, 380px 380px',
        boxShadow: `${elevation(2, rotate)}, inset 0 0 0 0.6px rgba(60,55,50,.2)`,
        borderRadius: 1.5,
      }}
    >
      <Photo src={src} x={b} y={b} w={iw} h={ih} grade={grade} focus={focus} zoom={zoom} vignette={0.4} gloss seed={seed} />
      {/* the emulsion edge: a hairline shadow inside the border */}
      <div
        style={{
          position: 'absolute',
          left: b,
          top: b,
          width: iw,
          height: ih,
          boxShadow: 'inset 0 1px 1.5px rgba(0,0,0,.35), inset 0 0 0 .5px rgba(0,0,0,.35)',
          pointerEvents: 'none',
        }}
      />
      {quote != null && (
        <div
          className="font-type"
          style={{
            position: 'absolute',
            left: b * 2,
            right: b * 2,
            top: b + ih,
            height: bottom,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontSize: w * 0.0385,
            lineHeight: 1.42,
            letterSpacing: '0.07em',
            color: 'rgba(28,26,24,.9)',
            textTransform: 'uppercase',
            textShadow: '0 0 .4px rgba(28,26,24,.7)',
          }}
        >
          <div>{quote}</div>
        </div>
      )}
      {/* gloss sweep over the whole print */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: 'linear-gradient(112deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.1) 44%, rgba(255,255,255,0) 58%)',
        }}
      />
      {children}
    </div>
  );
}
