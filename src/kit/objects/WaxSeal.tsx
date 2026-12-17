'use client';

import { Field, clamp01, smoothstep } from './relief/field';
import { makeNoise } from './relief/noise';
import { hexToLin, shade } from './relief/shade';
import { canvasFont, slice, useRelief } from './relief/useRelief';
import { placeStyle } from './shared/place';
import { hashString, rngFrom } from './shared/rng';
import { heartCanvas, starCanvas } from './shared/shapes';
import type { ObjectPlacement } from './shared/types';

export const WAX_COLORS = {
  wine: '#5c121a',
  cherry: '#86181e',
  red: '#a3151c',
  rosewood: '#64272a',
  gold: '#b8924a',
  navy: '#262f58',
  green: '#2d4a3a',
  black: '#1f1818',
  cream: '#e6d9c2',
} as const;

export type WaxColor = keyof typeof WAX_COLORS;
export type WaxMotif = 'heart' | 'star' | 'flower' | 'none' | (string & {});

export interface WaxSealProps extends ObjectPlacement {
  /** diameter of the seal in design px (default 96). Wax spills and the shadow may poke slightly outside. */
  size?: number;
  /** a palette name or any hex colour (default 'wine') */
  color?: WaxColor | (string & {});
  /** 'heart' | 'star' | 'flower' | 'none', or 1–3 characters for a monogram (e.g. 'M', 'M&P') */
  motif?: WaxMotif;
  /** typeface for monograms */
  font?: 'serif' | 'script' | 'bodoni';
  /** decorative border inside the stamp impression */
  ring?: 'beads' | 'line' | 'none';
  /** changes the organic outline (default: derived from motif + colour) */
  seed?: number | string;
}

