'use client';

import type { ReactNode } from 'react';

import { Paper } from '@/kit';

/**
 * A paper cocktail napkin: soft white tissue (crumpled texture, light), an embossed border (lit / shadowed double
 * rule + a band of tiny bosses), the quarter-fold creases, and a little bar logo printed in red in one corner.
 * Children are written on it in napkin px.
 */
export function Napkin({
  x,
  y,
  size = 380,
  rotate = 0,
  z,
  logo = 'darubazi',
  logoAt = 'bottom',
  children,
}: {
  x: number;
  y: number;
  size?: number;
  rotate?: number;
  z?: number;
  logo?: string;
  /** corner for the printed logo */
  logoAt?: 'top' | 'bottom';
  children?: ReactNode;
}) {
  const m = 20; // emboss inset
  const emboss = (inset: number, light: boolean) => ({
    position: 'absolute' as const,
    inset,
    border: `1.4px solid ${light ? 'rgba(255,255,255,.95)' : 'rgba(90,80,70,.2)'}`,
    transform: light ? 'translate(-0.8px, -0.8px)' : 'translate(0.6px, 0.8px)',
    borderRadius: 2,
  });
  return (
    <Paper x={x} y={y} w={size} h={size} kind="crumpled-white" tone="#fbf9f5" elevation={2} rotate={rotate} seed="napkin" texScale={0.55} z={z}>
      {/* embossed double rule */}
      <div style={emboss(m, false)} />
      <div style={emboss(m, true)} />
      <div style={emboss(m + 9, false)} />
      <div style={emboss(m + 9, true)} />
      {/* band of tiny bosses between the rules (lit dots over their own shadow) */}
      <div style={{ position: 'absolute', inset: m + 4, border: '2.6px dotted rgba(110,98,86,.22)', transform: 'translate(0.6px, 0.7px)' }} />
      <div style={{ position: 'absolute', inset: m + 4, border: '2.6px dotted rgba(255,255,255,.95)' }} />
      {/* quarter folds */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: [
            'linear-gradient(90deg, rgba(0,0,0,0) calc(50% - 2px), rgba(80,70,60,.13) 50%, rgba(255,255,255,.7) calc(50% + 1.2px), rgba(0,0,0,0) calc(50% + 4px))',
            'linear-gradient(180deg, rgba(0,0,0,0) calc(50% - 2px), rgba(80,70,60,.12) 50%, rgba(255,255,255,.7) calc(50% + 1.2px), rgba(0,0,0,0) calc(50% + 4px))',
            'linear-gradient(135deg, rgba(255,255,255,.12) 0%, rgba(0,0,0,0) 50%, rgba(60,50,40,.05) 100%)',
          ].join(', '),
        }}
      />
      {/* printed bar logo */}
      <div
        style={{
          position: 'absolute',
          right: m + 20,
          ...(logoAt === 'top' ? { top: m + 20 } : { bottom: m + 22 }),
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: '#a3161c',
          opacity: 0.85,
        }}
      >
        <svg width="20" height="26" viewBox="0 0 20 26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M2 3 H18 L10 13 Z" />
          <path d="M10 13 V22 M5 23.5 H15" />
          <circle cx="15.5" cy="3.2" r="2.4" fill="currentColor" stroke="none" />
        </svg>
        <span className="font-script" style={{ fontSize: 30, lineHeight: 1 }}>
          {logo}
        </span>
      </div>
      <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </Paper>
  );
}
