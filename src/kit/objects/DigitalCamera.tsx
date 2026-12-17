'use client';

import type { CSSProperties } from 'react';

import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface DigitalCameraProps extends ObjectPlacement {
  /** the shot on the LCD */
  photo: ObjectPhotoInput;
  /** body width in design px (default 250 landscape / 220 portrait) */
  width?: number;
  color?: 'silver' | 'pink' | 'black' | 'white';
  /** 'landscape' = screen left, buttons right; 'portrait' = screen on top, buttons below (pin spread 5) */
  orientation?: 'landscape' | 'portrait';
  /** orange date stamp burned into the photo, e.g. "12 12 '26" (false to hide) */
  stamp?: string | false;
  /** battery + shot counter on the LCD */
  ui?: boolean;
  /** printed brand (small, by the screen) */
  brand?: string;
  grade?: ObjectGrade;
}

const BODY = {
  silver: { a: '#f4f4f2', b: '#d2d2ce', c: '#b3b3ae', d: '#e2e2de', edge: 'rgba(90,90,86,.55)', print: '#55534f', btn: '#dcdcd8' },
  pink: { a: '#f9dce3', b: '#efc0cc', c: '#dba1b1', d: '#f3d0d9', edge: 'rgba(150,90,105,.5)', print: '#8a5463', btn: '#f1cdd6' },
  black: { a: '#4a4a4d', b: '#2c2c2f', c: '#1b1b1d', d: '#38383b', edge: 'rgba(0,0,0,.7)', print: '#a9a9ad', btn: '#3a3a3d' },
  white: { a: '#ffffff', b: '#f0efec', c: '#dddbd6', d: '#f6f5f2', edge: 'rgba(120,118,110,.45)', print: '#7c7a74', btn: '#f2f1ee' },
} as const;

