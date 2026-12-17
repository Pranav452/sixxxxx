import type { CSSProperties, ReactNode } from 'react';

import { PAGE_H, PAGE_W, type PageSide } from './types';

/**
 * One physical page at design size (640×960): cream paper card with fibres, rounded OUTER corners
 * (spine corners stay tight), a 1 px darker paper edge, content clipped to the page.
 * The book adds the soft shadow and lighting around it; full-bleed papers on top are fine.
 */
export const PAGE_RADIUS = 34;
export const SPINE_RADIUS = 3;

export function pageRadius(side: PageSide, r = PAGE_RADIUS, s = SPINE_RADIUS) {
  return side === 'left' ? `${r}px ${s}px ${s}px ${r}px` : side === 'right' ? `${s}px ${r}px ${r}px ${s}px` : `${r}px`;
}

export default function PageFrame({ side, children, style }: { side: PageSide; children?: ReactNode; style?: CSSProperties }) {
  const radius = pageRadius(side);
  return (
    <div
      style={{
        position: 'relative',
        width: PAGE_W,
        height: PAGE_H,
        borderRadius: radius,
        overflow: 'hidden',
        backgroundColor: '#f4efea',
        backgroundImage: 'url(/tex/paper-cream.webp)',
        backgroundSize: '512px 512px',
        ...style,
      }}
    >
      {children}
      {/* the paper's edge: a hair darker, drawn over full-bleed content too */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: radius,
          boxShadow: 'inset 0 0 0 1px rgba(70,52,36,.13), inset 0 0 0 2px rgba(255,255,255,.22)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
