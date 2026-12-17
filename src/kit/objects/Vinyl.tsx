'use client';

import { useId } from 'react';

import { KbKeyframes } from './shared/keyframes';
import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface VinylProps extends ObjectPlacement {
  /** sleeve art (omit for a bare record) */
  cover?: ObjectPhotoInput;
  /** sleeve size in design px (default 160). The record pokes out to the right of it. */
  width?: number;
  /** fraction of the record's diameter showing beside the sleeve (0 – 0.9, default 0.42) */
  peek?: number;
  /** printed on the sleeve, top band (e.g. 'OUR SONG') */
  title?: string;
  /** small line under the title (e.g. 'Mimus & Pranav') */
  subtitle?: string;
  /** big line on the centre label (default: title or 'our song') */
  label?: string;
  /** small curved line on the centre label */
  labelSub?: string;
  labelColor?: string;
  grade?: ObjectGrade;
  /** slowly turn the label (pass the page's `active`) */
  spin?: boolean;
}

/** A vinyl record sliding out of its sleeve — fine grooves, the two-wedge sheen, paper centre label. */
export function Vinyl({
  cover,
  width: widthIn,
  peek = 0.42,
  title,
  subtitle,
  label,
  labelSub = 'side A · 33⅓',
  labelColor = '#8b1a1f',
  grade = 'vintage',
  spin = false,
  ...place
}: VinylProps) {
  const width = widthIn ?? place.w ?? 160;
  const S = width;
  const D = cover ? S * 0.95 : S;
  const p = cover ? Math.max(0, Math.min(0.9, peek)) : 1;
  const totalW = cover ? S + p * D : D;
  const recLeft = cover ? S - D * (1 - p) : 0;
  const recTop = (S - D) / 2;
  const id = useId().replace(/:/g, '');
  const lbl = label ?? title?.toLowerCase() ?? 'our song';

  return (
    <div style={placeStyle(place, totalW, S)} aria-hidden>
      <Record id={id} D={D} left={recLeft} top={recTop} label={lbl} labelSub={labelSub} labelColor={labelColor} spin={spin} />

      {cover && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: S,
            height: S,
            borderRadius: S * 0.012,
            boxShadow: `${OBJ_SHADOW.thin}, ${S * 0.012}px 0 ${S * 0.04}px rgba(0,0,0,.45)`,
            overflow: 'hidden',
          }}
        >
          <ObjPhoto photo={cover} w={S} h={S} grade={grade} grain={0.06} style={{ position: 'absolute', inset: 0 }} />
          {title && (
            <>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: S * 0.3, background: 'linear-gradient(180deg, rgba(14,12,10,.72), rgba(14,12,10,.38) 60%, transparent)' }} />
              <div
                style={{
                  position: 'absolute',
                  left: S * 0.06,
                  right: S * 0.06,
                  top: S * 0.055,
                  fontFamily: 'var(--font-news)',
                  fontWeight: 700,
                  fontSize: S * 0.115,
                  lineHeight: 1,
                  letterSpacing: '0.01em',
                  textTransform: 'uppercase',
                  color: '#e8d36a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                }}
              >
                {title}
              </div>
              {subtitle && (
                <div
                  style={{
                    position: 'absolute',
                    left: S * 0.065,
                    top: S * 0.18,
                    fontFamily: 'var(--font-ui)',
                    fontWeight: 600,
                    fontSize: S * 0.045,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: 'rgba(240,232,214,.82)',
                  }}
                >
                  {subtitle}
                </div>
              )}
            </>
          )}
          {/* ring wear from the record inside */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(circle at 52% 50%, transparent 41%, rgba(255,248,236,.07) 43.5%, rgba(255,248,236,.13) 45.6%, rgba(255,248,236,.05) 47.4%, transparent 49%)',
            }}
          />
          {/* cardboard: fibres, soft gloss, worn edges */}
          <div style={texOverlay('fibre', 0.06, 200)} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,.12), transparent 38%, transparent 70%, rgba(0,0,0,.12))' }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: S * 0.012, boxShadow: `inset 0 0 0 ${S * 0.004}px rgba(255,250,240,.28), inset 0 0 ${S * 0.02}px rgba(255,246,230,.18)` }} />
          {/* the opening along the right edge */}
          <div style={{ position: 'absolute', right: 0, top: S * 0.02, bottom: S * 0.02, width: S * 0.008, background: 'rgba(0,0,0,.35)' }} />
        </div>
      )}
    </div>
  );
}

