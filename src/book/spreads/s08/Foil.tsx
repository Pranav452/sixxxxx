import type { CSSProperties } from 'react';

import { tex } from '@/kit';

const L: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' };

/**
 * A full-bleed sheet of silver metallic card, like the pin's PHOTO DUMP page: neutral cool grey with a sandy
 * metallic flake, soft clouding, faint crinkles (the lit crumpled sheet pressed in), a satin sheen from the
 * upper-left and a darker fold towards the bottom. Blend layers only — no CSS filters (safe in the 3D book).
 */
export default function Foil({ style }: { style?: CSSProperties }) {
  return (
    <div style={{ ...L, overflow: 'hidden', backgroundColor: '#dddee2', isolation: 'isolate', ...style }}>
      {/* faint crinkles: the crumpled sheet's baked light, pressed into the card */}
      <div
        style={{
          ...L,
          backgroundImage: `url(${tex('crumpled-white')})`,
          backgroundSize: '1240px 1240px',
          backgroundPosition: '-300px -160px',
          mixBlendMode: 'multiply',
          opacity: 0.75,
        }}
      />
      {/* soft metallic clouding */}
      <div style={{ ...L, backgroundImage: 'url(/props/tex/mottle.png)', backgroundSize: '760px 760px', backgroundPosition: '-120px -80px', opacity: 0.26, mixBlendMode: 'overlay' }} />
      {/* sandy metallic flake */}
      <div style={{ ...L, backgroundImage: 'url(/props/tex/grain.png)', backgroundSize: '72px 72px', opacity: 0.42, mixBlendMode: 'overlay' }} />
      <div style={{ ...L, backgroundImage: 'url(/props/tex/grain.png)', backgroundSize: '130px 130px', backgroundPosition: '37px 11px', opacity: 0.22, mixBlendMode: 'overlay' }} />
      <div style={{ ...L, backgroundImage: 'url(/props/tex/speckle.png)', backgroundSize: '320px 320px', opacity: 0.1 }} />
      {/* neutral silver: drain the paper's warmth, then the faintest cool cast */}
      <div style={{ ...L, background: '#000', mixBlendMode: 'saturation' }} />
      <div style={{ ...L, background: '#e9ecf4', mixBlendMode: 'multiply', opacity: 0.6 }} />
      {/* satin sheen: a broad bright band from the upper-left, a second faint one lower down */}
      <div
        style={{
          ...L,
          background:
            'linear-gradient(118deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.12) 20%, rgba(255,255,255,0) 38%, rgba(255,255,255,0) 52%, rgba(255,255,255,0.1) 63%, rgba(255,255,255,0) 74%)',
          mixBlendMode: 'screen',
        }}
      />
      {/* lighter top, a soft fold across the lower third, darker towards the bottom edge */}
      <div
        style={{
          ...L,
          background:
            'linear-gradient(176deg, rgba(0,0,0,0) 40%, rgba(30,32,40,0.05) 58%, rgba(30,32,40,0.12) 70%, rgba(0,0,0,0.02) 76%, rgba(0,0,0,0.02) 86%, rgba(30,32,40,0.14) 100%)',
          mixBlendMode: 'multiply',
        }}
      />
    </div>
  );
}
