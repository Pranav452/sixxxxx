'use client';

import gsap from 'gsap';
import { useEffect, useRef } from 'react';

/**
 * Soft custom cursor for fine pointers: a blush dot + a lagging rose ring that swells over
 * links/buttons and photos. Only active inside `[data-cursor-zone]` (the native cursor is hidden
 * there via CSS) and never over the cake stage (`[data-cake-stage]`), which has its own knife.
 */
export default function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = ring.current;
    const d = dot.current;
    if (!mq.matches || !r || !d) return;

    document.documentElement.classList.add('has-cursor');
    const rx = gsap.quickTo(r, 'x', { duration: reduce ? 0.01 : 0.55, ease: 'power3.out' });
    const ry = gsap.quickTo(r, 'y', { duration: reduce ? 0.01 : 0.55, ease: 'power3.out' });
    const dx = gsap.quickTo(d, 'x', { duration: 0.08, ease: 'power2.out' });
    const dy = gsap.quickTo(d, 'y', { duration: 0.08, ease: 'power2.out' });

    let shown = false;
    let mode = '';
    const show = (v: boolean) => {
      if (v === shown) return;
      shown = v;
      gsap.to([r, d], { autoAlpha: v ? 1 : 0, duration: 0.35, overwrite: 'auto' });
    };
    const setMode = (m: string) => {
      if (m === mode) return;
      mode = m;
      const big = m === 'photo';
      const hot = m === 'link';
      gsap.to(r, {
        scale: big ? 2.3 : hot ? 1.65 : 1,
        backgroundColor: hot ? 'rgba(255,95,162,0.14)' : big ? 'rgba(255,211,228,0.05)' : 'rgba(255,95,162,0)',
        borderColor: hot ? 'rgba(255,95,162,0.85)' : big ? 'rgba(255,211,228,0.55)' : 'rgba(255,95,162,0.5)',
        duration: 0.5,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      gsap.to(d, { scale: hot ? 0 : big ? 0.6 : 1, duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
    };

    let first = true;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return show(false);
      if (first) {
        gsap.set([r, d], { x: e.clientX, y: e.clientY });
        first = false;
      }
      rx(e.clientX);
      ry(e.clientY);
      dx(e.clientX);
      dy(e.clientY);
      const t = e.target as Element | null;
      if (!t || typeof t.closest !== 'function') return show(false);
      const inZone = !!t.closest('[data-cursor-zone]') && !t.closest('[data-cake-stage]');
      show(inZone);
      if (!inZone) return;
      if (t.closest('a, button, [role="button"], input, label, select, textarea')) setMode('link');
      else if (t.closest('[data-window]')) setMode('photo');
      else setMode('');
    };
    const down = () => gsap.to(r, { scale: '-=0.18', duration: 0.18, overwrite: false });
    const up = () => {
      const m = mode;
      mode = '_';
      setMode(m);
    };
    const leave = () => show(false);

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    window.addEventListener('pointerup', up, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
      gsap.killTweensOf([r, d]);
    };
  }, []);

  return (
    <>
      <style>{`
        html.has-cursor [data-cursor-zone],
        html.has-cursor [data-cursor-zone] :not([data-cake-stage], [data-cake-stage] *) { cursor: none; }
        html.has-cursor [data-cake-stage] { cursor: auto; }
      `}</style>
      <div
        ref={ring}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-[90] -mt-[17px] -ml-[17px] h-[34px] w-[34px] rounded-full border border-rose/50 opacity-0 will-change-transform"
        style={{ visibility: 'hidden' }}
      />
      <div
        ref={dot}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-[90] -mt-[2.5px] -ml-[2.5px] h-[5px] w-[5px] rounded-full bg-blush shadow-[0_0_8px_rgba(255,95,162,0.9)] will-change-transform"
        style={{ visibility: 'hidden', opacity: 0 }}
      />
    </>
  );
}
