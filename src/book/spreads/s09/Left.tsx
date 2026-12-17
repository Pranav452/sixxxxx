'use client';

import { memo, type CSSProperties, type ReactNode } from 'react';

import type { PageProps } from '@/book/types';
import { photo, photos, type PhotoMeta } from '@/content/photos';
import { Paper } from '@/kit';

import { CandyHeart, Flourish, PinkFrame } from './Bits';

const INK = '#191614';
const P = (id: string): PhotoMeta => photo(id) ?? photos[0];

/** an underlined section head, like the pin's "Endless Laughter" */
function Head({ x, y, w, align = 'left', children }: { x: number; y: number; w: number; align?: 'left' | 'right'; children: ReactNode }) {
  return (
    <div
      className="font-news"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        textAlign: align,
        fontSize: 19.5,
        fontWeight: 700,
        lineHeight: 1.1,
        color: INK,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ borderBottom: `1.6px solid ${INK}`, paddingBottom: 1 }}>{children}</span>
    </div>
  );
}

/** italic body copy of a section */
function Body({ x, y, w, align = 'left', children, style }: { x: number; y: number; w: number; align?: 'left' | 'right'; children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      className="font-news"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        textAlign: align,
        fontSize: 15.6,
        fontStyle: 'italic',
        lineHeight: 1.36,
        color: 'rgba(25,22,20,0.9)',
        hyphens: 'auto',
        ...style,
      }}
      lang="en"
    >
      {children}
    </div>
  );
}

/** a small printed heart (newspaper ink red) flanking the closing line */
function CandyHeartMini() {
  return (
    <svg viewBox="0 0 34 30" width={15} height={13} aria-hidden>
      <path d="M17 28.6C15.7 27.3 2 19.5 2 10.2 2 5.3 5.6 2 9.6 2c3.2 0 5.6 1.8 7.4 4.4C18.8 3.8 21.2 2 24.4 2 28.4 2 32 5.3 32 10.2 32 19.5 18.3 27.3 17 28.6Z" fill="#c63a55" />
    </svg>
  );
}

/** our words for the appreciation post — every line is built from story.ts facts */
const THANKS = {
  coincidences:
    'Babe, thank you for every single coincidence — way too many to be an accident. From the 12th of June in Fanaswadi till today, every moment with you has felt like magic.',
  fiveDays:
    "Thank you for July's five-day stretch — days and nights of getting to know you even better. Five days was all it took to stop wondering, and to be so sure about us.",
  garba:
    "Thank you for the trip I never thought I'd do, and for Navratri — garba every single night, spinning all night, my eyes always finding you. Oye hoye hoye.",
  nothing:
    'Thank you for all our lazy days, aimlessly doing absolutely nothing productive, left and right. Doing nothing with you will always be my favourite plan.',
  you: 'And thank you for being exactly you — exactly me, just in a female body. Never change, babydoll.',
};

/**
 * s09 · left — the pin's appreciation-post newspaper, made ours: "Girlfriend Appreciation Post", "Babydoll,
 * Thank You For..", five thank-yous (the coincidences, the five days, the garba nights, doing nothing together,
 * being exactly you) with photos on candy-pink mats and conversation hearts.
 */
