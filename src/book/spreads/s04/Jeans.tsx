'use client';

import { useId, type ReactNode } from 'react';

import { elevation, faceBackground, SHADOW_RGB, svgShadow } from '@/kit';

const FILL = { position: 'absolute', inset: 0 } as const;
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/**
 * The front of a pair of washed grey jeans cut off at the waist — pin spread 04 lays a big B&W denim photo across
 * the bottom of the page. Woven twill (kit denim, desaturated), waistband with a rolled top edge and double
 * copper-ish stitching, belt loops standing off the fabric, a shank button, the J-stitched fly, both front pockets,
 * the coin pocket with rivets, fading on the thighs and soft folds.
 *
 * Things passed as `tucked` (positioned in jeans px) are slid INTO the viewer's-left front pocket: the fabric is
 * drawn a second time on top, clipped to the front panel, so they vanish behind the pocket opening.
 */
export function Jeans({
  x,
  y,
  w = 700,
  h = 420,
  rotate = 0,
  wash = 0.92,
  tone = 0.4,
  fly = 330,
  pocketL = 150,
  pocketR = 520,
  loops = [30, 200],
  z,
  tucked,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  rotate?: number;
  /** 0 = deep indigo, 1 = fully grey (the pin's B&W jeans) */
  wash?: number;
  /** how far the grey is lifted towards a light wash, 0–1 */
  tone?: number;
  /** x of the fly / button */
  fly?: number;
  /** x where the left / right pocket openings leave the waistband */
  pocketL?: number;
  pocketR?: number;
  /** x of the belt loops */
  loops?: number[];
  z?: number;
  tucked?: ReactNode;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const wb = 54;
  const thread = '#c9a27a';
  const stitch = {
    stroke: thread,
    strokeWidth: 1.6,
    strokeDasharray: '4.4 2.8',
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeOpacity: 0.9,
  };
  // pocket openings: from the waistband down and out to the side seams (past the piece's edges)
  const openL = `M${pocketL} ${wb}C${pocketL - 8} ${wb + 70} ${pocketL - 64} ${wb + 128} -14 ${wb + 142}`;
  const openR = `M${pocketR} ${wb}C${pocketR + 12} ${wb + 96} ${pocketR + 72} ${wb + 158} ${w + 14} ${wb + 176}`;
  // the front panel of the left leg (everything below the left opening, up to the fly)
  const panelL = `${openL}L-14 ${h + 14}L${fly} ${h + 14}L${fly} ${wb}Z`;
  const flyD = `M${fly + 34} ${wb}V${wb + 176}C${fly + 34} ${wb + 222} ${fly + 12} ${wb + 248} ${fly - 6} ${wb + 258}`;
  const bg = faceBackground({ kind: 'denim', w, h, seed: 'jeans-s04', texScale: 0.6 });
  const bsh = svgShadow(2, rotate);

  const fabric = (
    <>
      <div style={{ ...FILL, ...bg }} />
      {/* wash: pull the indigo to grey, then lift it to a light washed tone */}
      <div style={{ ...FILL, background: '#808080', mixBlendMode: 'saturation', opacity: wash }} />
      <div style={{ ...FILL, background: `rgba(118,120,124,${tone})`, mixBlendMode: 'screen' }} />
      <div style={{ ...FILL, background: 'rgba(150,151,155,.22)' }} />
      {/* fading on the thighs + darker seams/creases (soft-light keeps the twill visible) */}
      <div
        style={{
          ...FILL,
          background: [
            `radial-gradient(38% 52% at ${n1(((pocketL + fly) / 2 / w) * 100)}% 86%, rgba(255,255,255,.34) 0%, rgba(255,255,255,0) 72%)`,
            `radial-gradient(34% 50% at ${n1(((fly + pocketR) / 2 / w) * 100 + 6)}% 90%, rgba(255,255,255,.28) 0%, rgba(255,255,255,0) 72%)`,
            `linear-gradient(90deg, rgba(0,0,0,0) ${n1((fly / w) * 100 - 3)}%, rgba(0,0,0,.18) ${n1((fly / w) * 100 + 3)}%, rgba(0,0,0,0) ${n1((fly / w) * 100 + 8)}%)`,
          ].join(', '),
          mixBlendMode: 'soft-light',
        }}
      />
      {/* folds: whiskers fanning from the crotch, a slack crease under the waistband */}
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ ...FILL, overflow: 'visible' }}>
        <defs>
          <linearGradient id={`wbg${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.34} />
            <stop offset="0.12" stopColor="#fff" stopOpacity={0.1} />
            <stop offset="0.82" stopColor="#000" stopOpacity={0.03} />
            <stop offset="1" stopColor="#000" stopOpacity={0.32} />
          </linearGradient>
          <radialGradient id={`btn${uid}`} cx="0.36" cy="0.3" r="0.78">
            <stop offset="0" stopColor="#fbfaf6" />
            <stop offset="0.32" stopColor="#c9c4ba" />
            <stop offset="0.7" stopColor="#7a746b" />
            <stop offset="1" stopColor="#3f3a34" />
          </radialGradient>
          <radialGradient id={`riv${uid}`} cx="0.38" cy="0.32" r="0.72">
            <stop offset="0" stopColor="#f4e2c8" />
            <stop offset="0.5" stopColor="#a8875f" />
            <stop offset="1" stopColor="#4f3d27" />
          </radialGradient>
        </defs>
        {/* folds: a soft light ridge with its shadow below, each drawn as stacked strokes (a blur without filters) */}
        {[
          { d: `M-20 ${wb + 236} C ${fly * 0.3} ${wb + 214}, ${fly * 0.62} ${wb + 196}, ${fly - 10} ${wb + 176}`, o: 0.13, sw: 16 },
          { d: `M-20 ${wb + 300} C ${fly * 0.32} ${wb + 280}, ${fly * 0.6} ${wb + 262}, ${fly - 4} ${wb + 232}`, o: 0.11, sw: 13 },
          { d: `M10 ${wb + 372} C ${fly * 0.36} ${wb + 350}, ${fly * 0.64} ${wb + 330}, ${fly + 8} ${wb + 292}`, o: 0.1, sw: 11 },
          { d: `M${fly + 60} ${wb + 300} q 70 -6 150 34`, o: 0.11, sw: 10 },
          { d: `M${fly + 62} ${wb + 266} q 80 -4 158 30`, o: 0.09, sw: 8 },
        ].map((f, i) => (
          <g key={`f${i}`} fill="none" strokeLinecap="round">
            {[2.4, 1.6, 1, 0.5].map((m, j) => (
              <path key={`s${j}`} d={f.d} stroke="#000" strokeOpacity={f.o * [0.22, 0.32, 0.42, 0.5][j]} strokeWidth={f.sw * m * 0.6} transform="translate(2 8)" />
            ))}
            {[2.2, 1.5, 1, 0.45].map((m, j) => (
              <path key={`l${j}`} d={f.d} stroke="#fff" strokeOpacity={f.o * [0.25, 0.35, 0.45, 0.6][j]} strokeWidth={f.sw * m} />
            ))}
          </g>
        ))}
        <rect x={-20} y={wb} width={70} height={h} fill="#000" fillOpacity={0.07} />
        <path d={`M0 ${wb + 22} Q ${w * 0.3} ${wb + 34} ${w * 0.55} ${wb + 18} T ${w} ${wb + 26}`} stroke="#000" strokeOpacity={0.1} strokeWidth={12} fill="none" />
        {/* waistband: rolled top edge catches light, seam shadow under it */}
        <rect x={0} y={0} width={w} height={wb} fill={`url(#wbg${uid})`} />
        <path d={`M0 1.2H${w}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.6} />
        <path d={`M0 ${wb + 0.5}H${w}`} stroke="#0c0d10" strokeOpacity={0.5} strokeWidth={2.4} />
        <path d={`M0 ${wb + 2.6}H${w}`} stroke="#fff" strokeOpacity={0.16} strokeWidth={1} />
        <path d={`M0 8H${w}`} {...stitch} />
        <path d={`M0 ${wb - 8}H${w}`} {...stitch} />
        {/* fly: seam + double J-stitch */}
        <path d={`M${fly} ${wb}V${h + 10}`} stroke="#0c0d10" strokeOpacity={0.38} strokeWidth={1.8} />
        <path d={`M${fly + 1.5} ${wb}V${h + 10}`} stroke="#fff" strokeOpacity={0.12} strokeWidth={1} />
        <path d={flyD} {...stitch} />
        <path d={flyD} {...stitch} transform="translate(7 -2)" />
        {/* pocket openings: double stitching sits on the front-panel side */}
        <path d={openL} {...stitch} transform="translate(6 5)" />
        <path d={openL} {...stitch} transform="translate(12 10)" />
        <path d={openR} {...stitch} transform="translate(-6 5)" />
        <path d={openR} {...stitch} transform="translate(-12 10)" />
        {/* coin pocket on the left facing, rivets at the opening corners */}
        <path d={`M${pocketL - 104} ${wb + 10}L${pocketL - 38} ${wb + 10}L${pocketL - 44} ${wb + 76}L${pocketL - 102} ${wb + 70}`} {...stitch} />
        <path d={`M${pocketL - 101} ${wb + 17}L${pocketL - 41} ${wb + 17}`} {...stitch} />
        {[
          [pocketL - 4, wb + 8],
          [pocketR + 4, wb + 8],
          [pocketL - 40, wb + 12],
        ].map(([rx, ry], i) => (
          <g key={i}>
            <circle cx={rx + 0.8} cy={ry + 1.4} r={5.4} fill="#000" fillOpacity={0.3} />
            <circle cx={rx} cy={ry} r={4.8} fill={`url(#riv${uid})`} />
          </g>
        ))}
        {/* button */}
        <g transform={`translate(${n1(bsh.dx)} ${n1(bsh.dy)})`}>
          {bsh.layers.map(([sw, a], i) => (
            <circle
              key={i}
              cx={fly + 18}
              cy={wb / 2}
              r={17}
              fill={sw === 0 ? `rgb(${SHADOW_RGB})` : 'none'}
              fillOpacity={sw === 0 ? a : undefined}
              stroke={`rgb(${SHADOW_RGB})`}
              strokeOpacity={sw === 0 ? 0 : a}
              strokeWidth={sw}
            />
          ))}
        </g>
        <circle cx={fly + 18} cy={wb / 2} r={17} fill={`url(#btn${uid})`} />
        <circle cx={fly + 18} cy={wb / 2} r={12.5} fill="none" stroke="#2f2b26" strokeOpacity={0.5} strokeWidth={1.2} />
        <circle cx={fly + 18} cy={wb / 2} r={8.5} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.8} />
        <circle cx={fly + 18} cy={wb / 2} r={3.6} fill="#4a443c" fillOpacity={0.55} />
        <path d={`M${fly + 9} ${wb / 2 - 10}a13 13 0 0 1 14 -2`} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </svg>
    </>
  );

  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: rotate ? `rotate(${rotate}deg)` : undefined, zIndex: z }}>
      <div style={{ ...FILL, boxShadow: elevation(3, rotate) }} />
      <div style={{ ...FILL, overflow: 'hidden' }}>{fabric}</div>
      {tucked && (
        <>
          <div style={FILL}>{tucked}</div>
          {/* the front panel, on top of whatever is in the pocket */}
          <div style={{ ...FILL, overflow: 'hidden', clipPath: `path('${panelL}')` }}>{fabric}</div>
          {/* the opening's folded edge: a hairline highlight, and the panel's shadow on what's inside */}
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ ...FILL, overflow: 'visible', pointerEvents: 'none' }}>
            <defs>
              <clipPath id={`out${uid}`}>
                <path d={`${openL}L-14 -20L${fly} -20L${fly} ${wb}Z`} />
              </clipPath>
            </defs>
            <g clipPath={`url(#out${uid})`}>
              <path d={openL} stroke={`rgb(${SHADOW_RGB})`} strokeOpacity={0.16} strokeWidth={16} fill="none" transform="translate(-1 -2)" />
              <path d={openL} stroke={`rgb(${SHADOW_RGB})`} strokeOpacity={0.24} strokeWidth={7} fill="none" transform="translate(-1 -1)" />
            </g>
            <path d={openL} stroke="#fff" strokeOpacity={0.3} strokeWidth={1.3} fill="none" />
          </svg>
        </>
      )}
      {/* belt loops stand off the waistband */}
      {loops.map((lx, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: lx - 13,
            top: -7,
            width: 26,
            height: wb + 26,
            borderRadius: 3,
            overflow: 'hidden',
            boxShadow: `${elevation(2, rotate)}, inset 0 0 0 1px rgba(10,12,16,.22)`,
          }}
        >
          <div style={{ ...FILL, ...faceBackground({ kind: 'denim', w: 26, h: wb + 26, seed: `loop${i}`, texScale: 0.6 }) }} />
          <div style={{ ...FILL, background: '#808080', mixBlendMode: 'saturation', opacity: wash }} />
          <div style={{ ...FILL, background: `rgba(118,120,124,${tone})`, mixBlendMode: 'screen' }} />
          <div style={{ ...FILL, background: 'linear-gradient(90deg, rgba(0,0,0,.24), rgba(255,255,255,.14) 30%, rgba(255,255,255,0) 60%, rgba(0,0,0,.26))' }} />
          {[6, wb + 14].map((ty) => (
            <div
              key={ty}
              style={{
                position: 'absolute',
                left: 4,
                right: 4,
                top: ty,
                height: 5,
                backgroundImage: `repeating-linear-gradient(90deg, ${thread} 0 1.4px, transparent 1.4px 2.6px)`,
                opacity: 0.9,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
