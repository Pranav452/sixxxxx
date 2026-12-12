import s from './sections.module.css';

/** Shown while the 3D cake loads: a fine line-art cake sketching itself, candles flickering. */
export default function CakeSkeleton() {
  const candles = [0, 1, 2, 3, 4, 5];
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(70%_60%_at_50%_45%,rgba(255,46,136,0.13),rgba(14,7,11,0.6)_55%,#050204_100%)]">
      <div aria-hidden className={`${s.shimmer} absolute inset-0`} />
      <svg viewBox="0 0 220 220" className={`${s.sketch} relative h-[min(46%,320px)] w-auto text-rose/70`} aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
          {/* stand */}
          <path pathLength={1} d="M38 190 H 182" />
          <path pathLength={1} d="M92 190 C 96 184, 100 180, 104 178 H 116 C 120 180, 124 184, 128 190" />
          <path pathLength={1} d="M30 178 H 190" />
          {/* bottom tier */}
          <path pathLength={1} d="M44 178 V 132 C 44 126, 176 126, 176 132 V 178" />
          <path pathLength={1} d="M44 132 C 44 138, 176 138, 176 132" />
          {/* top tier */}
          <path pathLength={1} d="M68 131 V 96 C 68 90, 152 90, 152 96 V 131" />
          <path pathLength={1} d="M68 96 C 68 101, 152 101, 152 96" />
          {/* drips */}
          <path pathLength={1} d="M72 99 C 72 106, 76 108, 76 102 M 92 101 C 92 112, 97 114, 97 103 M 120 101 C 120 108, 124 110, 124 102 M 140 100 C 140 113, 145 115, 145 101" />
          {/* candles */}
          {candles.map((i) => (
            <path key={i} pathLength={1} d={`M${80 + i * 12} 94 V 72`} />
          ))}
        </g>
        {candles.map((i) => (
          <ellipse key={i} cx={80 + i * 12} cy={66} rx={2.6} ry={5.2} fill="#ffd3e4" className={s.flicker} style={{ animationDelay: `${-i * 0.23}s`, filter: 'drop-shadow(0 0 4px #ff5fa2)' }} />
        ))}
      </svg>
    </div>
  );
}
