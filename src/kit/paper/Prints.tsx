'use client';

import type { CSSProperties, ReactNode } from 'react';

import { elevation as boxElevation } from './lib/elevation';
import { FONT_CLASS, ink, type HandFont, type InkName } from './lib/ink';
import { FILL, placeStyle, type Placement } from './lib/place';
import { hash01, seedOf, type Seed } from './lib/rand';
import { tex } from './lib/tex';
import { Photo, type Grade, type PhotoSource } from './Photo';
import { Tape } from './Tape';

/* ───────────── shared bits ───────────── */

/** the slightly warm, matte white of instant-film frames, with paper tooth and an edge */
function frameFace(seed: number, aged: boolean, tile = 300): CSSProperties {
  return {
    backgroundColor: aged ? '#efe6d2' : '#f7f5ef',
    backgroundImage: `${
      aged
        ? 'radial-gradient(120% 120% at 70% 80%, rgba(190,150,90,0.18) 0%, rgba(190,150,90,0) 60%), '
        : ''
    }linear-gradient(160deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.035) 100%), url(${tex('paper-cool')})`,
    backgroundSize: `100% 100%, 100% 100%, ${tile}px ${tile}px`,
    backgroundPosition: `0 0, 0 0, ${Math.round(-hash01(7, seed) * tile)}px ${Math.round(-hash01(8, seed) * tile)}px`,
  };
}

/** recessed image window: the emulsion sits a hair below the frame */
const WINDOW_SHADE: CSSProperties = {
  ...FILL,
  pointerEvents: 'none',
  boxShadow: 'inset 0 1.2px 1.6px rgba(0,0,0,0.38), inset 0 0 0 0.6px rgba(0,0,0,0.3), inset 0 -0.5px 0 rgba(255,255,255,0.25)',
};

export type TapeSpot = 'top' | 'corners' | 'side' | 'bottom' | false;

function Tapes({ spot, w, h, seed }: { spot: TapeSpot; w: number; h: number; seed: number }) {
  if (!spot) return null;
  const tw = Math.max(60, Math.min(120, w * 0.42));
  const th = Math.max(20, tw * 0.27);
  const r = (i: number, a: number) => (hash01(i, seed) - 0.5) * a;
  if (spot === 'top')
    return <Tape x={w / 2 - tw / 2 + r(1, 16)} y={-th * 0.55} w={tw} h={th} rotate={r(2, 14)} seed={seed + 1} z={5} />;
  if (spot === 'bottom')
    return <Tape x={w / 2 - tw / 2 + r(1, 16)} y={h - th * 0.45} w={tw} h={th} rotate={r(2, 14)} seed={seed + 2} z={5} />;
  if (spot === 'side')
    return <Tape x={w - tw * 0.32} y={h * 0.38} w={tw * 0.8} h={th} rotate={78 + r(3, 14)} seed={seed + 3} z={5} />;
  const cw = tw * 0.72;
  return (
    <>
      <Tape x={-cw * 0.32} y={-th * 0.1} w={cw} h={th} rotate={-38 + r(4, 10)} seed={seed + 4} z={5} />
      <Tape x={w - cw * 0.68} y={-th * 0.1} w={cw} h={th} rotate={38 + r(5, 10)} seed={seed + 5} z={5} />
    </>
  );
}

