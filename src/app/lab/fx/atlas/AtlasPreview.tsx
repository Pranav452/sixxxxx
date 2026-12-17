'use client';

import { useEffect, useRef } from 'react';

import { buildPressedAtlas } from '@/lib/fx/flowers/pressed';

/** QA: the pressed petal / flower atlas on cream paper and on the navy app background. */
export default function AtlasPreview() {
  const a = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { canvas } = buildPressedAtlas();
    for (const host of [a.current, b.current]) {
      if (!host) continue;
      const c = canvas.cloneNode() as HTMLCanvasElement;
      c.getContext('2d')!.drawImage(canvas, 0, 0);
      c.style.width = '100%';
      c.style.display = 'block';
      host.replaceChildren(c);
    }
  }, []);
  return (
    <main className="grid min-h-svh gap-6 bg-[linear-gradient(#474d6f,#394065)] p-6">
      <div ref={a} className="bg-paper p-4" />
      <div ref={b} className="p-4" />
    </main>
  );
}
