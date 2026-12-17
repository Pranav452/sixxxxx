'use client';

import type { ReactNode } from 'react';

import { Field, clamp01, smoothstep } from './relief/field';
import { makeNoise } from './relief/noise';
import { shade } from './relief/shade';
import { slice, useRelief } from './relief/useRelief';
import { placeStyle } from './shared/place';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface ClipboardProps extends ObjectPlacement {
  /** board width in design px (default 160) */
  width?: number;
  /** board height in design px (default 1.62 × width) */
  height?: number;
  board?: 'masonite' | 'kraft' | 'black' | 'cream';
  /** the sheet under the clip */
  paper?: 'white' | 'lined' | 'grid' | 'none';
  clip?: 'silver' | 'gold' | 'black';
  /**
   * Content laid on the paper (photo-booth strips, notes…). It is positioned inside the paper area
   * (top-left of the sheet = 0,0) and drawn UNDER the clip.
   */
  children?: ReactNode;
}

const BOARD = {
  masonite: { base: '#9a6c4c', edge: '#6e4a31', speck: 0.22 },
  kraft: { base: '#c2a27a', edge: '#957552', speck: 0.2 },
  black: { base: '#2a2725', edge: '#151312', speck: 0.12 },
  cream: { base: '#e9dfcb', edge: '#c9bca2', speck: 0.12 },
} as const;
const CLIP = { silver: '#dcdbd6', gold: '#ecc77f', black: '#3a3836' } as const;

/** A hardboard clipboard with a riveted lever clip holding a sheet (and whatever you clip to it). */
export function Clipboard({ width: widthIn, height, board = 'masonite', paper = 'white', clip = 'silver', children, ...place }: ClipboardProps) {
  const width = widthIn ?? place.w ?? 160;
  const W = width;
  const H = height ?? Math.round(W * 1.62);
  const b = BOARD[board];
  const r = W * 0.055;
  const clipW = W * 0.56;
  const clipH = clipW * 0.36;
  const clipX = (W - clipW) / 2;
  const clipY = W * 0.035;
  const sheet = { x: W * 0.075, y: W * 0.12, w: W * 0.85, h: H - W * 0.12 - W * 0.075 };
  const px = Math.max(160, Math.min(520, Math.round(clipW * 2.0)));
  const pad = Math.round(px * 0.08);
  const url = useRelief(`clip|${px}|${clip}`, () => buildClip(px, pad, CLIP[clip], clip === 'black' ? 0.45 : 0.28));
  const k = clipW / px;

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {/* board */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: r,
          background: `linear-gradient(170deg, ${b.base}, ${b.edge} 140%)`,
          boxShadow: `${OBJ_SHADOW.mid}, inset 0 ${W * 0.006}px ${W * 0.004}px rgba(255,255,255,.22), inset 0 -${W * 0.008}px ${W * 0.012}px rgba(0,0,0,.28), inset 0 0 0 ${W * 0.004}px rgba(0,0,0,.18)`,
          overflow: 'hidden',
        }}
      >
        <div style={texOverlay('speckle', b.speck, 110)} />
        <div style={texOverlay('mottle', 0.08, 260)} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 90% 60% at 30% 10%, rgba(255,240,220,.14), transparent 70%)' }} />
      </div>

      {/* sheet + content */}
      {paper !== 'none' && (
        <div
          style={{
            position: 'absolute',
            left: sheet.x,
            top: sheet.y,
            width: sheet.w,
            height: sheet.h,
            background: '#f7f6f2',
            boxShadow: OBJ_SHADOW.paper,
            overflow: 'hidden',
          }}
        >
          <div style={texOverlay('fibre', 0.14, 220)} />
          {paper === 'lined' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                top: sheet.h * 0.12,
                backgroundImage: `repeating-linear-gradient(180deg, transparent 0, transparent ${W * 0.075}px, rgba(70,110,170,.35) ${W * 0.075}px, rgba(70,110,170,.35) ${W * 0.075 + 0.7}px)`,
              }}
            />
          )}
          {paper === 'grid' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: `linear-gradient(rgba(80,120,170,.22) 0.6px, transparent 0.6px), linear-gradient(90deg, rgba(80,120,170,.22) 0.6px, transparent 0.6px)`,
                backgroundSize: `${W * 0.06}px ${W * 0.06}px`,
              }}
            />
          )}
          {/* the clip presses the top edge down: a faint pressure shadow */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: W * 0.12, background: 'linear-gradient(180deg, rgba(0,0,0,.06), transparent)' }} />
        </div>
      )}
      <div style={{ position: 'absolute', left: sheet.x, top: sheet.y, width: sheet.w, height: sheet.h }}>{children}</div>

      {/* clip */}
      {url ? (
        <div
          style={{
            position: 'absolute',
            left: clipX - pad * k,
            top: clipY - pad * k,
            width: (px + pad * 2) * k,
            height: (Math.round(px * 0.36) + pad * 2) * k,
            backgroundImage: `url(${url})`,
            backgroundSize: '100% 100%',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            left: clipX,
            top: clipY,
            width: clipW,
            height: clipH,
            borderRadius: clipH * 0.2,
            background: `linear-gradient(180deg, #f2f1ed, ${CLIP[clip]} 50%, #8f8e8a)`,
            boxShadow: OBJ_SHADOW.thin,
          }}
        />
      )}
    </div>
  );
}

