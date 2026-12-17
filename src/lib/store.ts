'use client';

import { create } from 'zustand';

export type BookView = 'book' | 'grid';

interface SiteState {
  /** envelope opened → the app screen starts revealing */
  opened: boolean;
  /** intro overlay fully gone */
  introDone: boolean;
  muted: boolean;

  /* ── book ── */
  /** false = the closed front cover is showing */
  bookOpen: boolean;
  /** index of the current spread (0-based, into SPREADS); in single-page mode the page is spread*2 + pageInSpread */
  spread: number;
  /** single-page mode only: 0 = left page of the spread, 1 = right page */
  pageInSpread: 0 | 1;
  /** true when the reader went past the last spread and the book closed on its back cover */
  atBackCover: boolean;
  view: BookView;

  /* ── cake (last page) ── */
  cakeOpen: boolean;
  candlesOut: boolean;
  cuts: number;

  setOpened: (v: boolean) => void;
  setIntroDone: (v: boolean) => void;
  setMuted: (v: boolean) => void;
  setBookOpen: (v: boolean) => void;
  setSpread: (n: number, pageInSpread?: 0 | 1) => void;
  setAtBackCover: (v: boolean) => void;
  setView: (v: BookView) => void;
  openCake: () => void;
  closeCake: () => void;
  setCandlesOut: (v: boolean) => void;
  addCut: () => void;
  /** replay the whole experience from the envelope */
  replay: () => void;
}

export const useSite = create<SiteState>()((set) => ({
  opened: false,
  introDone: false,
  muted: false,
  bookOpen: false,
  spread: 0,
  pageInSpread: 0,
  atBackCover: false,
  view: 'book',
  cakeOpen: false,
  candlesOut: false,
  cuts: 0,
  setOpened: (opened) => set({ opened }),
  setIntroDone: (introDone) => set({ introDone }),
  setMuted: (muted) => set({ muted }),
  setBookOpen: (bookOpen) => set({ bookOpen }),
  setSpread: (spread, pageInSpread = 0) => set({ spread, pageInSpread, atBackCover: false }),
  setAtBackCover: (atBackCover) => set({ atBackCover }),
  setView: (view) => set({ view }),
  openCake: () => set({ cakeOpen: true }),
  closeCake: () => set({ cakeOpen: false }),
  setCandlesOut: (candlesOut) => set({ candlesOut }),
  addCut: () => set((s) => ({ cuts: s.cuts + 1 })),
  replay: () =>
    set({ opened: false, introDone: false, bookOpen: false, spread: 0, pageInSpread: 0, atBackCover: false, view: 'book', cakeOpen: false }),
}));
