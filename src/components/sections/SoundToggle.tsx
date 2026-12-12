'use client';

import { sfx } from '@/lib/audio/sfx';
import { useSite } from '@/lib/store';

import s from './sections.module.css';

/** Small glass pill, bottom-right: sound on / off. */
export default function SoundToggle() {
  const muted = useSite((st) => st.muted);
  const introDone = useSite((st) => st.introDone);

  const toggle = () => {
    const next = !muted;
    sfx.unlock();
    useSite.getState().setMuted(next);
    sfx.setMuted(next);
    if (!next) sfx.play('sparkle', { volume: 0.5 });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      data-cursor-zone
      aria-pressed={!muted}
      aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      className={`${muted ? s.muted : ''} group fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex h-11 items-center gap-3 rounded-full border border-rose/25 bg-[rgba(10,4,8,0.55)] pr-4 pl-3.5 text-blush shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md transition-[opacity,transform,border-color] duration-700 ease-luxe hover:border-rose/55 md:right-6 md:bottom-6 ${
        introDone ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
      }`}
    >
      <span aria-hidden className="relative flex h-4 w-5 items-end justify-between">
        {[0.55, 1, 0.75, 0.45].map((h, i) => (
          <span key={i} className={`${s.eqBar} block w-[2.5px] rounded-full bg-gradient-to-t from-hotpink to-blush`} style={{ height: `${h * 100}%` }} />
        ))}
        {muted && <span className="absolute top-1/2 left-1/2 block h-px w-[26px] -translate-x-1/2 -translate-y-1/2 -rotate-[30deg] bg-blush/80" />}
      </span>
      <span className="font-sans text-[9.5px] font-semibold tracking-[0.32em] text-blush/70 uppercase transition-colors group-hover:text-blush">
        {muted ? 'off' : 'on'}
      </span>
    </button>
  );
}
