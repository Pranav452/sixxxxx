'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';

import { flowerSprite, petalSprite, type InkName, type PetalShape } from '@/lib/fx/flowers/pressed';

/**
 * A few pressed petals that slip out of the envelope as its flap opens. Plain 2D canvas with the
 * same pressed-botanical art as the 3D burst (src/lib/fx/flowers/pressed.ts): flat, matte,
 * tumbling in pseudo-3D (flip = squash, back face a touch darker), orientation-dependent drag.
 */

export interface PetalsHandle {
  /** a few petals slip out of the opening envelope */
  spill(x: number, y: number, width: number, n?: number): void;
  /** radial puff from a point */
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
  sprite: number;
  ph: number;
  age: number;
  delay: number;
}

const INKS: [InkName, number][] = [
  ['cherry', 0.36],
  ['wine', 0.26],
  ['rosewood', 0.16],
  ['cream', 0.22],
];

function pickInk(r: number): InkName {
  let acc = 0;
  for (const [k, w] of INKS) {
    acc += w;
    if (r <= acc) return k;
  }
  return 'cherry';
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    };
    resize();

    // sprite set: petals of every shape in every ink, plus a few whole pressed flowers
    const sprites: { img: HTMLCanvasElement; flower: boolean }[] = [];
    const petalIdx: Record<InkName, number[]> = { cherry: [], wine: [], rosewood: [], cream: [] };
    let seed = 11;
    for (const [ink] of INKS) {
      for (const shape of [0, 2, 3, 0] as PetalShape[]) {
        petalIdx[ink].push(sprites.length);
        sprites.push({ img: petalSprite(shape, ink, seed++ * 7, 96), flower: false });
      }
    }
    const flowerIdx = [
      sprites.push({ img: flowerSprite('cosmos', 'cherry', 5, 150), flower: true }) - 1,
      sprites.push({ img: flowerSprite('anemone', 'wine', 9, 150), flower: true }) - 1,
      sprites.push({ img: flowerSprite('blossom', 'cream', 13, 150), flower: true }) - 1,
    ];

    const unit = Math.max(0.72, Math.min(1.2, Math.min(w, h) / 820));
    const petals: Petal[] = [];
    const R = Math.random;
    const MAX = 90;

    const add = (p: Omit<Petal, 'age' | 'rot' | 'vrot' | 'flip' | 'vflip' | 'ph'> & Partial<Petal>) => {
      if (petals.length >= MAX) petals.shift();
      petals.push({
        rot: R() * Math.PI * 2,
        vrot: (R() * 2 - 1) * 2.6,
        flip: R() * Math.PI * 2,
        vflip: (R() < 0.5 ? -1 : 1) * (2 + R() * 5),
        ph: R() * Math.PI * 2,
        age: 0,
        ...p,
      });
    };
    const anyPetal = () => {
      const list = petalIdx[pickInk(R())];
      return list[Math.floor(R() * list.length)];
    };

    api.current = {
      spill(x, y, width, n = 10) {
        if (reduced) return;
        for (let i = 0; i < n; i++) {
          const flower = i === 2 || i === 7;
          add({
            x: x + (R() - 0.5) * width * 0.7,
            y: y + R() * 10,
            vx: (R() - 0.5) * 120 * unit,
            vy: -(150 + R() * 230) * unit,
            size: (flower ? 40 + R() * 10 : 20 + R() * 11) * unit,
            sprite: flower ? flowerIdx[i % flowerIdx.length] : anyPetal(),
            delay: R() * 0.7,
          });
        }
      },
      burst(x, y, n = 40) {
        if (reduced) return;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (R() * 2 - 1) * Math.PI * 0.55;
          const sp = (220 + Math.pow(R(), 0.6) * 640) * unit;
          const flower = R() < 0.1;
          add({
            x: x + (R() - 0.5) * 40,
            y: y + (R() - 0.5) * 16,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            size: (flower ? 38 + R() * 12 : 18 + R() * 14) * unit,
            sprite: flower ? flowerIdx[Math.floor(R() * flowerIdx.length)] : anyPetal(),
            delay: Math.pow(R(), 2) * 0.25,
          });
        }
      },
    };

    let raf = 0;
    let last = performance.now();
    let dirty = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!petals.length && !dirty) return; // idle: nothing on the canvas, nothing to do
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dirty = petals.length > 0;
      if (!dirty) return;
      const G = 420 * unit;
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        if (p.delay > 0) {
          p.delay -= dt;
          continue;
        }
        p.age += dt;
        const face = Math.abs(Math.cos(p.flip)); // 1 = flat to the fall → most drag
        const k = 1.3 + 2.8 * face;
        p.vx += (Math.sin(p.age * 2.6 + p.ph) * 80 * unit - p.vx * k) * dt;
        p.vy += (G - p.vy * k) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.flip += p.vflip * dt * (0.5 + 0.5 * face);
        if (p.y > h + 80 || p.x < -100 || p.x > w + 100) {
          petals.splice(i, 1);
          continue;
        }
        const c = Math.cos(p.flip);
        const sx = Math.max(0.1, Math.abs(c));
        const sp = sprites[p.sprite];
        const img = sp.img;
        const s = p.size * dpr;
        const cr = Math.cos(p.rot);
        const sr = Math.sin(p.rot);
        ctx.setTransform(cr * sx, sr * sx, -sr, cr, p.x * dpr, p.y * dpr);
        ctx.globalAlpha = Math.min(1, p.age * 5) * (c >= 0 ? 1 : 0.88);
        const aspect = img.width / img.height;
        ctx.drawImage(img, -s * aspect * 0.5, -s * 0.5, s * aspect, s);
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
