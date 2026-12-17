'use client';

import { ObjPhoto, resolvePhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface SearchPageProps extends ObjectPlacement {
  /** the search query */
  query?: string;
  /** image results (masonry, 3 columns); 6–12 works best */
  photos: ObjectPhotoInput[];
  /** the playful multi-colour logo word (default 'Mimus') */
  logo?: string;
  /** status bar */
  time?: string;
  date?: string;
  /** little suggestion chips under the search bar */
  chips?: string[];
  /** size in design px (default: a full page, 640×960) */
  width?: number;
  height?: number;
  columns?: number;
  grade?: ObjectGrade;
}

/** our own palette for the logo — playful primaries, deliberately not anyone's brand colours */
const LOGO_COLORS = ['#3f6fd1', '#d4473f', '#e9ad2f', '#3f6fd1', '#33985a', '#d4473f', '#e9ad2f'];

/** A phone search-results page that only knows one person: "how to know she's the one" → photos of you two. */
export function SearchPage({
  query = "how to know she's the one",
  photos,
  logo = 'Mimus',
  time = '6:12 p.m.',
  date = 'sat 12 dec',
  chips = ['she is', 'the one', 'forever'],
  width: widthIn,
  height = 960,
  columns = 3,
  grade = 'none',
  ...place
}: SearchPageProps) {
  const width = widthIn ?? place.w ?? 640;
  const W = width;
  const u = W / 100;
  const gap = u * 1.6;
  const side = u * 4.2;
  const gridTop = u * 41;
  const colW = (W - side * 2 - gap * (columns - 1)) / columns;

  // masonry: give each photo a height from its orientation (+ a little rhythm), drop into the shortest column
  const cols: { y: number; items: { p: ObjectPhotoInput; h: number; y: number }[] }[] = Array.from({ length: columns }, () => ({ y: 0, items: [] }));
  const rhythm = [1.32, 1.0, 1.18, 1.42, 0.92, 1.25];
  const avail = height - gridTop;
  let i = 0;
  let guard = 0;
  while (cols.some((c) => c.y < avail) && guard++ < 60 && photos.length) {
    const p = photos[i % photos.length];
    const r = resolvePhoto(p);
    const ar = (r.src.height || 1) / (r.src.width || 1);
    const h = colW * Math.max(0.8, Math.min(1.5, ar * 0.72 * rhythm[i % rhythm.length]));
    const c = cols.reduce((a, b) => (b.y < a.y ? b : a));
    c.items.push({ p, h, y: c.y });
    c.y += h + gap;
    i++;
  }

  return (
    <div style={placeStyle(place, W, height, { background: '#fff', overflow: 'hidden', fontFamily: 'var(--font-ui)', color: '#202124' })} aria-hidden>
      {/* status bar */}
      <div style={{ position: 'absolute', left: side, top: u * 3.2, fontSize: u * 2.9, fontWeight: 600 }}>
        {time} <span style={{ fontWeight: 500, marginLeft: u * 1.2 }}>{date}</span>
      </div>
      <svg width={u * 13} height={u * 3.2} viewBox="0 0 44 11" style={{ position: 'absolute', right: side, top: u * 3.3 }}>
        <path d="M2 4.5 Q7.5 -0.5 13 4.5 M4 6.6 Q7.5 3.6 11 6.6" stroke="#202124" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <circle cx="7.5" cy="9" r="1.1" fill="#202124" />
        <text x="17" y="9" style={{ fontSize: 8.5, fontWeight: 600 }} fill="#202124">
          96
        </text>
        <rect x="30" y="1.6" width="11.5" height="7.6" rx="2.2" fill="none" stroke="#202124" strokeOpacity=".5" strokeWidth=".9" />
        <rect x="31.3" y="2.9" width="8.6" height="5" rx="1.2" fill="#202124" />
      </svg>

      {/* logo */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: u * 11, textAlign: 'center', fontSize: u * 11, fontWeight: 500, letterSpacing: '-0.045em', lineHeight: 1 }}>
        {logo.split('').map((ch, k) => (
          <span key={k} style={{ color: LOGO_COLORS[k % LOGO_COLORS.length] }}>
            {ch}
          </span>
        ))}
      </div>

      {/* search bar */}
      <div
        style={{
          position: 'absolute',
          left: side + u * 2,
          right: side + u * 2,
          top: u * 25.5,
          height: u * 7.8,
          borderRadius: u * 4,
          background: '#fff',
          boxShadow: `0 ${u * 0.25}px ${u * 1.2}px rgba(32,33,36,.18), 0 0 0 ${u * 0.15}px rgba(32,33,36,.08)`,
          display: 'flex',
          alignItems: 'center',
          padding: `0 ${u * 3}px`,
          gap: u * 2,
        }}
      >
        <svg width={u * 3.4} height={u * 3.4} viewBox="0 0 24 24" fill="none" stroke="#5f6368" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="10" cy="10" r="6.5" />
          <path d="M15 15 L21 21" />
        </svg>
        <div style={{ flex: 1, fontSize: u * 3.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{query}</div>
        <svg width={u * 3.2} height={u * 4} viewBox="0 0 16 22">
          <rect x="4.5" y="1" width="7" height="12" rx="3.5" fill="#3f6fd1" />
          <path d="M1.5 10 A6.5 6.5 0 0 0 14.5 10" stroke="#d4473f" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M8 16.5 V21" stroke="#33985a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {/* chips */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: u * 35, display: 'flex', justifyContent: 'center', gap: u * 1.6 }}>
        {chips.map((c) => (
          <div
            key={c}
            style={{ fontSize: u * 2.3, fontWeight: 500, color: '#3c4043', padding: `${u * 0.7}px ${u * 2.2}px`, borderRadius: u * 3, border: `${u * 0.15}px solid #dadce0`, background: '#fff' }}
          >
            {c}
          </div>
        ))}
      </div>

      {/* image results */}
      {cols.map((c, ci) =>
        c.items.map((it, k) => (
          <ObjPhoto
            key={`${ci}-${k}`}
            photo={it.p}
            w={colW}
            h={it.h}
            grade={grade}
            grain={0}
            radius={u * 2.6}
            style={{ position: 'absolute', left: side + ci * (colW + gap), top: gridTop + it.y }}
          />
        )),
      )}
    </div>
  );
}
