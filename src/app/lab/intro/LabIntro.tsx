'use client';

import { useEffect } from 'react';

import EnvelopeIntro from '@/components/intro/EnvelopeIntro';
import { useSite } from '@/lib/store';

/** Lab-only mirror of <Intro/> (+ a replay button) so the envelope can be iterated on in isolation. */
export default function LabIntro() {
  const introDone = useSite((s) => s.introDone);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('skipintro')) {
      const s = useSite.getState();
      s.setOpened(true);
      s.setIntroDone(true);
    }
  }, []);

  if (introDone) {
    return (
      <button
        type="button"
        onClick={() => useSite.getState().replay()}
        className="fixed bottom-6 left-6 z-[70] rounded-full border border-rose/40 bg-black/50 px-5 py-2 font-sans text-[11px] uppercase tracking-[0.3em] text-blush backdrop-blur"
      >
        replay envelope
      </button>
    );
  }
  return <EnvelopeIntro />;
}
