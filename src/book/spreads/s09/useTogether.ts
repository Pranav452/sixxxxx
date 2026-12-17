'use client';

import { useSyncExternalStore } from 'react';

import { story } from '@/content/story';

const START = Date.parse(story.start);
const DAY = 86_400_000;
/** the anniversary itself (12 Dec 2026) — what the counter shows before the clock is known */
export const ANNIVERSARY_DAYS = Math.round((Date.parse(story.anniversary) - START) / DAY);

const tick = (cb: () => void) => {
  const id = window.setInterval(cb, 1000);
  return () => window.clearInterval(id);
};
const still = () => () => {};
const nowSec = () => Math.floor(Date.now() / 1000);

export interface Together {
  /** whole days since 12 June 2026 (IST) */
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** null until the client clock is known (server render / first paint) */
  now: Date | null;
}

/**
 * Time together, live: ticks every second while `live` (the page is open), otherwise reads the clock once.
 * Server + first client render return the anniversary (183 days) so hydration always matches.
 */
export function useTogether(live: boolean): Together {
  const sec = useSyncExternalStore(live ? tick : still, nowSec, () => null);
  if (sec == null) return { days: ANNIVERSARY_DAYS, hours: 0, minutes: 0, seconds: 0, now: null };
  const ms = Math.max(0, sec * 1000 - START);
  const days = Math.floor(ms / DAY);
  const rest = ms - days * DAY;
  return {
    days,
    hours: Math.floor(rest / 3_600_000),
    minutes: Math.floor((rest % 3_600_000) / 60_000),
    seconds: Math.floor((rest % 60_000) / 1000),
    now: new Date(sec * 1000),
  };
}
