'use client';

import Intro from '@/components/intro/Intro';
import { useSite } from '@/lib/store';

/**
 * Lab-only stand-in for the app screen behind the intro: a closed red book that scales / fades in
 * (≈ 0.9 s) when `introDone` flips — the same hand-off the real app does — and a replay button.
 */
export default function LabIntro() {
  const introDone = useSite((s) => s.introDone);
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
        <div
          className="relative aspect-[2/3] h-[64svh] max-h-[640px] rounded-r-[14px] rounded-l-[4px] bg-[#5e1218] shadow-[18px_30px_50px_-10px_rgba(18,21,40,0.55)] transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ opacity: introDone ? 1 : 0, transform: introDone ? 'scale(1)' : 'scale(0.92)' }}
        >
          <p className="absolute inset-x-0 top-[14%] text-center font-script text-[clamp(40px,6svh,64px)] leading-none text-[#e9d7bd]">
            the story of us
          </p>
          <span className="absolute inset-y-0 left-0 w-[6%] bg-[linear-gradient(90deg,rgba(0,0,0,0.25),rgba(0,0,0,0))]" />
        </div>
      </div>
      {introDone && (
        <button
          type="button"
          onClick={() => useSite.getState().replay()}
          className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-white px-5 py-2.5 font-ui text-[13px] font-semibold text-ink shadow-[0_6px_16px_rgba(15,18,36,0.35)]"
        >
          replay the envelope
        </button>
      )}
      <Intro />
    </>
  );
}
