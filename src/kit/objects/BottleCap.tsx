'use client';

import { Field, clamp01, smoothstep } from './relief/field';
import { makeNoise } from './relief/noise';
import { hexToLin, shade } from './relief/shade';
import { canvasFont, slice, useRelief } from './relief/useRelief';
import { placeStyle } from './shared/place';
import { hashString, rngFrom } from './shared/rng';
import { starCanvas } from './shared/shapes';
import type { ObjectPlacement } from './shared/types';

const CAP_COLORS = {
  red: '#b3171d',
  cherry: '#8b1a1f',
  gold: '#c9a23f',
  green: '#1f5e3a',
  navy: '#22305a',
  cream: '#e7dcc4',
  black: '#1e1c1b',
  silver: '#cfcfcb',
} as const;

export type BottleCapColor = keyof typeof CAP_COLORS;

export interface BottleCapProps extends ObjectPlacement {
  /** diameter in design px (default 64) */
  size?: number;
  color?: BottleCapColor | (string & {});
  /** printed on top (short word, e.g. 'cheers'); '' for a plain cap */
  label?: string;
  /** colour of the print (default cream, or ink on light caps) */
  ink?: string;
  /** tilt of the print in degrees */
  spin?: number;
  seed?: number;
}

/** A crimped crown bottle cap — enamel paint worn off the flute crests, printed top, real metal sheen. */
export function BottleCap({ size: sizeIn, color = 'red', label = 'cheers', ink, spin = -14, seed, ...place }: BottleCapProps) {
  const size = sizeIn ?? place.w ?? 64;
  const hex = (CAP_COLORS as Record<string, string>)[color] ?? color;
  const light = hexToLin(hex).reduce((a, b) => a + b, 0) / 3 > 0.45;
  const inkHex = ink ?? (light ? '#7a1418' : '#f3e7cc');
  const px = Math.max(140, Math.min(360, Math.round(size * 2.2)));
  const pad = Math.round(px * 0.14);
  const sd = seed ?? hashString(label + hex) % 1000;
  const url = useRelief(`cap|${px}|${hex}|${label}|${inkHex}|${spin}|${sd}`, () => buildCap(px, pad, hex, label, inkHex, spin, sd));
  const k = size / px;
  return (
    <div style={placeStyle(place, size, size)} aria-hidden>
      {url ? (
        <div
          style={{
            position: 'absolute',
            left: -pad * k,
            top: -pad * k,
            width: (px + pad * 2) * k,
            height: (px + pad * 2) * k,
            backgroundImage: `url(${url})`,
            backgroundSize: '100% 100%',
          }}
        />
      ) : (
        <div style={{ position: 'absolute', inset: size * 0.02, borderRadius: '50%', background: `radial-gradient(circle at 40% 35%, ${hex}, ${hex} 55%, rgba(0,0,0,.4) 100%)`, boxShadow: '0 2px 4px rgba(0,0,0,.3)' }} />
      )}
    </div>
  );
}

