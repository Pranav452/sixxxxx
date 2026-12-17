'use client';

import { useId, useMemo, type ReactNode } from 'react';

import { elevation as boxElevation } from './lib/elevation';
import { placeStyle, type Placement } from './lib/place';
import { hash01, n1, seedOf, type Seed } from './lib/rand';
import { Photo, type Grade, type PhotoSource } from './Photo';

export interface FilmStripProps extends Placement {
  photos: PhotoSource[];
  /** number of frames (photos are cycled). default photos.length */
  frames?: number;
  /** width of one picture in design px (36 mm). The strip is 35 mm tall → ≈ 0.97 × frameW. default 140 */
  frameW?: number;
  /** 'horizontal' (default) or 'vertical' (runs down the page) */
  direction?: 'horizontal' | 'vertical';
  /** film base: 'black' (B&W stock, amber edge print — like the pin) or 'amber' (colour-negative orange) */
  base?: 'black' | 'amber';
  grade?: Grade;
  /** per-frame crops */
  crops?: { focus?: string; zoom?: number }[];
  /** first frame number printed on the edge. default 12 */
  start?: number;
  /** edge print between the numbers */
  edgeText?: string;
  /** empty film before the first / after the last frame, as a fraction of a frame. default .3 */
  lead?: number;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * 35 mm film strip with true see-through sprocket holes (8 per frame, real KS proportions), frame numbers and
 * amber edge print, a sheen across the base. Rotate it for the pin's diagonal strips.
 *
 * @example
 * <FilmStrip photos={sept} x={-40} y={120} frameW={150} frames={4} rotate={-32} grade="bw" />
 * <FilmStrip photos={july} direction="vertical" x={18} y={30} frameW={120} frames={5} />
 */
export function FilmStrip({
  photos,
  frames,
  frameW = 140,
  direction = 'horizontal',
  base = 'black',
  grade = 'vintage',
  crops,
  start = 12,
  edgeText = 'SAFETY FILM 400',
  lead = 0.3,
  elevation = 1,
  seed = 1,
  children,
  ...place
}: FilmStripProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = seedOf(seed);
  const n = Math.max(1, frames ?? photos.length);
  const k = frameW / 36;
  const across = 35 * k;
  const pitch = 38 * k;
  const leadPx = lead * pitch;
  const along = n * pitch + leadPx * 2;
  const vert = direction === 'vertical';
  const W = vert ? across : along;
  const H = vert ? along : across;
  // (a = along the strip, c = across) → (x, y)
  const P = (a: number, c: number): [number, number] => (vert ? [c, a] : [a, c]);

  const basePath = useMemo(() => {
    let d = `M0 0H${n1(W)}V${n1(H)}H0Z`;
    const pw = 1.98 * k;
    const ph = 2.79 * k;
    const r = 0.45 * k;
    const pp = 4.75 * k;
    const phase = leadPx + 1 * k + (pitch / 8 - pw) / 2;
    const first = phase - Math.ceil(phase / pp) * pp;
    for (let a = first; a < along - 0.2; a += pp) {
      if (a < 0.6 || a + pw > along - 0.6) continue;
      for (const c of [2.01 * k, across - 2.01 * k - ph]) {
        const [x, y] = P(a, c);
        const w = vert ? ph : pw;
        const h = vert ? pw : ph;
        // rounded-rect hole (drawn counter-clockwise so evenodd and nonzero both cut)
        d += `M${n1(x + r)} ${n1(y)}h${n1(w - 2 * r)}q${n1(r)} 0 ${n1(r)} ${n1(r)}v${n1(h - 2 * r)}q0 ${n1(r)} ${n1(-r)} ${n1(r)}h${n1(-(w - 2 * r))}q${n1(-r)} 0 ${n1(-r)} ${n1(-r)}v${n1(-(h - 2 * r))}q0 ${n1(-r)} ${n1(r)} ${n1(-r)}Z`;
      }
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, k, along, across, leadPx, pitch, vert]);

  const black = base === 'black';
  const baseFill = black ? '#151312' : '#9a4f1d';
  const printFill = black ? '#e39a3b' : '#3a1a08';
  const fs = 1.6 * k;
  const imgW = 36 * k;
  const imgH = 24 * k;

  return (
    <div
      className={place.className}
      style={placeStyle(place, W, H, { boxShadow: boxElevation(elevation, place.rotate ?? 0) })}
    >
      <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id={`s${uid}`} x1={vert ? 0 : 0} y1={vert ? 0 : 0} x2={vert ? 1 : 0} y2={vert ? 0 : 1}>
            <stop offset="0" stopColor="#fff" stopOpacity={black ? 0.14 : 0.22} />
            <stop offset="0.22" stopColor="#fff" stopOpacity={0.02} />
            <stop offset="0.7" stopColor="#fff" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.18} />
          </linearGradient>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0.3" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.5" stopColor="#fff" stopOpacity={black ? 0.07 : 0.12} />
            <stop offset="0.7" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
          <path id={`b${uid}`} d={basePath} fillRule="evenodd" />
        </defs>
        <use href={`#b${uid}`} fill={baseFill} fillOpacity={black ? 1 : 0.94} />
        <use href={`#b${uid}`} fill={`url(#s${uid})`} />
        <use href={`#b${uid}`} fill={`url(#g${uid})`} />
        {/* edge print: frame numbers along one edge, stock code along the other */}
        <g fill={printFill} fontSize={fs} className="font-ui" fontWeight={700} style={{ letterSpacing: `${0.08 * k}px` }}>
          {Array.from({ length: n }, (_, i) => {
            const a0 = leadPx + i * pitch + 1 * k;
            const num = start + i;
            const c = across - 0.75 * k;
            const t1 = P(a0 + imgW * 0.1, c);
            const t2 = P(a0 + imgW * 0.62, c);
            const t3 = P(a0 + imgW * 0.4, 1.55 * k);
            const rot = (p: [number, number]) => (vert ? `rotate(90 ${n1(p[0])} ${n1(p[1])})` : undefined);
            return (
              <g key={i}>
                <text x={t1[0]} y={t1[1]} transform={rot(t1)}>
                  {num}
                </text>
                <text x={t2[0]} y={t2[1]} transform={rot(t2)}>
                  {`▸ ${num}A`}
                </text>
                {i % 2 === (S & 1) && (
                  <text x={t3[0]} y={t3[1]} transform={rot(t3)} fillOpacity={0.85}>
                    {edgeText}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      {Array.from({ length: n }, (_, i) => {
        const a0 = leadPx + i * pitch + 1 * k;
        const [x, y] = P(a0, 5.5 * k);
        const c = crops?.[i];
        return (
          <Photo
            key={i}
            src={photos[i % photos.length]}
            x={x}
            y={y}
            w={vert ? imgH : imgW}
            h={vert ? imgW : imgH}
            grade={grade}
            focus={c?.focus}
            zoom={c?.zoom ?? (photos.length < n ? 1 + hash01(i, S) * 0.25 : 1)}
            radius={0.8 * k}
            vignette={0.55}
            seed={S + i}
            style={{ boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.6)' }}
          />
        );
      })}
      {children}
    </div>
  );
}

export default FilmStrip;
