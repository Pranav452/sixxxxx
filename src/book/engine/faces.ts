import { COVER, SPREADS } from '../registry';
import type { PageComponent } from '../types';

/**
 * The book as physical faces, in reading order:
 *   0 front cover · 1 s01 left · 2 s01 right · … · 20 s10 right · 21 back cover
 *
 * Leaf k (0 … 10) carries face 2k on its front (recto, a right-hand page) and face 2k+1 on its back
 * (verso, a left-hand page): the front cover's inside is the opening letter, the cake page's back is
 * the back cover. Spread mode turns leaves (position 0 … 11 = leaves turned); single-page mode walks
 * faces (position 0 … 21).
 */
export type FaceKind = 'front' | 'back' | 'page';

export interface FaceDef {
  i: number;
  Comp: PageComponent;
  /** the side it lies on in an open spread */
  side: 'left' | 'right';
  kind: FaceKind;
  /** 0-based index into SPREADS, −1 for the covers */
  spread: number;
  label: string;
  /** printed page number 1 … 20, 0 for covers */
  page: number;
}

export const FACES: readonly FaceDef[] = (() => {
  const out: FaceDef[] = [{ i: 0, Comp: COVER.front, side: 'right', kind: 'front', spread: -1, label: 'Cover', page: 0 }];
  SPREADS.forEach((s, k) => {
    out.push({ i: out.length, Comp: s.left, side: 'left', kind: 'page', spread: k, label: s.label, page: 2 * k + 1 });
    out.push({ i: out.length, Comp: s.right, side: 'right', kind: 'page', spread: k, label: s.label, page: 2 * k + 2 });
  });
  out.push({ i: out.length, Comp: COVER.back, side: 'left', kind: 'back', spread: -1, label: 'Back cover', page: 0 });
  return out;
})();

export const FACE_COUNT = FACES.length; // 22
export const LEAF_COUNT = FACE_COUNT / 2; // 11

export type BookMode = 'spread' | 'single';

/** last valid position in a mode */
export const maxPos = (mode: BookMode) => (mode === 'spread' ? LEAF_COUNT : FACE_COUNT - 1);

/** spread position (0 closed … 1–10 spreads … 11 back cover) → single-page position (face index) */
export function spreadToSingle(p: number, pageInSpread: 0 | 1 = 0): number {
  if (p <= 0) return 0;
  if (p >= LEAF_COUNT) return FACE_COUNT - 1;
  return 2 * p - 1 + pageInSpread;
}

/** single-page position (face index) → spread position */
export function singleToSpread(q: number): number {
  if (q <= 0) return 0;
  if (q >= FACE_COUNT - 1) return LEAF_COUNT;
  return Math.floor((q - 1) / 2) + 1;
}

/** position of a face in a mode (for "jump to page") */
export function posOfFace(mode: BookMode, face: number): number {
  return mode === 'single' ? face : face === 0 ? 0 : face >= FACE_COUNT - 1 ? LEAF_COUNT : Math.floor((face - 1) / 2) + 1;
}

/** faces showing at a settled position */
export function facesAt(mode: BookMode, pos: number): number[] {
  if (mode === 'single') return [pos];
  if (pos <= 0) return [0];
  if (pos >= LEAF_COUNT) return [FACE_COUNT - 1];
  return [2 * pos - 1, 2 * pos];
}

/** the store's view of a settled position */
export function storeStateOf(mode: BookMode, pos: number) {
  const S = SPREADS.length;
  if (mode === 'spread') {
    return {
      bookOpen: pos >= 1 && pos <= LEAF_COUNT - 1,
      spread: Math.min(Math.max(pos - 1, 0), S - 1),
      pageInSpread: 0 as 0 | 1,
      atBackCover: pos >= LEAF_COUNT,
    };
  }
  const inside = pos >= 1 && pos <= FACE_COUNT - 2;
  return {
    bookOpen: inside,
    spread: inside ? Math.floor((pos - 1) / 2) : pos <= 0 ? 0 : S - 1,
    pageInSpread: (inside ? (pos - 1) % 2 : 0) as 0 | 1,
    atBackCover: pos >= FACE_COUNT - 1,
  };
}

/** a store snapshot → position in a mode */
export function posFromStore(
  mode: BookMode,
  s: { bookOpen: boolean; spread: number; pageInSpread: 0 | 1; atBackCover: boolean },
): number {
  if (s.atBackCover) return maxPos(mode);
  if (!s.bookOpen) return 0;
  return mode === 'spread' ? s.spread + 1 : 2 * s.spread + 1 + s.pageInSpread;
}