async function buildCap(px: number, pad: number, hex: string, label: string, ink: string, spin: number, seed: number): Promise<HTMLCanvasElement> {
  const W = px + pad * 2;
  const c = W / 2;
  const R = px * 0.5;
  const rnd = rngFrom(seed);
  const nz = makeNoise(seed + 5);
  const phase = rnd() * Math.PI * 2;
  const FL = 21;
  const bare = hex.toLowerCase() === CAP_COLORS.silver;
  const goldPaint = hex.toLowerCase() === CAP_COLORS.gold;

  // print layer (flat colour on the top face)
  const fam = await canvasFont('--ff-display', '"Cormorant Garamond", Georgia, serif', 'italic 700');
  const print = Field.draw(W, W, (ctx) => {
    ctx.translate(c, c);
    ctx.rotate((spin * Math.PI) / 180);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = R * 0.035;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = R * 0.014;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    if (label) {
      let fs = R * (label.length > 6 ? 0.26 : 0.34);
      ctx.font = `italic 700 ${fs}px ${fam}`;
      const m = ctx.measureText(label).width;
      if (m > R * 0.78) {
        fs *= (R * 0.78) / m;
        ctx.font = `italic 700 ${fs}px ${fam}`;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, R * 0.02);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        starCanvas(ctx, sx * R * 0.0, sx * R * 0.3, R * 0.05, 0.45);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      starCanvas(ctx, 0, 0, R * 0.22, 0.45);
      ctx.fill();
    }
  }).blur(0.6);

  const H = new Field(W, W);
  const M = new Field(W, W);
  const Mt = new Field(W, W);
  const Rf = new Field(W, W);
  const alb = new Float32Array(W * W * 3);
  const paint = hexToLin(hex);
  const inkL = hexToLin(ink);
  const steel = hexToLin('#d7d6d2');
  const dentA = rnd() * Math.PI * 2;

  for (let y = 0; y < W; y++) {
    if ((y & 7) === 0) await slice();
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = x - c;
      const dy = y - c;
      const rho = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx);
      const fl = Math.cos(FL * th + phase);
      const edgeR = R * (0.945 + 0.045 * fl);
      const m = clamp01(edgeR - rho + 0.5);
      if (m <= 0) continue;
      M.d[i] = m;
      const rn = rho / R;
      let h: number;
      if (rn < 0.6) h = 1 - 0.05 * (rn / 0.6) ** 2;
      else if (rn < 0.74) h = 0.95 - 0.27 * smoothstep(0.6, 0.74, rn);
      else {
        const s = (rho - 0.74 * R) / Math.max(1, edgeR - 0.74 * R);
        h = 0.68 - 0.42 * Math.pow(clamp01(s), 1.2) + 0.14 * fl * smoothstep(0.72, 0.82, rn);
      }
      // a slight dent from the bottle opener on one side
      const da = Math.cos(th - dentA);
      h -= 0.05 * smoothstep(0.75, 1, da) * smoothstep(0.55, 0.9, rn);
      h += 0.004 * nz.n2(x * 0.3, y * 0.3);
      H.d[i] = h;

      // where the paint has worn off: flute crests + the rim edge, plus scuffs
      const wear = bare
        ? 1
        : clamp01(
            smoothstep(0.72, 0.97, fl) * smoothstep(0.8, 0.95, rn) * (0.55 + 0.6 * nz.n2(x * 0.08, y * 0.08)) +
              smoothstep(0.985, 1.0, rho / edgeR) * 0.7 +
              Math.max(0, nz.n2(x * 0.03 + 9, y * 0.2) - 0.72) * 2.2 * smoothstep(0.5, 0.7, rn),
          );
      const p = print.d[i] * (rn < 0.6 ? 1 : 0);
      const base: [number, number, number] = [paint[0] + (inkL[0] - paint[0]) * p, paint[1] + (inkL[1] - paint[1]) * p, paint[2] + (inkL[2] - paint[2]) * p];
      const tone = 1 + 0.05 * nz.fbm(x * 0.02, y * 0.02, 2);
      alb[i * 3] = (base[0] * (1 - wear) + steel[0] * wear) * tone;
      alb[i * 3 + 1] = (base[1] * (1 - wear) + steel[1] * wear) * tone;
      alb[i * 3 + 2] = (base[2] * (1 - wear) + steel[2] * wear) * tone;
      Mt.d[i] = bare ? 1 : Math.max(wear, goldPaint ? 0.55 : 0);
      Rf.d[i] = bare ? 0.24 : 0.28 + wear * 0.05;
    }
  }

  return shade({
    height: H,
    heightScale: px * 0.11,
    mask: M,
    material: { color: alb, metal: Mt, rough: Rf, coat: bare ? 0 : 0.45, coatRough: 0.14, wrap: 0.1 },
    ao: { radius: px * 0.03, strength: 1.5 },
    shadows: [
      { dx: px * 0.012, dy: px * 0.035, blur: px * 0.04, opacity: 0.35 },
      { dx: px * 0.004, dy: px * 0.01, blur: px * 0.01, opacity: 0.45 },
    ],
  });
}