function Caption({
  children,
  font,
  color,
  size,
  seed,
  style,
}: {
  children: ReactNode;
  font: HandFont;
  color: string;
  size: number;
  seed: number;
  style?: CSSProperties;
}) {
  return (
    <div
      className={FONT_CLASS[font]}
      style={{
        position: 'absolute',
        left: '6%',
        right: '6%',
        textAlign: 'center',
        whiteSpace: 'nowrap',
        overflow: 'visible',
        fontSize: size,
        lineHeight: 1.1,
        color,
        opacity: 0.9,
        transform: `rotate(${((hash01(9, seed) - 0.5) * 4).toFixed(2)}deg)`,
        textShadow: `0 0 0.6px ${color}`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

interface PrintBase extends Placement {
  src: PhotoSource;
  caption?: ReactNode;
  /** caption pen: 'marker' (default) · 'hand' · 'type' · 'script' … */
  captionFont?: HandFont;
  captionSize?: number;
  /** pen colour name (see INKS) or CSS colour */
  ink?: InkName | string;
  grade?: Grade;
  focus?: string;
  zoom?: number;
  /** yellowed, older frame */
  aged?: boolean;
  /** masking tape holding it down */
  tape?: TapeSpot;
  /** shadow level, default 2 */
  elevation?: number;
  seed?: Seed;
  /** extra things on the frame (stickers, doodles), positioned in frame px */
  children?: ReactNode;
  alt?: string;
}

/* ───────────── Polaroid ───────────── */

export interface PolaroidProps extends PrintBase {
  /** frame width (design px). default 220 → height = 1.216 × w */
  w?: number;
}

/**
 * Classic square instant print (Polaroid 600 proportions): matte warm-white frame, recessed glossy image,
 * fat bottom margin for a handwritten caption.
 *
 * @example
 * <Polaroid src={p} x={60} y={420} w={230} rotate={-4} caption="12 · 06 · 26" tape="top" seed="pol1" />
 */
export function Polaroid({
  src,
  w = 220,
  caption,
  captionFont = 'marker',
  captionSize,
  ink: inkName,
  grade = 'vintage',
  focus,
  zoom,
  aged = false,
  tape = false,
  elevation = 2,
  seed = 1,
  children,
  alt,
  ...place
}: PolaroidProps) {
  const S = seedOf(seed);
  const side = w * 0.051;
  const top = w * 0.062;
  const img = w - side * 2;
  const h = w * 1.216;
  return (
    <div
      className={place.className}
      style={placeStyle(place, w, h, {
        ...frameFace(S, aged),
        boxShadow: `${boxElevation(elevation, place.rotate ?? 0)}, inset 0 0 0 0.5px rgba(70,55,40,0.16)`,
      })}
    >
      <Photo src={src} x={side} y={top} w={img} h={img} grade={grade} focus={focus} zoom={zoom} gloss seed={S} alt={alt} />
      <div style={{ ...WINDOW_SHADE, inset: undefined, left: side, top, width: img, height: img }} />
      {caption != null && (
        <Caption
          font={captionFont}
          color={ink(inkName, 'black')}
          size={captionSize ?? w * (captionFont === 'marker' ? 0.13 : captionFont === 'type' ? 0.07 : 0.085)}
          seed={S}
          style={{ top: top + img + (h - top - img) * (captionFont === 'marker' ? 0.18 : 0.3) }}
        >
          {caption}
        </Caption>
      )}
      {children}
      <Tapes spot={tape} w={w} h={h} seed={S} />
    </div>
  );
}

/* ───────────── Instax ───────────── */

export type InstantFormat = 'mini' | 'square' | 'wide';

const INSTAX: Record<InstantFormat, { side: number; top: number; iw: number; ih: number; h: number; r: number }> = {
  // proportions of the real cards (54×86, 72×86, 108×86 mm) relative to the card width
  mini: { side: 0.074, top: 0.12, iw: 0.852, ih: 1.148, h: 1.593, r: 0.04 },
  square: { side: 0.069, top: 0.097, iw: 0.861, ih: 0.861, h: 1.194, r: 0.03 },
  wide: { side: 0.042, top: 0.069, iw: 0.917, ih: 0.574, h: 0.796, r: 0.02 },
};

export interface InstantPrintProps extends PrintBase {
  /** card width (design px). default 170 (mini) */
  w?: number;
  /** 'mini' (portrait, default) · 'square' · 'wide' (landscape, for 4:3 photos) */
  format?: InstantFormat;
}

/**
 * Instax-style instant print: rounded card, glossy image with a soft recess, caption strip.
 *
 * @example
 * <InstantPrint src={july} format="wide" x={40} y={60} w={420} rotate={2} caption="five days" captionFont="hand" />
 */
export function InstantPrint({
  src,
  w = 170,
  format = 'mini',
  caption,
  captionFont = 'marker',
  captionSize,
  ink: inkName,
  grade = 'vintage',
  focus,
  zoom,
  aged = false,
  tape = false,
  elevation = 2,
  seed = 1,
  children,
  alt,
  ...place
}: InstantPrintProps) {
  const S = seedOf(seed);
  const f = INSTAX[format];
  const h = w * f.h;
  const iw = w * f.iw;
  const ih = w * f.ih;
  const side = w * f.side;
  const top = w * f.top;
  const r = w * f.r;
  return (
    <div
      className={place.className}
      style={placeStyle(place, w, h, {
        ...frameFace(S, aged),
        borderRadius: r,
        boxShadow: `${boxElevation(elevation, place.rotate ?? 0)}, inset 0 0 0 0.5px rgba(70,55,40,0.16)`,
      })}
    >
      <Photo src={src} x={side} y={top} w={iw} h={ih} grade={grade} focus={focus} zoom={zoom} gloss seed={S} radius={r * 0.4} alt={alt} />
      <div style={{ ...WINDOW_SHADE, inset: undefined, left: side, top, width: iw, height: ih, borderRadius: r * 0.4 }} />
      {caption != null && (
        <Caption
          font={captionFont}
          color={ink(inkName, 'black')}
          size={captionSize ?? Math.min(h - top - ih, w) * (captionFont === 'marker' ? 0.42 : captionFont === 'type' ? 0.2 : 0.26)}
          seed={S}
          style={{ top: top + ih + (h - top - ih) * (captionFont === 'marker' ? 0.14 : 0.3) }}
        >
          {caption}
        </Caption>
      )}
      {children}
      <Tapes spot={tape} w={w} h={h} seed={S} />
    </div>
  );
}

/* ───────────── Photo-booth strip ───────────── */

export interface PhotoBoothStripProps extends Placement {
  /** 1–4 photos, cycled to fill the frames */
  photos: PhotoSource[];
  /** number of frames. default 4 */
  frames?: number;
  /** strip width (design px). default 120 */
  w?: number;
  /** per-frame crop (focus / zoom) for variety when a photo repeats */
  crops?: { focus?: string; zoom?: number }[];
  /** default 'bw' */
  grade?: Grade;
  /** tiny print at the bottom, e.g. '12 JUN 2026' */
  stamp?: string;
  tape?: TapeSpot;
  elevation?: number;
  seed?: Seed;
  children?: ReactNode;
}

/**
 * Four-frame photo-booth strip on glossy white photo paper (B&W by default).
 *
 * @example
 * <PhotoBoothStrip photos={[a, b, c, d]} x={420} y={40} w={120} rotate={6} stamp="12·06·26" tape="top" />
 */
export function PhotoBoothStrip({
  photos,
  frames = 4,
  w = 120,
  crops,
  grade = 'bw',
  stamp,
  tape = false,
  elevation = 1,
  seed = 1,
  children,
  ...place
}: PhotoBoothStripProps) {
  const S = seedOf(seed);
  const b = w * 0.085;
  const fw = w - b * 2;
  const fh = fw * 0.93;
  const gap = b * 0.85;
  const bottom = stamp ? b * 2.6 : b * 1.5;
  const h = b + frames * fh + (frames - 1) * gap + bottom;
  return (
    <div
      className={place.className}
      style={placeStyle(place, w, h, {
        background: `linear-gradient(170deg, #fbfaf7 0%, #f1efe9 100%)`,
        borderRadius: 1.5,
        boxShadow: `${boxElevation(elevation, place.rotate ?? 0)}, inset 0 0 0 0.5px rgba(60,50,40,0.18)`,
      })}
    >
      {Array.from({ length: frames }, (_, i) => {
        const p = photos[i % photos.length];
        const c = crops?.[i];
        return (
          <div key={i}>
            <Photo
              src={p}
              x={b}
              y={b + i * (fh + gap)}
              w={fw}
              h={fh}
              grade={grade}
              focus={c?.focus}
              zoom={c?.zoom ?? (photos.length < frames ? 1 + ((i * 0.13) % 0.35) : 1)}
              seed={S + i}
              vignette={0.5}
            />
            <div style={{ ...WINDOW_SHADE, inset: undefined, left: b, top: b + i * (fh + gap), width: fw, height: fh }} />
          </div>
        );
      })}
      {stamp && (
        <div
          className="font-type"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: b * 0.7,
            textAlign: 'center',
            fontSize: Math.max(6, w * 0.07),
            letterSpacing: '0.12em',
            color: 'rgba(40,36,32,0.7)',
          }}
        >
          {stamp}
        </div>
      )}
      {/* gloss of the photo paper */}
      <div
        style={{
          ...FILL,
          pointerEvents: 'none',
          background: 'linear-gradient(105deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.14) 48%, rgba(255,255,255,0) 62%)',
        }}
      />
      {children}
      <Tapes spot={tape} w={w} h={h} seed={S} />
    </div>
  );
}
