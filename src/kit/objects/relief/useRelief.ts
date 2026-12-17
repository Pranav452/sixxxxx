'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * Relief bitmaps are generated on the client once per unique key, cached for the session, and handed out as
 * object URLs. Scheduling is deliberately lazy so it never fights a page turn:
 *   • a burst of requests (the book mounting new pages) is debounced, then jobs run one at a time in idle time;
 *   • every build is time-sliced (see `slice()`), yielding to the browser about every 10 ms.
 * Server render / hydration get `null` (components show a light CSS stand-in until the bitmap is ready).
 */

type Build = () => HTMLCanvasElement | Promise<HTMLCanvasElement>;

const ready = new Map<string, string>();
const pending = new Set<string>();
const listeners = new Set<() => void>();
const queue: { key: string; build: Build; at: number }[] = [];
let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let sliceStart = 0;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit() {
  for (const l of listeners) l();
}

type IdleWin = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };

function whenIdle(fn: () => void) {
  const w = window as IdleWin;
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 400 });
  else setTimeout(fn, 24);
}

/** wait a little after the last request (a page turn mounts several at once), then work through the queue */
function schedule(delay: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pump();
  }, delay);
}

function pump() {
  if (running) return;
  const job = queue.shift();
  if (!job) return;
  running = true;
  whenIdle(async () => {
    try {
      const t0 = performance.now();
      sliceStart = t0;
      const canvas = await job.build();
      // QA: window.__kbRelief lists every generated bitmap with its build time (wall clock, incl. yields)
      const w = window as unknown as { __kbRelief?: { key: string; at: number; ms: number; px: string }[] };
      (w.__kbRelief ??= []).push({ key: job.key, at: Math.round(t0), ms: Math.round(performance.now() - t0), px: `${canvas.width}x${canvas.height}` });
      const url = await new Promise<string>((res) => {
        // WebP keeps alpha at a fraction of PNG's size; browsers that can't encode it hand back a PNG
        if (canvas.toBlob) canvas.toBlob((b) => res(b ? URL.createObjectURL(b) : canvas.toDataURL()), 'image/webp', 0.93);
        else res(canvas.toDataURL());
      });
      ready.set(job.key, url);
      emit();
    } catch (err) {
      console.warn('[kit/objects] relief build failed', job.key, err);
    } finally {
      pending.delete(job.key);
      running = false;
      if (queue.length) whenIdle(pump);
    }
  });
}

export function useRelief(key: string, build: Build): string | null {
  const url = useSyncExternalStore(
    subscribe,
    () => ready.get(key) ?? null,
    () => null,
  );
  useEffect(() => {
    if (ready.has(key) || pending.has(key)) return;
    pending.add(key);
    queue.push({ key, build, at: performance.now() });
    // the very first bitmaps on screen come quickly; later bursts wait for the page turn to settle
    schedule(ready.size === 0 && queue.length < 4 ? 30 : 380);
    // build is intentionally keyed by `key` only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return url;
}

/** call often inside long loops: yields to the browser roughly every 8 ms of work */
export async function slice(): Promise<void> {
  if (performance.now() - sliceStart < 8) return;
  await new Promise<void>((r) => setTimeout(r, 0));
  sliceStart = performance.now();
}

/** resolve a next/font CSS variable (e.g. '--ff-display') to a family list usable in canvas fonts */
export async function canvasFont(cssVar: string, fallback: string, weightStyle = '400'): Promise<string> {
  let fam = fallback;
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
    if (v) fam = v;
    await document.fonts.load(`${weightStyle} 64px ${fam}`);
  } catch {
    /* use fallback */
  }
  return fam;
}
