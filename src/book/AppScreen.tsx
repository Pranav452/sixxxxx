'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { story } from '@/content/story';
import { sfx } from '@/lib/audio/sfx';
import { useSite } from '@/lib/store';

import BookStage from './BookStage';
import { DiscButton, RingButton } from './chrome/Buttons';
import GridView from './chrome/GridView';
import {
  IconBook,
  IconChevronLeft,
  IconChevronRight,
  IconDots,
  IconGrid,
  IconMenu,
  IconPencilSlash,
  IconSearch,
  IconShare,
} from './chrome/icons';
import { MenuSheet, PageListSheet, type Anchor } from './chrome/Sheets';
import { shareBook } from './chrome/share';
import { BookController } from './engine/controller';
import { facesAt, LEAF_COUNT, posFromStore, spreadToSingle, storeStateOf } from './engine/faces';
import { computeMetrics } from './engine/metrics';
import { PAGE_COUNT } from './registry';
import type { PageComponent } from './types';

/**
 * The app screen, one-to-one with the pin: navy, two ring buttons top-left (book / all pages), two
 * top-right (find a page / menu), "Love Story" + page count + caption, the book, and four white discs
 * at the bottom (‹ · ••• · share · ›). Hidden until the envelope hands over (`introDone`), then the
 * closed cover scales in and the chrome fades up.
 */

type Sheet = null | 'list' | 'menu' | 'menu-bottom';

const subscribeResize = (cb: () => void) => {
  window.addEventListener('resize', cb);
  window.visualViewport?.addEventListener('resize', cb);
  return () => {
    window.removeEventListener('resize', cb);
    window.visualViewport?.removeEventListener('resize', cb);
  };
};
const readW = () => window.innerWidth;
const readH = () => window.innerHeight;
const zero = () => 0;

const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const readReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const no = () => false;

const bookKey = (s: { bookOpen: boolean; spread: number; pageInSpread: 0 | 1; atBackCover: boolean }) =>
  `${+s.bookOpen}|${s.spread}|${s.pageInSpread}|${+s.atBackCover}`;

