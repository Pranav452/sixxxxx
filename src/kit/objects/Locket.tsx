'use client';

import { Field, clamp01, smoothstep } from './relief/field';
import { makeNoise } from './relief/noise';
import { shade } from './relief/shade';
import { slice, useRelief } from './relief/useRelief';
import { ObjPhoto } from './shared/ObjPhoto';
import { placeStyle } from './shared/place';
import { heartCanvas, heartPath } from './shared/shapes';
import type { ObjectGrade, ObjectPhotoInput, ObjectPlacement } from './shared/types';

export interface LocketProps extends ObjectPlacement {
  /** photo in the left half (a PhotoMeta's 'her' face is used for the crop when available) */
  left: ObjectPhotoInput;
  /** photo in the right half ('him' face) */
  right: ObjectPhotoInput;
  /** overall width in design px (default 220; height ≈ 0.62 × width, the bail pokes out above) */
  width?: number;
  metal?: 'gold' | 'silver' | 'rose';
  /** bail + a few chain links above the left heart */
  chain?: boolean;
  grade?: ObjectGrade;
  /** which face to crop toward in each half (default her | him) */
  pick?: ['her' | 'him' | 'any', 'her' | 'him' | 'any'];
}

const METAL = { gold: '#f3c878', silver: '#e9e8e4', rose: '#f2bfa6' } as const;

// geometry in units of the locket width
const HW = 0.465; // heart box width
const HH = 0.445; // heart box height
const TILT = 9; // degrees: tips lean outward
const CENTERS: [number, number][] = [
  [0.263, 0.33],
  [0.737, 0.33],
];
const S_RIM = 0.83; // window edge (inner edge of the polished rim)
const S_LIP = 0.795; // photo window (inner edge of the bezel lip)
const SC_Y = 0.47; // scale centre (fraction of the heart box height)

