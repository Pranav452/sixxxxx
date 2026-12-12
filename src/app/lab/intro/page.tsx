import FxCanvas from '@/components/fx/FxCanvas';

import LabIntro from './LabIntro';

export default function IntroLab() {
  return (
    <main className="relative min-h-[200svh]">
      <FxCanvas />
      <section className="relative z-10 grid h-svh place-items-center px-6 text-center">
        <div>
          <p className="font-sans text-[11px] uppercase tracking-[0.5em] text-champagne/70">12 · 06 · 2026 — 12 · 12 · 2026</p>
          <h1 className="mt-6 font-display text-5xl font-light tracking-wide text-blush md:text-7xl">Happy 6 Months</h1>
          <p className="font-script text-[6rem] leading-none text-rose md:text-[10rem]">Mimus</p>
        </div>
      </section>
      <LabIntro />
    </main>
  );
}
