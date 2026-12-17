'use client';

import type { PageProps } from '@/book/types';
import { ChromeCharm, Envelope, Handwriting, Polaroid, Postmark, Stamp, Tape } from '@/kit';

import { chapter, ph } from '../s04/lib';
import { Aerogramme } from './Aerogramme';
import { MissYouPaper } from './MissYouPaper';
import { StampSheet } from './StampSheet';

/**
 * s05 · August — right page. Pin spread 05 is one crumpled sheet printed with "i love you" across both pages, a
 * script title with small caps, a grid of cameras on one side. Ours says "miss you" (August, apart): the
 * paragraph is a letter sent airmail — aerogramme, the envelope it came in, its stamp torn off a sheet of photo
 * stamps (the sheet is the grid), a postmark, a polaroid of her on a video call.
 */
const august = chapter('august');
const onCall = ph('2026-08-18');

const SHEET = [ph('2026-07-26'), ph('2026-06-13'), ph('2026-11-21'), ph('2026-11-25'), ph('2026-09-26'), ph('2026-10-20')];

export default function S05Right(props: PageProps) {
  void props;
  return (
    <>
      <MissYouPaper seed="s05r-paper" page="right" />

      <div
        className="font-script"
        style={{ position: 'absolute', left: 56, top: 18, fontSize: 104, lineHeight: 1, color: '#2b2522', opacity: 0.9, transform: 'rotate(-3deg)', whiteSpace: 'nowrap' }}
      >
        August
      </div>
      <div
        className="font-display"
        style={{ position: 'absolute', left: 268, top: 106, fontSize: 17, letterSpacing: '0.28em', color: '#5f5146', fontWeight: 600, whiteSpace: 'nowrap' }}
      >
        TOGETHER, DIFFERENTLY
      </div>

      {/* the envelope it came in, its stamp torn off the sheet below, cancelled */}
      <Envelope side="front" paper="airmail" to="Mimus" width={300} x={318} y={150} rotate={7} z={1} />
      <Stamp x={500} y={166} w={62} h={76} src={ph('2026-08-12')} focus="50% 30%" value="₹6" label="INDIA" theme="red" rotate={4} seed="s05-onenv" z={2} />
      <Postmark x={462} y={196} size={92} city="MUMBAI" country="INDIA" date="12 AUG 2026" time="11 PM" waves={4} rotate={-8} seed="s05-pm" opacity={0.72} z={3} />

      <Aerogramme x={34} y={196} w={452} h={566} rotate={-2.4} z={4}>
        <Handwriting x={42} y={62} font="script" size={52} ink="navy" seed="s05-greet" drift={0}>
          my babydoll,
        </Handwriting>
        {/* body, P.S. and signature flow in one column, so the wrap can never make them collide */}
        <div style={{ position: 'absolute', left: 44, top: 132, width: 368, display: 'flex', flexDirection: 'column' }}>
          <Handwriting w={366} size={23} lineHeight={1.5} ink="navy" seed="s05-body" drift={0.4} wobble={2} style={{ position: 'relative' }}>
            {august.body[0]}
          </Handwriting>
          <Handwriting w={366} size={22} lineHeight={1.5} ink="navy" seed="s05-ps" drift={0.5} wobble={2} style={{ position: 'relative', marginTop: 10 }}>
            {`P.S. ${august.note.charAt(0).toLowerCase()}${august.note.slice(1)}`}
          </Handwriting>
          <Handwriting font="script" size={50} ink="navy" seed="s05-sign" drift={0} style={{ position: 'relative', alignSelf: 'flex-start', marginTop: -2, marginLeft: 118 }}>
            — Pranav
          </Handwriting>
        </div>
      </Aerogramme>

      {/* the sheet of photo stamps — the page's grid */}
      <StampSheet x={26} y={734} photos={SHEET} cw={74} ch={90} margin={14} rotate={-3.5} z={5} />

      {/* her, on a call again */}
      <Polaroid src={onCall} w={196} x={404} y={668} rotate={6} caption="on call, again" captionFont="marker" ink="navy" seed="s05-pol" z={6} />
      <Tape x={454} y={652} w={92} h={27} rotate={-6} seed="s05-tape" z={7} />

      <ChromeCharm shape="star" size={92} finish="silver" x={290} y={846} rotate={-14} z={7} />
      <ChromeCharm shape="sparkle" size={52} finish="silver" x={560} y={30} rotate={8} z={7} />
    </>
  );
}