async function buildClip(px: number, pad: number, color: string, rough: number): Promise<HTMLCanvasElement> {
  const W = px;
  const H = Math.round(px * 0.36);
  const Wc = W + pad * 2;
  const Hc = H + pad * 2;
  const o = pad;
  const nz = makeNoise(31);

  // parts in clip-local units (0..1 of W, H)
  const plate = Field.draw(Wc, Hc, (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    rr(c, o + W * 0.1, o + H * 0.04, W * 0.8, H * 0.42, H * 0.12);
    c.fill();
  });
  const jaw = Field.draw(Wc, Hc, (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(o + W * 0.02, o + H * 0.5);
    c.lineTo(o + W * 0.98, o + H * 0.5);
    c.quadraticCurveTo(o + W * 0.985, o + H * 0.86, o + W * 0.93, o + H * 0.93);
    c.quadraticCurveTo(o + W * 0.5, o + H * 1.0, o + W * 0.07, o + H * 0.93);
    c.quadraticCurveTo(o + W * 0.015, o + H * 0.86, o + W * 0.02, o + H * 0.5);
    c.fill();
  });
  const hinge = Field.draw(Wc, Hc, (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    rr(c, o + W * 0.06, o + H * 0.4, W * 0.88, H * 0.17, H * 0.08);
    c.fill();
  });
  const lever = Field.draw(Wc, Hc, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = H * 0.075;
    c.lineCap = 'round';
    c.beginPath();
    rr(c, o + W * 0.33, o + H * 0.02, W * 0.34, H * 0.4, H * 0.16);
    c.stroke();
  });
  const rivets = Field.draw(Wc, Hc, (c) => {
    c.fillStyle = '#fff';
    for (const x of [0.19, 0.81]) {
      c.beginPath();
      c.arc(o + W * x, o + H * 0.24, H * 0.075, 0, Math.PI * 2);
      c.fill();
    }
  });

  const pB = await plate.blurAsync(H * 0.03, slice);
  const jB = await jaw.blurAsync(H * 0.04, slice);
  const hB = await hinge.blurAsync(H * 0.035, slice);
  const lB = await lever.blurAsync(H * 0.022, slice);
  const rB = await rivets.blurAsync(H * 0.03, slice);
  const N = Wc * Hc;
  const Hf = new Field(Wc, Hc);
  const M = new Field(Wc, Hc);
  await slice();
  for (let i = 0; i < N; i++) {
    if ((i & 16383) === 0) await slice();
    const x = i % Wc;
    const y = (i / Wc) | 0;
    const brushed = 0.006 * nz.n2(x * 0.02, y * 1.4);
    const pl = smoothstep(0.5, 1, pB.d[i]) * 0.32;
    // jaw: raised centre rib, rolled front edge
    const ribX = Math.abs((x - o - W * 0.5) / (W * 0.18));
    const rib = ribX < 1 ? 0.05 * Math.cos((ribX * Math.PI) / 2) * jaw.d[i] : 0;
    const jw = Math.pow(smoothstep(0.5, 1, jB.d[i]), 0.6) * 0.42 + rib;
    const hg = Math.sqrt(clamp01(hB.d[i] * 1.6 - 0.6)) * 0.62;
    const lv = Math.sqrt(clamp01(lB.d[i] * 1.8 - 0.4)) * 0.85;
    const rv = Math.sqrt(clamp01(rB.d[i] * 1.6 - 0.5)) * 0.5;
    let h = Math.max(pl, jw, hg);
    h = Math.max(h, lv, pl > 0.05 ? pl + rv : 0);
    Hf.d[i] = h + brushed * (h > 0.01 ? 1 : 0);
    M.d[i] = clamp01(Math.max(plate.d[i], jaw.d[i], hinge.d[i], lever.d[i] * 1.2, rivets.d[i]));
  }
  return shade({
    height: Hf,
    heightScale: H * 0.22,
    mask: M,
    material: { color, metal: 1, rough },
    ao: { radius: H * 0.05, strength: 2 },
    shadows: [
      { dx: H * 0.03, dy: H * 0.09, blur: H * 0.08, opacity: 0.38 },
      { dx: H * 0.01, dy: H * 0.025, blur: H * 0.02, opacity: 0.45 },
    ],
  });
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

