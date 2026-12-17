'use client';

import { Paper } from '@/kit';

/**
 * Pin spread 05's background — a crumpled, slightly yellowed sheet printed edge to edge with a faded serif phrase
 * ("i love you" in the pin). Ours says "miss you": August, when we were apart. The print is multiplied into the
 * sheet so the creases run through the letters like real ink on crumpled paper.
 */
export function MissYouPaper({ seed, phrase = 'miss you', page = 'left' }: { seed: string; phrase?: string; page?: 'left' | 'right' }) {
  const rows = 16;
  const line = Array.from({ length: 10 }, () => phrase).join('  ');
  // the right page shows the same printed lines carrying on past the spine (one sheet across the spread, like the pin)
  const offset = (i: number) => -((i * 173) % 260) - 40 - (page === 'right' ? 640 : 0);
  return (
    <Paper x={0} y={0} w={640} h={960} kind="crumpled-white" tone="#efe6da" elevation={false} seed={seed}>
      <div
        aria-hidden
        className="font-display"
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          mixBlendMode: 'multiply',
          color: '#6a5646',
          opacity: 0.16,
          fontSize: 60,
          lineHeight: '64px',
          fontWeight: 500,
          letterSpacing: '0.01em',
          whiteSpace: 'nowrap',
        }}
      >
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} style={{ transform: `translateX(${offset(i)}px)` }}>
            {line}
          </div>
        ))}
      </div>
      {/* the sheet is lit from the upper left; the far corner falls off */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(130% 110% at 20% 10%, rgba(255,252,246,.16) 0%, rgba(255,252,246,0) 55%, rgba(70,50,30,.1) 100%)',
        }}
      />
    </Paper>
  );
}
