'use client';

import { Fragment, useEffect, useState } from 'react';

import { story } from '@/content/story';

import s from './sections.module.css';

const UNITS = ['days', 'hours', 'minutes', 'seconds'] as const;

function since(startMs: number, now: number) {
  const d = Math.max(0, now - startMs);
  return [Math.floor(d / 86_400_000), Math.floor(d / 3_600_000) % 24, Math.floor(d / 60_000) % 60, Math.floor(d / 1000) % 60];
}

/** "together for" · days · hours · minutes · seconds since story.start, ticking every second. */
export default function LiveCounter() {
  const [vals, setVals] = useState<number[] | null>(null);

  useEffect(() => {
    const start = new Date(story.start).getTime();
    let iv: number | undefined;
    const tick = () => setVals(since(start, Date.now()));
    tick();
    // align the ticks to real second boundaries
    const to = window.setTimeout(() => {
      tick();
      iv = window.setInterval(tick, 1000);
    }, 1000 - (Date.now() % 1000) + 5);
    return () => {
      window.clearTimeout(to);
      if (iv) window.clearInterval(iv);
    };
  }, []);

  return (
    <div className="flex flex-col items-center">
      <p className={`${s.eyebrow} text-rose/75`}>{story.hero.counterLabel}</p>
      <div
        className="mt-4 flex items-start justify-center gap-[clamp(0.85rem,3vw,2.4rem)] [--num:clamp(1.9rem,3vw,2.8rem)]"
        role="timer"
        aria-live="off"
      >
        {UNITS.map((u, i) => {
          const v = vals?.[i];
          const str = v === undefined ? (i === 0 ? '000' : '00') : i === 0 ? String(v) : String(v).padStart(2, '0');
          return (
            <Fragment key={u}>
              {i > 0 && (
                <span aria-hidden className="mt-[calc(0.42*var(--num))] block h-[5px] w-[5px] shrink-0 rotate-45 border border-rose/60" />
              )}
              <div className="flex min-w-[2.2ch] flex-col items-center">
                <span
                  className="font-bodoni text-[length:var(--num)] leading-none font-normal text-blush tabular-nums"
                  style={{ opacity: vals ? 1 : 0 }}
                >
                  {str.split('').map((ch, k) => (
                    <span key={`${k}-${ch}`} className={s.digit} style={{ width: '0.62em', textAlign: 'center' }}>
                      {ch}
                    </span>
                  ))}
                </span>
                <span className="mt-3 font-sans text-[9px] font-medium tracking-[0.34em] text-blush/45 uppercase">{u}</span>
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
