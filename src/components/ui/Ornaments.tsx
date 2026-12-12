import type { CSSProperties, SVGProps } from 'react';

/* Fine line-art ornaments. Everything strokes with currentColor at hairline weight
   (vector-effect keeps the line 1px-ish at any size), so colour comes from text-* classes. */

type Svg = Omit<SVGProps<SVGSVGElement>, 'stroke'> & { stroke?: number };

const hair = (w = 0.9) =>
  ({
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: w,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  }) as const;

/** one half of the symmetric flourish, drawn to the right of the centre (x = 160) */
function FlourishHalf({ w }: { w: number }) {
  return (
    <>
      {/* stem sweeping out into a curl */}
      <path {...hair(w)} data-draw d="M169 24 C 186 24, 195 13.5, 212 13.5 C 229 13.5, 236 29, 225 33.5 C 216 37, 208.5 29, 216.5 24.5" />
      {/* long tapering tail */}
      <path {...hair(w)} data-draw d="M229 25 C 247 17, 266 19.5, 281 24 C 291 27, 302 26.5, 314 22" />
      {/* inner tendril */}
      <path {...hair(w)} data-draw d="M188 21.5 C 192 30, 202 35, 210 34" />
      {/* leaves */}
      <path {...hair(w)} data-draw d="M195.5 17.5 C 197.5 9, 205 4.5, 212 3.5 C 208 8.5, 203 13.5, 195.5 17.5 Z" />
      <path {...hair(w)} data-draw d="M247 20.5 C 252 13, 259 11, 265 11.5 C 260.5 15.5, 254.5 19, 247 20.5 Z" />
      <circle cx="244.5" cy="29.5" r="1.25" fill="currentColor" />
      <circle cx="272" cy="15" r="0.95" fill="currentColor" />
      <circle cx="296" cy="21.4" r="0.8" fill="currentColor" />
    </>
  );
}

