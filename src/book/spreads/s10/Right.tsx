'use client';

import { memo } from 'react';

import CakePreview from '@/cake/CakePreview';
import { cakeBridge } from '@/cake/bridge';
import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { Handwriting, PaperHeart, Polaroid, Tape, WaxSeal } from '@/kit';
import { sfx } from '@/lib/audio/sfx';
import { useSite } from '@/lib/store';

import CakeKnife from './CakeKnife';
import InkArrow from './InkArrow';
import Invitation from './Invitation';
import Plate from './Plate';

const P = (id: string): PhotoMeta => photo(id) ?? photos[0];

/** where the cake preview (520 × 460 design px, doily included) sits on the page */
const CAKE = { x: 60, y: 448 };
const EDGE_FADE = 'linear-gradient(90deg, #000 0%, #000 91.5%, rgba(0,0,0,0) 100%)';

/** the table and the keepsakes: static, rendered once */
const Table = memo(function Table() {
  return (
    <>
      {/* keepsakes at the top */}
      <Invitation x={30} y={54} w={322} h={228} rotate={-3.5} z={2} />
      <Tape x={146} y={40} w={92} h={26} rotate={-5} seed="s10-inv-tape" z={3} />
      <Polaroid x={388} y={38} w={212} src={P('2026-11-21')} rotate={5.5} caption="us ♡" tape="corners" seed="s10-pol" z={2} />
      <WaxSeal x={316} y={228} size={70} motif="heart" color="wine" seed="s10-seal" z={4} />

      {/* the invitation to cut it */}
      <Handwriting x={58} y={336} font="hand" size={33} ink="black" rotate={-4} seed="s10-tap" z={3}>
        tap to cut the cake ♡
      </Handwriting>

      {/* a few paper hearts fallen on the table */}
      <PaperHeart x={34} y={604} w={22} h={20} kind="red" rotate={-18} seed="s10-h1" z={1} />
      <PaperHeart x={74} y={646} w={15} h={14} kind="cherry" rotate={14} seed="s10-h2" z={1} />
      <PaperHeart x={572} y={584} w={20} h={18} kind="red" rotate={11} seed="s10-h3" z={1} />
      <PaperHeart x={600} y={634} w={13} h={12} kind="cherry" rotate={-10} seed="s10-h4" z={1} />

      {/* the table: cake on its doily (its baked cast shadow runs into the image's right border: faded out softly
          there), the knife resting on the doily's edge, a plate waiting for the first slice */}
      <div style={{ position: 'absolute', left: CAKE.x, top: CAKE.y, zIndex: 4, WebkitMaskImage: EDGE_FADE, maskImage: EDGE_FADE }}>
        <CakePreview />
      </div>
      <Plate x={462} y={762} size={222} z={5} />
      <CakeKnife x={14} y={842} length={292} rotate={-10} z={6} />
    </>
  );
});

/**
 * s10 · right — the page is the table. The invitation from the envelope, kept; a polaroid of us; and the cake on
 * its doily with the knife waiting beside it (ribbon on the handle) and a plate for the first slice — the same
 * table the live cake opens onto. Hand-lettered "tap to cut the cake ♡" with a drawn arrow (it draws itself in
 * when the page opens). Tapping the cake — or the words — opens the live 3D one.
 */
export default function S10Right({ active }: PageProps) {
  const openCake = useSite((s) => s.openCake);
  return (
    <div className="absolute inset-0">
      <Table />
      <InkArrow from={[448, 352]} c1={[512, 346]} c2={[528, 430]} to={[452, 480]} draw={active} z={3} />
      {/* the words are a way in too: the live cake still grows out of the preview (the bridge measures it) */}
      <button
        type="button"
        aria-label="Open the cake and make a wish"
        onClick={() => {
          cakeBridge.capture();
          sfx.play('whoosh', { volume: 0.5 });
          openCake();
        }}
        style={{ position: 'absolute', left: 48, top: 318, width: 400, height: 76, padding: 0, border: 0, background: 'transparent', cursor: 'pointer', zIndex: 5 }}
      />
    </div>
  );
}
