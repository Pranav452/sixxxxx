import { ScrollTrigger } from './gsap';

/** run `fn` once the web fonts are in (SplitText must measure lines with the real fonts) */
export function afterFonts(fn: () => void) {
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts || fonts.status === 'loaded') fn();
  else fonts.ready.then(fn, fn);
}

/**
 * Play a reveal once, the first time `trigger` crosses `start` (default: 66% down the viewport).
 * `play` must be created with useGSAP's contextSafe so its animations are reverted on unmount.
 */
export function revealOnce(trigger: Element | null | undefined, play: () => void, start = 'top 66%') {
  if (!trigger) return;
  let done = false;
  ScrollTrigger.create({
    trigger,
    start,
    once: true,
    onEnter: () => {
      if (done) return;
      done = true;
      afterFonts(play);
    },
  });
}
