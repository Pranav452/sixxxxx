import { blobPoints, closedSmoothPath, crackPoints, polyPath, r2, type Pt } from './geometry';

/**
 * The wax seal, drawn as a HEIGHT MAP (grey levels = height) and lit by one SVG filter
 * (diffuse + specular lighting) so the rim bulge, the pressed recess and the raised
 * heart / "ready?" lettering all share one consistent light. viewBox 0 0 200 200.
 */

const C: Pt = [101, 99.5];

const SKIRT = closedSmoothPath(blobPoints(100, 100, 93, 7, 0.06, 80));
const RIM = closedSmoothPath(blobPoints(100.6, 99.6, 80, 19, 0.028, 72));
const HEART =
  'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

const BEADS: Pt[] = Array.from({ length: 44 }, (_, i) => {
  const a = (i / 44) * Math.PI * 2;
  return [r2(C[0] + Math.cos(a) * 58.6), r2(C[1] + Math.sin(a) * 58.6)];
});

/* ── crack: a Y of three jagged arms from just off-centre ─────────────────── */
const IMPACT: Pt = [103, 95];
const ARM_ANGLES = [-1.62, 0.52, 2.62];
const ARMS = ARM_ANGLES.map((a, i) => crackPoints(IMPACT[0], IMPACT[1], a, 118, 40 + i * 7, 8, 6));

function arc(a0: number, a1: number, r: number, steps = 10): Pt[] {
  let end = a1;
  while (end < a0) end += Math.PI * 2;
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((end - a0) * i) / steps;
    out.push([IMPACT[0] + Math.cos(a) * r, IMPACT[1] + Math.sin(a) * r]);
  }
  return out;
}

export const SEAL_PIECES = ARMS.map((arm, i) => {
  const next = ARMS[(i + 1) % ARMS.length];
  const poly: Pt[] = [
    ...arm,
    ...arc(ARM_ANGLES[i], ARM_ANGLES[(i + 1) % ARM_ANGLES.length], 150),
    ...next.slice(1).reverse(),
  ];
  let mid = (ARM_ANGLES[i] + ARM_ANGLES[(i + 1) % ARM_ANGLES.length]) / 2;
  if (ARM_ANGLES[(i + 1) % ARM_ANGLES.length] < ARM_ANGLES[i]) mid += Math.PI;
  // centroid of the visible wax (roughly): along the bisector at ~45% of the radius
  const c: Pt = [IMPACT[0] + Math.cos(mid) * 42, IMPACT[1] + Math.sin(mid) * 42];
  return {
    clip: polyPath(poly),
    /** transform-origin in % of the seal box */
    origin: `${(c[0] / 2).toFixed(1)}% ${(c[1] / 2).toFixed(1)}%`,
    dir: [Math.cos(mid), Math.sin(mid)] as Pt,
  };
});

export const CRACK_PATH = ARMS.map((a) => polyPath(a, false)).join('');

const scriptFont = { fontFamily: 'var(--ff-script), "Pinyon Script", cursive' } as const;

function Heights({ text }: { text: string }) {
  return (
    <>
      <path d={SKIRT} fill="#4a4a4a" />
      <path d={RIM} fill="#a8a8a8" />
      <circle cx={C[0]} cy={C[1]} r={63.5} fill="#656565" />
      {BEADS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.45} fill="#9c9c9c" />
      ))}
      <circle cx={C[0]} cy={C[1]} r={54.2} fill="none" stroke="#8e8e8e" strokeWidth={1.3} />
      <path d={HEART} transform={`translate(${C[0]} 69.5) scale(0.95)`} fill="#c2c2c2" />
      <text
        x={C[0]}
        y={117}
        textAnchor="middle"
        fontSize={40}
        fill="#c6c6c6"
        stroke="#c6c6c6"
        strokeWidth={0.55}
        style={scriptFont}
      >
        {text}
      </text>
      <path
        d={`M${C[0] - 15} 130.5c5-2.6 25-2.6 30 0`}
        fill="none"
        stroke="#9a9a9a"
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <circle cx={C[0] - 17.5} cy={131.6} r={1.45} fill="#a2a2a2" />
      <circle cx={C[0] + 17.5} cy={131.6} r={1.45} fill="#a2a2a2" />
    </>
  );
}

function WaxFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
      {/* height field: crisp die details + a broad bulge from the puddle outline + a little surface noise */}
      <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="raw" />
      <feGaussianBlur in="raw" stdDeviation="1.05" result="fine" />
      <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="bulge" />
      <feComposite in="fine" in2="bulge" operator="arithmetic" k1="0" k2="0.74" k3="0.36" k4="0" result="h" />
      {/* key light (top-left) */}
      <feDiffuseLighting in="h" surfaceScale="5.6" diffuseConstant="1.24" lightingColor="#ffffff" result="diff">
        <feDistantLight azimuth="232" elevation="44" />
      </feDiffuseLighting>
      <feComponentTransfer in="diff" result="diffC">
        <feFuncR type="gamma" amplitude="1" exponent="1.18" offset="0.03" />
        <feFuncG type="gamma" amplitude="1" exponent="1.18" offset="0.03" />
        <feFuncB type="gamma" amplitude="1" exponent="1.18" offset="0.03" />
      </feComponentTransfer>
      {/* cavity darkening: lower = deeper, denser wax */}
      <feColorMatrix
        in="h"
        type="matrix"
        values="0 0 0 0.4 0.6  0 0 0 0.5 0.5  0 0 0 0.46 0.54  0 0 0 0 1"
        result="ao"
      />
      <feSpecularLighting
        in="h"
        surfaceScale="5.6"
        specularConstant="1.15"
        specularExponent="42"
        lightingColor="#fff4f8"
        result="spec"
      >
        <fePointLight x="28" y="4" z="230" />
      </feSpecularLighting>
      <feSpecularLighting in="h" surfaceScale="5.6" specularConstant="0.32" specularExponent="9" lightingColor="#ffb3d3" result="sheen">
        <fePointLight x="150" y="210" z="160" />
      </feSpecularLighting>
      <feFlood floodColor="#f2338b" result="base" />
      <feComposite in="base" in2="diffC" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit0" />
      <feComposite in="lit0" in2="ao" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit" />
      <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
      <feComposite in="sheen" in2="SourceAlpha" operator="in" result="sheenIn" />
      <feComposite in="lit" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.95" k4="0" result="shine0" />
      <feComposite in="shine0" in2="sheenIn" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" result="shine" />
      <feComposite in="shine" in2="SourceAlpha" operator="in" />
    </filter>
  );
}

/** One rendering of the seal: whole, or one of the three crack pieces. */
export function WaxSealArt({ uid, text, piece }: { uid: string; text: string; piece?: number }) {
  const fid = `${uid}-wax`;
  const cid = `${uid}-clip`;
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <WaxFilter id={fid} />
        {piece !== undefined && (
          <clipPath id={cid}>
            <path d={SEAL_PIECES[piece].clip} />
          </clipPath>
        )}
      </defs>
      <g clipPath={piece !== undefined ? `url(#${cid})` : undefined}>
        <g filter={`url(#${fid})`}>
          <Heights text={text} />
        </g>
        {/* broken faces: a hint of darker wax along the fracture of each piece */}
        {piece !== undefined && (
          <path d={CRACK_PATH} fill="none" stroke="#5c0a2e" strokeWidth={2.2} strokeLinejoin="round" opacity={0.55} />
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
        <path d={CRACK_PATH} stroke="#ffc4dc" strokeWidth={1.1} opacity={0.75} transform="translate(0.9 0.9)" />
        <path d={CRACK_PATH} stroke="#3d0018" strokeWidth={1.9} />
      </g>
    </svg>
  );
}
