/**
 * Procedural textures as SVG data URLs (no network, rasterised once by the browser and cached).
 */
const svgData = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s{2,}/g, ' '))}`;
export const cssUrl = (data: string) => `url("${data}")`;

/** Black cotton paper: fine relief lit from the top-left + faint long fibres. 240px tile. */
export const PAPER_BLACK = svgData(`
<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'>
  <filter id='p' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
    <feTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='4' seed='9' stitchTiles='stitch' result='n'/>
    <feDiffuseLighting in='n' surfaceScale='1.25' diffuseConstant='1' lighting-color='#211a1e' result='d'>
      <feDistantLight azimuth='235' elevation='58'/>
    </feDiffuseLighting>
    <feTurbulence type='fractalNoise' baseFrequency='0.035' numOctaves='3' seed='2' stitchTiles='stitch' result='m'/>
    <feColorMatrix in='m' type='matrix' values='0 0 0 0 0.1  0 0 0 0 0.075  0 0 0 0 0.09  0 0 0 1.1 -0.42' result='mott'/>
    <feComposite in='mott' in2='d' operator='over'/>
  </filter>
  <rect width='240' height='240' filter='url(#p)'/>
</svg>`);

/** Warm-white invitation stock: soft mottling + tiny fibres (used with multiply). 220px tile. */
export const PAPER_CREAM = svgData(`
<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'>
  <filter id='c' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
    <feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' seed='14' stitchTiles='stitch' result='n'/>
    <feDiffuseLighting in='n' surfaceScale='0.9' diffuseConstant='1' lighting-color='#ffffff' result='d'>
      <feDistantLight azimuth='235' elevation='62'/>
    </feDiffuseLighting>
    <feColorMatrix in='d' type='matrix' values='0.16 0 0 0 0.84  0 0.16 0 0 0.82  0 0 0.16 0 0.8  0 0 0 0 1'/>
  </filter>
  <rect width='220' height='220' filter='url(#c)'/>
</svg>`);

/** Crushed black velvet: very low-frequency plum sheen blotches. Large tile, used at low opacity. */
export const VELVET = svgData(`
<svg xmlns='http://www.w3.org/2000/svg' width='700' height='700' viewBox='0 0 700 700'>
  <filter id='v' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
    <feTurbulence type='fractalNoise' baseFrequency='0.0042 0.0068' numOctaves='3' seed='21' stitchTiles='stitch' result='t'/>
    <feColorMatrix in='t' type='matrix' values='0 0 0 0 0.34  0 0 0 0 0.09  0 0 0 0 0.2  0 0 0 2.1 -0.92'/>
  </filter>
  <rect width='700' height='700' filter='url(#v)'/>
</svg>`);
