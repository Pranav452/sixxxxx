'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import CakePreview from '@/cake/CakePreview';
import FxCanvas from '@/components/fx/FxCanvas';
import CakeView from '@/cake/CakeView';
import { useSite } from '@/lib/store';

const CakeCanvas = dynamic(() => import('@/components/cake/CakeCanvas'), { ssr: false });

export default function CakeLab() {
  const [mode] = useState<'view' | 'raw' | 'preview' | 'page'>(() => {
    const q = new URLSearchParams(window.location.search);
    return q.has('preview') ? 'preview' : q.has('raw') ? 'raw' : q.has('page') ? 'page' : 'view';
  });
  useEffect(() => {
    if (mode === 'view') useSite.getState().openCake();
    if (mode === 'preview') {
      document.documentElement.style.background = 'transparent';
      document.body.style.background = 'transparent';
    }
  }, [mode]);
  if (mode === 'preview') {
    return (
      <main className="fixed inset-0" style={{ background: 'transparent' }}>
        <CakeCanvas mode="preview" />
      </main>
    );
  }
  if (mode === 'page') {
    // the s10 right page stand-in: the preview on a cream page, tap → the live cake grows out of it
    return (
      <main className="fixed inset-0 grid place-items-center" style={{ background: 'linear-gradient(#474d6f, #394065)' }}>
        <div className="relative overflow-hidden rounded-r-[20px] bg-paper shadow-[0_30px_60px_rgba(20,24,50,0.35)]" style={{ width: 640 * 0.62, height: 960 * 0.62 }}>
          <div style={{ width: 640, height: 960, transform: 'scale(0.62)', transformOrigin: '0 0' }} className="relative">
            <div className="absolute left-[60px] top-[300px]">
              <CakePreview />
            </div>
            <p className="absolute left-[150px] top-[800px] font-hand text-[30px] text-ink/80">tap to cut the cake ♡</p>
          </div>
        </div>
        <FxCanvas />
        <CakeView />
      </main>
    );
  }
  if (mode === 'raw') {
    return (
      <main className="fixed inset-0" style={{ background: 'linear-gradient(#474d6f, #394065)' }}>
        <CakeCanvas mode="live" polaroid={null} />
      </main>
    );
  }
  return (
    <main className="fixed inset-0" style={{ background: 'linear-gradient(#474d6f, #394065)' }}>
      <FxCanvas />
      <CakeView />
    </main>
  );
}
