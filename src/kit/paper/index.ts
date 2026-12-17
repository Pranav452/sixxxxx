/**
 * KIT-A — the paper world. Import from '@/kit'.
 *
 * Every size / position is in PAGE DESIGN PX (a page is 640×960, scaled to fit by the book).
 * Common placement props on every component: x, y (top-left of the unrotated piece), rotate (deg, about the
 * centre), z (stacking), className, style. Shadows follow one light (upper-left) in page space at any rotation.
 * No CSS filters anywhere — safe inside the 3D-transformed book. See /lab/kit-a for every component with usage.
 */
export { Paper, type PaperProps } from './Paper';
export { Tape, type TapeProps, type TapeKind, type TapePattern } from './Tape';
export { Photo, photoSrc, photoFocus, photoAlt, type PhotoProps, type PhotoSource, type Grade } from './Photo';
export {
  Polaroid,
  InstantPrint,
  PhotoBoothStrip,
  type PolaroidProps,
  type InstantPrintProps,
  type InstantFormat,
  type PhotoBoothStripProps,
  type TapeSpot,
} from './Prints';
export { FilmStrip, type FilmStripProps } from './FilmStrip';
export {
  NoteCard,
  StickyNote,
  Receipt,
  Ticket,
  LabelTape,
  type NoteCardProps,
  type StickyNoteProps,
  type ReceiptProps,
  type ReceiptLine,
  type TicketProps,
  type LabelTapeProps,
} from './Notes';
export {
  NewspaperClipping,
  NewspaperPage,
  NewsColumns,
  newsFiller,
  NEWSPAPER_CONTENT_TOP,
  type NewspaperClippingProps,
  type NewspaperPageProps,
  type NewsColumnsProps,
} from './Newspaper';
export { Handwriting, Doodle, type HandwritingProps, type DoodleProps, type DoodleKind } from './Marks';
export { Stamp, Postmark, type StampProps, type PostmarkProps } from './Post';
export { Sticker, PaperHeart, stickerPath, type StickerProps, type StickerShape, type PaperHeartProps } from './Stickers';
export { FabricSwatch, VarsityLetter, Bow, type FabricSwatchProps, type FabricKind, type VarsityLetterProps, type BowProps } from './Textiles';
export { PressedFlower, DriedRose, type PressedFlowerProps, type DriedRoseProps } from './Flora';

export { elevation, svgShadow, shadowOffset, PAPER_EDGE, SHADOW_RGB, type ElevationLevel } from './lib/elevation';
export { placeStyle, ShadowPath, type Placement } from './lib/place';
export { rng, seedOf, hash01, type Seed } from './lib/rand';
export { INKS, ink, FONT_CLASS, type InkName, type HandFont } from './lib/ink';
export { tex, KINDS, kindDef, faceBackground, mix, type PaperKind } from './lib/tex';
export { tornRect, tornShape, shapePath, type Side, type TornSpec, type EdgeStyle, type OutlineShape, type TearOptions } from './lib/torn';
