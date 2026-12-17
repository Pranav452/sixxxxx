'use client';

import type { PageProps } from '@/book/types';
import { HeartMap, Paper, PaperHeart } from '@/kit';

import { CutTitle, Flourishes, KraftFibres } from './parts';

const HEART = '#87222a';
const CREAM = '#f7f0e4';

/**
 * Spread 3, left — June, "where it all began" (pin spread 03, "where we met"): grey-brown recycled kraft with dark
 * fibres, red slab letters cut out and glued on an arch, a cream italic line between ribbon flourishes, a heart cut
 * from a map of South Mumbai with a pin on Fanaswadi, flat red paper hearts slipping off the edges, our names and the
 * coordinates of the day.
 */
export default function S03Left({ active }: PageProps) {
  void active;
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* the pin's kraft is greyer and pinker than shop kraft: same fibres, re-dyed */}
      <Paper kind="kraft" elevation={false} seed="s03l-kraft" texScale={1.2}>
        <div style={{ position: 'absolute', inset: 0, background: '#ae998e', mixBlendMode: 'color', opacity: 0.9 }} />
        <div style={{ position: 'absolute', inset: 0, background: '#eee8e4', mixBlendMode: 'multiply' }} />
        <KraftFibres seed="s03l-fibres" n={80} />
      </Paper>

      <CutTitle text="where it" x={26} y={62} w={600} size={80} arch={16} tracking={0.22} embolden={0.065} seed="s03-title" />

      <Flourishes y={226} gap={318} color={CREAM} />
      <div
        className="font-display"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 172,
          textAlign: 'center',
          fontSize: 82,
          fontStyle: 'italic',
          fontWeight: 500,
          lineHeight: 1,
          letterSpacing: '0.01em',
          color: CREAM,
          textShadow: '0 1px 1.5px rgba(60,40,30,.22)',
          zIndex: 7,
        }}
      >
        all began
      </div>

      {/* red paper hearts: some slip under the map, the rest off the page edges */}
      <PaperHeart x={-34} y={308} w={104} color={HEART} fold={false} seed="s03-h1" rotate={-14} z={2} />
      <PaperHeart x={60} y={548} w={112} color={HEART} fold={false} seed="s03-h2" rotate={14} z={3} />
      <PaperHeart x={-30} y={790} w={104} color={HEART} fold={false} seed="s03-h3" rotate={-8} z={2} />
      <PaperHeart x={574} y={380} w={104} color={HEART} fold={false} seed="s03-h4" rotate={16} z={2} />
      <PaperHeart x={530} y={654} w={110} color={HEART} fold={false} seed="s03-h5" rotate={-10} z={5} />
      <PaperHeart x={520} y={860} w={112} color={HEART} fold={false} seed="s03-h6" rotate={8} z={2} />

      <HeartMap x={72} y={326} width={496} label="Fanaswadi" z={4} />

      {/* names + where and when */}
      <div
        className="font-display"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 782,
          textAlign: 'center',
          fontSize: 70,
          fontStyle: 'italic',
          fontWeight: 500,
          lineHeight: 1,
          color: CREAM,
          textShadow: '0 1px 1.5px rgba(60,40,30,.22)',
          zIndex: 7,
        }}
      >
        mimus &amp; pranav
      </div>
      <div
        className="font-display"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 868,
          textAlign: 'center',
          fontSize: 15,
          fontWeight: 600,
          letterSpacing: '0.3em',
          lineHeight: 1.65,
          color: 'rgba(250,244,234,.94)',
          zIndex: 7,
        }}
      >
        18°57′ N · 72°49′ E
        <br />
        FANASWADI, MUMBAI | 12 JUNE
      </div>
    </div>
  );
}
