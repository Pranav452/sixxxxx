'use client';

import { useId, useMemo, type SVGProps } from 'react';

import { rng, SHADOW_RGB, shadowOffset } from '@/kit';

/* ───────────────────────── cut-out title letters ───────────────────────── */

/**
 * A word cut out letter by letter from red card stock and glued down on an arch — the pin's "where we": chunky
 * slab letters, each with a thick cream die-cut margin, a little scuffed (print speckle), every letter tilted its
 * own way, and a soft shadow on the kraft. One SVG <text> with per-glyph `dy` / `rotate`, so the font's real
 * advances are kept and the letters never collide.
 */
export function CutTitle({
  text,
  x,
  y,
  w,
  size,
  arch = 14,
  font = 'font-type',
  weight = 400,
  embolden = 0.05,
  tracking = 0.06,
  seed = 'title',
  z = 6,
}: {
  text: string;
  x: number;
  y: number;
  w: number;
  size: number;
  /** how far the middle letters rise above the ends (design px) */
  arch?: number;
  font?: string;
  weight?: number;
  /** extra ink stroke (em) to fatten a light face */
  embolden?: number;
  tracking?: number;
  seed?: string;
  z?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const chars = Array.from(text);
  const { rot, dy } = useMemo(() => {
    const r = rng(seed);
    const n = chars.length;
    const c = (n - 1) / 2;
    const ys: number[] = [];
    const rs: number[] = [];
    for (let i = 0; i < n; i++) {
      const u = c ? (i - c) / c : 0; // -1 … 1 across the word
      ys.push(arch * u * u - arch + (r() - 0.5) * size * 0.13);
      // tilt with the arch (tangent), plus a hand-placed wobble
      rs.push(Math.atan2(2 * arch * u, c * size * 0.62) * (180 / Math.PI) * 1.4 + (r() - 0.5) * 12);
    }
    const d = ys.map((v, i) => (i === 0 ? v : v - ys[i - 1]));
    return { rot: rs.map((v) => v.toFixed(1)).join(' '), dy: d.map((v) => v.toFixed(1)).join(' ') };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, arch, size, seed]);
  const [sx, sy] = shadowOffset(2.8, 0);
  const h = size * 1.4;
  const base = size * 0.95 + arch;
  const t = (props: SVGProps<SVGTextElement>, key?: string) => (
    <text key={key} x={size * 0.12} y={base} rotate={rot} dy={dy} fontSize={size} letterSpacing={size * tracking} fontWeight={weight} {...props}>
      {text}
    </text>
  );
  const rim = '#f1e7d6';
  return (
    <div aria-hidden className={font} style={{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: z, pointerEvents: 'none' }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <linearGradient id={`r${id}`} x1="0" y1="0" x2="0.12" y2="1">
            <stop offset="0" stopColor="#c0353a" />
            <stop offset="1" stopColor="#a1262d" />
          </linearGradient>
          <pattern id={`s${id}`} patternUnits="userSpaceOnUse" width={180} height={180}>
            <image href="/props/tex/speckle.png" width={180} height={180} />
          </pattern>
          <pattern id={`d${id}`} patternUnits="userSpaceOnUse" width={260} height={260}>
            <image href="/props/tex/dust.png" width={260} height={260} />
          </pattern>
        </defs>
        {/* soft shadow of the card-stock letters on the kraft */}
        <g transform={`translate(${sx} ${sy})`} fill={`rgb(${SHADOW_RGB})`} stroke={`rgb(${SHADOW_RGB})`} strokeLinejoin="round">
          {t({ strokeWidth: size * 0.3, fillOpacity: 0.1, strokeOpacity: 0.07 })}
          {t({ strokeWidth: size * 0.24, fillOpacity: 0.1, strokeOpacity: 0.1 })}
          {t({ strokeWidth: size * 0.19, fillOpacity: 0.1, strokeOpacity: 0.16 })}
        </g>
        {/* the cream die-cut margin, cut a little unevenly by hand (two offset passes) */}
        {t({ fill: rim, stroke: rim, strokeWidth: size * 0.16, strokeLinejoin: 'round' })}
        {t({ fill: rim, stroke: rim, strokeWidth: size * 0.14, strokeLinejoin: 'round', transform: `translate(${size * 0.014} ${-size * 0.012})` })}
        {/* paper grain on the margin */}
        {t({ fill: `url(#d${id})`, stroke: `url(#d${id})`, strokeWidth: size * 0.16, strokeLinejoin: 'round', opacity: 0.35 })}
        {/* the red letter, slightly fattened */}
        {t({ fill: `url(#r${id})`, stroke: `url(#r${id})`, strokeWidth: size * embolden, strokeLinejoin: 'round' })}
        {/* scuffed print: speckle of paper showing through the ink */}
        {t({ fill: `url(#s${id})`, stroke: `url(#s${id})`, strokeWidth: size * embolden, strokeLinejoin: 'round', opacity: 0.55 })}
        {/* a hairline of light on the top edges of the card */}
        {t({ fill: 'none', stroke: '#ffffff', strokeOpacity: 0.22, strokeWidth: 0.9, transform: 'translate(-0.5 -0.7)' })}
      </svg>
    </div>
  );
}

/* ───────────────────────── flourishes ───────────────────────── */

/**
 * Thin cream ribbon flourishes either side of the script line (the pin's swirls around "met"): from the page edge
 * the line rises into a loop, then sweeps in toward the words and fades out.
 */
export function Flourishes({ y, gap = 150, color = '#f6efe2' }: { y: number; gap?: number; color?: string }) {
  // drawn for the left side in a 640-wide page, mirrored for the right; (0,0) = page left at the line's height
  const half = 320 - gap / 2;
  const s = half / 170;
  const L = `M${-6} ${18} C ${16 * s} ${24} ${34 * s} ${22} ${48 * s} ${8} C ${60 * s} ${-6} ${56 * s} ${-24} ${42 * s} ${-24} C ${28 * s} ${-24} ${26 * s} ${-4} ${44 * s} ${6} C ${70 * s} ${20} ${108 * s} ${22} ${138 * s} ${12} C ${150 * s} ${8} ${162 * s} ${4} ${170 * s} ${2}`;
  const L2 = `M${60 * s} ${16} C ${86 * s} ${30} ${118 * s} ${30} ${146 * s} ${20}`;
  return (
    <svg aria-hidden width={640} height={80} viewBox="0 -40 640 80" style={{ position: 'absolute', left: 0, top: y - 40, overflow: 'visible', zIndex: 6, pointerEvents: 'none' }}>
      <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
        <path d={L} strokeWidth={1.8} opacity={0.95} />
        <path d={L2} strokeWidth={1.1} opacity={0.6} />
        <g transform="translate(640 6) scale(-1 1)">
          <path d={L} strokeWidth={1.8} opacity={0.95} />
          <path d={L2} strokeWidth={1.1} opacity={0.6} />
        </g>
      </g>
    </svg>
  );
}

/* ───────────────────────── kraft fibres ───────────────────────── */

/** dark hair-like fibres and a few pale ones scattered through recycled kraft (the pin's kraft has them) */
export function KraftFibres({ seed = 'fibres', n = 46, w = 640, h = 960 }: { seed?: string; n?: number; w?: number; h?: number }) {
  const paths = useMemo(() => {
    const r = rng(seed);
    const out: { d: string; o: number; sw: number; c: string }[] = [];
    for (let i = 0; i < n; i++) {
      const x = r() * w;
      const y = r() * h;
      const len = 8 + r() * r() * 46;
      const a = r() * Math.PI * 2;
      const bend = (r() - 0.5) * len * 0.7;
      const ex = x + Math.cos(a) * len;
      const ey = y + Math.sin(a) * len;
      const cx = (x + ex) / 2 - Math.sin(a) * bend;
      const cy = (y + ey) / 2 + Math.cos(a) * bend;
      const pale = r() < 0.22;
      out.push({
        d: `M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
        o: pale ? 0.35 + r() * 0.25 : 0.22 + r() * 0.4,
        sw: pale ? 0.8 + r() * 0.6 : 0.5 + r() * 0.9,
        c: pale ? '#efe3d2' : r() < 0.5 ? '#2a1c16' : '#4a3226',
      });
    }
    return out;
  }, [seed, n, w, h]);
  return (
    <svg aria-hidden width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {paths.map((p, i) => (
        <path key={i} d={p.d} fill="none" stroke={p.c} strokeOpacity={p.o} strokeWidth={p.sw} strokeLinecap="round" />
      ))}
    </svg>
  );
}
