'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import type { CakeExperienceProps } from '@/components/cake/ui/CakeExperienceImpl';

const CakeExperience = dynamic(() => import('@/components/cake/CakeExperience'), { ssr: false, loading: () => <Baking /> });
const CakeExperienceImpl = dynamic(() => import('@/components/cake/ui/CakeExperienceImpl'), { ssr: false, loading: () => <Baking /> });

function Baking() {
  return <div className="grid h-full w-full place-items-center font-display text-2xl italic text-blush/50">baking…</div>;
}

/**
 * QA lab: full-viewport interactive cake. Drive it with `window.__cake` (see KnifeRig).
 * `?next=1` previews CAKE-LOOK's in-progress model + studio directly (before they swap the shared exports).
 */
export default function CakeLab() {
  const [mode, setMode] = useState<'shared' | 'next' | null>(null);
  const [next, setNext] = useState<CakeExperienceProps | null>(null);
  useEffect(() => {
    const wantNext = new URLSearchParams(window.location.search).get('next') === '1';
    if (!wantNext) {
      setMode('shared');
      return;
    }
    let alive = true;
    Promise.all([import('@/lib/cake/model/build'), import('@/lib/cake/model/react/Studio')])
      .then(([b, s]) => {
        if (!alive) return;
        setNext({ build: b.buildCake, Stage: s.StudioStage, camera: s.CAKE_CAMERA });
        setMode('next');
      })
      .catch((e) => {
        console.error('[lab] next model unavailable, using shared', e);
        if (alive) setMode('shared');
      });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <main className="fixed inset-0 bg-ink">
      {mode === 'shared' ? <CakeExperience /> : mode === 'next' && next ? <CakeExperienceImpl {...next} /> : <Baking />}
    </main>
  );
}
