'use client';

import { Field, clamp01, smoothstep } from './relief/field';
import { makeNoise } from './relief/noise';
import { shade } from './relief/shade';
import { canvasFont, slice, useRelief } from './relief/useRelief';
import { placeStyle } from './shared/place';
import { hashString } from './shared/rng';
import { heartCanvas } from './shared/shapes';
import type { ObjectPlacement } from './shared/types';

/**
 * Y2K chrome: inflated, mirror-polished foil — balloon letters ("PHOTO DUMP") and puffy charms (stars, hearts,
 * sparkles) like the ones scattered over the pin's spreads. Rendered with the relief engine (studio reflections,
 * a crimped foil seam, a soft cast shadow).
 */

const CHROME = {
  silver: '#eceae6',
  gold: '#f2c873',
  rose: '#f3c1b0',
  pink: '#f6b6cc',
  blue: '#b9cdf2',
} as const;
export type ChromeFinish = keyof typeof CHROME;

/* ───────────────────────────── balloon letters ───────────────────────────── */

export interface ChromeTextProps extends ObjectPlacement {
  text: string;
  /** letter height in design px (default 72) */
  size?: number;
  /** box width in design px (default: estimated from the text); the word is fitted and centred inside */
  width?: number;
  finish?: ChromeFinish;
  /** letters bob and tilt a little, like real balloons (0 = perfectly straight, default 1) */
  wobble?: number;
}

/** Inflated chrome foil letters, e.g. <ChromeText text="PHOTO" />. */
export function ChromeText({ text, size = 72, width, finish = 'silver', wobble = 1, ...place }: ChromeTextProps) {
  const H = size;
  const W = width ?? place.w ?? Math.round(size * (0.74 * text.length + 0.2));
  const ss = Math.max(1.4, Math.min(2.2, 900 / Math.max(W, H)));
  const pxW = Math.round(W * ss);
  const pxH = Math.round(H * ss);
  const pad = Math.round(pxH * 0.22);
  const key = `ctext|${text}|${pxW}x${pxH}|${finish}|${wobble}`;
  const url = useRelief(key, () => buildText(text, pxW, pxH, pad, CHROME[finish], wobble));
  const k = W / pxW;
  return (
    <div style={placeStyle(place, W, H)} aria-label={text} role="img">
      {url ? (
        <div style={{ position: 'absolute', left: -pad * k, top: -pad * k, width: (pxW + pad * 2) * k, height: (pxH + pad * 2) * k, backgroundImage: `url(${url})`, backgroundSize: '100% 100%' }} />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            fontFamily: 'var(--font-ui)',
            fontWeight: 900,
            fontSize: H * 0.9,
            lineHeight: 1,
            color: '#cfcfcf',
            letterSpacing: '0.02em',
          }}
        >
          {text}
        </div>
      )}
    </div>
  );
}

async function buildText(text: string, w: number, h: number, pad: number, color: string, wobble: number): Promise<HTMLCanvasElement> {
  const Wc = w + pad * 2;
  const Hc = h + pad * 2;
  const fam = await canvasFont('--ff-ui', '-apple-system, "Helvetica Neue", Arial, sans-serif', '900');
  const seed = hashString(text);
  const chars = [...text];
  // measure at a reference size, then fit the word into the box
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `900 100px ${fam}`;
  const gap = 16;
  const widths = chars.map((c) => (c === ' ' ? 34 : probe.measureText(c).width));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  const asc = 72; // cap height of a heavy sans at 100px ≈ 0.72
  const fs = Math.min((w * 0.94) / total, (h * 0.86) / (asc / 100)) * 100;
  const k = fs / 100;
  const mask = Field.draw(Wc, Hc, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineJoin = 'round';
    ctx.font = `900 ${fs}px ${fam}`;
    ctx.textBaseline = 'alphabetic';
    let x = pad + (w - total * k) / 2;
    const base = pad + h / 2 + (asc * k) / 2;
    chars.forEach((c, i) => {
      const r = ((((seed >> (i % 24)) & 7) - 3.5) / 3.5) * wobble;
      ctx.save();
      ctx.translate(x + (widths[i] * k) / 2, base - (asc * k) / 2);
      ctx.rotate((r * 4 * Math.PI) / 180);
      ctx.translate(0, r * 0.04 * h);
      ctx.lineWidth = fs * 0.055;
      ctx.fillText(c, (-widths[i] * k) / 2, (asc * k) / 2);
      ctx.strokeText(c, (-widths[i] * k) / 2, (asc * k) / 2);
      ctx.restore();
      x += (widths[i] + gap) * k;
    });
  });
  await slice();
  return inflate(mask, fs * 0.05, color, seed);
}

/* ───────────────────────────── puffy charms ───────────────────────────── */

