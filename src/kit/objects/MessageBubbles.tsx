'use client';

import type { CSSProperties } from 'react';

import { placeStyle } from './shared/place';
import { rngFrom } from './shared/rng';
import { OBJ_SHADOW } from './shared/shadow';
import { texOverlay } from './shared/tex';
import type { ObjectPlacement } from './shared/types';

export interface Message {
  from: 'me' | 'them';
  text: string;
}

export interface MessageBubblesProps extends ObjectPlacement {
  messages: Message[];
  /** column width in design px (default 300) */
  width?: number;
  /** text size in design px (default 20 — stays legible on a scaled page) */
  fontSize?: number;
  /** small grey line above the thread, e.g. 'Today 11:42 PM' */
  header?: string;
  /** under the last blue bubble, e.g. 'Delivered' or 'Read 11:52 PM' */
  receipt?: string;
  /**
   * 'screen'   — printed screenshot on a white card (default)
   * 'stickers' — every bubble cut out with a white border, slightly askew
   * 'bare'     — just the bubbles (put them on a phone, a card…)
   */
  look?: 'screen' | 'stickers' | 'bare';
}

const BLUE = '#0b84fe';
const GREY = '#e9e9eb';

/** iMessage bubbles — blue for "me", grey for "them", with the proper tails on the last bubble of each run. */
export function MessageBubbles({ messages, width: widthIn, fontSize = 20, header, receipt, look = 'screen', ...place }: MessageBubblesProps) {
  const width = widthIn ?? place.w ?? 300;
  const fs = fontSize;
  const pad = look === 'screen' ? fs * 0.8 : 0;
  const rnd = rngFrom(messages.map((m) => m.text).join('|'));
  const lastMe = messages.map((m) => m.from).lastIndexOf('me');

  const card: CSSProperties =
    look === 'screen'
      ? { background: '#fbfbfa', borderRadius: fs * 0.5, boxShadow: OBJ_SHADOW.paper, padding: pad, overflow: 'hidden' }
      : {};

  return (
    <div style={placeStyle(place, width, 'auto', card)} aria-hidden>
      {look === 'screen' && <div style={texOverlay('fibre', 0.08, 200)} />}
      {header && (
        <div style={{ textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: fs * 0.62, fontWeight: 600, color: '#8e8e93', marginBottom: fs * 0.5 }}>{header}</div>
      )}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
        {messages.map((m, i) => {
          const next = messages[i + 1];
          const tail = !next || next.from !== m.from;
          const gapAfter = !next ? 0 : next.from === m.from ? fs * 0.12 : fs * 0.5;
          const me = m.from === 'me';
          const tilt = look === 'stickers' ? (rnd() - 0.5) * 4 : 0;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: me ? 'flex-end' : 'flex-start', marginBottom: gapAfter }}>
              <div
                style={{
                  position: 'relative',
                  maxWidth: '78%',
                  transform: tilt ? `rotate(${tilt}deg)` : undefined,
                  ...(look === 'stickers'
                    ? { padding: fs * 0.16, background: '#fff', borderRadius: fs * 1.05, boxShadow: OBJ_SHADOW.thin }
                    : {}),
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    padding: `${fs * 0.36}px ${fs * 0.62}px ${fs * 0.4}px`,
                    borderRadius: fs * 0.9,
                    background: me ? BLUE : GREY,
                    color: me ? '#fff' : '#000',
                    fontFamily: 'var(--font-ui)',
                    fontSize: fs,
                    lineHeight: 1.25,
                    letterSpacing: '-0.01em',
                    overflowWrap: 'break-word',
                  }}
                >
                  {m.text}
                  {tail && (
                    <svg
                      width={fs * 1.1}
                      height={fs * 1.1}
                      viewBox="-14 -20 22 22"
                      style={{ position: 'absolute', bottom: -fs * 0.1, [me ? 'right' : 'left']: -fs * 0.4, transform: me ? undefined : 'scaleX(-1)' }}
                    >
                      <path d="M-12 -10 L-1.6 -10 C-0.6 -4.2 1.8 -1.1 6 0 C1.6 0.3 -2 -0.4 -6 -1.5 C-8.6 -1.1 -10.6 -0.4 -12 0 Z" fill={me ? BLUE : GREY} />
                    </svg>
                  )}
                </div>
              </div>
              {me && i === lastMe && receipt && (
                <div style={{ fontFamily: 'var(--font-ui)', fontSize: fs * 0.56, fontWeight: 600, color: '#8e8e93', marginTop: fs * 0.18, marginRight: fs * 0.2 }}>
                  {receipt}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
