'use client';

import { useEffect, useState } from 'react';

import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { r2, rngFrom } from './shared/rng';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface MusicPlayerProps extends ObjectPlacement {
  title?: string;
  artist?: string;
  /** album art (card variant) */
  cover?: ObjectPhotoInput;
  /**
   * 'card' = a printed "now playing" card with album art and a sound-wave code (pin spread 1);
   * 'overlay' = white player controls to lay over a full-bleed photo (pin spread 6).
   */
  variant?: 'card' | 'overlay';
  /** 0–1 playback position */
  progress?: number;
  /** total length in seconds (default 236 → 3:56) */
  duration?: number;
  /** card colour (card variant) */
  tint?: string;
  /** width in design px (card default 132, overlay default 300) */
  width?: number;
  liked?: boolean;
  grade?: ObjectGrade;
  /** advance the progress bar in real time (pass the page's `active`) */
  live?: boolean;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** "Now playing" — a printed song card, or translucent player controls over a photo. */
export function MusicPlayer({
  title = 'our song',
  artist = 'Mimus & Pranav',
  cover,
  variant = 'card',
  progress = 0.42,
  duration = 236,
  tint = '#8a7a86',
  width,
  liked = true,
  grade = 'vintage',
  live = false,
  ...place
}: MusicPlayerProps) {
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTicks((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, [live]);
  const p = (progress + ticks / duration) % 1;

  if (variant === 'overlay') return <Overlay {...{ title, artist, p, duration, liked, width: width ?? place.w ?? 300, place }} />;

  const W = width ?? place.w ?? 132;
  const H = Math.round(W * 1.47);
  const art = W * 0.84;
  const rnd = rngFrom(title + artist);
  const bars = Array.from({ length: 23 }, (_, i) => {
    const edge = Math.min(i, 22 - i) / 11;
    return 0.25 + Math.min(1, edge * 1.4) * (0.25 + rnd() * 0.75);
  });

  return (
    <div style={placeStyle(place, W, H, { borderRadius: W * 0.035, boxShadow: OBJ_SHADOW.thin })} aria-hidden>
      <div style={{ position: 'absolute', inset: 0, borderRadius: W * 0.035, background: tint, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(170deg, rgba(255,255,255,.14), transparent 45%, rgba(0,0,0,.12))' }} />
        <div style={texOverlay('fibre', 0.12, 160)} />
        <div style={texOverlay('grain', 0.08, 90)} />
        {/* album art */}
        <div style={{ position: 'absolute', left: (W - art) / 2, top: (W - art) / 2, width: art, height: art, background: '#f4f1ea', boxShadow: '0 0.6px 1.2px rgba(0,0,0,.3)' }}>
          {cover ? (
            <ObjPhoto photo={cover} w={art * 0.9} h={art * 0.78} grade={grade} grain={0.1} style={{ position: 'absolute', left: art * 0.05, top: art * 0.05 }} />
          ) : (
            <div style={{ position: 'absolute', left: art * 0.05, top: art * 0.05, width: art * 0.9, height: art * 0.78, background: 'linear-gradient(150deg, #c9b9a8, #8b7b78)' }} />
          )}
          <div
            style={{
              position: 'absolute',
              left: art * 0.07,
              right: art * 0.07,
              bottom: art * 0.03,
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: 'var(--font-hand)',
              fontSize: art * 0.068,
              color: '#3a3550',
            }}
          >
            <span>{artist.split(' ')[0].toLowerCase()}</span>
            <span>2026</span>
          </div>
        </div>
        {/* title / artist */}
        <div
          style={{
            position: 'absolute',
            left: W * 0.08,
            right: W * 0.08,
            top: W * 0.97,
            fontFamily: 'var(--font-ui)',
            fontWeight: 700,
            fontSize: W * 0.088,
            lineHeight: 1.15,
            color: '#fff',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </div>
        <div
          style={{
            position: 'absolute',
            left: W * 0.08,
            right: W * 0.08,
            top: W * 1.085,
            fontFamily: 'var(--font-ui)',
            fontWeight: 500,
            fontSize: W * 0.062,
            color: 'rgba(255,255,255,.72)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {artist}
        </div>
        {/* code: play mark + waveform bars */}
        <svg width={W * 0.84} height={W * 0.16} viewBox="0 0 84 16" style={{ position: 'absolute', left: W * 0.08, top: W * 1.24 }}>
          <circle cx="7" cy="8" r="6.4" fill="rgba(255,255,255,.88)" />
          <path d="M5.3 5.2 L10.4 8 L5.3 10.8 Z" fill={tint} />
          {bars.map((b, i) => {
            const h = r2(b * 13);
            return <rect key={i} x={r2(17.5 + i * 2.85)} y={r2(8 - h / 2)} width="1.6" height={h} rx=".8" fill="rgba(255,255,255,.88)" />;
          })}
        </svg>
        <div style={{ position: 'absolute', left: W * 0.08, right: W * 0.08, bottom: W * 0.055, height: Math.max(1.2, W * 0.012), background: 'rgba(255,255,255,.25)', borderRadius: 2 }}>
          <div style={{ width: `${p * 100}%`, height: '100%', background: 'rgba(255,255,255,.85)', borderRadius: 2 }} />
        </div>
      </div>
    </div>
  );
}

function Overlay({
  title,
  artist,
  p,
  duration,
  liked,
  width: W,
  place,
}: {
  title: string;
  artist: string;
  p: number;
  duration: number;
  liked: boolean;
  width: number;
  place: ObjectPlacement;
}) {
  const H = Math.round(W * 0.62);
  const ts = '0 1px 3px rgba(0,0,0,.35)';
  const icon = { fill: 'none', stroke: '#fff', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <div style={placeStyle(place, W, H, { color: '#fff', fontFamily: 'var(--font-ui)', textShadow: ts })} aria-hidden>
      <div style={{ position: 'absolute', left: 0, top: 0, fontWeight: 800, fontSize: W * 0.062, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{title}</div>
      <div style={{ position: 'absolute', left: 0, top: W * 0.08, fontWeight: 500, fontSize: W * 0.05, opacity: 0.9 }}>{artist}</div>
      <svg width={W * 0.06} height={W * 0.055} viewBox="0 0 24 22" style={{ position: 'absolute', right: 0, top: W * 0.13 }}>
        <path d="M12 20.5 C5 15.5 1.5 11.6 1.5 7.3 C1.5 4 4 1.5 7.1 1.5 C9.2 1.5 11 2.6 12 4.4 C13 2.6 14.8 1.5 16.9 1.5 C20 1.5 22.5 4 22.5 7.3 C22.5 11.6 19 15.5 12 20.5 Z" fill={liked ? '#fff' : 'none'} stroke="#fff" strokeWidth="1.6" />
      </svg>
      {/* progress */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: W * 0.23, height: Math.max(2, W * 0.008), borderRadius: 4, background: 'rgba(255,255,255,.4)', boxShadow: '0 1px 2px rgba(0,0,0,.2)' }}>
        <div style={{ width: `${p * 100}%`, height: '100%', borderRadius: 4, background: '#fff' }} />
        <div style={{ position: 'absolute', left: `calc(${p * 100}% - ${W * 0.022}px)`, top: -W * 0.018, width: W * 0.044, height: W * 0.044, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.3)' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, top: W * 0.26, fontSize: W * 0.038, opacity: 0.85 }}>{fmt(p * duration)}</div>
      <div style={{ position: 'absolute', right: 0, top: W * 0.26, fontSize: W * 0.038, opacity: 0.85 }}>{fmt(duration)}</div>
      {/* controls */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: W * 0.37, height: W * 0.16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <svg width={W * 0.08} height={W * 0.08} viewBox="0 0 24 24" {...icon} style={{ overflow: 'visible' }}>
          <path d="M3 7 H7 C11 7 13 17 17 17 H21 M18 14 L21 17 L18 20 M3 17 H7 C8.6 17 9.8 15.6 10.8 13.8 M13.2 10.2 C14.2 8.4 15.4 7 17 7 H21 M18 4 L21 7 L18 10" />
        </svg>
        <svg width={W * 0.08} height={W * 0.08} viewBox="0 0 24 24" style={{ overflow: 'visible' }}>
          <path d="M5 4 V20" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M20 4.5 V19.5 L8 12 Z" fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
        <div style={{ width: W * 0.16, height: W * 0.16, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', boxShadow: '0 2px 6px rgba(0,0,0,.25)' }}>
          <svg width={W * 0.06} height={W * 0.06} viewBox="0 0 24 24">
            <path d="M7 3.5 L20.5 12 L7 20.5 Z" fill="#3c3a40" stroke="#3c3a40" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </div>
        <svg width={W * 0.08} height={W * 0.08} viewBox="0 0 24 24" style={{ overflow: 'visible' }}>
          <path d="M19 4 V20" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M4 4.5 V19.5 L16 12 Z" fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
        <svg width={W * 0.08} height={W * 0.08} viewBox="0 0 24 24" {...icon} style={{ overflow: 'visible' }}>
          <path d="M4 11 V9 C4 7.3 5.3 6 7 6 H20 M17 3 L20 6 L17 9 M20 13 V15 C20 16.7 18.7 18 17 18 H4 M7 21 L4 18 L7 15" />
        </svg>
      </div>
    </div>
  );
}
