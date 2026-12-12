'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';

/**
 * Rose petals that spill out of the envelope when the flap opens and burst from its mouth
 * when the card comes out. Plain 2D canvas: pre-rendered shaded petal sprites, tumbling in
 * pseudo-3D (flip = horizontal squash, darker back face), orientation-dependent drag, flutter.
 * The global FX canvas adds the big 3D flower explosion on top of this.
 */

export interface PetalsHandle {
  /** a few petals tumble out of the opening envelope */
  spill(x: number, y: number, width: number, n?: number): void;
  /** radial burst from a point */
  burst(x: number, y: number, n?: number): void;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  flip: number;
  vflip: number;
  size: number;
  kind: number;
  ph: number;
  age: number;
  delay: number;
}

const PALETTE: [string, string, string][] = [
  ['#b3125a', '#ff4f98', '#ffc0da'], // hot pink
  ['#c74a7d', '#f7a8c8', '#fff0f6'], // blush
  ['#6d0a35', '#c41f62', '#ff7bb0'], // deep magenta
  ['#12040a', '#3d0a22', '#7a1a45'], // black baccara
  ['#d0387a', '#ff7fb5', '#ffe3ef'], // rose
];
const WEIGHTS = [0.3, 0.26, 0.18, 0.1, 0.16];

function pickKind(r: number) {
  let acc = 0;
  for (let i = 0; i < WEIGHTS.length; i++) {
    acc += WEIGHTS[i];
    if (r <= acc) return i;
  }
  return 0;
}

function petalSprite([c0, c1, c2]: [string, string, string], back: boolean, variant: number) {
  const w = 64;
  const h = 76;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  const notch = variant === 0 ? 0.16 : variant === 1 ? 0.08 : 0.2;
  const bulge = variant === 2 ? 0.0 : 0.04;
  g.beginPath();
  g.moveTo(w * 0.5, h * 0.97);
  g.bezierCurveTo(w * (0.04 - bulge), h * 0.72, w * -0.02, h * 0.22, w * 0.3, h * 0.07);
  g.quadraticCurveTo(w * 0.5, h * (0.04 + notch), w * 0.7, h * 0.07);
  g.bezierCurveTo(w * 1.02, h * 0.22, w * (0.96 + bulge), h * 0.72, w * 0.5, h * 0.97);
  g.closePath();
  const lg = g.createLinearGradient(0, h, 0, 0);
  lg.addColorStop(0, c0);
  lg.addColorStop(0.5, c1);
  lg.addColorStop(1, c2);
  g.fillStyle = lg;
  g.fill();
  g.save();
  g.clip();
  // cupped shading
  const rg = g.createRadialGradient(w * 0.42, h * 0.42, 2, w * 0.5, h * 0.55, w * 0.62);
  rg.addColorStop(0, back ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.22)');
  rg.addColorStop(0.7, 'rgba(0,0,0,0)');
  rg.addColorStop(1, back ? 'rgba(0,0,0,0.45)' : 'rgba(40,0,20,0.32)');
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);
  // faint veins fanning from the base
  g.strokeStyle = back ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.13)';
  g.lineWidth = 0.7;
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.95);
    g.quadraticCurveTo(w * (0.5 + i * 0.05), h * 0.55, w * (0.5 + i * 0.11), h * 0.12);
    g.stroke();
  }
  // velvet rim light along the upper edge
  g.strokeStyle = back ? 'rgba(255,190,220,0.08)' : 'rgba(255,235,244,0.35)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(w * 0.08, h * 0.38);
  g.bezierCurveTo(w * 0.05, h * 0.2, w * 0.2, h * 0.08, w * 0.3, h * 0.08);
  g.stroke();
  if (back) {
    g.fillStyle = 'rgba(20,0,10,0.28)';
    g.fillRect(0, 0, w, h);
  }
  g.restore();
  return cv;
}

export default function Petals({ className, ref }: { className?: string; ref?: Ref<PetalsHandle> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const api = useRef<PetalsHandle>({ spill() {}, burst() {} });

  useImperativeHandle(ref, () => ({
    spill: (x, y, width, n) => api.current.spill(x, y, width, n),
    burst: (x, y, n) => api.current.burst(x, y, n),
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    };
    resize();

    const front = PALETTE.map((p, i) => petalSprite(p, false, i % 3));
    const back = PALETTE.map((p, i) => petalSprite(p, true, i % 3));
    const unit = Math.max(0.7, Math.min(1.25, Math.min(w, h) / 820));
    const petals: Petal[] = [];
    const R = Math.random;
    const MAX = w < 700 ? 110 : 170;

    const add = (p: Omit<Petal, 'age' | 'rot' | 'vrot' | 'flip' | 'vflip' | 'kind' | 'ph'> & Partial<Petal>) => {
      if (petals.length >= MAX) petals.shift();
      petals.push({
        rot: R() * Math.PI * 2,
        vrot: (R() * 2 - 1) * 4,
        flip: R() * Math.PI * 2,
        vflip: (R() < 0.5 ? -1 : 1) * (3 + R() * 7),
        kind: pickKind(R()),
        ph: R() * Math.PI * 2,
        age: 0,
        ...p,
      });
    };

    api.current = {
      spill(x, y, width, n = 16) {
        if (reduced) return;
        for (let i = 0; i < n; i++) {
          add({
            x: x + (R() - 0.5) * width * 0.8,
            y: y + R() * 12,
            vx: (R() - 0.5) * 140 * unit,
            vy: -(120 + R() * 260) * unit,
            size: (15 + R() * 13) * unit,
            delay: R() * 0.9,
          });
        }
      },
      burst(x, y, n = 70) {
        if (reduced) return;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (R() * 2 - 1) * Math.PI * 0.62;
          const sp = (260 + Math.pow(R(), 0.6) * 900) * unit;
          add({
            x: x + (R() - 0.5) * 40,
            y: y + (R() - 0.5) * 16,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            size: (14 + R() * 18) * unit,
            delay: Math.pow(R(), 2) * 0.25,
          });
        }
      },
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!petals.length) return;
      const G = 520 * unit;
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        if (p.delay > 0) {
          p.delay -= dt;
          continue;
        }
        p.age += dt;
        const face = Math.abs(Math.cos(p.flip)); // 1 = flat to the fall → most drag
        const k = 1.1 + 2.6 * face;
        p.vx += (Math.sin(p.age * 3.1 + p.ph) * 90 * unit - p.vx * k) * dt;
        p.vy += (G - p.vy * k) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.flip += p.vflip * dt * (0.6 + 0.4 * face);
        if (p.y > h + 60 || p.x < -80 || p.x > w + 80) {
          petals.splice(i, 1);
          continue;
        }
        const c = Math.cos(p.flip);
        const sx = Math.max(0.12, Math.abs(c));
        const img = c >= 0 ? front[p.kind] : back[p.kind];
        const s = p.size * dpr;
        const cr = Math.cos(p.rot);
        const sr = Math.sin(p.rot);
        ctx.setTransform(cr * sx, sr * sx, -sr, cr, p.x * dpr, p.y * dpr);
        ctx.globalAlpha = Math.min(1, p.age * 6);
        ctx.drawImage(img, -s * 0.42, -s * 0.5, s * 0.84, s);
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      api.current = { spill() {}, burst() {} };
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