/** Glossy sealing wax: irregular pool, raised squeeze-out rim, pressed stamp with an embossed motif. */
export function WaxSeal({
  size: sizeIn,
  color = 'wine',
  motif = 'heart',
  font = 'serif',
  ring,
  seed,
  ...place
}: WaxSealProps) {
  const size = sizeIn ?? place.w ?? 96;
  const hex = (WAX_COLORS as Record<string, string>)[color] ?? color;
  const ringKind = ring ?? (motif === 'heart' || motif === 'star' || motif === 'flower' ? 'beads' : 'line');
  const sd = seed ?? `${motif}|${hex}`;
  const px = Math.max(130, Math.min(440, Math.round(size * 1.9)));
  const pad = Math.round(px * 0.22);
  const key = `wax|${px}|${hex}|${motif}|${font}|${ringKind}|${sd}`;
  const url = useRelief(key, () => buildWaxSeal({ px, pad, hex, motif, font, ring: ringKind, seed: String(sd) }));
  const scale = size / px;
  const padD = pad * scale;

  return (
    <div style={placeStyle(place, size, size)} aria-hidden>
      {url ? (
        <div
          style={{
            position: 'absolute',
            left: -padD,
            top: -padD,
            width: size + padD * 2,
            height: size + padD * 2,
            backgroundImage: `url(${url})`,
            backgroundSize: '100% 100%',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: size * 0.03,
            borderRadius: '50%',
            background: `radial-gradient(circle at 40% 35%, ${hex}, ${hex} 60%, rgba(0,0,0,.35) 100%)`,
            boxShadow: '0 2px 4px rgba(20,10,5,.3)',
            opacity: 0.9,
          }}
        />
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */

const FONT_VARS = {
  serif: ['--ff-display', '"Cormorant Garamond", Georgia, serif', 'italic 600'],
  script: ['--ff-script', '"Mrs Saint Delafield", cursive', '400'],
  bodoni: ['--ff-bodoni', '"Bodoni Moda", Didot, serif', '600'],
} as const;

async function drawMotif(ctx: CanvasRenderingContext2D, motif: string, r: number, font: 'serif' | 'script' | 'bodoni') {
  ctx.beginPath();
  if (motif === 'heart') {
    heartCanvas(ctx, -r * 0.92, -r * 0.86, r * 1.84, r * 1.74);
    ctx.fill();
  } else if (motif === 'star') {
    starCanvas(ctx, 0, r * 0.06, r * 0.95, 0.44);
    ctx.fill();
  } else if (motif === 'flower') {
    for (let k = 0; k < 5; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.48, r * 0.3, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif !== 'none' && motif.trim()) {
    const [cssVar, fallback, ws] = FONT_VARS[font];
    const fam = await canvasFont(cssVar, fallback, ws);
    let fs = r * (motif.length > 1 ? 1.25 : 1.75);
    ctx.font = `${ws} ${fs}px ${fam}`;
    const m = ctx.measureText(motif);
    const maxW = r * 1.6;
    if (m.width > maxW) {
      fs *= maxW / m.width;
      ctx.font = `${ws} ${fs}px ${fam}`;
    }
    const mm = ctx.measureText(motif);
    const asc = mm.actualBoundingBoxAscent || fs * 0.7;
    const desc = mm.actualBoundingBoxDescent || 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(motif, 0, (asc - desc) / 2);
    if (font === 'script') {
      // hairline script strokes vanish in wax: fatten them like a real engraved die would
      ctx.lineWidth = fs * 0.045;
      ctx.lineJoin = 'round';
      ctx.strokeText(motif, 0, (asc - desc) / 2);
    }
  }
}

async function buildWaxSeal(o: {
  px: number;
  pad: number;
  hex: string;
  motif: string;
  font: 'serif' | 'script' | 'bodoni';
  ring: 'beads' | 'line' | 'none';
  seed: string;
}): Promise<HTMLCanvasElement> {
  const S = o.px;
  const W = S + o.pad * 2;
  const cx = W / 2;
  const cy = W / 2;
  const rnd = rngFrom(o.seed);
  const nz = makeNoise(hashString(o.seed));

  // organic outline of the wax pool
  const R0 = S * 0.455;
  const lobes = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => ({
    a: rnd() * Math.PI * 2,
    s: 0.035 + rnd() * 0.07,
    w: 0.18 + rnd() * 0.35,
  }));
  const ph = rnd() * 20;
  const TAB = 1440;
  const rTab = new Float32Array(TAB);
  for (let k = 0; k < TAB; k++) {
    const th = (k / TAB) * Math.PI * 2 - Math.PI;
    const ux = Math.cos(th);
    const uy = Math.sin(th);
    let f = 1 + 0.05 * nz.n2(ux * 1.1 + ph, uy * 1.1 + ph) + 0.028 * nz.n2(ux * 2.6 + ph * 2, uy * 2.6 - ph) + 0.01 * nz.n2(ux * 7 + 3, uy * 7 + ph);
    for (const l of lobes) {
      let d = th - l.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f += l.s * Math.exp(-((d / l.w) ** 2));
    }
    rTab[k] = R0 * f;
  }
  const rOf = (th: number) => rTab[Math.min(TAB - 1, Math.max(0, Math.round(((th + Math.PI) / (Math.PI * 2)) * TAB)))];

  // the stamp was pressed slightly off-centre
  const sx = cx + (rnd() - 0.5) * S * 0.045;
  const sy = cy + (rnd() - 0.5) * S * 0.045;
  const Rs = S * 0.305;
  const Rn = Rs / S;
  const rot = (rnd() - 0.5) * 0.35;

  // motif + border, drawn once and slightly softened (stamped edges are never razor sharp)
  const ring = o.ring;
  const motifMask = await (async () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = W;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    await drawMotif(ctx, o.motif, Rs * (ring === 'none' ? 0.7 : 0.6), o.font);
    if (ring === 'line') {
      ctx.lineWidth = S * 0.013;
      ctx.beginPath();
      ctx.arc(0, 0, Rs * 0.86, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ring === 'beads') {
      const n = 30;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * Rs * 0.86, Math.sin(a) * Rs * 0.86, S * 0.0115, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const data = ctx.getImageData(0, 0, W, W).data;
    const f = new Field(W, W);
    for (let i = 0; i < W * W; i++) f.d[i] = data[i * 4 + 3] / 255;
    // crisp shoulder + a soft dome so the motif reads as a raised shape, not an outline
    const sharp = await f.blurAsync(S * 0.0038, slice);
    const dome = await f.blurAsync(S * 0.02, slice);
    return sharp.combine(dome, (a, b) => a * 0.55 + Math.min(a, b) * 0.9);
  })();

  // a few trapped air bubbles
  const bubbles = Array.from({ length: 2 + Math.floor(rnd() * 4) }, () => {
    const a = rnd() * Math.PI * 2;
    const rr = (0.34 + rnd() * 0.1) * S;
    return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr, r: S * (0.004 + rnd() * 0.008) };
  });

  const H = new Field(W, W);
  const M = new Field(W, W);
  const R = new Field(W, W);
  const alb = new Float32Array(W * W * 3);
  const base = hexToLin(o.hex);
  const lum = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11;
  // thin wax lets the cream paper glow through: lighter, slightly more saturated
  const thin: [number, number, number] = [
    Math.min(1, base[0] * 1.7 + 0.015),
    Math.min(1, base[1] * 1.35 + 0.006),
    Math.min(1, base[2] * 1.35 + 0.006),
  ];
  const dark: [number, number, number] = [base[0] * 0.82, base[1] * 0.8, base[2] * 0.8];
  const isMetal = o.hex.toLowerCase() === WAX_COLORS.gold;

  for (let y = 0; y < W; y++) {
    if ((y & 7) === 0) await slice();
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = x - cx;
      const dy = y - cy;
      const rho = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx);
      const edge = rOf(th) - rho;
      const m = clamp01(edge + 0.5);
      if (m <= 0) continue;
      M.d[i] = m;
      const d = Math.max(0, edge) / S;
      const thick = Math.pow(smoothstep(0, 0.12, d), 0.7);
      const rs = Math.hypot(x - sx, y - sy) / S;

      let hgt: number;
      let inside = 0;
      const hp = 0.4;
      const ridgeTop = (t: number) => 0.6 + 0.4 * Math.exp(-(((t - 0.012) / 0.04) ** 2));
      if (rs >= Rn) {
        hgt = thick * ridgeTop(rs - Rn);
        // soft, irregular flow undulation in the outer pool (no regular rings)
        hgt += 0.03 * nz.fbm((x / S) * 4.2 + 7, (y / S) * 4.2 - 2, 3) * smoothstep(0.02, 0.07, rs - Rn) * thick;
      } else if (rs > Rn - 0.016) {
        const tt = (rs - (Rn - 0.016)) / 0.016;
        hgt = hp + (thick * ridgeTop(0) - hp) * smoothstep(0, 1, tt);
        inside = 1 - tt;
      } else {
        inside = 1;
        hgt = hp + motifMask.d[i] * 0.17 + (rs / Rn) * 0.025 + 0.0035 * nz.n2(x * 0.3, y * 0.3);
      }
      // micro surface
      hgt += 0.01 * nz.fbm((x / S) * 7, (y / S) * 7, 3) + 0.0025 * nz.n2(x * 0.6, y * 0.6);
      for (const b of bubbles) {
        const bd = Math.hypot(x - b.x, y - b.y) / b.r;
        if (bd < 1) hgt -= 0.035 * (1 - bd * bd);
      }
      H.d[i] = hgt;

      // colour: thin edges glow, a touch of marbling
      const tmix = smoothstep(0.02, 0.5, thick * (inside ? 1 : 0.95));
      const marble = 1 + 0.06 * nz.fbm((x / S) * 3 + 11, (y / S) * 3 - 4, 3);
      const deep = smoothstep(0.7, 1.0, hgt) * 0.25;
      alb[i * 3] = (thin[0] + (base[0] - thin[0]) * tmix) * marble * (1 - deep) + dark[0] * deep;
      alb[i * 3 + 1] = (thin[1] + (base[1] - thin[1]) * tmix) * marble * (1 - deep) + dark[1] * deep;
      alb[i * 3 + 2] = (thin[2] + (base[2] - thin[2]) * tmix) * marble * (1 - deep) + dark[2] * deep;
      R.d[i] = inside ? 0.46 : 0.3;
    }
  }

  return shade({
    height: H,
    heightScale: S * 0.1,
    mask: M,
    material: {
      color: alb,
      rough: R,
      metal: isMetal ? 0.75 : 0,
      wrap: 0.35,
      coat: isMetal ? 0 : 0.42,
      coatRough: 0.16,
      diffuseGain: lum < 0.02 ? 1.1 : 1,
    },
    ao: { radius: S * 0.05, strength: 1.6 },
    shadows: [
      { dx: S * 0.014, dy: S * 0.034, blur: S * 0.04, opacity: 0.36 },
      { dx: S * 0.004, dy: S * 0.01, blur: S * 0.01, opacity: 0.5 },
    ],
  });
}
