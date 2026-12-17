'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import { useSite } from '@/lib/store';

const CakeStage = dynamic(() => import('@/components/cake/CakeStage'), { ssr: false });

/** index of the last spread (s10 — the cake page); keep in sync with SPREADS in src/book/registry.ts */
const LAST_SPREAD = 9;

/**
 * The full-screen live cake, mounted once at app level by the SHELL. Nothing 3D is fetched until the reader
 * reaches the December spread; on the last spread the stage is pre-mounted (hidden) so tapping the cake opens
 * it instantly. Shows while `cakeOpen`.
 */
export default function CakeView() {
  const open = useSite((s) => s.cakeOpen);
  const spread = useSite((s) => s.spread);
  const bookOpen = useSite((s) => s.bookOpen);
  const [warm, setWarm] = useState(false);
  const [everOpened, setEverOpened] = useState(open);
  if (open && !everOpened) setEverOpened(true);

  useEffect(() => {
    if (warm || everOpened) return;
    if (!bookOpen || spread < LAST_SPREAD - 1) return;
    void import('@/components/cake/CakeStage');
    if (spread < LAST_SPREAD) return;
    // warm the engine a moment after the page turn settles
    const id = window.setTimeout(() => setWarm(true), 1100);
    return () => window.clearTimeout(id);
  }, [warm, everOpened, spread, bookOpen]);

  if (!warm && !everOpened) return null;
  return <CakeStage open={open} />;
}
