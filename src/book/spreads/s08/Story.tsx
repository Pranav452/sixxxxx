import { photo, photos } from '@/content/photos';
import { story } from '@/content/story';
import { Paper, Photo } from '@/kit';

const INK = '#17130f';
const NOV = story.chapters.find((c) => c.id === 'november')!;
const DIWALI = photo('2026-11-04') ?? photos[0];

/**
 * The November chapter as a front-page story torn out of the paper and pasted over the "LOVE" newsprint:
 * edition line, blackletter headline ("Bhot Tez Gaya"), the chapter note as the standfirst, the paragraph
 * verbatim in two justified columns with a drop cap, and a small halftone of us at Diwali.
 */
export default function Story({ x, y, w = 600, h = 262, rotate = -0.9, z }: { x: number; y: number; w?: number; h?: number; rotate?: number; z?: number }) {
  const body = NOV.body[0];
  const photoW = 132;
  return (
    <Paper x={x} y={y} w={w} h={h} kind="newsprint" tone="#f6eedd" torn={{ top: 7, bottom: 9 }} depth={7} rim={3.2} seed="s08-story" elevation={2} rotate={rotate} z={z}>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 20, color: INK }}>
        <div className="font-news" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, letterSpacing: '0.2em', textTransform: 'uppercase', paddingBottom: 3, borderBottom: `0.8px solid ${INK}` }}>
          <span>The Diwali Edition</span>
          <span>Mumbai</span>
          <span>November 2026</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, marginTop: 3 }}>
          <div className="font-blackletter" style={{ fontSize: 44, lineHeight: 1.08, whiteSpace: 'nowrap' }}>
            Bhot Tez Gaya
          </div>
          <div className="font-news" style={{ fontSize: 13.2, fontStyle: 'italic', lineHeight: 1.25, paddingBottom: 7, opacity: 0.9 }}>
            {NOV.note}
          </div>
        </div>
        <div style={{ height: 2.6, background: INK, marginTop: 2 }} />
        <div style={{ height: 0.8, background: INK, marginTop: 2 }} />

        <div style={{ display: 'flex', gap: 16, marginTop: 9 }}>
          <div
            lang="en"
            className="font-news"
            style={{ flex: 1, columnCount: 2, columnGap: 16, columnRule: '0.6px solid rgba(23,19,15,.38)', fontSize: 16.4, lineHeight: 1.3, textAlign: 'justify', hyphens: 'auto' }}
          >
            <span style={{ float: 'left', fontSize: 46, lineHeight: 0.78, padding: '5px 5px 0 0', fontWeight: 700 }}>{body[0]}</span>
            {body.slice(1)}
          </div>
          <div style={{ width: photoW, flex: 'none' }}>
            <div style={{ position: 'relative', width: photoW, height: 150, boxShadow: `0 0 0 0.6px ${INK}` }}>
              <Photo src={DIWALI} w={photoW} h={150} focus="62% 58%" zoom={1.5} grade="halftone" vignette={0.1} sizes="220px" />
            </div>
            <div className="font-news" style={{ fontSize: 10.2, fontStyle: 'italic', lineHeight: 1.25, marginTop: 4, textAlign: 'center', opacity: 0.85 }}>
              us, this November
            </div>
          </div>
        </div>
      </div>
    </Paper>
  );
}
