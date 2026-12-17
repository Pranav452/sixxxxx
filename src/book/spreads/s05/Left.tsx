'use client';

import type { PageProps } from '@/book/types';
import { ChromeCharm, MessageBubbles, PhoneFaceTime } from '@/kit';

import { ph } from '../s04/lib';
import { MissYouPaper } from './MissYouPaper';

/**
 * s05 · August — left page. Pin spread 05 (right): one big silver camera standing on crumpled "i love you"
 * paper, a script "1 year OF US", a pair of chrome hearts and puffy chrome stars, a spaced caption at the foot.
 * Ours: August was mostly apart, so the hero object is a phone mid-FaceTime with her on screen — two months of
 * us on 12 Aug — the call timer running, iMessage bubbles cut out like stickers.
 */
const her = ph('2026-08-12');
const him = ph('2026-06-13');

export default function S05Left({ active }: PageProps) {
  return (
    <>
      <MissYouPaper seed="s05l-paper" />

      {/* title, like the pin's "1 year / OF US" */}
      <div
        className="font-script"
        style={{ position: 'absolute', left: 150, top: 26, fontSize: 116, lineHeight: 1, color: '#2b2522', opacity: 0.9, transform: 'rotate(-4deg)', whiteSpace: 'nowrap' }}
      >
        2 months
      </div>
      <div
        className="font-display"
        style={{ position: 'absolute', left: 452, top: 132, fontSize: 24, letterSpacing: '0.3em', color: '#5f5146', fontWeight: 600, whiteSpace: 'nowrap' }}
      >
        OF US
      </div>

      {/* a pair of chrome hearts, like the pin's open locket */}
      <ChromeCharm shape="heart" size={92} finish="silver" x={28} y={44} rotate={-18} z={3} />
      <ChromeCharm shape="heart" size={70} finish="silver" x={92} y={104} rotate={14} z={3} />

      <PhoneFaceTime photo={her} self={him} name="Mimus" live={active} time="11:47" width={306} x={166} y={196} rotate={-2.5} z={2} />

      <MessageBubbles look="stickers" messages={[{ from: 'them', text: 'miss you' }]} width={200} fontSize={24} x={34} y={352} rotate={-7} z={4} />
      <MessageBubbles look="stickers" messages={[{ from: 'me', text: 'miss you more' }]} width={250} fontSize={24} x={384} y={430} rotate={6} z={4} />
      <MessageBubbles
        look="stickers"
        messages={[{ from: 'me', text: 'together, differently ♡' }]}
        width={360}
        fontSize={24}
        x={246}
        y={772}
        rotate={-4}
        z={4}
      />

      <ChromeCharm shape="star" size={124} finish="silver" x={486} y={196} rotate={12} z={3} />
      <ChromeCharm shape="star" size={104} finish="silver" x={36} y={716} rotate={-16} z={3} />

      <div
        className="font-display"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 896,
          textAlign: 'center',
          fontSize: 20,
          letterSpacing: '0.34em',
          color: '#5f5146',
          fontWeight: 600,
        }}
      >
        APART, BUT NEVER AWAY
      </div>
    </>
  );
}