/** A polished open heart locket holding two tiny photos. */
export function Locket({ left, right, width: widthIn, metal = 'gold', chain = true, grade = 'vintage', pick = ['her', 'him'], ...place }: LocketProps) {
  const width = widthIn ?? place.w ?? 220;
  const W = width;
  const H = Math.round(W * 0.62);
  const px = Math.max(260, Math.min(640, Math.round(W * 1.75)));
  const pad = Math.round(px * 0.1);
  const key = `locket|${px}|${metal}|${chain ? 1 : 0}`;
  const url = useRelief(key, () => buildLocket(px, pad, METAL[metal], chain));
  const k = W / px;
  const hw = HW * W;
  const hh = HH * W;

  const winPath = heartPath(hw * (1 - S_LIP) * 0.5, hh * SC_Y * (1 - S_LIP), hw * S_LIP, hh * S_LIP);

  return (
    <div style={placeStyle(place, W, H)} aria-hidden>
      {[left, right].map((ph, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: CENTERS[i][0] * W - hw / 2,
            top: CENTERS[i][1] * W - hh / 2,
            width: hw,
            height: hh,
            transform: `rotate(${i === 0 ? -TILT : TILT}deg)`,
            clipPath: `path('${winPath}')`,
            WebkitClipPath: `path('${winPath}')`,
          }}
        >
          <ObjPhoto photo={ph} w={hw} h={hh} grade={grade} grain={0.12} pick={pick[i]} style={{ position: 'absolute', inset: 0 }} />
          {/* tiny glass-like sheen on the photo */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(150deg, rgba(255,255,255,.18), transparent 40%)' }} />
        </div>
      ))}
      {url ? (
        <div
          style={{
            position: 'absolute',
            left: -pad * k,
            top: -pad * k - W * 0.16,
            width: (px + pad * 2) * k,
            height: (Math.round(px * 0.78) + pad * 2) * k,
            backgroundImage: `url(${url})`,
            backgroundSize: '100% 100%',
            pointerEvents: 'none',
          }}
        />
      ) : (
        [0, 1].map((i) => (
          <svg
            key={i}
            width={hw}
            height={hh}
            viewBox={`0 0 ${hw} ${hh}`}
            style={{ position: 'absolute', left: CENTERS[i][0] * W - hw / 2, top: CENTERS[i][1] * W - hh / 2, transform: `rotate(${i === 0 ? -TILT : TILT}deg)`, overflow: 'visible' }}
          >
            <path d={heartPath(0, 0, hw, hh)} fill="none" stroke={METAL[metal]} strokeWidth={hw * 0.07} />
          </svg>
        ))
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */

async function buildLocket(px: number, pad: number, color: string, chain: boolean): Promise<HTMLCanvasElement> {
  const Wd = px; // locket width in px
  const topExtra = Math.round(px * 0.16); // room for bail + chain above
  const Hd = Math.round(px * 0.78);
  const Wc = Wd + pad * 2;
  const Hc = Hd + pad * 2;
  const ox = pad;
  const oy = pad + topExtra;
  const hw = HW * Wd;
  const hh = HH * Wd;

  const heartAt = (ctx: CanvasRenderingContext2D, i: number, s: number) => {
    ctx.save();
    ctx.translate(ox + CENTERS[i][0] * Wd, oy + CENTERS[i][1] * Wd);
    ctx.rotate(((i === 0 ? -TILT : TILT) * Math.PI) / 180);
    ctx.translate(-hw / 2, -hh / 2);
    ctx.beginPath();
    heartCanvas(ctx, hw * (1 - s) * 0.5, hh * SC_Y * (1 - s), hw * s, hh * s);
    ctx.fill();
    ctx.restore();
  };
  const draw = (s: number) =>
    Field.draw(Wc, Hc, (ctx) => {
      ctx.fillStyle = '#fff';
      heartAt(ctx, 0, s);
      heartAt(ctx, 1, s);
    });

  const O = draw(1);
  await slice();
  const Wn = draw(S_RIM);
  const Wl = draw(S_LIP);
  await slice();

  // hinge: find where the two halves come closest (upper half) and bridge the gap with knuckles
  let best = { gap: 1e9, y: oy + 0.2 * Wd, x: ox + 0.5 * Wd };
  for (let y = Math.round(oy + 0.08 * Wd); y < oy + 0.42 * Wd; y += 1) {
    const mid = Math.round(ox + 0.5 * Wd);
    let l = mid;
    while (l > mid - 0.15 * Wd && O.d[y * Wc + l] < 0.5) l--;
    let r = mid;
    while (r < mid + 0.15 * Wd && O.d[y * Wc + r] < 0.5) r++;
    const gap = r - l;
    if (gap < best.gap - 0.5) best = { gap, y, x: (l + r) / 2 };
  }
  const kn = Wd * 0.016;
  await slice();
  const K = Field.draw(Wc, Hc, (ctx) => {
    ctx.fillStyle = '#fff';
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath();
      ctx.ellipse(best.x, best.y + j * kn * 2.25, best.gap / 2 + kn * 1.3, kn, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // bail at the left heart's notch, then a fine chain arcing up and away, ending in a spring-ring clasp
  const tilt = (-TILT * Math.PI) / 180;
  const nx0 = CENTERS[0][0] * Wd + (hw * 0.5 - hw / 2) * Math.cos(tilt) - (hh * (0.2 * 1) - hh / 2) * Math.sin(tilt);
  const ny0 = CENTERS[0][1] * Wd + (hw * 0.5 - hw / 2) * Math.sin(tilt) + (hh * 0.2 - hh / 2) * Math.cos(tilt);
  const bx = ox + nx0;
  const by = oy + ny0;
  type Link = { x: number; y: number; rx: number; ry: number; rot: number; t: number; kind: 'ring' | 'bar' };
  const rings: Link[] = [];
  if (chain) {
    rings.push({ x: bx, y: by - Wd * 0.022, rx: Wd * 0.017, ry: Wd * 0.024, rot: tilt, t: Wd * 0.0055, kind: 'ring' });
    const P0 = [bx + Wd * 0.002, by - Wd * 0.05];
    const P1 = [bx - Wd * 0.01, by - Wd * 0.2];
    const P2 = [bx + Wd * 0.2, by - Wd * 0.17];
    const n = 19;
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1);
      const x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0];
      const y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1];
      const dx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
      const dy = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
      const rot = Math.atan2(dy, dx) - Math.PI / 2;
      rings.push({ x, y, rx: Wd * 0.0066, ry: Wd * 0.0118, rot, t: Wd * 0.0026, kind: j % 2 === 0 ? 'ring' : 'bar' });
    }
    rings.push({ x: P2[0] + Wd * 0.018, y: P2[1] + Wd * 0.002, rx: Wd * 0.014, ry: Wd * 0.014, rot: 0, t: Wd * 0.0042, kind: 'ring' });
  }
  const ringMask = Field.draw(Wc, Hc, (ctx) => {
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    for (const r of rings) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.beginPath();
      if (r.kind === 'bar') {
        ctx.ellipse(0, 0, r.t * 1.45, r.ry * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineWidth = r.t * 2;
        ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  });

  const nz = makeNoise(97);
  await slice();
  const Ob = await O.blurAsync(Wd * 0.012, slice);
  const Wnb = await Wn.blurAsync(Wd * 0.012, slice);
  const Wlb = await Wl.blurAsync(Wd * 0.003, slice);
  const Kb = await K.blurAsync(Wd * 0.004, slice);
  const Rb = await ringMask.blurAsync(Wd * 0.0022, slice);

  const N = Wc * Hc;
  const Hf = new Field(Wc, Hc);
  const M = new Field(Wc, Hc);
  await slice();
  for (let i = 0; i < N; i++) {
    if ((i & 16383) === 0) await slice();
    const o = O.d[i];
    const wl = Wl.d[i];
    const metal = clamp01(o - wl);
    // polished bead: rises from both rim edges
    const outer = smoothstep(0.5, 1, Ob.d[i]);
    const inner = smoothstep(0.5, 1, 1 - Wnb.d[i]);
    const bead = Math.pow(Math.min(outer, inner), 0.38);
    // bezel lip (between window edge and photo): low, slightly rolled
    const lip = (1 - Wn.d[i]) < 0.5 ? 0.22 + 0.08 * smoothstep(0.5, 1, 1 - Wlb.d[i]) : 0;
    let hgt = Math.max(bead * 0.9 + 0.1 * o, lip * o);
    // hinge + rings on top
    const kv = Kb.d[i];
    const rv = Rb.d[i];
    hgt = Math.max(hgt, kv * 0.75, rv * 0.7);
    hgt += 0.004 * nz.n2(i % Wc * 0.15, (i / Wc) * 0.15);
    Hf.d[i] = hgt;
    M.d[i] = Math.max(metal, smoothstep(0.15, 0.6, K.d[i]), smoothstep(0.15, 0.6, ringMask.d[i]));
  }

  return shade({
    height: Hf,
    heightScale: Wd * 0.03,
    mask: M,
    material: { color, metal: 1, rough: 0.2 },
    ao: { radius: Wd * 0.01, strength: 2.2 },
    shadows: [
      { dx: Wd * 0.006, dy: Wd * 0.014, blur: Wd * 0.016, opacity: 0.32 },
      { dx: Wd * 0.002, dy: Wd * 0.004, blur: Wd * 0.004, opacity: 0.4 },
    ],
  });
}
