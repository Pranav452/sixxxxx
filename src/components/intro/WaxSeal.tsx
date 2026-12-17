import { CRACK_HAIRS, CRACK_PATH, PIECE_BOTTOM, PIECE_TOP, blobPoints, closedSmoothPath, r2, type Pt } from './geometry';

/**
 * Deep-red sealing wax, drawn as a HEIGHT MAP (grey = height) and lit by one SVG filter
 * (diffuse + two speculars + cavity darkening) so the poured puddle, the rim the stamp pushed up,
 * the recessed field and the raised heart / "ready?" all share the key light from the top-left.
 * viewBox 0 0 200 200. Satin, not glossy: broad soft sheen + a few crisp glints on the rim.
 *
 * When it breaks it splits along the flap's edge (geometry.CRACK): the upper piece rides up
 * with the flap, the lower one stays stuck to the envelope.
 */

const C: Pt = [100, 99];

const SKIRT = closedSmoothPath(blobPoints(100, 100.5, 91, 7, 0.075, 84));
const DRIP = closedSmoothPath(blobPoints(160, 150, 17, 31, 0.12, 30));
const RIM = closedSmoothPath(blobPoints(100.4, 99.4, 78, 19, 0.03, 72));
const HEART =
  'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

const BEADS: Pt[] = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2;
  return [r2(C[0] + Math.cos(a) * 57), r2(C[1] + Math.sin(a) * 57)];
});

const displayFont = { fontFamily: 'var(--ff-display), "Cormorant Garamond", Georgia, serif' } as const;

function Heights({ text }: { text: string }) {
  return (
    <>
      <path d={SKIRT} fill="#474747" />
      <path d={DRIP} fill="#3e3e3e" />
      <path d={RIM} fill="#a9a9a9" />
      <circle cx={C[0]} cy={C[1]} r={63} fill="#636363" />
      {BEADS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.5} fill="#9a9a9a" />
      ))}
      <circle cx={C[0]} cy={C[1]} r={52.5} fill="none" stroke="#8c8c8c" strokeWidth={1.2} />
      <path d={HEART} transform={`translate(${C[0]} 72) scale(1.05)`} fill="#c4c4c4" />
      <text
        x={C[0]}
        y={117}
        textAnchor="middle"
        fontSize={33}
        fontStyle="italic"
        fontWeight={600}
        fill="#c8c8c8"
        stroke="#c8c8c8"
        strokeWidth={0.6}
        style={displayFont}
      >
        {text}
      </text>
      <path d={`M${C[0] - 17} 128.5c6-2.4 28-2.4 34 0`} fill="none" stroke="#9a9a9a" strokeWidth={1.3} strokeLinecap="round" />
      <circle cx={C[0] - 20} cy={129.4} r={1.4} fill="#a0a0a0" />
      <circle cx={C[0] + 20} cy={129.4} r={1.4} fill="#a0a0a0" />
    </>
  );
}

function WaxFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
      {/* height: crisp die details + a broad bulge from the poured outline + a little surface noise */}
      <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="raw" />
      <feGaussianBlur in="raw" stdDeviation="1.1" result="fine" />
      <feGaussianBlur in="SourceAlpha" stdDeviation="7.5" result="bulge" />
      <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="3" result="lumps" />
      <feColorMatrix in="lumps" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.08 0 0 0 0" result="lumpA" />
      {/* micro texture: wax is never perfectly smooth (tiny pits, stamp grain) */}
      <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="9" result="grain" />
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.035 0 0 0 0" result="grainA" />
      <feComposite in="fine" in2="bulge" operator="arithmetic" k1="0" k2="0.72" k3="0.38" k4="0" result="h0" />
      <feComposite in="h0" in2="lumpA" operator="arithmetic" k1="0" k2="1" k3="1" k4="-0.03" result="h1" />
      <feComposite in="h1" in2="grainA" operator="arithmetic" k1="0" k2="1" k3="1" k4="-0.015" result="h" />
      {/* key light (top-left) */}
      <feDiffuseLighting in="h" surfaceScale="5.4" diffuseConstant="1.25" lightingColor="#ffffff" result="diff">
        <feDistantLight azimuth="225" elevation="44" />
      </feDiffuseLighting>
      <feComponentTransfer in="diff" result="diffC">
        <feFuncR type="gamma" amplitude="1.08" exponent="1.55" offset="0.03" />
        <feFuncG type="gamma" amplitude="1.08" exponent="1.55" offset="0.03" />
        <feFuncB type="gamma" amplitude="1.08" exponent="1.55" offset="0.03" />
      </feComponentTransfer>
      {/* cavity darkening: lower = deeper, denser wax */}
      <feColorMatrix in="h" type="matrix" values="0 0 0 0.6 0.46  0 0 0 0.68 0.38  0 0 0 0.66 0.4  0 0 0 0 1" result="ao" />
      {/* satin sheen (broad, low) */}
      <feSpecularLighting in="h" surfaceScale="5.4" specularConstant="0.3" specularExponent="9" lightingColor="#ffd2c4" result="satin">
        <fePointLight x="10" y="-30" z="190" />
      </feSpecularLighting>
      {/* crisp glints on the rim and the raised die */}
      <feSpecularLighting in="h" surfaceScale="5.4" specularConstant="0.42" specularExponent="40" lightingColor="#ffeee6" result="glint">
        <fePointLight x="20" y="0" z="150" />
      </feSpecularLighting>
      {/* faint reflected light from the paper, lower right */}
      <feSpecularLighting in="h" surfaceScale="5.4" specularConstant="0.14" specularExponent="7" lightingColor="#ffb7a8" result="bounce">
        <fePointLight x="190" y="215" z="120" />
      </feSpecularLighting>
      <feFlood floodColor="#7e1721" result="base" />
      <feComposite in="base" in2="diffC" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit0" />
      <feComposite in="lit0" in2="ao" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit" />
      <feComposite in="satin" in2="SourceAlpha" operator="in" result="satinIn" />
      <feComposite in="glint" in2="SourceAlpha" operator="in" result="glintIn" />
      <feComposite in="bounce" in2="SourceAlpha" operator="in" result="bounceIn" />
      <feComposite in="lit" in2="satinIn" operator="arithmetic" k1="0" k2="1" k3="0.4" k4="0" result="s1" />
      <feComposite in="s1" in2="glintIn" operator="arithmetic" k1="0" k2="1" k3="0.62" k4="0" result="s2" />
      <feComposite in="s2" in2="bounceIn" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" result="shine" />
      <feComposite in="shine" in2="SourceAlpha" operator="in" />
    </filter>
  );
}

function ShadowFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="-20%" y="-20%" width="150%" height="150%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b" />
      <feOffset in="b" dx="2.6" dy="4.6" result="o" />
      <feFlood floodColor="#2a0c0c" floodOpacity="0.55" />
      <feComposite in2="o" operator="in" result="s1" />
      <feGaussianBlur in="SourceAlpha" stdDeviation="1" result="b2" />
      <feOffset in="b2" dx="0.8" dy="1.4" result="o2" />
      <feFlood floodColor="#1c0607" floodOpacity="0.5" />
      <feComposite in2="o2" operator="in" result="s2" />
      <feMerge>
        <feMergeNode in="s1" />
        <feMergeNode in="s2" />
      </feMerge>
    </filter>
  );
}

export type SealPiece = 'top' | 'bottom';

/** One rendering of the seal: whole, or one of the two pieces it breaks into. */
export function WaxSealArt({ uid, text, piece }: { uid: string; text: string; piece?: SealPiece }) {
  const fid = `${uid}-wax`;
  const sid = `${uid}-sh`;
  const cid = `${uid}-clip`;
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <WaxFilter id={fid} />
        <ShadowFilter id={sid} />
        {piece && (
          <>
            <clipPath id={cid}>
              <path d={piece === 'top' ? PIECE_TOP : PIECE_BOTTOM} />
            </clipPath>
            <clipPath id={`${uid}-wax-only`}>
              <path d={SKIRT} />
              <path d={DRIP} />
            </clipPath>
          </>
        )}
      </defs>
      <g clipPath={piece ? `url(#${cid})` : undefined}>
        {/* contact shadow on the paper */}
        <g filter={`url(#${sid})`}>
          <path d={SKIRT} fill="#000" />
          <path d={DRIP} fill="#000" />
        </g>
        <g filter={`url(#${fid})`}>
          <Heights text={text} />
        </g>
        {/* fresh fracture: a matte, slightly lighter band along the break, dark at its very edge */}
        {piece && (
          <g clipPath={`url(#${uid}-wax-only)`}>
            <path d={CRACK_PATH} fill="none" stroke="#b5484f" strokeOpacity="0.4" strokeWidth={4.2} strokeLinejoin="round" />
            <path d={CRACK_PATH} fill="none" stroke="#2a0508" strokeOpacity="0.7" strokeWidth={1.3} strokeLinejoin="round" />
          </g>
        )}
      </g>
    </svg>
  );
}

/** Fracture lines drawn over the intact seal for a few frames before it splits. */
export function CrackLines({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <clipPath id={`${uid}-cc`}>
          <path d={SKIRT} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-cc)`} fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={CRACK_PATH} stroke="#e08a8f" strokeWidth={1} opacity={0.55} transform="translate(0.8 0.9)" />
        <path d={CRACK_PATH} stroke="#22040a" strokeWidth={1.8} />
        <path d={CRACK_HAIRS} stroke="#22040a" strokeWidth={0.8} opacity={0.75} />
      </g>
    </svg>
  );
}
