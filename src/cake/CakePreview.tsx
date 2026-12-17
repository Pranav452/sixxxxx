'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';

import { sfx } from '@/lib/audio/sfx';
import { useSite } from '@/lib/store';

import { cakeBridge, PREVIEW_SRC } from './bridge';

/** design-px size of the preview on the page (the PNG is rendered at 2×) */
export const CAKE_PREVIEW_SIZE = { w: 520, h: 460 };

/**
 * The cake as it sits on the last page: a pre-rendered transparent PNG of the real 3D cake (rendered from the
 * live scene, see /lab/cake?preview=1) standing on its doily, with a soft contact shadow on the paper.
 * Tap → the live cake grows out of this exact spot (`openCake()`).
 */
export default function CakePreview({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const openCake = useSite((s) => s.openCake);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cakeBridge.register(ref.current);
    // the last spread is close: fetch the 3D code in the background
    const id = window.setTimeout(() => {
      void import('@/components/cake/CakeStage');
    }, 1200);
    return () => {
      window.clearTimeout(id);
      cakeBridge.register(null);
    };
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      aria-label="Open the cake and make a wish"
      className={`group relative block cursor-pointer select-none border-0 bg-transparent p-0 outline-none ${className ?? ''}`}
      style={{ width: CAKE_PREVIEW_SIZE.w, height: CAKE_PREVIEW_SIZE.h, ...style }}
      onClick={() => {
        cakeBridge.capture();
        sfx.play('whoosh', { volume: 0.5 });
        openCake();
      }}
    >
      {/* a whisper of extra grounding under the doily, multiplied into the paper */}
      <span
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: '9%',
          right: '9%',
          top: '64%',
          height: '26%',
          borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(60,40,25,0.16), rgba(60,40,25,0.06) 60%, rgba(60,40,25,0) 100%)',
          mixBlendMode: 'multiply',
        }}
      />
      <Image
        src={PREVIEW_SRC}
        alt="A cream vintage cake with deep-red piping, cherries and six lit candles"
        width={CAKE_PREVIEW_SIZE.w}
        height={CAKE_PREVIEW_SIZE.h}
        quality={90}
        sizes={`${CAKE_PREVIEW_SIZE.w}px`}
        draggable={false}
        className="relative block h-full w-full transition-transform duration-300 ease-out group-hover:-translate-y-[3px]"
      />
    </button>
  );
}
