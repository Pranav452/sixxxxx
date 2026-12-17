'use client';

import { memo, useEffect, useRef, useState } from 'react';

import { FACES } from '../engine/faces';
import PageFrame, { PAGE_RADIUS, pageRadius } from '../PageFrame';
import { PAGE_H, PAGE_W, type PageComponent } from '../types';

/**
 * All pages as thumbnails on the navy (5 columns on wide screens, 4 on tablets, 2 on phones). Each
 * page is the real page, scaled down, mounted once it scrolls near view. Tap one to jump there.
 */
const Thumb = memo(function Thumb({
  i,
  w,
  current,
  onPick,
  root,
  override,
}: {
  i: number;
  w: number;
  current: boolean;
  onPick: (face: number) => void;
  root: HTMLElement | null;
  override?: PageComponent;
}) {
  const def = FACES[i];
  const ref = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { root, rootMargin: '320px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [root, seen]);

  const k = w / PAGE_W;
  const h = w * (PAGE_H / PAGE_W);
  const side = def.side;
  const radius = pageRadius(side, PAGE_RADIUS * k, 3 * k);
  const Comp = override ?? def.Comp;
  const cover = def.kind !== 'page';
  const caption = def.kind === 'front' ? 'Cover' : def.kind === 'back' ? 'Back cover' : String(def.page);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onPick(i)}
      aria-label={`${caption}${def.kind === 'page' ? ` — ${def.label}` : ''}`}
      className="group flex flex-col items-center gap-2 outline-none"
    >
      <span
        className="relative block overflow-hidden transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-[.97]"
        style={{
          width: w,
          height: h,
          borderRadius: radius,
          boxShadow: current
            ? '0 0 0 2px rgba(255,255,255,.95), 0 8px 24px rgba(10,12,34,.35)'
            : '0 0 0 .5px rgba(40,30,22,.2), 0 2px 4px rgba(10,12,34,.18), 0 8px 22px rgba(10,12,34,.25)',
          background: cover ? '#5e1218' : '#f4efea',
        }}
      >
        <span className="pointer-events-none absolute top-0 left-0 block" style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k})`, transformOrigin: '0 0' }}>
          <PageFrame side={side} style={cover ? { backgroundColor: '#5e1218', backgroundImage: 'none' } : undefined}>
            {seen ? <Comp active={false} side={side} /> : null}
          </PageFrame>
        </span>
      </span>
      <span className="font-ui text-[12px] font-semibold tracking-wide text-white/80 tabular-nums">{caption}</span>
    </button>
  );
});

export default function GridView({
  open,
  top,
  vw,
  current,
  onPick,
  pages,
}: {
  open: boolean;
  /** where the grid starts (below the title block) */
  top: number;
  vw: number;
  current: number[];
  onPick: (face: number) => void;
  pages?: readonly PageComponent[];
}) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  const cols = vw >= 1100 ? 5 : vw >= 720 ? 4 : 2;
  const gap = vw >= 720 ? 30 : 18;
  const maxW = Math.min(vw - (vw >= 720 ? 96 : 36), cols * 200 + (cols - 1) * gap);
  const w = Math.floor((maxW - (cols - 1) * gap) / cols);

  // scroll the current page into view when opening
  useEffect(() => {
    if (!open || !root) return;
    const el = root.querySelector<HTMLElement>(`[data-thumb="${current[0]}"]`);
    if (el) root.scrollTo({ top: Math.max(0, el.offsetTop - 24) });
  }, [open, current, root]);

  return (
    <div
      className="absolute inset-x-0 bottom-0"
      style={{
        top,
        opacity: open ? 1 : 0,
        transform: open ? 'none' : 'translateY(14px) scale(.985)',
        transition: 'opacity .3s ease, transform .4s cubic-bezier(.2,.8,.2,1)',
        pointerEvents: open ? 'auto' : 'none',
        visibility: open ? 'visible' : 'hidden',
      }}
      aria-hidden={!open}
    >
      <div
        ref={setRoot}
        className="h-full overflow-y-auto overscroll-contain"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0, #000 18px, #000 calc(100% - 28px), transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 18px, #000 calc(100% - 28px), transparent 100%)',
        }}
      >
        {mounted ? (
          <div
            className="mx-auto grid pt-6 pb-16"
            style={{ gridTemplateColumns: `repeat(${cols}, ${w}px)`, columnGap: gap, rowGap: gap * 0.9, width: maxW, justifyContent: 'center' }}
          >
            {FACES.map((f) => (
              <div key={f.i} data-thumb={f.i} className="flex justify-center">
                <Thumb i={f.i} w={w} current={current.includes(f.i)} onPick={onPick} root={root} override={pages?.[f.i]} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
