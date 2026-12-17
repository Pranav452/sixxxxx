'use client';

import type { ReactNode } from 'react';

import { Paper } from '@/kit';

const STRIPES =
  'repeating-linear-gradient(-45deg, #c13a33 0 9px, #f5f2ea 9px 15px, #2b4789 15px 24px, #f5f2ea 24px 30px)';

/**
 * An aerogramme: thin pale-blue airmail sheet with the red/blue barber-pole border, printed "BY AIR MAIL ·
 * PAR AVION" header, and the two creases left from being folded in thirds (one panel catches a little more
 * light). Children are written on it in sheet px.
 */
export function Aerogramme({
  x,
  y,
  w = 440,
  h = 520,
  rotate = 0,
  z,
  children,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  rotate?: number;
  z?: number;
  children?: ReactNode;
}) {
  const band = 11;
  return (
    <Paper x={x} y={y} w={w} h={h} color="#dfe6ee" elevation={2} rotate={rotate} seed="aerogramme" z={z}>
      {/* barber-pole border */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: band, background: STRIPES, opacity: 0.92 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: band, background: STRIPES, opacity: 0.92 }} />
      <div style={{ position: 'absolute', left: 0, width: band, top: band, bottom: band, background: STRIPES, opacity: 0.92 }} />
      <div style={{ position: 'absolute', right: 0, width: band, top: band, bottom: band, background: STRIPES, opacity: 0.92 }} />
      {/* folded in thirds: creases + panels that don't quite lie flat */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: [
            `linear-gradient(180deg, rgba(255,255,255,0) calc(33.3% - 2px), rgba(40,50,70,.13) 33.3%, rgba(255,255,255,.55) calc(33.3% + 1.2px), rgba(255,255,255,0) calc(33.3% + 4px))`,
            `linear-gradient(180deg, rgba(255,255,255,0) calc(66.6% - 2px), rgba(40,50,70,.12) 66.6%, rgba(255,255,255,.5) calc(66.6% + 1.2px), rgba(255,255,255,0) calc(66.6% + 4px))`,
            'linear-gradient(180deg, rgba(255,255,255,.06) 0%, rgba(0,0,0,.025) 33%, rgba(255,255,255,.07) 34%, rgba(255,255,255,0) 66%, rgba(0,0,0,.03) 67%, rgba(0,0,0,0) 100%)',
          ].join(', '),
        }}
      />
      {/* printed header */}
      <div
        className="font-ui"
        style={{ position: 'absolute', left: band + 16, top: band + 12, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.22em', color: '#2b4789', opacity: 0.85 }}
      >
        AEROGRAMME
      </div>
      <div
        className="font-ui"
        style={{ position: 'absolute', left: band + 16, top: band + 28, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.2em', color: '#2b4789', opacity: 0.7 }}
      >
        BY AIR MAIL · PAR AVION
      </div>
      <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </Paper>
  );
}
