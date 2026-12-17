'use client';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { story } from '@/content/story';
import { Handwriting, Paper, Photo } from '@/kit';

const ph = (id: string): PhotoMeta => photo(id) ?? photos[0];

/**
 * Spread 3, right — June (pin spread 03, right): the June photo full-bleed in soft, hazy black & white, and a white
 * card ruled with a thin black edge — "our love story" in script, the June paragraph typed out, the note signed by
 * hand. The card sits low so both faces stay in the light above it.
 */
export default function S03Right({ active }: PageProps) {
  void active;
  const june = story.chapters[0];
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* full bleed, nudged up so both faces clear the card */}
      <Photo src={ph('2026-06-13')} x={-20} y={-172} w={680} h={1140} focus="50% 0%" grade="bw" vignette={0.25} grain={0.9} />
      {/* the pin's print is soft: lifted greys, a little haze, no pure black or white */}
      <div style={{ position: 'absolute', inset: 0, background: '#4a4846', mixBlendMode: 'lighten', opacity: 0.55, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', inset: 0, background: '#ecebe8', mixBlendMode: 'multiply', opacity: 0.5, pointerEvents: 'none' }} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(245,244,240,0.16) 0%, rgba(245,244,240,0.04) 40%, rgba(245,244,240,0.1) 100%)',
          pointerEvents: 'none',
        }}
      />

      <Paper x={100} y={520} w={470} h={408} kind="cool" elevation={3} seed="s03r-card" z={4}>
        <div style={{ position: 'absolute', inset: 0, border: '1.6px solid rgba(29,26,26,.86)', pointerEvents: 'none' }} />
        <Handwriting x={0} y={26} w={470} align="center" font="script" size={54} ink="black" drift={0} wobble={0} seed="s03r-title">
          our love story
        </Handwriting>
        <div
          className="font-type"
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: 100,
            fontSize: 14.2,
            lineHeight: 1.5,
            color: 'rgba(29,26,26,.88)',
            textAlign: 'justify',
            hyphens: 'auto',
          }}
          lang="en"
        >
          {june.body.join(' ')}
        </div>
        <Handwriting x={40} y={334} w={400} size={17} lineHeight={1.45} ink="#2a2a3a" seed="s03r-note" drift={0.3}>
          {june.note}
        </Handwriting>
      </Paper>
    </div>
  );
}
