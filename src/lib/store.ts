'use client';

import { create } from 'zustand';

interface SiteState {
  /** envelope opened → main site starts revealing (FX canvas may sit above everything) */
  opened: boolean;
  /** intro overlay fully gone → page scroll unlocked, FX canvas behind content */
  introDone: boolean;
  muted: boolean;
  candlesOut: boolean;
  cuts: number;
  setOpened: (v: boolean) => void;
  setIntroDone: (v: boolean) => void;
  setMuted: (v: boolean) => void;
  setCandlesOut: (v: boolean) => void;
  addCut: () => void;
  /** replay the whole experience from the envelope */
  replay: () => void;
}

export const useSite = create<SiteState>()((set) => ({
  opened: false,
  introDone: false,
  muted: false,
  candlesOut: false,
  cuts: 0,
  setOpened: (opened) => set({ opened }),
  setIntroDone: (introDone) => set({ introDone }),
  setMuted: (muted) => set({ muted }),
  setCandlesOut: (candlesOut) => set({ candlesOut }),
  addCut: () => set((s) => ({ cuts: s.cuts + 1 })),
  replay: () => set({ opened: false, introDone: false }),
}));