/** Symmetric engraved flourish with a tiny heart in the middle. viewBox 320×48 */
export function Flourish({ stroke = 0.9, className, ...rest }: Svg) {
  return (
    <svg viewBox="0 0 320 48" className={className} aria-hidden {...rest}>
      <FlourishHalf w={stroke} />
      <g transform="matrix(-1 0 0 1 320 0)">
        <FlourishHalf w={stroke} />
      </g>
      <path
        data-heart
        d="M160 30.2 C 152.6 25.2, 151.8 18.2, 156.2 17.3 C 158.3 16.9, 159.6 18.4, 160 19.9 C 160.4 18.4, 161.7 16.9, 163.8 17.3 C 168.2 18.2, 167.4 25.2, 160 30.2 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** hairline – diamond – hairline */
export function Divider({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 240 12" className={className} style={style} aria-hidden>
      <path {...hair(0.8)} data-draw d="M2 6 H 108" />
      <path {...hair(0.8)} data-draw d="M132 6 H 238" />
      <path d="M120 1.5 L 124.5 6 L 120 10.5 L 115.5 6 Z" fill="none" stroke="currentColor" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
      <circle cx="120" cy="6" r="1.3" fill="currentColor" />
    </svg>
  );
}

export function Heart({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 22" className={className} style={style} aria-hidden>
      <path
        d="M12 21.2 C 4.4 15.9, 0.8 11.6, 0.8 7 C 0.8 3.6, 3.4 1 6.6 1 C 8.9 1, 10.9 2.3, 12 4.3 C 13.1 2.3, 15.1 1, 17.4 1 C 20.6 1, 23.2 3.6, 23.2 7 C 23.2 11.6, 19.6 15.9, 12 21.2 Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function HeartOutline({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 22" className={className} style={style} aria-hidden>
      <path
        {...hair(1)}
        d="M12 21.2 C 4.4 15.9, 0.8 11.6, 0.8 7 C 0.8 3.6, 3.4 1 6.6 1 C 8.9 1, 10.9 2.3, 12 4.3 C 13.1 2.3, 15.1 1, 17.4 1 C 20.6 1, 23.2 3.6, 23.2 7 C 23.2 11.6, 19.6 15.9, 12 21.2 Z"
      />
    </svg>
  );
}

/** four-point twinkle */
export function Sparkle({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden>
      <path d="M12 0 C 12.7 7.4, 16.6 11.3, 24 12 C 16.6 12.7, 12.7 16.6, 12 24 C 11.3 16.6, 7.4 12.7, 0 12 C 7.4 11.3, 11.3 7.4, 12 0 Z" fill="currentColor" />
    </svg>
  );
}

/** a pressed rose sprig in line art, for the corner of the letter. viewBox 120×170 */
export function RoseSprig({ className, style, stroke = 0.9 }: { className?: string; style?: CSSProperties; stroke?: number }) {
  const h = hair(stroke);
  return (
    <svg viewBox="0 0 120 170" className={className} style={style} aria-hidden>
      {/* bloom */}
      <path {...h} data-draw d="M60.5 38.5 C 55 38.5, 52.5 34, 55 30.5 C 57.5 27, 64 27.5, 65 32.5 C 66 38, 60.5 42.5, 54.5 41.5 C 48 40.5, 46.5 32, 51 27 C 55.5 22, 65.5 21.5, 70 27.5" />
      <path {...h} data-draw d="M70 27.5 C 75 34, 72.5 44.5, 64 48.5 C 55.5 52.5, 44.5 49.5, 41.5 41 C 38.5 32.5, 43 22.5, 52 18.5" />
      <path {...h} data-draw d="M52 18.5 C 59 15.5, 69.5 16.5, 76 23 C 82 29.5, 81 41, 74 48 C 67.5 54.5, 55 56.5, 46.5 52.5 C 38 48.5, 34.5 39.5, 37 31.5" />
      <path {...h} data-draw d="M37 31.5 C 33.5 37, 34 46, 40 52.5 C 46.5 59.5, 60 61.5, 70.5 56.5 C 78.5 52.5, 83 45, 83.5 37" />
      {/* sepals */}
      <path {...h} data-draw d="M52 58.5 C 47 63, 41 63.5, 36.5 61.5 C 42 60, 46.5 57.5, 50 54.5" />
      <path {...h} data-draw d="M66 58.5 C 71.5 63, 78 63, 82.5 60.5 C 77 59.5, 72.5 57, 69 54" />
      {/* stem */}
      <path {...h} data-draw d="M59.5 60 C 58 82, 62.5 104, 59 126 C 57 139, 54 152, 51 166" />
      {/* thorns */}
      <path {...h} data-draw d="M60.2 78 L 64.5 75.2" />
      <path {...h} data-draw d="M58.6 138 L 54.6 135.6" />
      {/* leaves */}
      <path {...h} data-draw d="M60.4 96 C 50 88, 37.5 87.5, 27.5 94 C 38 101, 50.5 102, 60.4 96 Z" />
      <path {...h} data-draw d="M60.4 96 C 50 95, 38.5 94.6, 27.5 94" />
      <path {...h} data-draw d="M59.4 116 C 69 106.5, 82 104, 93 109.5 C 83.5 118.5, 70.5 120.5, 59.4 116 Z" />
      <path {...h} data-draw d="M59.4 116 C 70 113, 81.5 111, 93 109.5" />
      <path {...h} data-draw d="M56.6 146 C 49 140, 40 139.5, 33 143.5 C 40.5 148.5, 49.5 149.5, 56.6 146 Z" />
    </svg>
  );
}

/** small L-shaped photo-corner bracket (top-left orientation; rotate for others) */
export function Corner({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 16 16" className={className} style={style} aria-hidden>
      <path {...hair(1)} d="M1 15 V 1 H 15" />
    </svg>
  );
}

export function EnvelopeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path {...hair(1.3)} d="M3.5 6.5 H 20.5 V 17.5 H 3.5 Z" />
      <path {...hair(1.3)} d="M3.5 6.5 L 12 13 L 20.5 6.5" />
    </svg>
  );
}

export function FireworkIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g {...hair(1.3)}>
        <path d="M12 3 V 7" />
        <path d="M12 17 V 21" />
        <path d="M3 12 H 7" />
        <path d="M17 12 H 21" />
        <path d="M5.6 5.6 L 8.4 8.4" />
        <path d="M15.6 15.6 L 18.4 18.4" />
        <path d="M5.6 18.4 L 8.4 15.6" />
        <path d="M15.6 8.4 L 18.4 5.6" />
      </g>
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}
