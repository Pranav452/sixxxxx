'use client';

import { useEffect, useState } from 'react';

import PageFrame from '@/book/PageFrame';
import { COVER, SPREADS } from '@/book/registry';
import { PAGE_H, PAGE_W } from '@/book/types';

export default function SpreadLab() {
  const [s, setS] = useState<number | null>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lab-only: read the query once on mount
    setS(Number(q.get('s') ?? 1));
    const forced = q.get('scale');
    const fit = () =>
      setScale(forced ? Number(forced) : Math.min((window.innerWidth - 64) / (PAGE_W * 2), (window.innerHeight - 64) / PAGE_H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  if (s === null) return null;
  const spread = s >= 1 && s <= SPREADS.length ? SPREADS[s - 1] : null;
  const Single = s === 0 ? COVER.front : s > SPREADS.length ? COVER.back : null;

  return (
    <div className="fixed inset-0 grid place-items-center overflow-auto" style={{ background: 'linear-gradient(#474d6f, #394065)' }}>
      <div style={{ width: (Single ? PAGE_W : PAGE_W * 2) * scale, height: PAGE_H * scale }}>
        <div className="flex" style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: Single ? PAGE_W : PAGE_W * 2 }}>
          {Single ? (
            <PageFrame side="single">
              <Single active side="single" />
            </PageFrame>
          ) : spread ? (
            <>
              <PageFrame side="left">
                <spread.left active side="left" />
              </PageFrame>
              <PageFrame side="right">
                <spread.right active side="right" />
              </PageFrame>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
