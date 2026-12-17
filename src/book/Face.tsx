'use client';

import { memo, type Ref } from 'react';

import { FACES } from './engine/faces';
import PageFrame, { PAGE_RADIUS, pageRadius } from './PageFrame';
import { PAGE_H, PAGE_W, type PageComponent, type PageSide } from './types';

export interface FaceProps {
  i: number;
  /** page width / height on screen (px) and design → screen scale */
  W: number;
  H: number;
  k: number;
  single: boolean;
  /** mount the page's real content (else: paper only) */
  full: boolean;
  active: boolean;
  faceRef: Ref<HTMLDivElement>;
  shadeRef: Ref<HTMLDivElement>;
  /** lab only: render this instead of the registry's page */
  override?: PageComponent;
}

/**
 * One face of a leaf, sized in screen px (so it rasterises at its real size) with the 640×960 design
 * page scaled inside. The stage writes its transform / z-index / visibility every frame; `shade`
 * darkens it as it turns away from the light. Paper edges and the page's own soft shadow live here.
 */
function Face({ i, W, H, k, single, full, active, faceRef, shadeRef, override }: FaceProps) {
  const def = FACES[i];
  const side: PageSide = single ? 'single' : def.side;
  const radius = pageRadius(side, PAGE_RADIUS * k, Math.max(1.5, 3 * k));
  const Comp = override ?? def.Comp;
  const cover = def.kind !== 'page';
  // inner gutter: pages curve into the spine
  const gutter =
    single || cover
      ? undefined
      : def.side === 'left'
        ? 'linear-gradient(to left, rgba(40,28,24,.16) 0%, rgba(40,28,24,.05) 2.2%, rgba(40,28,24,0) 6%)'
        : 'linear-gradient(to right, rgba(40,28,24,.16) 0%, rgba(40,28,24,.05) 2.2%, rgba(40,28,24,0) 6%)';

  return (
    <div
      ref={faceRef}
      data-face={i}
      className="book-face"
      style={{
        position: 'absolute',
        left: 0,
        top: -H / 2,
        width: W,
        height: H,
        transformOrigin: '0 50%',
        willChange: 'transform',
        visibility: 'hidden',
        borderRadius: radius,
        backfaceVisibility: 'hidden',
        boxShadow: cover
          ? '0 0 0 0.5px rgba(20,10,12,.35), 0 2px 5px rgba(12,14,34,.28), 0 10px 26px rgba(12,14,34,.22)'
          : '0 0 0 0.5px rgba(48,36,28,.16), 0 1px 3px rgba(12,14,34,.22), 0 8px 22px rgba(12,14,34,.2)',
      }}
    >
      <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        <PageFrame side={side} style={cover ? { backgroundColor: '#5e1218', backgroundImage: 'none' } : undefined}>
          {full ? <Comp active={active} side={side} /> : null}
        </PageFrame>
      </div>
      {gutter ? <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: radius, background: gutter, pointerEvents: 'none' }} /> : null}
      <div
        ref={shadeRef}
        aria-hidden
        style={{ position: 'absolute', inset: 0, borderRadius: radius, background: '#141832', opacity: 0, pointerEvents: 'none' }}
      />
    </div>
  );
}

export default memo(Face);
