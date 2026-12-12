'use client';

import Lenis from 'lenis';
import { useEffect, useRef } from 'react';

import Cursor from '@/components/ui/Cursor';
import { useSite } from '@/lib/store';

import CakeSection from './CakeSection';
import Finale from './Finale';
import { gsap, ScrollTrigger } from './gsap';
import Hero from './Hero';
import SoundToggle from './SoundToggle';
import Timeline from './Timeline';

type W = Window & { __lenis?: Lenis };

/**
 * The scroll story: Lenis smooth scroll (synced to GSAP's ticker + ScrollTrigger),
 * stopped while the envelope intro is on screen. Dev hook: window.__lenis
 */
export default function Experience() {
  const lenisRef = useRef<Lenis | null>(null);
  const introDone = useSite((st) => st.introDone);
  const opened = useSite((st) => st.opened);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true, autoRaf: false, anchors: true });
    lenisRef.current = lenis;
    (window as W).__lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    if (!useSite.getState().introDone) lenis.stop();

    // layout settles once the web fonts are in
    let alive = true;
    document.fonts?.ready.then(() => alive && ScrollTrigger.refresh());
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);

    return () => {
      alive = false;
      window.removeEventListener('load', onLoad);
      gsap.ticker.remove(tick);
      lenis.destroy();
      if ((window as W).__lenis === lenis) delete (window as W).__lenis;
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (introDone) {
      lenis.start();
      ScrollTrigger.refresh();
    } else {
      lenis.stop();
    }
  }, [introDone]);

  // replay: the envelope covers the page again → jump back to the top underneath it
  useEffect(() => {
    if (opened) return;
    lenisRef.current?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
  }, [opened]);

  return (
    <>
      <div className="relative z-10" data-cursor-zone>
        <Hero />
        <Timeline />
        <CakeSection />
        <Finale />
      </div>
      <SoundToggle />
      <Cursor />
    </>
  );
}
