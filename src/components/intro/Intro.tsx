'use client';

import { useEffect } from 'react';

import { useSite } from '@/lib/store';

import EnvelopeIntro from './EnvelopeIntro';

/**
 * The opening: a black velvet stage, a black-and-gold envelope sealed with pink wax that says
 * "ready?". Click the seal (or the stamp, or press Enter / Space) → it cracks, the flap swings open,
 * the invitation rises out, flowers burst from the envelope and the stage dissolves into the site.
 *
 * Store contract: `opened` flips when the card leaves the envelope (that's also when
 * `flowers:burst` fires), `introDone` when the overlay is gone. `?skipintro=1` skips it all.
 * `useSite.replay()` resets both flags, which remounts a fresh envelope.
 */
export default function Intro() {
  const introDone = useSite((s) => s.introDone);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('skipintro')) {
      const s = useSite.getState();
      s.setOpened(true);
      s.setIntroDone(true);
    }
  }, []);

  if (introDone) return null;

  return <EnvelopeIntro />;
}
