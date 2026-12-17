'use client';

import { useEffect, useState } from 'react';

import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface PhoneFaceTimeProps extends ObjectPlacement {
  /** the person on the call, full screen */
  photo: ObjectPhotoInput;
  /** the little self-view in the corner (optional) */
  self?: ObjectPhotoInput;
  /** caller name on the call card */
  name?: string;
  /** call length in seconds shown on the card (default 2:42:13) */
  seconds?: number;
  /** tick the call timer every second (pass the page's `active`) */
  live?: boolean;
  /** status-bar clock */
  time?: string;
  /** phone width in design px (default 250; height = 2.05 × width) */
  width?: number;
  frame?: 'natural' | 'black' | 'white' | 'blue' | 'desert';
  grade?: ObjectGrade;
}

const FRAME = {
  natural: ['#7d7a74', '#e9e6df', '#b8b4ac', '#dcd8d0', '#a29e96', '#efece6', '#85827c'],
  black: ['#2a2a2c', '#6b6b6e', '#3a3a3d', '#545457', '#2f2f31', '#77777a', '#262628'],
  white: ['#b9b8b5', '#fbfaf7', '#dddcd8', '#f1f0ec', '#cfcecb', '#ffffff', '#bdbcb9'],
  blue: ['#2c3442', '#7d8aa0', '#46526a', '#66738b', '#3a4559', '#8a97ad', '#2e3646'],
  desert: ['#8f7a66', '#eadbc8', '#c2ad96', '#dccab4', '#ad9781', '#f1e4d3', '#94806c'],
} as const;