const AppreciationPost = memo(function AppreciationPost() {
  return (
    <div className="absolute inset-0">
      <Paper kind="rough" tone="#eceef2" elevation={false} seed="s09-post" />

      {/* ── masthead ── */}
      <div className="font-news" style={{ position: 'absolute', left: 28, top: 30, fontSize: 13, fontStyle: 'italic', color: INK, opacity: 0.85 }}>
        Special Edition
      </div>
      <Flourish x={245} y={24} w={150} />
      <div className="font-news" style={{ position: 'absolute', right: 28, top: 30, fontSize: 13, fontStyle: 'italic', color: INK, opacity: 0.85 }}>
        Mumbai
      </div>
      <div style={{ position: 'absolute', left: 26, right: 26, top: 56, height: 2.6, background: INK }} />
      <svg width={588} height={70} viewBox="0 0 588 70" style={{ position: 'absolute', left: 26, top: 60, overflow: 'visible' }} aria-label="Girlfriend Appreciation Post">
        <text x={1} y={53} textLength={586} lengthAdjust="spacingAndGlyphs" className="font-blackletter" fontSize={50} fill={INK}>
          Girlfriend Appreciation Post
        </text>
      </svg>
      <div style={{ position: 'absolute', left: 26, right: 26, top: 134, height: 4.2, background: INK }} />
      <div style={{ position: 'absolute', left: 26, right: 26, top: 141, height: 1.2, background: INK }} />

      <div className="font-script" style={{ position: 'absolute', left: 22, top: 138, fontSize: 70, lineHeight: 1.2, color: '#66625f', whiteSpace: 'nowrap' }}>
        Babydoll
      </div>
      <div className="font-bodoni" style={{ position: 'absolute', left: 232, top: 162, fontSize: 43, fontWeight: 800, lineHeight: 1, color: INK, letterSpacing: '-0.012em', whiteSpace: 'nowrap' }}>
        ,Thank You For..
      </div>
      <div style={{ position: 'absolute', left: 26, right: 26, top: 218, height: 1.4, background: INK }} />

      {/* ── 1 · the coincidences ── */}
      <PinkFrame x={26} y={236} w={226} h={226} src={P('2026-06-13')} at={[0.5, 0.4]} zoom={1.05} />
      <Head x={268} y={238} w={200}>
        All the coincidences
      </Head>
      <Body x={268} y={268} w={196}>
        {THANKS.coincidences}
      </Body>
      <CandyHeart x={474} y={230} size={50} lines={['MY', 'GIRL']} rotate={-8} />
      <CandyHeart x={522} y={236} size={48} lines={['U+ME']} color="blush" rotate={5} />
      <CandyHeart x={568} y={228} size={50} lines={['LOVE', 'YOU']} rotate={-3} />
      <PinkFrame x={480} y={290} w={136} h={172} src={P('2026-09-26')} at={[0.5, 0.45]} zoom={1.1} />

      {/* ── 2 · the five days  ·  3 · garba ── */}
      <Head x={26} y={482} w={280}>
        Those five days
      </Head>
      <Head x={330} y={482} w={286} align="right">
        Garba every night
      </Head>
      <PinkFrame x={26} y={512} w={282} h={166} src={P('2026-07-26')} at={[0.5, 0.36]} />
      <Body x={330} y={512} w={286} align="right">
        {THANKS.garba}
      </Body>

      <Body x={26} y={690} w={282}>
        {THANKS.fiveDays}
      </Body>

      {/* ── 4 · doing nothing ── */}
      <Head x={330} y={622} w={200}>
        Doing nothing, together
      </Head>
      <Body x={330} y={652} w={150}>
        {THANKS.nothing}
      </Body>
      <PinkFrame x={490} y={644} w={126} h={172} src={P('2026-11-25')} grade="bw" at={[0.5, 0.45]} zoom={1.2} />

      {/* ── 5 · being exactly you: the closing line, centred between rules ── */}
      <div style={{ position: 'absolute', left: 26, right: 26, top: 836, height: 1.2, background: INK }} />
      <div style={{ position: 'absolute', left: 26, right: 26, top: 839.6, height: 0.6, background: INK, opacity: 0.7 }} />
      <div style={{ position: 'absolute', left: 26, right: 26, top: 852, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        <CandyHeartMini />
        <span className="font-news" style={{ fontSize: 19.5, fontWeight: 700, color: INK, borderBottom: `1.6px solid ${INK}`, paddingBottom: 1, lineHeight: 1.1 }}>
          Being exactly you
        </span>
        <CandyHeartMini />
      </div>
      <Body x={50} y={884} w={540} style={{ textAlign: 'center', fontSize: 16 }}>
        {THANKS.you}
      </Body>
    </div>
  );
});

export default function S09Left(props: PageProps) {
  void props;
  return <AppreciationPost />;
}
