'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { FACES } from '../engine/faces';
import { IconBook, IconClose, IconEnvelope, IconRestart, IconSearch, IconSpeaker } from './icons';

/**
 * iPadOS-style popovers on the navy (light material, black text). On phones they become a bottom sheet.
 * `anchor`: where the popover hangs from (screen px): top-right under the buttons, or above a bottom button.
 */
export interface Anchor {
  x: number;
  y: number;
  /** 'below' hangs under (x = right edge); 'above' sits over (x = centre) */
  place: 'below' | 'above';
}

function Popover({
  open,
  anchor,
  phone,
  onClose,
  width = 330,
  label,
  children,
}: {
  open: boolean;
  anchor: Anchor;
  phone: boolean;
  onClose: () => void;
  width?: number;
  label: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const style: CSSProperties = phone
    ? {
        left: 8,
        right: 8,
        bottom: 'calc(8px + env(safe-area-inset-bottom))',
        transform: open ? 'translateY(0)' : 'translateY(24px)',
        transformOrigin: '50% 100%',
      }
    : anchor.place === 'below'
      ? { right: Math.max(12, anchor.x), top: anchor.y, width, transformOrigin: '90% 0%', transform: open ? 'scale(1)' : 'scale(.94)' }
      : {
          left: anchor.x - width / 2,
          bottom: anchor.y,
          width,
          transformOrigin: '50% 100%',
          transform: open ? 'scale(1)' : 'scale(.94)',
        };

  return (
    <div
      className="fixed inset-0 z-[40]"
      style={{ pointerEvents: open ? 'auto' : 'none', visibility: open ? 'visible' : 'hidden', transition: open ? 'none' : 'visibility 0s .2s' }}
      onPointerDown={(e) => {
        if (!box.current?.contains(e.target as Node)) onClose();
      }}
    >
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={{ background: phone ? 'rgba(14,16,36,.32)' : 'transparent', opacity: open ? 1 : 0 }}
      />
      <div
        ref={box}
        role="dialog"
        aria-label={label}
        aria-modal="false"
        className="absolute overflow-hidden font-ui text-[#151515]"
        style={{
          ...style,
          maxHeight: phone ? '72svh' : 'min(560px, calc(100svh - 140px))',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: phone ? 22 : 16,
          background: 'rgba(249,248,246,.94)',
          backdropFilter: 'blur(24px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.5)',
          boxShadow: '0 0 0 .5px rgba(0,0,0,.08), 0 10px 40px rgba(8,10,30,.35), 0 2px 8px rgba(8,10,30,.18)',
          opacity: open ? 1 : 0,
          transition: 'opacity .18s ease, transform .22s cubic-bezier(.2,.9,.3,1.15)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/* ───────────────────────── page list (magnifier) ───────────────────────── */

interface Entry {
  face: number;
  num: string;
  label: string;
  hint: string;
}

const ENTRIES: Entry[] = (() => {
  const e: Entry[] = [{ face: 0, num: '', label: 'The cover', hint: 'the story of us' }];
  for (let i = 1; i < FACES.length - 1; i += 2) {
    const f = FACES[i];
    e.push({ face: i, num: String(f.spread + 1).padStart(2, '0'), label: f.label, hint: `pages ${f.page}–${f.page + 1}` });
  }
  e.push({ face: FACES.length - 1, num: '', label: 'The back cover', hint: 'the end — for now' });
  return e;
})();

export function PageListSheet({
  open,
  anchor,
  phone,
  current,
  onClose,
  onPick,
}: {
  open: boolean;
  anchor: Anchor;
  phone: boolean;
  /** faces showing now */
  current: number[];
  onClose: () => void;
  onPick: (face: number) => void;
}) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setQ('');
  }
  useEffect(() => {
    if (open && !phone) {
      const id = setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
      return () => clearTimeout(id);
    }
  }, [open, phone]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return ENTRIES;
    return ENTRIES.filter((e) => `${e.num} ${e.label} ${e.hint}`.toLowerCase().includes(s));
  }, [q]);

  const isCurrent = (e: Entry) => current.includes(e.face) || (e.face > 0 && current.includes(e.face + 1) && e.face < FACES.length - 1);

  return (
    <Popover open={open} anchor={anchor} phone={phone} onClose={onClose} label="Pages" width={340}>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <div className="flex h-9 flex-1 items-center gap-1.5 rounded-[10px] bg-black/[.06] px-2.5 text-black/45">
          <IconSearch size={16} weight={2} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && list[0]) onPick(list[0].face);
            }}
            placeholder="Find a month or a page"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#151515] outline-none placeholder:text-black/40"
            aria-label="Find a month or a page"
          />
        </div>
        {phone ? (
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-black/[.06] text-black/60">
            <IconClose size={16} weight={2.2} />
          </button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-2">
        {list.map((e) => {
          const cur = isCurrent(e);
          return (
            <button
              key={e.face}
              type="button"
              onClick={() => onPick(e.face)}
              className="flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-black/[.05] active:bg-black/[.08]"
            >
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums"
                style={{ background: cur ? '#151515' : 'rgba(0,0,0,.06)', color: cur ? '#fff' : 'rgba(0,0,0,.55)' }}
              >
                {e.num || <IconBook size={15} weight={2} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] leading-tight font-medium">{e.label}</span>
                <span className="block truncate text-[12.5px] leading-tight text-black/45">{e.hint}</span>
              </span>
              {cur ? <span className="shrink-0 text-[12px] font-medium text-black/40">now</span> : null}
            </button>
          );
        })}
        {list.length === 0 ? <p className="px-3 py-6 text-center text-[14px] text-black/45">Nothing by that name — try a month.</p> : null}
      </div>
    </Popover>
  );
}

/* ───────────────────────── menu (≡ / •••) ───────────────────────── */

export function MenuSheet({
  open,
  anchor,
  phone,
  muted,
  onClose,
  onToggleSound,
  onRestart,
  onReplay,
}: {
  open: boolean;
  anchor: Anchor;
  phone: boolean;
  muted: boolean;
  onClose: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
  onReplay: () => void;
}) {
  const row = 'flex w-full items-center gap-3 px-4 py-3 text-left text-[15.5px] transition-colors hover:bg-black/[.04] active:bg-black/[.08]';
  return (
    <Popover open={open} anchor={anchor} phone={phone} onClose={onClose} label="Menu" width={290}>
      <div className="py-1.5">
        <button type="button" role="switch" aria-checked={!muted} onClick={onToggleSound} className={row}>
          <IconSpeaker muted={muted} size={21} className="shrink-0 text-black/70" />
          <span className="flex-1">Sound</span>
          <span
            aria-hidden
            className="relative inline-block h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200"
            style={{ background: muted ? 'rgba(0,0,0,.14)' : '#34c759' }}
          >
            <span
              className="absolute top-[2px] left-[2px] h-[22px] w-[22px] rounded-full bg-white transition-transform duration-200"
              style={{ transform: muted ? 'translateX(0)' : 'translateX(18px)', boxShadow: '0 1px 3px rgba(0,0,0,.25)' }}
            />
          </span>
        </button>
        <div className="mx-4 h-px bg-black/[.08]" />
        <button type="button" onClick={onRestart} className={row}>
          <IconRestart size={21} className="shrink-0 text-black/70" />
          <span className="flex-1">Read from the start</span>
        </button>
        <div className="mx-4 h-px bg-black/[.08]" />
        <button type="button" onClick={onReplay} className={row}>
          <IconEnvelope size={21} className="shrink-0 text-black/70" />
          <span className="flex-1">Replay the envelope</span>
        </button>
      </div>
    </Popover>
  );
}
