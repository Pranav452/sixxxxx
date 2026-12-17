import type { PageComponent, SpreadDef } from './types';

import CoverBack from './cover/Back';
import CoverFront from './cover/Front';
import S01Left from './spreads/s01/Left';
import S01Right from './spreads/s01/Right';
import S02Left from './spreads/s02/Left';
import S02Right from './spreads/s02/Right';
import S03Left from './spreads/s03/Left';
import S03Right from './spreads/s03/Right';
import S04Left from './spreads/s04/Left';
import S04Right from './spreads/s04/Right';
import S05Left from './spreads/s05/Left';
import S05Right from './spreads/s05/Right';
import S06Left from './spreads/s06/Left';
import S06Right from './spreads/s06/Right';
import S07Left from './spreads/s07/Left';
import S07Right from './spreads/s07/Right';
import S08Left from './spreads/s08/Left';
import S08Right from './spreads/s08/Right';
import S09Left from './spreads/s09/Left';
import S09Right from './spreads/s09/Right';
import S10Left from './spreads/s10/Left';
import S10Right from './spreads/s10/Right';

/**
 * The book, in order. SHARED CONTRACT (owned by the orchestrator): agents edit the page files, not this list.
 * The front cover shows while the book is closed; the back cover after the last spread.
 */
export const COVER: { front: PageComponent; back: PageComponent } = { front: CoverFront, back: CoverBack };

export const SPREADS: SpreadDef[] = [
  { id: 's01', label: 'My dear Mimus', left: S01Left, right: S01Right },
  { id: 's02', label: 'Mimus & Pranav', left: S02Left, right: S02Right },
  { id: 's03', label: 'June — where it all began', left: S03Left, right: S03Right },
  { id: 's04', label: 'July — five days, and I was sure', left: S04Left, right: S04Right },
  { id: 's05', label: 'August — apart, but never away', left: S05Left, right: S05Right },
  { id: 's06', label: 'September — back at it', left: S06Left, right: S06Right },
  { id: 's07', label: 'October — the trip & the garba nights', left: S07Left, right: S07Right },
  { id: 's08', label: 'November — Diwali, and doing nothing', left: S08Left, right: S08Right },
  { id: 's09', label: 'December — your birthday, our six months', left: S09Left, right: S09Right },
  { id: 's10', label: 'Make a wish', left: S10Left, right: S10Right },
];

export const PAGE_COUNT = SPREADS.length * 2;