const hms = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(ss).padStart(2, '0')}`;
};

/** A modern iPhone mid-FaceTime: titanium frame, Dynamic Island, call card with a running timer, self-view. */
export function PhoneFaceTime({
  photo,
  self,
  name = 'Mimus',
  seconds = 9733,
  live = false,
  time = '11:47',
  width: widthIn,
  frame = 'natural',
  grade = 'warm',
  ...place
}: PhoneFaceTimeProps) {
  const width = widthIn ?? place.w ?? 250;
  const W = width;
  const H = Math.round(W * 2.05);
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTicks((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, [live]);
  const t = seconds + ticks;

  const R = W * 0.168;
  const band = W * 0.016;
  const bezel = W * 0.026;
  const inset = band + bezel;
  const sw = W - inset * 2;
  const sh = H - inset * 2;
  const sr = R - inset * 0.9;
  const f = FRAME[frame];
  const u = sw / 100; // screen unit
  const metal = `linear-gradient(90deg, ${f[0]}, ${f[1]} 6%, ${f[2]} 18%, ${f[3]} 50%, ${f[4]} 82%, ${f[5]} 94%, ${f[6]})`;
  const btn = (side: 'l' | 'r', top: number, len: number) => (
    <div
      style={{
        position: 'absolute',
        [side === 'l' ? 'left' : 'right']: -W * 0.009,
        top,
        width: W * 0.014,
        height: len,
        borderRadius: W * 0.006,
        background: `linear-gradient(${side === 'l' ? 90 : 270}deg, ${f[0]}, ${f[3]} 60%, ${f[1]})`,
        boxShadow: '0 1px 1.5px rgba(0,0,0,.35)',
      }}
    />
  );
  const iconBtn = (children: React.ReactNode, red = false) => (
    <div
      style={{
        width: u * 13.5,
        height: u * 13.5,
        borderRadius: '50%',
        background: red ? '#ff3b30' : 'rgba(255,255,255,.2)',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <svg width={u * 7} height={u * 7} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </div>
  );

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {btn('l', H * 0.15, H * 0.045)}
      {btn('l', H * 0.225, H * 0.07)}
      {btn('l', H * 0.31, H * 0.07)}
      {btn('r', H * 0.24, H * 0.11)}
      {/* titanium band */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: R, background: metal, boxShadow: `${OBJ_SHADOW.thick}, inset 0 0 0 ${W * 0.003}px rgba(255,255,255,.35)` }} />
      {/* front glass + black border */}
      <div style={{ position: 'absolute', inset: band, borderRadius: R - band, background: '#050505', boxShadow: `inset 0 0 0 ${W * 0.002}px rgba(255,255,255,.18)` }} />
      {/* screen */}
      <div style={{ position: 'absolute', left: inset, top: inset, width: sw, height: sh, borderRadius: sr, overflow: 'hidden', background: '#111' }}>
        <ObjPhoto photo={photo} w={sw} h={sh} grade={grade} grain={0.05} style={{ position: 'absolute', inset: 0 }} />
        {/* status bar */}
        <div style={{ position: 'absolute', left: u * 9, top: u * 4.2, fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: u * 5.4, color: '#fff', letterSpacing: '-0.01em' }}>{time}</div>
        <div style={{ position: 'absolute', left: sw / 2 - u * 17, top: u * 3, width: u * 34, height: u * 10, borderRadius: u * 5, background: '#000' }} />
        <svg width={u * 22} height={u * 5} viewBox="0 0 44 10" style={{ position: 'absolute', right: u * 7, top: u * 4.6 }}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={i * 3.4} y={7 - i * 1.9} width="2.4" height={3 + i * 1.9} rx=".6" fill="#fff" />
          ))}
          <path d="M19 4.2 Q23.5 0 28 4.2 M20.8 6 Q23.5 3.4 26.2 6" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="23.5" cy="8" r="1" fill="#fff" />
          <rect x="31" y="1.2" width="10.5" height="7.6" rx="2.2" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth=".9" />
          <rect x="32.3" y="2.5" width="6.8" height="5" rx="1.2" fill="#fff" />
          <path d="M42.6 3.8 V6.2" stroke="rgba(255,255,255,.6)" strokeWidth="1" strokeLinecap="round" />
        </svg>
        {/* FaceTime call card */}
        <div
          style={{
            position: 'absolute',
            left: u * 3.5,
            right: u * 3.5,
            top: u * 15,
            borderRadius: u * 8,
            background: 'linear-gradient(180deg, rgba(58,56,54,.62), rgba(38,36,35,.6))',
            boxShadow: `inset 0 0 0 ${Math.max(0.5, u * 0.25)}px rgba(255,255,255,.12)`,
            padding: `${u * 4.5}px ${u * 5}px ${u * 5}px`,
            color: '#fff',
            fontFamily: 'var(--font-ui)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: u * 6.2, lineHeight: 1.15 }}>{name}</div>
              <div style={{ fontWeight: 500, fontSize: u * 4.3, opacity: 0.72, marginTop: u * 0.6 }}>
                FaceTime Video · <span style={{ fontVariantNumeric: 'tabular-nums' }}>{hms(t)}</span>
              </div>
            </div>
            <svg width={u * 7.5} height={u * 7.5} viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="1.6">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 11 V17" strokeLinecap="round" />
              <circle cx="12" cy="7.5" r=".9" fill="rgba(255,255,255,.85)" stroke="none" />
            </svg>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: u * 4.5 }}>
            {iconBtn(<path d="M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z M15.5 9 Q17.5 12 15.5 15 M18 6.5 Q22 12 18 17.5" />)}
            {iconBtn(<path d="M3.5 7.5 H14.5 V16.5 H3.5 Z M14.5 10.5 L20.5 7.5 V16.5 L14.5 13.5" />)}
            {iconBtn(<path d="M12 3.5 A3 3 0 0 1 15 6.5 V11.5 A3 3 0 0 1 9 11.5 V6.5 A3 3 0 0 1 12 3.5 Z M6 11 A6 6 0 0 0 18 11 M12 17 V20.5" />)}
            {iconBtn(<path d="M8.5 8 A2.5 2.5 0 1 0 8.6 8 M4 18.5 A4.5 4.5 0 0 1 13 18.5 M15.5 6.5 H20.5 V13 H15.5 M15.5 13 L18 15.5" />)}
            {iconBtn(<path d="M4.5 14 C4.5 9.5 19.5 9.5 19.5 14 L17 15.5 L15.6 12.6 C13.4 12 10.6 12 8.4 12.6 L7 15.5 Z" fill="#fff" stroke="none" />, true)}
          </div>
        </div>
        {/* self view */}
        {self && (
          <div
            style={{
              position: 'absolute',
              right: u * 4.5,
              bottom: u * 10,
              width: u * 30,
              height: u * 42,
              borderRadius: u * 5.5,
              overflow: 'hidden',
              boxShadow: `0 ${u}px ${u * 3}px rgba(0,0,0,.35)`,
            }}
          >
            <ObjPhoto photo={self} w={u * 30} h={u * 42} grade={grade} grain={0.04} pick="him" />
          </div>
        )}
        <div style={{ position: 'absolute', left: sw / 2 - u * 18, bottom: u * 2.6, width: u * 36, height: u * 1.4, borderRadius: u, background: 'rgba(255,255,255,.85)' }} />
        {/* glass */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(128deg, rgba(255,255,255,.16), rgba(255,255,255,.03) 32%, transparent 50%)' }} />
      </div>
    </div>
  );
}
