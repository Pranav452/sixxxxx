'use client';

import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface CdDiscProps extends ObjectPlacement {
  /** printed on the disc: one photo, or up to ~12 tiled into a collage */
  photos: ObjectPhotoInput[];
  /** width in design px: of the jewel case (default 300), or of the bare disc when case={false} */
  width?: number;
  /** show the clear jewel case around the disc (default true) */
  case?: boolean;
  /** small printed line along the bottom of the print (optional) */
  title?: string;
  grade?: ObjectGrade;
}

const HOLE = 'radial-gradient(circle closest-side at 50% 50%, transparent 12.4%, #000 12.9%)';

/** An iridescent CD printed with your photos, in a clear jewel case (the "PHOTO DUMP" disc). */
export function CdDisc({ photos, width: widthIn, case: withCase = true, title, grade = 'none', ...place }: CdDiscProps) {
  const width = widthIn ?? place.w ?? 300;
  const W = width;
  const H = withCase ? Math.round(W * 0.9) : W;
  const D = withCase ? H * 0.9 : W;
  const dx = withCase ? W * 0.075 + (W * 0.925 - D) / 2 : 0;
  const dy = (H - D) / 2;

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {withCase && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: W * 0.012,
            background: 'linear-gradient(160deg, rgba(250,250,250,.55), rgba(225,226,228,.42))',
            boxShadow: `${OBJ_SHADOW.thin}, inset 0 0 0 ${W * 0.004}px rgba(255,255,255,.8), inset 0 0 0 ${W * 0.008}px rgba(150,150,155,.25)`,
          }}
        >
          {/* tray: recessed disc bed + hub teeth seen through the hole */}
          <div
            style={{
              position: 'absolute',
              left: dx - D * 0.02,
              top: dy - D * 0.02,
              width: D * 1.04,
              height: D * 1.04,
              borderRadius: '50%',
              background: 'radial-gradient(circle closest-side, rgba(200,200,205,.5) 0 9%, rgba(255,255,255,.4) 9.5%, rgba(214,214,218,.35) 60%, rgba(190,190,196,.45) 100%)',
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,.12)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: dx + D * 0.5 - D * 0.09,
              top: dy + D * 0.5 - D * 0.09,
              width: D * 0.18,
              height: D * 0.18,
              borderRadius: '50%',
              background: 'repeating-conic-gradient(from 0deg, rgba(120,120,128,.55) 0deg 14deg, rgba(240,240,244,.7) 14deg 45deg)',
              WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 38%, #000 40%, #000 70%, transparent 72%)',
              maskImage: 'radial-gradient(circle closest-side, transparent 38%, #000 40%, #000 70%, transparent 72%)',
            }}
          />
          {/* spine hinge */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: W * 0.075,
              borderRadius: `${W * 0.012}px 0 0 ${W * 0.012}px`,
              background: `repeating-linear-gradient(90deg, rgba(255,255,255,.65) 0 ${W * 0.006}px, rgba(170,170,176,.35) ${W * 0.006}px ${W * 0.014}px)`,
              boxShadow: `inset -${W * 0.004}px 0 0 rgba(140,140,150,.35)`,
            }}
          />
        </div>
      )}

      {/* the disc */}
      <div
        style={{
          position: 'absolute',
          left: dx,
          top: dy,
          width: D,
          height: D,
          borderRadius: '50%',
          WebkitMaskImage: HOLE,
          maskImage: HOLE,
          boxShadow: withCase ? '0 1px 2px rgba(0,0,0,.2)' : OBJ_SHADOW.thin,
          background: '#d9dadd',
        }}
      >
        {/* printed area */}
        <div style={{ position: 'absolute', inset: D * 0.012, borderRadius: '50%', overflow: 'hidden', background: '#222' }}>
          <Collage photos={photos} size={D * 0.976} grade={grade} />
          {title && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: D * 0.1,
                textAlign: 'center',
                fontFamily: 'var(--font-ui)',
                fontWeight: 800,
                fontSize: D * 0.045,
                letterSpacing: '0.3em',
                color: '#fff',
                textShadow: '0 1px 3px rgba(0,0,0,.5)',
              }}
            >
              {title}
            </div>
          )}
          {/* glossy print */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,.22), rgba(255,255,255,.04) 35%, transparent 55%, rgba(255,255,255,.08) 80%, transparent)' }} />
        </div>
        {/* clear centre ring (unprinted polycarbonate) */}
        <div
          style={{
            position: 'absolute',
            left: D * 0.33,
            top: D * 0.33,
            width: D * 0.34,
            height: D * 0.34,
            borderRadius: '50%',
            background:
              'radial-gradient(circle closest-side, rgba(236,237,240,.96) 0 30%, rgba(200,202,208,.95) 31%, rgba(240,241,244,.92) 33%, rgba(214,216,222,.9) 46%, rgba(246,246,248,.9) 49%, rgba(206,208,214,.9) 70%, rgba(236,237,240,.95) 73%, rgba(192,194,200,.95) 100%)',
            boxShadow: '0 0 0 0.6px rgba(0,0,0,.18)',
          }}
        />
        {/* iridescence: rainbow sheen on the clear ring and the rim */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background:
              'conic-gradient(from 210deg, rgba(255,120,160,.0), rgba(255,140,170,.35), rgba(255,226,120,.35), rgba(140,240,190,.35), rgba(120,190,255,.38), rgba(200,140,255,.35), rgba(255,120,160,.0) 50%, rgba(140,220,255,.22), rgba(255,200,120,.22), rgba(255,120,160,0))',
            WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 16%, #000 17.5%, #000 32.5%, transparent 34%, transparent 96.6%, #000 97.6%)',
            maskImage: 'radial-gradient(circle closest-side, transparent 16%, #000 17.5%, #000 32.5%, transparent 34%, transparent 96.6%, #000 97.6%)',
          }}
        />
        {/* stacking ring + outer rim edge */}
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: `inset 0 0 0 ${D * 0.006}px rgba(255,255,255,.65), inset 0 0 0 ${D * 0.012}px rgba(160,162,170,.45)` }} />
        <div style={{ ...texOverlay('dust', 0.35, D * 0.7), borderRadius: '50%' }} />
      </div>

      {withCase && (
        <>
          {/* the clear lid over everything: gloss streak, edges, corner lugs */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: W * 0.012,
              background: 'linear-gradient(118deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.28) 38%, rgba(255,255,255,0) 46%, rgba(255,255,255,0) 70%, rgba(255,255,255,.14) 76%, rgba(255,255,255,0) 82%)',
              boxShadow: `inset 0 0 0 ${W * 0.003}px rgba(255,255,255,.9), inset ${W * 0.075}px 0 0 -${W * 0.072}px rgba(160,160,166,.5)`,
            }}
          />
          {[0.06, 0.94].map((fy) => (
            <div
              key={fy}
              style={{
                position: 'absolute',
                right: W * 0.03,
                top: H * fy - W * 0.012,
                width: W * 0.05,
                height: W * 0.024,
                borderRadius: W * 0.006,
                background: 'rgba(255,255,255,.35)',
                boxShadow: '0 0 0 0.6px rgba(140,140,150,.45)',
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}

/** square collage clipped later by the disc's circle */
function Collage({ photos, size, grade }: { photos: ObjectPhotoInput[]; size: number; grade: ObjectGrade }) {
  const n = Math.max(1, photos.length);
  if (n === 1) return <ObjPhoto photo={photos[0]} w={size} h={size} grade={grade} grain={0.06} />;
  // irregular collage: rows of 2–3 tiles with varied widths, like a printed photo dump
  const rows = n <= 4 ? 2 : n <= 7 ? 3 : 4;
  const perRow: number[] = [];
  let left = n;
  for (let r = 0; r < rows; r++) {
    const k = Math.round(left / (rows - r));
    perRow.push(k);
    left -= k;
  }
  const rh = size / rows;
  let idx = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {perRow.map((k, r) => {
        const weights = Array.from({ length: k }, (_, j) => 1 + (((r * 3 + j * 5) % 4) - 1.5) * 0.18);
        const total = weights.reduce((a, b) => a + b, 0);
        let x = 0;
        return weights.map((w, j) => {
          const tw = (w / total) * size;
          const ph = photos[idx++ % photos.length];
          const el = (
            <ObjPhoto
              key={`${r}-${j}`}
              photo={ph}
              w={tw - 1}
              h={rh - 1}
              grade={grade}
              grain={0.05}
              style={{ position: 'absolute', left: x, top: r * rh }}
            />
          );
          x += tw;
          return el;
        });
      })}
    </div>
  );
}