function Record({
  id,
  D,
  left,
  top,
  label,
  labelSub,
  labelColor,
  spin,
}: {
  id: string;
  D: number;
  left: number;
  top: number;
  label: string;
  labelSub: string;
  labelColor: string;
  spin: boolean;
}) {
  const g = Math.max(1.1, D * 0.0085); // groove pitch in px
  const hole = 'radial-gradient(circle closest-side at 50% 50%, transparent 2.3%, #000 2.7%)';
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width: D,
        height: D,
        borderRadius: '50%',
        boxShadow: `0 ${D * 0.006}px ${D * 0.01}px rgba(0,0,0,.35), ${D * 0.01}px ${D * 0.03}px ${D * 0.06}px rgba(20,12,6,.28)`,
        WebkitMaskImage: hole,
        maskImage: hole,
      }}
    >
      {/* body: lead-in rim, groove field, smooth run-out */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background:
            'radial-gradient(circle closest-side, #101010 0 30.5%, #070707 31%, #0d0d0d 34.5%, #0b0b0b 96.4%, #1d1d1d 97.4%, #0a0a0a 98.6%, #262626 99.4%, #0e0e0e 100%)',
        }}
      />
      {/* grooves */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: `repeating-radial-gradient(circle closest-side at 50% 50%, rgba(255,255,255,.05) 0px, rgba(255,255,255,.05) ${g * 0.35}px, rgba(0,0,0,0) ${g * 0.45}px, rgba(0,0,0,0) ${g}px)`,
          WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 34.5%, #000 35%, #000 96%, transparent 96.4%)',
          maskImage: 'radial-gradient(circle closest-side, transparent 34.5%, #000 35%, #000 96%, transparent 96.4%)',
        }}
      />
      {/* track gaps */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background:
            'radial-gradient(circle closest-side, transparent 47.6%, rgba(0,0,0,.9) 48%, rgba(40,40,40,.5) 48.5%, transparent 48.9%, transparent 60.6%, rgba(0,0,0,.9) 61%, rgba(40,40,40,.5) 61.4%, transparent 61.8%, transparent 72.6%, rgba(0,0,0,.9) 73%, rgba(40,40,40,.5) 73.4%, transparent 73.8%, transparent 85.1%, rgba(0,0,0,.9) 85.5%, rgba(40,40,40,.5) 85.9%, transparent 86.3%)',
        }}
      />
      {/* the two-wedge sheen of light raking across grooves */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,.05) 286deg, rgba(255,255,255,.18) 304deg, rgba(255,255,255,.34) 314deg, rgba(255,255,255,.16) 324deg, rgba(255,255,255,.04) 340deg, transparent 360deg)',
          WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 33%, #000 36%, #000 97%, transparent 99%)',
          maskImage: 'radial-gradient(circle closest-side, transparent 33%, #000 36%, #000 97%, transparent 99%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background:
            'conic-gradient(from 0deg, transparent 0deg, transparent 110deg, rgba(255,255,255,.06) 122deg, rgba(255,255,255,.17) 133deg, rgba(255,255,255,.06) 145deg, transparent 160deg, transparent 360deg)',
          WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 33%, #000 36%, #000 97%, transparent 99%)',
          maskImage: 'radial-gradient(circle closest-side, transparent 33%, #000 36%, #000 97%, transparent 99%)',
        }}
      />
      <div style={{ ...texOverlay('dust', 0.5, D * 0.8), borderRadius: '50%' }} />

      {/* centre label (turns when spinning) */}
      <div
        style={{
          position: 'absolute',
          left: D * 0.335,
          top: D * 0.335,
          width: D * 0.33,
          height: D * 0.33,
          animation: spin ? 'kbSpin 1.8s linear infinite' : undefined,
        }}
        className={spin ? 'kb-anim' : undefined}
      >
        <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: 'block' }}>
          <defs>
            <radialGradient id={`lb${id}`} cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#fff" stopOpacity=".18" />
              <stop offset=".6" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".25" />
            </radialGradient>
            <path id={`arc${id}`} d="M 17 50 A 33 33 0 0 1 83 50" />
          </defs>
          <circle cx="50" cy="50" r="50" fill={labelColor} />
          <circle cx="50" cy="50" r="46.5" fill="none" stroke="rgba(255,240,220,.55)" strokeWidth=".8" />
          <circle cx="50" cy="50" r="44.5" fill="none" stroke="rgba(255,240,220,.3)" strokeWidth=".4" />
          <text fill="rgba(255,244,228,.88)" style={{ fontFamily: 'var(--font-ui)', fontSize: 6.4, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
            <textPath href={`#arc${id}`} startOffset="50%" textAnchor="middle">
              {labelSub}
            </textPath>
          </text>
          <text
            x="50"
            y="67"
            textAnchor="middle"
            fill="#fbf1df"
            style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 600, fontSize: label.length > 12 ? 9.5 : 12.5 }}
          >
            {label}
          </text>
          <line x1="30" y1="73" x2="70" y2="73" stroke="rgba(255,240,220,.35)" strokeWidth=".5" />
          <text x="50" y="81" textAnchor="middle" fill="rgba(255,240,220,.6)" style={{ fontFamily: 'var(--font-ui)', fontSize: 4.6, letterSpacing: '0.2em' }}>
            STEREO
          </text>
          <circle cx="50" cy="50" r="50" fill={`url(#lb${id})`} />
        </svg>
      </div>
      {/* label paper is matte; one soft sheen stays put while it turns */}
      <div
        style={{
          position: 'absolute',
          left: D * 0.335,
          top: D * 0.335,
          width: D * 0.33,
          height: D * 0.33,
          borderRadius: '50%',
          background: 'linear-gradient(130deg, rgba(255,255,255,.12), transparent 45%)',
        }}
      />
      {spin && <KbKeyframes />}
    </div>
  );
}