/** A 2000s silver compact digicam seen from the back — your photo on its LCD, orange date stamp and all. */
export function DigitalCamera({
  photo,
  width,
  color = 'silver',
  orientation = 'landscape',
  stamp = "12 12 '26",
  ui = true,
  brand = 'Mimus',
  grade = 'none',
  ...place
}: DigitalCameraProps) {
  const portrait = orientation === 'portrait';
  const W = width ?? place.w ?? (portrait ? 220 : 250);
  const H = Math.round(portrait ? W * 1.52 : W * 0.6);
  const b = BODY[color];
  const u = Math.min(W, H) / 100;
  const R = u * 9;

  // LCD
  const lcd = portrait
    ? { x: W * 0.07, y: W * 0.07, w: W * 0.86, h: W * 1.0 }
    : { x: H * 0.085, y: H * 0.11, w: W * 0.62, h: H * 0.78 };
  const scr = { x: lcd.x + u * 2.6, y: lcd.y + u * 2.6, w: lcd.w - u * 5.2, h: lcd.h - u * 5.2 };
  // controls: landscape = a column right of the LCD; portrait = a band under it (absolute body coords)
  const ctl: CSSProperties = portrait
    ? { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }
    : { position: 'absolute', left: lcd.x + lcd.w + u * 4, right: 0, top: 0, bottom: 0 };
  const padR = portrait ? W * 0.145 : u * 20;
  const pp = {
    rocker: portrait ? { left: W * 0.55, top: W * 1.2, width: W * 0.34 } : { left: u * 2, top: H * 0.1, width: W - (lcd.x + lcd.w + u * 4) - u * 8 },
    leds: portrait ? { left: W * 0.56, top: W * 1.29 } : { left: u * 3, top: H * 0.27 },
    pad: portrait ? { left: W * 0.3 - padR, top: W * 1.315 - padR } : { left: (W - (lcd.x + lcd.w + u * 4)) / 2 - padR, top: H * 0.36 },
    btns: portrait ? { left: W * 0.56, top: W * 1.34 } : { left: (W - (lcd.x + lcd.w + u * 4)) / 2, top: H * 0.82 },
    spk: portrait ? { right: W * 0.09, top: W * 1.355 } : { right: u * 4, top: H * 0.25 },
    brand: portrait ? { left: W * 0.93, top: W * 1.105 } : { left: lcd.x + lcd.w + u * 1.2, top: lcd.y + u * 1.4 },
  };

  const metalBtn = (size: number, extra: CSSProperties = {}, label?: string) => (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: `radial-gradient(circle at 38% 32%, #fff, ${b.btn} 45%, ${b.c} 100%)`,
        boxShadow: `0 ${u * 0.4}px ${u * 0.8}px rgba(0,0,0,.35), inset 0 0 0 ${u * 0.25}px rgba(0,0,0,.12)`,
        display: 'grid',
        placeItems: 'center',
        fontFamily: 'var(--font-ui)',
        fontWeight: 700,
        fontSize: size * 0.24,
        color: b.print,
        ...extra,
      }}
    >
      {label}
    </div>
  );

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {/* strap lug */}
      <div
        style={{
          position: 'absolute',
          [portrait ? 'left' : 'right']: portrait ? W * 0.12 : -u * 2.2,
          [portrait ? 'bottom' : 'top']: portrait ? -u * 2.2 : H * 0.14,
          width: portrait ? u * 8 : u * 3.4,
          height: portrait ? u * 3.4 : u * 8,
          borderRadius: u * 1.2,
          background: `linear-gradient(${portrait ? 180 : 90}deg, ${b.c}, ${b.a})`,
          boxShadow: '0 1px 2px rgba(0,0,0,.3)',
        }}
      />
      {/* body */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: R,
          background: `linear-gradient(180deg, ${b.a} 0%, ${b.b} 30%, ${b.c} 62%, ${b.d} 100%)`,
          boxShadow: `${OBJ_SHADOW.thick}, inset 0 ${u * 0.6}px ${u * 0.4}px rgba(255,255,255,.7), inset 0 -${u * 0.8}px ${u * 1.2}px rgba(0,0,0,.18), inset 0 0 0 ${u * 0.3}px ${b.edge}`,
          overflow: 'hidden',
        }}
      >
        <div style={texOverlay('brushed', color === 'black' ? 0.05 : 0.08, 110)} />
        <div style={texOverlay('grain', 0.05, 90)} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 50% at 25% 10%, rgba(255,255,255,.35), transparent 70%)' }} />
      </div>

      {/* LCD bezel + screen */}
      <div
        style={{
          position: 'absolute',
          left: lcd.x,
          top: lcd.y,
          width: lcd.w,
          height: lcd.h,
          borderRadius: u * 2.6,
          background: '#0b0b0c',
          boxShadow: `inset 0 ${u * 0.5}px ${u}px rgba(0,0,0,.8), 0 ${u * 0.3}px 0 rgba(255,255,255,.45), 0 -${u * 0.3}px 0 rgba(0,0,0,.15)`,
        }}
      />
      <div style={{ position: 'absolute', left: scr.x, top: scr.y, width: scr.w, height: scr.h, overflow: 'hidden', background: '#000' }}>
        <ObjPhoto photo={photo} w={scr.w} h={scr.h} grade={grade} grain={0.04} style={{ position: 'absolute', inset: 0 }} />
        {ui && (
          <>
            <svg width={u * 9} height={u * 4.4} viewBox="0 0 22 11" style={{ position: 'absolute', right: u * 3, top: u * 2.5 }}>
              <rect x="1" y="1.5" width="17" height="8" rx="1.4" fill="rgba(0,0,0,.25)" stroke="#fff" strokeWidth="1.2" />
              <rect x="3" y="3.5" width="4" height="4" fill="#fff" />
              <rect x="8" y="3.5" width="4" height="4" fill="#fff" />
              <rect x="13" y="3.5" width="3.2" height="4" fill="#fff" />
              <rect x="18.6" y="4" width="2" height="3" fill="#fff" />
            </svg>
            <div style={{ position: 'absolute', left: u * 3, top: u * 2.2, fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: u * 4.2, color: '#fff', textShadow: '0 0 2px rgba(0,0,0,.6)' }}>
              183
            </div>
          </>
        )}
        {stamp && (
          <div
            style={{
              position: 'absolute',
              right: u * 3.4,
              bottom: u * 2.6,
              fontFamily: 'var(--font-type)',
              fontSize: u * 5,
              letterSpacing: '0.08em',
              color: '#ff9a3a',
              textShadow: '0 0 3px rgba(255,120,30,.75), 0 0 1px rgba(255,200,120,.9)',
            }}
          >
            {stamp}
          </div>
        )}
        {/* LCD glass */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,.2), rgba(255,255,255,.04) 30%, transparent 48%)' }} />
        <div style={{ position: 'absolute', inset: 0, boxShadow: `inset 0 0 ${u * 2}px rgba(0,0,0,.45)` }} />
      </div>

      {/* brand, printed along the screen */}
      <div
        style={{
          position: 'absolute',
          left: pp.brand.left,
          top: pp.brand.top,
          transform: portrait ? 'translateX(-100%)' : 'rotate(90deg)',
          transformOrigin: '0 0',
          marginLeft: portrait ? 0 : u * 5,
          fontFamily: 'var(--font-bodoni)',
          fontWeight: 700,
          fontStyle: 'italic',
          fontSize: portrait ? W * 0.065 : u * 5,
          color: b.print,
          letterSpacing: '0.02em',
          opacity: 0.85,
          whiteSpace: 'nowrap',
        }}
      >
        {brand}
      </div>

      {/* controls */}
      <div style={ctl}>
        {/* zoom rocker */}
        <div
          style={{
            position: 'absolute',
            ...pp.rocker,
            height: u * 7,
            borderRadius: u * 3.5,
            background: `linear-gradient(180deg, ${b.a}, ${b.c})`,
            boxShadow: `0 ${u * 0.4}px ${u * 0.8}px rgba(0,0,0,.3), inset 0 0 0 ${u * 0.25}px rgba(0,0,0,.15)`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: `0 ${u * 2.2}px`,
            fontFamily: 'var(--font-ui)',
            fontWeight: 800,
            fontSize: u * 3.4,
            color: b.print,
          }}
        >
          <span>W</span>
          <span>T</span>
        </div>
        {/* LEDs */}
        <div style={{ position: 'absolute', ...pp.leds, display: 'flex', gap: u * 1.6 }}>
          <div style={{ width: u * 1.8, height: u * 1.8, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #b8ffb0, #2fa84a)', boxShadow: '0 0 2px rgba(80,255,120,.7)' }} />
          <div style={{ width: u * 1.8, height: u * 1.8, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #ffd8a8, #c2742a)' }} />
        </div>
        {/* D-pad */}
        <div
          style={{
            position: 'absolute',
            ...pp.pad,
            width: padR * 2,
            height: padR * 2,
            borderRadius: '50%',
            background: 'repeating-conic-gradient(from 0deg, rgba(255,255,255,.0) 0deg 2deg, rgba(0,0,0,.05) 2deg 4deg), conic-gradient(from 210deg, #fbfbf9, #a9a9a4, #6f6f6a, #cfcfca, #fbfbf9, #9b9b96, #fbfbf9)',
            boxShadow: `0 ${u * 0.8}px ${u * 1.6}px rgba(0,0,0,.4), inset 0 0 0 ${u * 0.4}px rgba(0,0,0,.2)`,
          }}
        >
          <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 34% 28%, rgba(255,255,255,.6), transparent 42%)' }} />
          {['▲', '▶', '▼', '◀'].map((g, k) => (
            <div
              key={g}
              style={{
                position: 'absolute',
                left: padR - u * 2,
                top: padR - u * 2,
                width: u * 4,
                height: u * 4,
                display: 'grid',
                placeItems: 'center',
                fontSize: u * 2.4,
                color: b.print,
                transform: `rotate(${k * 90}deg) translateY(-${padR * 0.72}px) rotate(-${k * 90}deg)`,
              }}
            >
              {g}
            </div>
          ))}
          <div style={{ position: 'absolute', left: padR * 0.52, top: padR * 0.52 }}>
            {metalBtn(padR * 0.96, {}, 'FUNC')}
          </div>
        </div>
        {/* small buttons */}
        <div
          style={{
            position: 'absolute',
            ...pp.btns,
            transform: portrait ? undefined : 'translateX(-50%)',
            display: 'flex',
            gap: u * 3,
          }}
        >
          {metalBtn(u * 7.5, {}, 'MENU')}
          {metalBtn(u * 7.5, {}, 'DISP')}
        </div>
        {/* speaker */}
        <div
          style={{
            position: 'absolute',
            ...pp.spk,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: u * 1.1,
          }}
        >
          {Array.from({ length: 6 }, (_, k) => (
            <div key={k} style={{ width: u * 1.4, height: u * 1.4, borderRadius: '50%', background: '#1c1c1c', boxShadow: '0 0.4px 0 rgba(255,255,255,.6)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
