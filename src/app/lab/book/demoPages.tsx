import Image from 'next/image';
import type { CSSProperties } from 'react';

import type { PageComponent, PageProps } from '@/book/types';
import { photos } from '@/content/photos';

/**
 * Lab-only stand-in pages (?demo=1): dense photo collages, so the book's motion, the fans and the
 * frame rate can be judged with real image weight before the PAGES agents land their spreads.
 */
const PAPERS = ['#f4efea', '#efe6da', '#f6f7f9', '#e8e1d0', '#f2ebe3', '#ece4d8'];
const ACCENT = ['#551116', '#374339', '#2f3d6b', '#c2a97d', '#8b1a1f', '#64272a'];

function Snap({ i, x, y, w, h, r, bw }: { i: number; x: number; y: number; w: number; h: number; r: number; bw?: boolean }) {
  const p = photos[i % photos.length];
  const style: CSSProperties = {
    position: 'absolute',
    left: x,
    top: y,
    width: w,
    height: h,
    transform: `rotate(${r}deg)`,
    background: '#fff',
    padding: 10,
    paddingBottom: 34,
    boxShadow: '0 1px 2px rgba(0,0,0,.25), 0 8px 18px rgba(30,20,10,.25)',
  };
  return (
    <div style={style}>
      <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', filter: bw ? 'grayscale(1) contrast(1.05)' : 'sepia(.12) saturate(.92)' }}>
        <Image src={p.src} alt="" fill sizes="(max-width: 720px) 40vw, 18vw" quality={75} style={{ objectFit: 'cover', objectPosition: p.focus }} />
      </div>
      <div style={{ position: 'absolute', left: '-14%', top: -12, width: '46%', height: 26, background: 'rgba(214,200,170,.75)', transform: 'rotate(-8deg)' }} />
    </div>
  );
}

function makeDemo(face: number): PageComponent {
  const Demo = ({ side }: PageProps) => {
    if (face === 0 || face === 21) {
      return (
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: 'radial-gradient(circle at 40% 35%, #7a1820, #4a0d12 75%)' }}>
          <span className="font-script text-[110px] leading-none text-[#e9d6b6]">{face === 0 ? 'the story of us' : 'xoxo'}</span>
          {face === 0 ? (
            <div className="relative mt-10 grid grid-cols-3 gap-1.5" style={{ width: 360, clipPath: 'path("M180 330 C 60 250 0 170 0 95 C 0 40 40 0 92 0 C 135 0 165 25 180 60 C 195 25 225 0 268 0 C 320 0 360 40 360 95 C 360 170 300 250 180 330 Z")', height: 330 }}>
              {Array.from({ length: 9 }, (_, k) => (
                <div key={k} className="relative h-[108px] overflow-hidden">
                  <Image src={photos[(k * 3) % photos.length].src} alt="" fill sizes="10vw" style={{ objectFit: 'cover' }} />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      );
    }
    const s = face * 7;
    const bg = PAPERS[face % PAPERS.length];
    const ac = ACCENT[face % ACCENT.length];
    return (
      <div className="absolute inset-0" style={{ background: bg }}>
        <div style={{ position: 'absolute', left: side === 'left' ? -40 : 300, top: 520, width: 420, height: 520, background: ac, transform: 'rotate(-6deg)', borderRadius: 8, opacity: 0.92 }} />
        <span className="font-hand absolute text-[30px] text-[#2a2321]" style={{ left: 56, top: 54, transform: 'rotate(-3deg)' }}>
          page {face} · {['june', 'july', 'august', 'sept', 'october', 'november', 'december'][face % 7]}
        </span>
        <Snap i={s} x={60} y={130} w={300} h={360} r={-4} />
        <Snap i={s + 1} x={330} y={110} w={250} h={290} r={5} bw={face % 3 === 0} />
        <Snap i={s + 2} x={300} y={430} w={290} h={250} r={-2} />
        <Snap i={s + 3} x={50} y={540} w={260} h={300} r={3} />
        <Snap i={s + 4} x={360} y={690} w={210} h={200} r={-7} />
        <p className="font-hand absolute text-[22px] leading-[1.5] text-[#2a2321]" style={{ left: 70, top: 880, width: 500, transform: 'rotate(-1deg)' }}>
          every moment with you felt like magic ♡
        </p>
      </div>
    );
  };
  Demo.displayName = `DemoPage${face}`;
  return Demo;
}

export const DEMO_PAGES: readonly PageComponent[] = Array.from({ length: 22 }, (_, i) => makeDemo(i));
