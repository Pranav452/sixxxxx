import { story } from '@/content/story';
import { Paper } from '@/kit';

const WINE = '#6e1219';
const HEART = 'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

/**
 * The invitation from the envelope at the very start, kept and pasted into the last page: heavy cream cotton card
 * with deckled edges, a wine double rule, the same words and type (Cormorant lead, wine script title, heart rule,
 * spaced date, his hand at the foot).
 */
export default function Invitation({ x, y, w = 320, h = 226, rotate = 0, z }: { x: number; y: number; w?: number; h?: number; rotate?: number; z?: number }) {
  const c = story.envelope.card;
  return (
    <Paper x={x} y={y} w={w} h={h} kind="rough" tone="#fbf5ea" torn edge="deckle" depth={3.2} rough={0.9} rim={1.6} seed="s10-invite" elevation={2} rotate={rotate} z={z}>
      {/* letterpress double rule */}
      <div style={{ position: 'absolute', inset: 13, border: `1.7px solid ${WINE}`, opacity: 0.82 }} />
      <div style={{ position: 'absolute', inset: 18, border: `0.7px solid ${WINE}`, opacity: 0.72 }} />
      <div style={{ position: 'absolute', inset: '26px 20px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div className="font-display" style={{ fontSize: 16, fontStyle: 'italic', fontWeight: 500, color: '#3b2f2b', lineHeight: 1.1 }}>
          {c.lead}
        </div>
        <div className="font-script" style={{ fontSize: 50, lineHeight: 1.02, color: WINE, whiteSpace: 'nowrap', marginTop: 2 }}>
          {c.title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '3px 0 7px' }}>
          <span style={{ width: 36, height: 1, background: `linear-gradient(90deg, rgba(122,26,34,0), rgba(122,26,34,.75))` }} />
          <svg viewBox="-9 -11 18 18" width={9} height={9} aria-hidden>
            <path d={HEART} fill="#7a1a22" />
          </svg>
          <span style={{ width: 36, height: 1, background: `linear-gradient(270deg, rgba(122,26,34,0), rgba(122,26,34,.75))` }} />
        </div>
        <div className="font-display" style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.26em', textTransform: 'uppercase', color: '#4a3b35' }}>
          {c.date}
        </div>
        <div className="font-hand" style={{ fontSize: 15, lineHeight: 1.3, color: '#2a221e', marginTop: 12, transform: 'rotate(-2.5deg)' }}>
          {c.foot}
        </div>
      </div>
    </Paper>
  );
}
