'use client';

import { useMemo } from 'react';

import { Photo, ShadowPath, type PhotoSource } from '@/kit';

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/** an edge walked from a to b with semicircle bites (torn perforations) bending to the walker's right */
function bitten(ax: number, ay: number, bx: number, by: number, pitch: number, r: number) {
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const n = Math.max(2, Math.round(len / pitch));
  const step = len / n;
  let d = '';
  for (let i = 1; i < n; i++) {
    const c = i * step;
    d += `L${n1(ax + ux * (c - r))} ${n1(ay + uy * (c - r))}A${r} ${r} 0 0 0 ${n1(ax + ux * (c + r))} ${n1(ay + uy * (c + r))}`;
  }
  return `${d}L${n1(bx)} ${n1(by)}`;
}

const THEME = { panel: '#8f1c22', frame: '#6f1218', print: '#f7efe3' };

/**
 * A sheet of photo postage stamps (pin spread 05 lays out a grid of cameras; August's grid is a sheet of stamps
 * for all the letters): ivory gummed paper with real see-through perforation holes between the stamps, a printed
 * selvage, and the top-right stamp already torn off along its perforations (it is on the envelope).
 */
export function StampSheet({
  x,
  y,
  photos,
  cols = 3,
  rows = 2,
  cw = 88,
  ch = 106,
  margin = 16,
  value = '₹6',
  label = 'INDIA · 2026',
  top = 'SIX MONTHS OF US',
  bottom = 'Nº 183 · 12.06.26 — 12.12.26',
  missing = true,
  rotate = 0,
  z,
}: {
  x: number;
  y: number;
  /** cols × rows photos (row-major); the torn-off cell's photo is skipped */
  photos: PhotoSource[];
  cols?: number;
  rows?: number;
  cw?: number;
  ch?: number;
  margin?: number;
  value?: string;
  label?: string;
  top?: string;
  bottom?: string;
  /** top-right stamp torn off */
  missing?: boolean;
  rotate?: number;
  z?: number;
}) {
  const m = margin;
  const W = m * 2 + cols * cw;
  const H = m * 2 + rows * ch;
  const pitch = 7.4;
  const hr = 2.05;
  const xL = m + (cols - 1) * cw;
  const yB = m + ch;

  const { outline, holes } = useMemo(() => {
    let o = 'M0 0';
    if (missing) {
      o += `L${xL} 0`;
      o += bitten(xL, 0, xL, yB, pitch, hr);
      o += bitten(xL, yB, W, yB, pitch, hr);
      o += `L${W} ${H}L0 ${H}Z`;
    } else {
      o += `L${W} 0L${W} ${H}L0 ${H}Z`;
    }
    const inNotch = (px: number, py: number) => missing && px > xL - hr * 1.5 && py < yB + hr * 1.5;
    let hd = '';
    const hole = (px: number, py: number) => {
      if (inNotch(px, py)) return;
      hd += `M${n1(px - hr)} ${n1(py)}a${hr} ${hr} 0 1 0 ${n1(hr * 2)} 0a${hr} ${hr} 0 1 0 ${n1(-hr * 2)} 0Z`;
    };
    // vertical perforation lines (between stamps and the selvage), full height
    for (let i = 0; i <= cols; i++) {
      const lx = m + i * cw;
      for (let py = pitch / 2; py < H; py += pitch) hole(lx, py);
    }
    for (let j = 0; j <= rows; j++) {
      const ly = m + j * ch;
      for (let px = pitch / 2; px < W; px += pitch) {
        // skip where a vertical line already punched
        if (Array.from({ length: cols + 1 }, (_, i) => m + i * cw).some((lx) => Math.abs(lx - px) < pitch * 0.6)) continue;
        hole(px, ly);
      }
    }
    return { outline: o, holes: hd };
  }, [W, H, cols, rows, cw, ch, m, xL, yB, missing]);

  const pad = 7;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: W, height: H, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z }}>
      <ShadowPath d={outline + holes} w={W} h={H} level={1} rotate={rotate} evenOdd />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: `path(evenodd, '${outline}${holes}')`,
          backgroundColor: '#f6f2e8',
          backgroundImage:
            'linear-gradient(160deg, rgba(255,255,255,.4) 0%, rgba(255,255,255,0) 45%, rgba(60,40,20,.06) 100%), url(/tex/paper-cool.webp)',
          backgroundSize: '100% 100%, 320px 320px',
        }}
      >
        {/* selvage print */}
        <div
          className="font-news"
          style={{ position: 'absolute', left: m, top: 3, fontSize: 8.5, letterSpacing: '0.22em', color: THEME.frame, opacity: 0.85, whiteSpace: 'nowrap' }}
        >
          {top}
        </div>
        <div
          className="font-news"
          style={{ position: 'absolute', left: m, bottom: 3, fontSize: 8.5, letterSpacing: '0.18em', color: THEME.frame, opacity: 0.75, whiteSpace: 'nowrap' }}
        >
          {bottom}
        </div>
        {/* registration marks in the corners of the selvage */}
        <div style={{ position: 'absolute', right: 6, bottom: 4, width: 8, height: 8, borderRadius: 4, background: THEME.panel, opacity: 0.8 }} />
        {Array.from({ length: cols * rows }, (_, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          if (missing && c === cols - 1 && r === 0) return null;
          const p = photos[i % photos.length];
          const cx = m + c * cw + pad;
          const cy = m + r * ch + pad;
          const iw = cw - pad * 2;
          const ih = ch - pad * 2;
          const bar = ih * 0.2;
          return (
            <div key={i} style={{ position: 'absolute', left: cx, top: cy, width: iw, height: ih, background: THEME.panel, boxShadow: `inset 0 0 0 1.2px ${THEME.frame}` }}>
              <div style={{ position: 'absolute', left: iw * 0.07, top: iw * 0.07, width: iw * 0.86, height: ih - bar - iw * 0.07, overflow: 'hidden' }}>
                <Photo src={p} w={iw * 0.86} h={ih - bar - iw * 0.07} grade={i % 2 ? 'faded' : 'vintage'} seed={`stsh${i}`} />
              </div>
              <div
                className="font-bodoni"
                style={{ position: 'absolute', left: iw * 0.11, top: iw * 0.09, fontSize: iw * 0.19, fontWeight: 700, color: THEME.print, textShadow: '0 0 2px rgba(0,0,0,.4)', lineHeight: 1 }}
              >
                {value}
              </div>
              <div
                className="font-news"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: bar,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: bar * 0.42,
                  letterSpacing: '0.12em',
                  color: THEME.print,
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </div>
            </div>
          );
        })}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(150deg, rgba(255,255,255,.1), rgba(255,255,255,0) 50%, rgba(0,0,0,.05))' }} />
      </div>
    </div>
  );
}
