'use client';

import { useEffect, useRef } from 'react';

/**
 * Slow drifting dust motes on the velvet stage (2D canvas, additive). Motes glow brighter
 * inside the soft spotlight cone, near ones are large defocused bokeh discs.
 */

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  ph: number;
  tw: number;
  c: number;
  a: number;
}

function sprite(color: string, disc: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (disc) {
    grd.addColorStop(0, color);
    grd.addColorStop(0.72, color);
    grd.addColorStop(0.86, color);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.55;
  } else {
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.18, color);
    grd.addColorStop(0.5, color.replace(/[\d.]+\)$/, '0.18)'));
    grd.addColorStop(1, 'rgba(0,0,0,0)');
  }
  g.fillStyle = grd;
  g.beginPath();
  g.arc(32, 32, 32, 0, Math.PI * 2);
  g.fill();
  return c;
}

export default function Motes({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const colors = ['rgba(255,150,196,1)', 'rgba(246,214,160,1)', 'rgba(255,228,240,1)'];
    const dots = colors.map((c) => sprite(c, false));
    const discs = colors.map((c) => sprite(c, true));

    const N = w < 700 ? 52 : 96;
    const rnd = Math.random;
    const make = (anywhere: boolean): Mote => {
      const z = Math.pow(rnd(), 1.7);
      const r = rnd();
      return {
        x: rnd() * w,
        y: anywhere ? rnd() * h : h + 20 + rnd() * 40,
        z,
        vx: (rnd() * 2 - 1) * (2 + z * 4),
        vy: -(2.5 + z * 9 + rnd() * 3),
        ph: rnd() * Math.PI * 2,
        tw: 0.6 + rnd() * 1.8,
        c: r < 0.55 ? 0 : r < 0.85 ? 1 : 2,
        a: 0.35 + rnd() * 0.65,
      };
    };
    const motes = Array.from({ length: N }, () => make(true));

    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      const fade = Math.min(1, t / 2.4);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      const cx = w / 2;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += (m.vx + Math.sin(t * 0.35 + m.ph) * (3 + m.z * 5)) * dt;
        m.y += m.vy * dt;
        if (m.y < -30 || m.x < -40 || m.x > w + 40) {
          motes[i] = make(false);
          continue;
        }
        // light cone from the top centre
        const halfW = w * (0.08 + 0.22 * Math.max(0, m.y / h));
        const dx = Math.abs(m.x - cx) / Math.max(1, halfW);
        const beam = 0.32 + 0.68 * Math.max(0, 1 - dx * dx);
        const twinkle = 0.55 + 0.45 * Math.sin(t * m.tw + m.ph);
        const near = m.z > 0.82;
        const size = near ? 10 + (m.z - 0.82) * 90 : 1.2 + m.z * 6.5;
        const alpha = (near ? 0.1 : m.a) * beam * twinkle * fade * (near ? 1 : 0.85);
        ctx.globalAlpha = Math.min(1, alpha);
        const img = near ? discs[m.c] : dots[m.c];
        ctx.drawImage(img, m.x - size / 2, m.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
