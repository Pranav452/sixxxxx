'use client';

import type { CSSProperties, ReactNode } from 'react';

import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface CrtTvProps extends ObjectPlacement {
  /** what's on the screen */
  photo: ObjectPhotoInput;
  /** cabinet width in design px (default 190; height ≈ 0.74 × width) */
  width?: number;
  /** cabinet finish: 'silver' = 80s silver-face set (the pin's), 'walnut' / 'charcoal' / 'ivory' = 70s portables */
  finish?: 'silver' | 'walnut' | 'charcoal' | 'ivory';
  grade?: ObjectGrade;
  /** rabbit-ear antenna on top (adds height above the box, drawn outside it) */
  antenna?: boolean;
  /** tiny on-screen caption, e.g. 'CH 12' (top-left of the screen, VHS-style) */
  osd?: string;
  /** anything extra drawn on the screen (over the photo, under the glass) */
  children?: ReactNode;
}

const CHROME_TRIM = 'linear-gradient(155deg, #f4f3ef 0%, #c9c8c3 18%, #8d8c88 42%, #dcdbd6 58%, #a2a19c 78%, #e6e5e0 100%)';
const BRUSHED_TRIM = 'linear-gradient(180deg, #d9d6d0 0%, #bebbb5 40%, #a7a49e 75%, #95928c 100%)';

const FINISH = {
  silver: { body: ['#615b55', '#45403b', '#2d2926'], wood: 0, edge: 'rgba(255,255,255,.2)', panel: '#25221f', trim: BRUSHED_TRIM, plate: true, crt: [0.075, 0.095] },
  walnut: { body: ['#5a4334', '#3d2c21', '#2a1d15'], wood: 0.55, edge: 'rgba(255,226,196,.22)', panel: '#2b2521', trim: CHROME_TRIM, plate: false, crt: [0.13, 0.16] },
  charcoal: { body: ['#4a4744', '#2f2d2b', '#1f1d1c'], wood: 0, edge: 'rgba(255,255,255,.16)', panel: '#232120', trim: CHROME_TRIM, plate: false, crt: [0.13, 0.16] },
  ivory: { body: ['#efe6d4', '#ddd0b8', '#c4b69c'], wood: 0, edge: 'rgba(255,255,255,.7)', panel: '#d6cab2', trim: CHROME_TRIM, plate: false, crt: [0.13, 0.16] },
} as const;