export default function AppScreen({ pages }: { /** lab only: stand-in pages, one per face */ pages?: readonly PageComponent[] } = {}) {
  const vw = useSyncExternalStore(subscribeResize, readW, zero);
  const vh = useSyncExternalStore(subscribeResize, readH, zero);
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, no);

  const introDone = useSite((s) => s.introDone);
  const cakeOpen = useSite((s) => s.cakeOpen);
  const view = useSite((s) => s.view);
  const muted = useSite((s) => s.muted);

  const [ctl] = useState(() => new BookController());
  const center = useSyncExternalStore(ctl.onCenter, ctl.getCenter, zero);

  /* ── layout: measure the title block (the caption may wrap), derive the rest ── */
  const titleRef = useRef<HTMLDivElement>(null);
  const [titleH, setTitleH] = useState(0);
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTitleH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const m = useMemo(() => (vw > 0 && vh > 0 ? computeMetrics(vw, vh, titleH || vh * 0.16) : null), [vw, vh, titleH]);
  const phone = vw > 0 && vw < 560;

  /* ── engine ↔ layout: mode, page width, first position (?spread=N) ── */
  const inited = useRef(false);
  useLayoutEffect(() => {
    if (!m) return;
    ctl.configure(m.W, reduced);
    if (!inited.current) {
      inited.current = true;
      const q = new URLSearchParams(window.location.search).get('spread');
      const n = q !== null && q.trim() !== '' && Number.isFinite(Number(q)) ? Math.max(0, Math.min(LEAF_COUNT, Math.round(Number(q)))) : null;
      const p = n !== null ? (m.mode === 'spread' ? n : spreadToSingle(n)) : posFromStore(m.mode, useSite.getState());
      ctl.start(m.mode, p);
    } else if (ctl.mode !== m.mode) {
      ctl.setMode(m.mode, useSite.getState().pageInSpread);
    } else {
      ctl.refresh();
    }
  }, [m, ctl, reduced]);

  useEffect(() => () => ctl.dispose(), [ctl]);

  /* ── engine → store (settled positions) and store → engine (replay(), anyone else) ── */
  const written = useRef('');
  useEffect(() => {
    const sync = (p: number) => {
      const st = storeStateOf(ctl.mode, p);
      written.current = bookKey(st);
      if (bookKey(useSite.getState()) !== written.current) useSite.setState(st);
    };
    if (inited.current && !ctl.busy) sync(Math.round(ctl.pos)); // the first position was set before we listened
    return ctl.onSettle(sync);
  }, [ctl]);
  useEffect(
    () =>
      useSite.subscribe((s, prev) => {
        if (bookKey(s) === bookKey(prev) || bookKey(s) === written.current) return;
        written.current = bookKey(s);
        ctl.goTo(posFromStore(ctl.mode, s), { instant: !s.introDone });
      }),
    [ctl],
  );

  /* ── actions ── */
  const [sheet, setSheet] = useState<Sheet>(null);
  const sheetRef = useRef<Sheet>(null);
  useEffect(() => {
    sheetRef.current = sheet;
  }, [sheet]);
  const [toast, setToast] = useState<{ msg: string; id: number } | null>(null);
  const flipEl = useRef<HTMLDivElement>(null);
  const flipping = useRef(false);

  /** from the back cover: turn the closed book over to its front; from inside: riffle back to the cover */
  const restart = useCallback(() => {
    const el = flipEl.current;
    const atBack = !ctl.busy && Math.round(ctl.pos) === ctl.max;
    if (!el || !atBack || reduced || typeof el.animate !== 'function') {
      ctl.goTo(0);
      return;
    }
    if (flipping.current) return;
    flipping.current = true;
    sfx.play('whoosh', { volume: 0.5 });
    const a1 = el.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }], {
      duration: 240,
      easing: 'cubic-bezier(.55,0,.9,.45)',
      fill: 'forwards',
    });
    a1.onfinish = () => {
      ctl.goTo(0, { instant: true });
      const a2 = el.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], {
        duration: 420,
        easing: 'cubic-bezier(.12,.7,.3,1)',
      });
      a1.cancel();
      a2.onfinish = () => {
        flipping.current = false;
      };
    };
  }, [ctl, reduced]);

  const forward = useCallback(() => {
    if (flipping.current) return;
    const atBack = !ctl.busy && Math.round(ctl.pos) === ctl.max;
    if (atBack) restart();
    else ctl.next();
  }, [ctl, restart]);
  const back = useCallback(() => {
    if (!flipping.current) ctl.prev();
  }, [ctl]);

  const pick = useCallback(
    (face: number) => {
      setSheet(null);
      if (useSite.getState().view === 'grid') {
        useSite.getState().setView('book');
        ctl.goToFace(face, { instant: true });
      } else ctl.goToFace(face);
    },
    [ctl],
  );

  const doShare = useCallback(async () => {
    const r = await shareBook();
    if (r === 'copied') setToast({ msg: 'Link copied', id: Date.now() });
    else if (r === 'failed') setToast({ msg: 'Couldn’t share — copy the address bar', id: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  const toggleSound = useCallback(() => {
    const next = !useSite.getState().muted;
    useSite.getState().setMuted(next);
    sfx.setMuted(next);
    if (!next) {
      sfx.unlock();
      sfx.play('page');
    }
  }, []);

  /* ── keys & wheel ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useSite.getState();
      if (!st.introDone || st.cakeOpen || sheetRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (st.view === 'grid') {
        if (e.key === 'Escape') st.setView('book');
        return;
      }
      const onButton = !!t?.closest?.('button, a');
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
          e.preventDefault();
          forward();
          break;
        case ' ':
          if (onButton) return;
          e.preventDefault();
          if (e.shiftKey) back();
          else forward();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault();
          back();
          break;
        case 'Home':
          e.preventDefault();
          ctl.goTo(0);
          break;
        case 'End':
          e.preventDefault();
          ctl.goTo(ctl.max - 1);
          break;
      }
    };
    const onWheel = (e: WheelEvent) => {
      const st = useSite.getState();
      if (!st.introDone || st.cakeOpen || st.view === 'grid' || sheetRef.current || e.ctrlKey || flipping.current) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('[data-scroll]')) return;
      e.preventDefault();
      ctl.wheel(e.deltaX, e.deltaY, e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [ctl, forward, back]);

  // a dev / QA handle
  useEffect(() => {
    const w = window as unknown as { __book?: unknown };
    w.__book = {
      ctl,
      next: () => forward(),
      prev: () => back(),
      go: (p: number, instant = false) => ctl.goTo(p, { instant }),
      scrub: (p: number) => ctl.scrub(p),
      get pos() {
        return ctl.pos;
      },
      get mode() {
        return ctl.mode;
      },
    };
    return () => {
      delete w.__book;
    };
  }, [ctl, forward, back]);

  /* ── render ── */
  const shown = introDone && !cakeOpen;
  const bookShown = shown && view === 'book';
  const current = facesAt(ctl.mode, center);
  const atStart = center <= 0;

  const T = m?.titleSize ?? 56;
  const titleTop = m ? m.titleCenter - T * 0.62 : 0;
  const pad = m?.pad ?? 20;
  const btn = m?.btn ?? 52;
  const gap = m?.btnGap ?? 14;
  const listAnchor: Anchor = { x: pad, y: pad + 44 + 10, place: 'below' };
  const menuAnchor: Anchor = { x: pad, y: pad + 44 + 10, place: 'below' };
  const dotsAnchor: Anchor = m
    ? { x: vw / 2 - (btn + gap) / 2, y: vh - (m.btnCenter - btn / 2) + 12, place: 'above' }
    : { x: 0, y: 0, place: 'above' };
  const gridTop = m ? titleTop + (titleH || 0) + 6 : 0;

  return (
    <div className="fixed inset-0 z-10 overflow-hidden select-none" style={{ overscrollBehavior: 'none' }}>
      {/* the book */}
      <div
        className="absolute inset-0"
        style={{
          opacity: bookShown ? 1 : 0,
          visibility: introDone ? 'visible' : 'hidden',
          transform: bookShown ? 'none' : cakeOpen ? 'scale(.965)' : view === 'grid' ? 'scale(.97)' : 'scale(.93)',
          transformOrigin: m ? `${m.cx}px ${m.cy}px` : '50% 50%',
          transition: introDone
            ? cakeOpen || view === 'grid'
              ? 'opacity .45s ease, transform .5s cubic-bezier(.3,.7,.2,1)'
              : 'opacity .9s ease, transform .9s cubic-bezier(.18,.84,.24,1)'
            : 'none',
          pointerEvents: bookShown ? 'auto' : 'none',
        }}
      >
        {m ? (
          <div className="absolute inset-0" style={{ perspective: m.P * 1.4, perspectiveOrigin: `${m.cx}px ${m.cy}px` }}>
            <div ref={flipEl} className="absolute inset-0" style={{ transformOrigin: `${m.cx}px ${m.cy}px` }}>
              <BookStage ctl={ctl} m={m} interactive={bookShown} pages={pages} onNext={forward} onPrev={back} />
            </div>
          </div>
        ) : null}
      </div>

      {/* all pages */}
      {m ? <GridView open={shown && view === 'grid'} top={gridTop} vw={vw} current={current} onPick={pick} pages={pages} /> : null}

      {/* chrome */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: shown ? 1 : 0,
          transition: introDone ? (cakeOpen ? 'opacity .35s ease' : 'opacity .7s ease .2s') : 'none',
          visibility: introDone ? 'visible' : 'hidden',
        }}
      >
        <div
          className="absolute inset-x-0 flex items-start justify-between"
          style={{ top: `calc(env(safe-area-inset-top) + ${pad}px)`, paddingLeft: pad, paddingRight: pad }}
        >
          <div className="pointer-events-auto flex gap-3">
            <RingButton label="Book" active={view === 'book'} onClick={() => useSite.getState().setView('book')}>
              <IconBook size={22} />
            </RingButton>
            <RingButton label="All pages" active={view === 'grid'} onClick={() => useSite.getState().setView(view === 'grid' ? 'book' : 'grid')}>
              <IconGrid size={20} />
            </RingButton>
          </div>
          <div className="pointer-events-auto flex gap-3">
            <RingButton label="Find a page" active={sheet === 'list'} onClick={() => setSheet(sheet === 'list' ? null : 'list')}>
              <IconSearch size={21} weight={2} />
            </RingButton>
            <RingButton label="Menu" active={sheet === 'menu'} onClick={() => setSheet(sheet === 'menu' ? null : 'menu')}>
              <IconMenu size={21} weight={2} />
            </RingButton>
          </div>
        </div>

        <div ref={titleRef} className="absolute inset-x-0 flex flex-col items-center px-4 text-center" style={{ top: titleTop }}>
          <h1 className="font-ui font-bold text-white" style={{ fontSize: T, lineHeight: 1.12, letterSpacing: '-0.012em' }}>
            {story.book.title}
          </h1>
          <div
            className="flex items-center font-ui font-semibold text-white/85"
            style={{ fontSize: m?.pagesSize ?? 13, gap: 6, marginTop: T * 0.2, lineHeight: 1.3 }}
          >
            <IconPencilSlash size={(m?.pagesSize ?? 13) * 1.38} weight={2.1} />
            <span>{PAGE_COUNT} Pages</span>
          </div>
          <p
            className="font-display text-white"
            style={{ fontSize: m?.captionSize ?? 28, lineHeight: 1.18, marginTop: T * 0.28, maxWidth: Math.max(280, vw - 32), textWrap: 'balance' }}
          >
            {story.book.caption}
          </p>
        </div>

        {m ? (
          <div
            className="absolute inset-x-0 flex justify-center"
            style={{
              top: m.btnCenter - btn / 2,
              gap,
              opacity: view === 'grid' ? 0 : 1,
              transform: view === 'grid' ? 'translateY(10px)' : 'none',
              transition: 'opacity .3s ease, transform .3s ease',
            }}
          >
            <div className="pointer-events-auto flex" style={{ gap, pointerEvents: view === 'grid' ? 'none' : 'auto' }}>
              <DiscButton label="Previous page" size={btn} onClick={back} disabled={atStart}>
                <IconChevronLeft size={btn * 0.44} weight={2.1} />
              </DiscButton>
              <DiscButton label="More" size={btn} onClick={() => setSheet(sheet === 'menu-bottom' ? null : 'menu-bottom')}>
                <IconDots size={btn * 0.46} />
              </DiscButton>
              <DiscButton label="Share" size={btn} onClick={doShare}>
                <IconShare size={btn * 0.44} weight={1.9} />
              </DiscButton>
              <DiscButton label={center >= ctl.max ? 'Back to the cover' : 'Next page'} size={btn} onClick={forward}>
                <IconChevronRight size={btn * 0.44} weight={2.1} />
              </DiscButton>
            </div>
          </div>
        ) : null}

        {/* toast */}
        <div
          role="status"
          aria-live="polite"
          className="absolute left-1/2 rounded-full bg-white/95 px-4 py-2 font-ui text-[13.5px] font-medium text-[#151515] shadow-[0_6px_20px_rgba(8,10,30,.3)]"
          style={{
            top: m ? m.btnCenter - btn / 2 - 52 : 0,
            transform: `translateX(-50%) translateY(${toast ? 0 : 6}px)`,
            opacity: toast ? 1 : 0,
            transition: 'opacity .2s ease, transform .25s ease',
          }}
        >
          {toast?.msg ?? ''}
        </div>
      </div>

      <PageListSheet
        open={shown && sheet === 'list'}
        anchor={listAnchor}
        phone={phone}
        current={current}
        onClose={() => setSheet(null)}
        onPick={pick}
      />
      <MenuSheet
        open={shown && (sheet === 'menu' || sheet === 'menu-bottom')}
        anchor={sheet === 'menu-bottom' ? dotsAnchor : menuAnchor}
        phone={phone}
        muted={muted}
        onClose={() => setSheet(null)}
        onToggleSound={toggleSound}
        onRestart={() => {
          setSheet(null);
          if (useSite.getState().view === 'grid') useSite.getState().setView('book');
          restart();
        }}
        onReplay={() => {
          setSheet(null);
          useSite.getState().replay();
        }}
      />
    </div>
  );
}
