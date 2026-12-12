'use client';

import Image, { type StaticImageData } from 'next/image';
import { type CSSProperties, useRef } from 'react';

import { Corner } from '@/components/ui/Ornaments';

import { gsap, useGSAP } from './gsap';
import { DESKTOP_MAX_W, photoLayout } from './photoLayout';
import s from './sections.module.css';

interface Props {
  photo: StaticImageData;
  alt: string;
  caption: string;
  /** which way the frame leans / which side it sits on (desktop) */
  side: 'left' | 'right';
}

/**
 * Black matte + gold hairline frame that ALWAYS takes the photo's own aspect ratio
 * (portraits stay portrait, phone shots stay tall, landscapes go wide) — no cropping.
 * Height is capped (≈76svh desktop / 74svh mobile) so tall phone shots never get enormous.
 */
export default function PhotoFrame({ photo, alt, caption, side }: Props) {
  const tiltRef = useRef<HTMLDivElement>(null);
  const { ar, kind, img, radius } = photoLayout(photo);
  const maxW = DESKTOP_MAX_W[kind];
  const vwCap = kind === 'landscape' ? 42 : kind === 'portrait' ? 33 : 27;

  useGSAP(
    () => {
      const el = tiltRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
        const glare = el.querySelector<HTMLElement>('[data-glare]');
        const rx = gsap.quickTo(el, 'rotationX', { duration: 0.9, ease: 'power3.out' });
        const ry = gsap.quickTo(el, 'rotationY', { duration: 0.9, ease: 'power3.out' });
        gsap.set(el, { transformPerspective: 1100 });
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          ry(px * 9);
          rx(-py * 7);
          if (glare) {
            glare.style.opacity = '1';
            glare.style.background = `radial-gradient(60% 50% at ${(px + 0.5) * 100}% ${(py + 0.5) * 100}%, rgba(255,230,240,0.16), rgba(255,230,240,0) 70%)`;
          }
        };
        const leave = () => {
          rx(0);
          ry(0);
          if (glare) glare.style.opacity = '0';
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerleave', leave);
        return () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerleave', leave);
        };
      });
    },
    { scope: tiltRef },
  );

  const frameVars = {
    '--ar': ar,
    '--dw': `min(${maxW}px, ${vwCap}vw)`,
  } as CSSProperties;

  return (
    <figure data-frame className="relative w-fit" style={frameVars}>
      {/* soft pink glow pooling behind the frame */}
      <div
        aria-hidden
        data-frame-glow
        className="pointer-events-none absolute -inset-[18%] rounded-full bg-[radial-gradient(closest-side,rgba(255,46,136,0.24),rgba(255,46,136,0.07)_55%,transparent)]"
      />
      <div ref={tiltRef} className="relative will-change-transform" style={{ transformStyle: 'preserve-3d' }}>
        <div className={`${s.matte} relative p-[clamp(10px,1.05vw,16px)]`}>
          <div
            data-window
            className={`${s.window} relative w-[min(calc(100vw_-_5.5rem),calc(74svh*var(--ar)))] overflow-hidden bg-night md:w-[min(var(--dw),calc(76svh*var(--ar)))]`}
            style={{ aspectRatio: `${ar}`, borderRadius: radius }}
          >
            <div data-img className="absolute inset-0 will-change-transform">
              <Image
                src={photo}
                alt={alt}
                placeholder="blur"
                quality={90}
                sizes={`(max-width: 767px) calc(100vw - 88px), ${maxW}px`}
                className="absolute block max-w-none"
                style={{ top: `${img.top}%`, left: `${img.left}%`, width: `${img.width}%`, height: `${img.height}%` }}
              />
            </div>
            <div aria-hidden className={`${s.windowShade} pointer-events-none absolute inset-0`} style={{ borderRadius: radius }} />
            <div aria-hidden data-glare className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700" />
          </div>
        </div>
        {/* gold photo corners just outside the matte */}
        <Corner className="pointer-events-none absolute -top-[9px] -left-[9px] h-4 w-4 text-gold/60" />
        <Corner className="pointer-events-none absolute -top-[9px] -right-[9px] h-4 w-4 rotate-90 text-gold/60" />
        <Corner className="pointer-events-none absolute -right-[9px] -bottom-[9px] h-4 w-4 rotate-180 text-gold/60" />
        <Corner className="pointer-events-none absolute -bottom-[9px] -left-[9px] h-4 w-4 -rotate-90 text-gold/60" />
      </div>
      <figcaption
        data-caption
        className={`mt-6 flex items-center gap-3 font-sans text-[9.5px] font-medium tracking-[0.38em] text-champagne/45 uppercase ${side === 'left' ? 'justify-end' : 'justify-start'}`}
      >
        <span className="h-px w-8 bg-gold/35" />
        {caption}
      </figcaption>
    </figure>
  );
}
