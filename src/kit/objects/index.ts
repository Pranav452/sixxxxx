/**
 * KIT-B — vintage objects for the scrapbook. Every object:
 *  • is sized in design px (pages are 640×960) via `width` / `size` / `length`, with a natural default;
 *  • is placed with `x`, `y` (absolute, top-left) and `rotate` (deg, about its centre) — omit x/y to sit in flow;
 *    `z`, `style`, `className` are passed through;
 *  • takes photos as `StaticImageData` or a `PhotoMeta` from '@/content/photos' (its `focus` / `faces` are used),
 *    or `{ src, focus?, zoom?, face? }` for explicit crops;
 *  • casts its own soft shadow onto the paper (no CSS filters anywhere — safe inside the 3D book);
 *  • only animates when you pass `live` / `spin` (give it the page's `active`).
 * Wax seals, the locket, bottle caps, the clipboard clip and chrome letters/charms are lit by a small relief
 * renderer (relief/): generated once per variant on the client in idle, time-sliced, cached as WebP blobs.
 * Showcase with a usage snippet for each: /lab/kit-b  (·  ?demo=s01 / ?demo=s08 full-page studies  ·  ?bake=… for
 * transparent single-object renders you can shoot into textures).
 */
export type { ObjectFaceBox, ObjectGrade, ObjectPhotoInput, ObjectPhotoSpec, ObjectPlacement } from './shared/types';

export { BottleCap } from './BottleCap';
export type { BottleCapColor, BottleCapProps } from './BottleCap';
export { Cassette } from './Cassette';
export type { CassetteProps } from './Cassette';
export { CdDisc } from './CdDisc';
export type { CdDiscProps } from './CdDisc';
export { ChromeCharm, ChromeText } from './Chrome';
export type { ChromeCharmProps, ChromeFinish, ChromeTextProps } from './Chrome';
export { Clipboard } from './Clipboard';
export type { ClipboardProps } from './Clipboard';
export { CrtTv } from './CrtTv';
export type { CrtTvProps } from './CrtTv';
export { Dandiya } from './Dandiya';
export type { DandiyaProps } from './Dandiya';
export { DigitalCamera } from './DigitalCamera';
export type { DigitalCameraProps } from './DigitalCamera';
export { Diya } from './Diya';
export type { DiyaProps } from './Diya';
export { Envelope } from './Envelope';
export type { EnvelopeProps } from './Envelope';
export { HeartMap } from './HeartMap';
export type { HeartMapProps } from './HeartMap';
export { Locket } from './Locket';
export type { LocketProps } from './Locket';
export { Match, Matchbook, Matchbox } from './Matches';
export type { MatchProps, MatchTip, MatchbookProps, MatchboxProps } from './Matches';
export { MessageBubbles } from './MessageBubbles';
export type { Message, MessageBubblesProps } from './MessageBubbles';
export { MusicPlayer } from './MusicPlayer';
export type { MusicPlayerProps } from './MusicPlayer';
export { PhoneFaceTime } from './PhoneFaceTime';
export type { PhoneFaceTimeProps } from './PhoneFaceTime';
export { Rosette } from './Rosette';
export type { RosetteProps } from './Rosette';
export { SearchPage } from './SearchPage';
export type { SearchPageProps } from './SearchPage';
export { TearOffCalendar } from './TearOffCalendar';
export type { TearOffCalendarProps } from './TearOffCalendar';
export { Vinyl } from './Vinyl';
export type { VinylProps } from './Vinyl';
export { WaxSeal, WAX_COLORS } from './WaxSeal';
export type { WaxColor, WaxMotif, WaxSealProps } from './WaxSeal';