export interface ChromeCharmProps extends ObjectPlacement {
  shape?: 'star' | 'heart' | 'sparkle' | 'star4';
  /** size in design px (default 56) */
  size?: number;
  finish?: ChromeFinish;
}

/** A puffy chrome charm/sticker — star, heart, sparkle (4-point twinkle) or star4. */
export function ChromeCharm({ shape = 'star', size: sizeIn, finish = 'silver', ...place }: ChromeCharmProps) {
  const S = sizeIn ?? place.w ?? 56;
  const px = Math.max(120, Math.min(360, Math.round(S * 2.2)));
  const pad = Math.round(px * 0.2);
  const url = useRelief(`charm|${shape}|${px}|${finish}`, () => buildCharm(shape, px, pad, CHROME[finish]));
  const k = S / px;
  return (
    <div style={placeStyle(place, S, S)} aria-hidden>
      {url ? (
        <div style={{ position: 'absolute', left: -pad * k, top: -pad * k, width: (px + pad * 2) * k, height: (px + pad * 2) * k, backgroundImage: `url(${url})`, backgroundSize: '100% 100%' }} />
      ) : null}
    </div>
  );
}

async function buildCharm(shape: string, px: number, pad: number, color: string): Promise<HTMLCanvasElement> {
  const W = px + pad * 2;
  const c = W / 2;
  const R = px * 0.47;
  const mask = Field.draw(W, W, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (shape === 'heart') {
      heartCanvas(ctx, c - R, c - R * 0.92, R * 2, R * 1.86);
      ctx.fill();
    } else if (shape === 'sparkle' || shape === 'star4') {
      // concave 4-point twinkle (sparkle) or a fatter 4-point star
      const inner = shape === 'sparkle' ? 0.22 : 0.38;
      const n = 4;
      for (let i = 0; i <= n * 2; i++) {
        const a = (i * Math.PI) / n - Math.PI / 2;
        const rr = i % 2 === 0 ? R : R * inner;
        const x = c + Math.cos(a) * rr;
        const y = c + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const am = a - Math.PI / (2 * n);
          const cr = shape === 'sparkle' ? R * 0.17 : R * inner * 0.9;
          ctx.quadraticCurveTo(c + Math.cos(am) * cr, c + Math.sin(am) * cr, x, y);
        }
      }
      ctx.fill();
    } else {
      // five-point star with softly rounded tips
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rr = i % 2 === 0 ? R * 0.94 : R * 0.46;
        const x = c + Math.cos(a) * rr;
        const y = c + Math.sin(a) * rr + R * 0.05;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.lineWidth = R * 0.12;
      ctx.fill();
      ctx.stroke();
    }
  });
  await slice();
  return inflate(mask, R * (shape === 'sparkle' ? 0.08 : 0.13), color, hashString(shape));
}

/* ───────────────────────────── shared: inflate a mask into a foil balloon ───────────────────────────── */

async function inflate(mask: Field, r: number, color: string, seed: number): Promise<HTMLCanvasElement> {
  const { w, h } = mask;
  const B = await mask.blurAsync(r, slice);
  const B2 = await mask.blurAsync(r * 2.2, slice);
  const nz = makeNoise(seed % 997);
  const H = new Field(w, h);
  const M = new Field(w, h);
  for (let i = 0; i < w * h; i++) {
    if ((i & 32767) === 0) await slice();
    const b = B.d[i];
    const sil = smoothstep(0.27, 0.37, b);
    if (sil <= 0) continue;
    M.d[i] = sil;
    // balloon cross-section: rises like a square root from the outline, fuller where the letter is fat
    const core = clamp01((b - 0.3) / 0.62);
    let hgt = Math.pow(core, 0.5) * 0.75 + Math.pow(clamp01(B2.d[i] * 1.2), 0.8) * 0.35;
    // crimped foil seam along the outline + faint wrinkles
    hgt += 0.018 * Math.exp(-(((b - 0.35) / 0.035) ** 2));
    const x = i % w;
    const y = (i / w) | 0;
    // a few soft wrinkles near the seam only; the inflated tops stay smooth
    hgt += 0.006 * nz.fbm(x * 0.025, y * 0.025, 2) * (1 - smoothstep(0.1, 0.5, core));
    H.d[i] = hgt;
  }
  return shade({
    height: H,
    heightScale: r * 2.4,
    mask: M,
    material: { color, metal: 1, rough: 0.1, env: 'chrome' },
    ao: { radius: r * 0.8, strength: 1.4 },
    shadows: [
      { dx: r * 0.25, dy: r * 0.7, blur: r * 0.9, opacity: 0.3 },
      { dx: r * 0.08, dy: r * 0.2, blur: r * 0.25, opacity: 0.35 },
    ],
  });
}
