'use client';

import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import { useSite } from '@/lib/store';

import EnvelopeIntro from './EnvelopeIntro';

/**
 * The opening, in the pin's world: the navy app screen with a cream envelope on it, sealed with
 * deep-red wax that says "ready?". Tap the seal (or the stamp, or Enter / Space) → the wax cracks
 * along the flap, the flap swings open, the invitation slides out and comes to her, pressed petals
 * burst from the envelope, and the screen hands over to the closed book.
 *
 * Store contract: `opened` flips when the card is free of the envelope (with `flowers:burst`),
 * `introDone` when the book should start appearing — the overlay keeps fading for ~0.9 s after that
 * (pointer-events off), so the card dissolves while the cover scales in. `?skipintro=1` skips it all;
 * `useSite.replay()` resets both flags, which mounts a fresh envelope.
 */
interface State {
  mounted: boolean;
  /** remount key: a replay always gets a brand-new envelope */
  gen: number;
  /** last seen `introDone` */
  done: boolean;
  /** our own hand-off is fading out (introDone already true) */
  leaving: boolean;
}

export default function Intro() {
  const introDone = useSite((s) => s.introDone);
  const [st, setSt] = useState<State>(() => ({ mounted: !introDone, gen: 0, done: introDone, leaving: false }));

  // follow the store (derived during render, React's "previous render" pattern)
  let cur = st;
  if (introDone !== st.done) {
    cur = introDone
      ? { ...st, done: true, mounted: st.leaving && st.mounted }
      : { mounted: true, gen: st.gen + 1, done: false, leaving: false };
    setSt(cur);
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('skipintro')) {
      const s = useSite.getState();
      s.setOpened(true);
      s.setIntroDone(true);
    }
  }, []);

  if (!cur.mounted) return null;

  return (
    <EnvelopeIntro
      key={cur.gen}
      // committed before `introDone` flips, so the store update never sees a non-leaving overlay
      onExitStart={() => flushSync(() => setSt((p) => ({ ...p, leaving: true })))}
      onExited={() => setSt((p) => (p.done ? { ...p, mounted: false, leaving: false } : p))}
    />
  );
}