/** A small 70s portable television with your photo glowing on its curved screen. */
export function CrtTv({ photo, width: widthIn, finish = 'silver', grade = 'vintage', antenna = false, osd, children, ...place }: CrtTvProps) {
  const width = widthIn ?? place.w ?? 190;
  const W = width;
  const H = Math.round(W * 0.74);
  const f = FINISH[finish];
  const u = W / 200; // design unit: the TV is drawn on a 200-wide grid
  const cabR = 9 * u;

  // screen block (silver trim → gasket → glass)
  const trim = { x: 9 * u, y: 10 * u, w: 132 * u, h: 112 * u };
  const trimT = 5.2 * u;
  const gasket = 2.2 * u;
  const glass = {
    x: trim.x + trimT + gasket,
    y: trim.y + trimT + gasket,
    w: trim.w - 2 * (trimT + gasket),
    h: trim.h - 2 * (trimT + gasket),
  };
  const crt: CSSProperties['borderRadius'] = `${glass.w * f.crt[0]}px / ${glass.h * f.crt[1]}px`;

  // control panel
  const panel = { x: 149 * u, y: 10 * u, w: 43 * u, h: 112 * u };

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {antenna && (
        <svg width={W} height={W * 0.5} viewBox="0 0 200 100" style={{ position: 'absolute', left: 0, top: -W * 0.5 + 2 * u, overflow: 'visible' }}>
          <defs>
            <linearGradient id="tvAnt" x1="0" x2="1">
              <stop offset="0" stopColor="#8d8d8a" />
              <stop offset=".45" stopColor="#f2f2ee" />
              <stop offset="1" stopColor="#6e6e6b" />
            </linearGradient>
          </defs>
          <path d="M86 100 L44 8" stroke="rgba(30,20,12,.18)" strokeWidth="2.4" transform="translate(3 4)" />
          <path d="M106 100 L150 14" stroke="rgba(30,20,12,.18)" strokeWidth="2.4" transform="translate(3 4)" />
          <path d="M86 100 L44 8" stroke="url(#tvAnt)" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M106 100 L150 14" stroke="url(#tvAnt)" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="44" cy="8" r="1.8" fill="#d9d9d4" />
          <circle cx="150" cy="14" r="1.8" fill="#d9d9d4" />
          <rect x="84" y="94" width="24" height="9" rx="3" fill="#2b2622" />
        </svg>
      )}

      {/* feet */}
      <div style={{ position: 'absolute', left: 22 * u, bottom: -3.2 * u, width: 22 * u, height: 6 * u, borderRadius: `0 0 ${2 * u}px ${2 * u}px`, background: '#1a1512', boxShadow: '0 2px 3px rgba(0,0,0,.35)' }} />
      <div style={{ position: 'absolute', right: 22 * u, bottom: -3.2 * u, width: 22 * u, height: 6 * u, borderRadius: `0 0 ${2 * u}px ${2 * u}px`, background: '#1a1512', boxShadow: '0 2px 3px rgba(0,0,0,.35)' }} />

      {/* cabinet */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: cabR,
          background: `linear-gradient(180deg, ${f.body[0]} 0%, ${f.body[1]} 48%, ${f.body[2]} 100%)`,
          boxShadow: `${OBJ_SHADOW.thick}, inset 0 ${1.2 * u}px ${0.6 * u}px ${f.edge}, inset 0 -${2 * u}px ${3 * u}px rgba(0,0,0,.35), inset ${1.2 * u}px 0 ${1.5 * u}px rgba(255,255,255,.06), inset -${1.2 * u}px 0 ${2 * u}px rgba(0,0,0,.25)`,
          overflow: 'hidden',
        }}
      >
        {f.wood > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'url(/props/tex/wood.png)',
              backgroundSize: `${W * 1.6}px auto`,
              opacity: f.wood,
            }}
          />
        )}
        <div style={texOverlay('mottle', finish === 'ivory' ? 0.05 : 0.07, 220)} />
        <div style={texOverlay('grain', 0.06, 90)} />
        {/* soft top-left sheen across the cabinet */}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 80% 60% at 22% 0%, rgba(255,240,220,.16), transparent 70%)' }} />
        {/* plinth line near the bottom */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 8 * u, background: 'linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,.5))', borderTop: `${0.6 * u}px solid rgba(255,255,255,.08)` }} />
      </div>

      {/* silver trim around the screen */}
      <div
        style={{
          position: 'absolute',
          left: trim.x,
          top: trim.y,
          width: trim.w,
          height: trim.h,
          borderRadius: f.plate ? `${trim.w * 0.05}px` : `${trim.w * 0.12}px / ${trim.h * 0.14}px`,
          background: f.trim,
          boxShadow: `0 ${0.6 * u}px ${0.8 * u}px rgba(0,0,0,.45), inset 0 ${0.6 * u}px 0 rgba(255,255,255,.7), inset 0 -${0.6 * u}px 0 rgba(0,0,0,.25)`,
        }}
      >
        <div style={texOverlay('brushed', f.plate ? 0.3 : 0.18, 120)} />
      </div>
      {/* rubber gasket */}
      <div
        style={{
          position: 'absolute',
          left: trim.x + trimT,
          top: trim.y + trimT,
          width: trim.w - trimT * 2,
          height: trim.h - trimT * 2,
          borderRadius: `${(trim.w - trimT * 2) * f.crt[0]}px / ${(trim.h - trimT * 2) * f.crt[1]}px`,
          background: '#0c0b0a',
          boxShadow: `inset 0 ${0.8 * u}px ${1.2 * u}px rgba(0,0,0,.9)`,
        }}
      />

      {/* the tube */}
      <div style={{ position: 'absolute', left: glass.x, top: glass.y, width: glass.w, height: glass.h, borderRadius: crt, overflow: 'hidden', background: '#111' }}>
        <ObjPhoto photo={photo} w={glass.w} h={glass.h} grade={grade} grain={0.14} style={{ position: 'absolute', inset: 0 }}>
          {/* phosphor glow + slight bloom */}
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,226,180,.06)' }} />
          {children}
          {osd && (
            <div
              style={{
                position: 'absolute',
                left: glass.w * 0.09,
                top: glass.h * 0.08,
                fontFamily: 'var(--font-type)',
                fontSize: Math.max(5, glass.h * 0.085),
                color: 'rgba(170,255,170,.85)',
                textShadow: '0 0 2px rgba(120,255,120,.6)',
                letterSpacing: '0.06em',
              }}
            >
              {osd}
            </div>
          )}
        </ObjPhoto>
        {/* scanlines */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `repeating-linear-gradient(180deg, rgba(0,0,0,.16) 0px, rgba(0,0,0,.16) ${0.7 * u}px, transparent ${0.7 * u}px, transparent ${2 * u}px)`,
            opacity: 0.3,
          }}
        />
        {/* tube curvature: dark falloff to the edges */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: crt,
            boxShadow: `inset 0 0 ${glass.w * 0.09}px rgba(0,0,0,.62), inset 0 0 ${glass.w * 0.02}px rgba(0,0,0,.75)`,
            background: 'radial-gradient(ellipse 75% 70% at 50% 48%, transparent 60%, rgba(0,0,0,.28) 100%)',
          }}
        />
        {/* glass: broad top-left reflection, a window glint, a bright rim */}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 55% at 22% 12%, rgba(255,255,255,.26), rgba(255,255,255,.06) 45%, transparent 62%)' }} />
        <div
          style={{
            position: 'absolute',
            left: glass.w * 0.62,
            top: glass.h * 0.08,
            width: glass.w * 0.22,
            height: glass.h * 0.3,
            borderRadius: glass.w * 0.04,
            background: 'linear-gradient(160deg, rgba(255,255,255,.14), rgba(255,255,255,.02))',
            transform: 'skewX(-8deg)',
          }}
        />
        <div style={{ position: 'absolute', inset: 0, borderRadius: crt, boxShadow: `inset 0 ${0.8 * u}px ${0.6 * u}px rgba(255,255,255,.22)` }} />
        <div style={texOverlay('dust', 0.35, 160)} />
      </div>

      {/* control panel */}
      <div
        style={{
          position: 'absolute',
          left: panel.x,
          top: panel.y,
          width: panel.w,
          height: panel.h,
          borderRadius: 4 * u,
          background: `linear-gradient(180deg, ${f.panel}, #141110)`,
          boxShadow: `inset 0 ${0.8 * u}px ${1.5 * u}px rgba(0,0,0,.7), 0 ${0.5 * u}px 0 rgba(255,255,255,.08)`,
          overflow: 'hidden',
        }}
      >
        {/* speaker grille */}
        <div
          style={{
            position: 'absolute',
            left: 5 * u,
            right: 5 * u,
            top: 6 * u,
            height: (f.plate ? 40 : 34) * u,
            borderRadius: 2 * u,
            backgroundImage: f.plate
              ? `repeating-linear-gradient(90deg, #3a3532 0px, #3a3532 ${1.1 * u}px, #0e0c0b ${1.1 * u}px, #0e0c0b ${2.4 * u}px)`
              : `repeating-linear-gradient(180deg, #3a3532 0px, #3a3532 ${1.1 * u}px, #0e0c0b ${1.1 * u}px, #0e0c0b ${2.4 * u}px)`,
            boxShadow: `inset 0 ${0.6 * u}px ${1 * u}px rgba(0,0,0,.8)`,
          }}
        />
        {f.plate ? (
          <>
            {/* silver control plate with two big black dials, like the pin's set */}
            <div
              style={{
                position: 'absolute',
                left: 3 * u,
                right: 3 * u,
                top: 50 * u,
                bottom: 4 * u,
                borderRadius: 2.5 * u,
                background: 'linear-gradient(180deg, #e2dfd9, #c4c1bb 55%, #a9a6a0)',
                boxShadow: `inset 0 ${0.5 * u}px 0 rgba(255,255,255,.7), 0 ${0.6 * u}px ${1 * u}px rgba(0,0,0,.5)`,
                overflow: 'hidden',
              }}
            >
              <div style={texOverlay('brushed', 0.3, 90)} />
            </div>
            <Knob u={u} cx={panel.w / 2} cy={66 * u} r={12 * u} ridges kind="black" />
            <Knob u={u} cx={panel.w / 2} cy={93 * u} r={12 * u} kind="black" />
            <div style={{ position: 'absolute', left: 6 * u, top: 103 * u, width: 2.4 * u, height: 2.4 * u, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #ff9a7a, #b02a1a)', boxShadow: '0 0 2px rgba(255,80,40,.6)' }} />
          </>
        ) : (
          <>
            <Knob u={u} cx={panel.w / 2} cy={56 * u} r={12.5 * u} ridges />
            <Knob u={u} cx={panel.w / 2} cy={88 * u} r={9.5 * u} />
            {/* tiny labels + power button */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 70.5 * u, textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 3.6 * u, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(230,220,205,.55)' }}>
              VHF
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 99.5 * u, textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 3.6 * u, fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(230,220,205,.55)' }}>
              VOL
            </div>
            <div
              style={{
                position: 'absolute',
                left: panel.w / 2 - 3 * u,
                top: 104.5 * u,
                width: 6 * u,
                height: 3 * u,
                borderRadius: 1 * u,
                background: 'linear-gradient(#c9a35d, #7d5f2a)',
                boxShadow: `0 ${0.4 * u}px ${0.6 * u}px rgba(0,0,0,.6)`,
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

function Knob({ u, cx, cy, r, ridges = false, kind = 'chrome' }: { u: number; cx: number; cy: number; r: number; ridges?: boolean; kind?: 'chrome' | 'black' }) {
  if (kind === 'black')
    return (
      <div style={{ position: 'absolute', left: cx - r, top: cy - r, width: r * 2, height: r * 2 }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', transform: `translate(${0.5 * u}px, ${1.2 * u}px)`, background: 'rgba(0,0,0,.45)', boxShadow: `0 0 ${1.6 * u}px ${0.5 * u}px rgba(0,0,0,.35)` }} />
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 200deg, #f1f0ec, #9a9994, #5f5e5a, #c9c8c3, #f1f0ec, #8e8d88, #f1f0ec)' }} />
        <div
          style={{
            position: 'absolute',
            inset: r * 0.1,
            borderRadius: '50%',
            background: ridges ? 'repeating-conic-gradient(from 0deg, #1d1b1a 0deg 6deg, #2e2b29 6deg 12deg)' : 'radial-gradient(circle at 40% 35%, #3b3735, #121110 75%)',
            boxShadow: `inset 0 ${0.5 * u}px ${0.8 * u}px rgba(255,255,255,.16), inset 0 -${0.6 * u}px ${1 * u}px rgba(0,0,0,.6)`,
          }}
        />
        <div style={{ position: 'absolute', inset: r * 0.34, borderRadius: '50%', background: 'radial-gradient(circle at 38% 32%, #4a4542, #151312 70%)', boxShadow: `0 ${0.4 * u}px ${0.8 * u}px rgba(0,0,0,.7), inset 0 ${0.3 * u}px ${0.3 * u}px rgba(255,255,255,.2)` }} />
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 30% 24%, rgba(255,255,255,.28), transparent 40%)' }} />
        <div style={{ position: 'absolute', left: r - 0.6 * u, top: r * 0.16, width: 1.2 * u, height: r * 0.36, borderRadius: u, background: 'rgba(235,228,214,.9)', transform: `rotate(${ridges ? 32 : -40}deg)`, transformOrigin: `50% ${r * 0.84}px` }} />
      </div>
    );
  return (
    <div style={{ position: 'absolute', left: cx - r, top: cy - r, width: r * 2, height: r * 2 }}>
      {/* shadow on the panel */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', transform: `translate(${0.6 * u}px, ${1.4 * u}px)`, background: 'rgba(0,0,0,.55)', boxShadow: `0 0 ${2 * u}px ${0.6 * u}px rgba(0,0,0,.45)` }} />
      {/* chrome skirt */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: ridges
            ? 'repeating-conic-gradient(from 8deg, #f0efea 0deg 5deg, #8e8d88 5deg 10deg)'
            : 'conic-gradient(from 200deg, #f3f2ee, #a3a29d, #6e6d69, #c9c8c3, #f3f2ee, #9a9994, #f3f2ee)',
          boxShadow: `inset 0 0 0 ${0.5 * u}px rgba(0,0,0,.35)`,
        }}
      />
      {/* lit from upper-left */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 32% 28%, rgba(255,255,255,.55), transparent 45%), radial-gradient(circle at 70% 78%, rgba(0,0,0,.35), transparent 55%)' }} />
      {/* cap */}
      <div
        style={{
          position: 'absolute',
          inset: r * 0.28,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 38% 32%, #5a5450, #1d1a18 70%)',
          boxShadow: `0 ${0.5 * u}px ${0.8 * u}px rgba(0,0,0,.6), inset 0 ${0.4 * u}px ${0.4 * u}px rgba(255,255,255,.18)`,
        }}
      />
      {/* pointer */}
      <div style={{ position: 'absolute', left: r - 0.5 * u, top: r * 0.3, width: 1 * u, height: r * 0.45, borderRadius: u, background: 'rgba(240,232,218,.85)', transform: `rotate(${ridges ? 38 : -24}deg)`, transformOrigin: `50% ${r * 0.7}px` }} />
    </div>
  );
}
