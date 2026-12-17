import * as THREE from 'three';

import { CANDLES, CHERRIES, DIMS_GLSL, SWAG_COUNT, SWAG_SAG, SWAG_TOP_Y, TEXT_BOX } from './dims';

/**
 * Every material in the cake scene is a stock three.js Standard/Physical material patched with:
 *  - cake-space varyings (patterns stay glued to a piece when it moves)
 *  - procedural height detail → derivative bump (no UVs needed)
 *  - wrap diffuse + subsurface tint (buttercream, wax, cherries)
 *  - baked / analytic ambient occlusion
 *  - the cut "back-face trick" for clipped decorations (back faces = solid cross-section)
 *  - the live cut-line preview overlay
 *  - our own filmic tone curve + warm vintage grade + film grain (renderer.toneMapping stays NoToneMapping)
 * Program sharing: every material of one kind returns the same customProgramCacheKey, and per-piece clones
 * always carry MAX_PLANES clipping planes, so cutting never compiles a shader.
 */

export const MAX_PLANES = 6;

export type Kind =
  | 'body'
  | 'piping'
  | 'cap'
  | 'cherry'
  | 'stem'
  | 'candle'
  | 'paper'
  | 'doily'
  | 'plate'
  | 'metal'
  | 'ivory'
  | 'prop'
  | 'wax'
  | 'edge'
  | 'linen'
  | 'catcher';

export interface SharedUniforms {
  uNoise: { value: THREE.Texture | null };
  /** tileable 3D noise volume (crumb, pits, layer boundaries) */
  uNoise3: { value: THREE.Texture | null };
  /** camera-side bounce card for cut faces (irradiance) */
  uFill: { value: THREE.Color };
  uText: { value: THREE.Texture | null };
  uDoily: { value: THREE.Texture | null };
  uContact: { value: THREE.Texture | null };
  uContactBox: { value: THREE.Vector4 };
  /** soft (PCSS) key-light shadow on the page, ground space (see ground.ts) */
  uGround: { value: THREE.Texture | null };
  uGroundBox: { value: THREE.Vector4 };
  uTime: { value: number };
  uExposure: { value: number };
  uGrain: { value: number };
  uCut0: { value: THREE.Vector4 };
  uCut1: { value: THREE.Vector4 };
  uCandle: { value: number };
  uDeco: { value: THREE.Vector3[] };
  uTextBox: { value: THREE.Vector4 };
  uFocus: { value: THREE.Vector3 };
  uPreview: { value: number };
}

export function makeShared(): SharedUniforms {
  const deco: THREE.Vector3[] = [];
  for (const c of CHERRIES) deco.push(new THREE.Vector3(c.x, c.z, 0.085));
  for (const c of CANDLES) deco.push(new THREE.Vector3(c.x, c.z, 0.07));
  return {
    uNoise: { value: null },
    uNoise3: { value: null },
    uFill: { value: new THREE.Color(1.0, 0.93, 0.86).multiplyScalar(1.15) },
    uText: { value: null },
    uDoily: { value: null },
    uContact: { value: null },
    uContactBox: { value: new THREE.Vector4(-4, -4, 8, 8) },
    uGround: { value: null },
    uGroundBox: { value: new THREE.Vector4(-5, -3.6, 9, 9) },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uGrain: { value: 0.042 },
    uCut0: { value: new THREE.Vector4(1, 0, 0, 0) },
    uCut1: { value: new THREE.Vector4(1, 0, 0, 0) },
    uCandle: { value: 1 },
    uDeco: { value: deco },
    uTextBox: { value: new THREE.Vector4(TEXT_BOX.cx, TEXT_BOX.cz, TEXT_BOX.w, TEXT_BOX.h) },
    uFocus: { value: new THREE.Vector3(0, 0.5, 0) },
    uPreview: { value: 0 },
  };
}

const DECO_N = CHERRIES.length + CANDLES.length;

/* ───────────────────────────── GLSL ───────────────────────────── */

const VERT_PARS = /* glsl */ `
varying vec3 vCkL;
varying vec3 vCk;
varying vec3 vCkW;
varying vec3 vCkN;
varying vec3 vCkTX;
varying vec3 vCkTY;
varying vec3 vCkTZ;
#ifdef CK_AAO
attribute float aAO;
varying float vAO;
#endif
#ifdef CK_LOC
attribute vec3 aLoc;
#endif
#ifdef CK_KIND
attribute float aKind;
varying float vKind;
#endif
`;

const VERT_MAIN = /* glsl */ `
{
  vec3 ckp = transformed;
  vec3 ckn = objectNormal;
  #ifdef USE_INSTANCING
    ckp = (instanceMatrix * vec4(ckp, 1.0)).xyz;
    ckn = mat3(instanceMatrix) * ckn;
  #endif
  #ifdef CK_LOC
    vCkL = aLoc;
  #else
    vCkL = transformed;
  #endif
  #ifdef CK_KIND
    vKind = aKind;
  #endif
  vCk = ckp;
  vCkN = normalize(ckn);
  vCkTX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
  vCkTY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
  vCkTZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
  vCkW = (modelMatrix * vec4(ckp, 1.0)).xyz;
  #ifdef CK_AAO
    vAO = aAO;
  #endif
}
`;

const FRAG_PARS = /* glsl */ `
uniform sampler2D uNoise;
uniform highp sampler3D uNoise3;
uniform vec3 uFill;
uniform sampler2D uText;
uniform sampler2D uDoily;
uniform sampler2D uContact;
uniform vec4 uContactBox;
uniform sampler2D uGround;
uniform vec4 uGroundBox;
uniform float uTime;
uniform float uExposure;
uniform float uGrain;
uniform vec4 uCut0;
uniform vec4 uCut1;
uniform float uCandle;
uniform vec3 uDeco[${DECO_N}];
uniform vec4 uTextBox;
uniform vec3 uFocus;
uniform float uPreview;
varying vec3 vCkL;
varying vec3 vCk;
varying vec3 vCkW;
varying vec3 vCkN;
varying vec3 vCkTX;
varying vec3 vCkTY;
varying vec3 vCkTZ;
#ifdef CK_AAO
varying float vAO;
#endif
#ifdef CK_KIND
varying float vKind;
#endif
float ck_ao = 1.0;
float ck_wrap = 0.0;
vec3 ck_sssTint = vec3(1.0);
// share of the camera-side bounce fill a surface gets (cut faces: they would otherwise go black away from the key)
float ck_fill = 0.0;
// key-light visibility for the page (soft PCSS ground shadow), see CK_GROUND
float ck_ground = 1.0;
${DIMS_GLSL}
#define SWAG_N ${SWAG_COUNT}
#define SWAG_TOP ${SWAG_TOP_Y.toFixed(5)}
#define SWAG_SAG_ ${SWAG_SAG.toFixed(5)}

vec4 ck_tex(vec2 uv) { return texture2D(uNoise, uv); }
vec4 ck_n3(vec3 p) { return texture(uNoise3, p); }
float ck_groundAt(vec2 xz) {
  vec2 uv = (xz - uGroundBox.xy) / uGroundBox.zw;
  float g = texture2D(uGround, clamp(uv, 0.0, 1.0)).r;
  vec2 inr = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return mix(1.0, g, inr.x * inr.y);
}
float ck_hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
vec3 ck_lin(vec3 srgb) { return pow(srgb, vec3(2.2)); }
// (sampled unconditionally: texture fetches inside divergent branches get garbage derivatives → seams)
vec4 ck_contact(vec2 xz) {
  vec2 uv = (xz - uContactBox.xy) / uContactBox.zw;
  uv.y = 1.0 - uv.y;
  vec4 c = texture2D(uContact, clamp(uv, 0.0, 1.0));
  vec2 inr = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return c * inr.x * inr.y;
}

// derivative bump (three's perturbNormalArb) with an arbitrary procedural height in world units
vec3 ck_bump(vec3 n, float h, float fd) {
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  vec2 dh = vec2(dFdx(h), dFdy(h));
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * n - grad);
}

// biplanar sample around the cake side: streaks run horizontally (low freq along x/z, high along y)
vec4 ck_side(vec3 p, vec3 nn, vec2 k, float off) {
  vec2 w = pow(abs(nn.xz), vec2(4.0));
  w /= (w.x + w.y + 1e-5);
  vec4 a = ck_tex(vec2(p.z * k.x + off, p.y * k.y));
  vec4 b = ck_tex(vec2(p.x * k.x - off, p.y * k.y + 0.37));
  return a * w.x + b * w.y;
}

// Khronos PBR Neutral tone curve + a warm, slightly faded print grade + grain
vec3 ck_neutral(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}
vec3 ck_grade(vec3 c) {
  c *= uExposure;
  c = ck_neutral(c);
  // gentle print contrast (S-curve on a perceptual-ish lift), slightly muted colour
  vec3 pc = pow(max(c, 0.0), vec3(1.0 / 2.2));
  pc = mix(pc, pc * pc * (3.0 - 2.0 * pc), 0.22);
  c = pow(pc, vec3(2.2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 0.92);
  c *= vec3(1.015, 1.0, 0.965);
  c = c * 0.982 + vec3(0.011, 0.0085, 0.0075);
  vec2 gp = floor(gl_FragCoord.xy / 1.35);
  float g = ck_hash(gp + fract(uTime * 0.731) * 97.0) + ck_hash(gp * 1.31 + 7.7) - 1.0;
  c += g * uGrain * (0.08 + 0.92 * sqrt(max(l, 0.0))) * 0.5;
  return max(c, 0.0);
}
float ck_cutLine(vec4 cl, out float halo) {
  halo = 0.0;
  if (cl.w <= 0.001) return 0.0;
  float d = dot(vCkW.xz, cl.xy) + cl.z;
  float fw = max(fwidth(d), 1e-6);
  float px = abs(d) / fw;
  halo = (1.0 - smoothstep(1.2, 4.5, px)) * cl.w;
  return (1.0 - smoothstep(0.45, 1.25, px)) * cl.w;
}
`;

const RE_OVERRIDE = /* glsl */ `
void RE_Direct_Ck( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  float ndl = dot( geometryNormal, directLight.direction );
  float extra = saturate( ( ndl + ck_wrap ) / ( 1.0 + ck_wrap ) ) - saturate( ndl );
  reflectedLight.directDiffuse += max( extra, 0.0 ) * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ck_sssTint;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Ck
`;

/** solid cross-section for back faces of clipped closed meshes: shade as the cut plane we look through */
const BACKFACE = /* glsl */ `
bool ck_inside = false;
#if NUM_CLIPPING_PLANES > 0
if (!gl_FrontFacing) {
  vec3 pv = -vClipPosition;
  float bestT = -1.0;
  vec3 bestN = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < NUM_CLIPPING_PLANES; i++) {
    vec4 pl = clippingPlanes[i];
    float s0 = pl.w;
    float s1 = dot(pl.xyz, pv) + pl.w;
    if (s0 < 0.0 && s1 > s0) {
      float t = s0 / (s0 - s1);
      if (t > bestT) { bestT = t; bestN = pl.xyz; }
    }
  }
  if (bestT >= 0.0) {
    ck_inside = true;
    normal = -bestN;
  }
}
#endif
`;

/* per-kind surface code: runs after normal_fragment_maps; may edit diffuseColor, roughnessFactor, metalnessFactor, normal, ck_ao, ck_wrap, ck_sssTint */
const SURF: Record<Kind, string> = {
  body: /* glsl */ `
  {
    vec3 p = vCk;
    float r = length(p.xz);
    float isTop = smoothstep(0.55, 0.9, vCkN.y);
    // --- buttercream relief: scraper bands + streaks on the side, turntable spatula rings on top, micro grain
    vec4 s1 = ck_side(p, vCkN, vec2(0.35, 2.6), 0.0);
    vec4 s2 = ck_side(p, vCkN, vec2(1.2, 24.0), 0.5);
    vec4 s3 = ck_side(p, vCkN, vec2(7.0, 7.0), 0.2);
    float sideH = (s1.r - 0.5) * 0.0032 + (s2.a - 0.5) * 0.00055 + (s3.b - 0.5) * 0.0003;
    vec4 t1 = ck_tex(p.xz * 0.9 + 0.3);
    float ring = sin(r * 70.0 + t1.a * 9.0) * smoothstep(0.3, 0.75, t1.r) * 0.0011;
    float topH = ring + (ck_tex(p.xz * 2.3).a - 0.5) * 0.0016 + (ck_tex(p.xz * 9.0).b - 0.5) * 0.0004;
    float h = mix(sideH, topH, isTop);

    vec3 cream = ck_lin(vec3(0.945, 0.9, 0.81));
    float v = mix(s1.a, t1.r, isTop);
    vec3 col = cream * (0.965 + 0.07 * v);
    float rough = 0.52 + 0.08 * (v - 0.5);

    // --- "6 months" piped lettering: tube height map → analytic normal (smooth, no derivative blockiness)
    normal = ck_bump(normal, h, faceDirection);
    vec2 tuv = vec2((p.x - uTextBox.x) / uTextBox.z + 0.5, 0.5 + (p.z - uTextBox.y) / uTextBox.w);
    // sampled unconditionally (clamped + masked): texture fetches inside a divergent branch get bad derivatives
    vec2 tin2 = step(vec2(0.0), tuv) * step(tuv, vec2(1.0));
    float tin = tin2.x * tin2.y * step(0.5, isTop);
    vec2 tc = clamp(tuv, 0.0, 1.0);
    vec2 tl = 1.0 / vec2(textureSize(uText, 0));
    vec4 tx = texture2D(uText, tc);
    float th = tx.r * tin;
    float hL = texture2D(uText, tc - vec2(tl.x, 0.0)).r * tin;
    float hR = texture2D(uText, tc + vec2(tl.x, 0.0)).r * tin;
    float hD = texture2D(uText, tc - vec2(0.0, tl.y)).r * tin;
    float hU = texture2D(uText, tc + vec2(0.0, tl.y)).r * tin;
    {
      const float HT = 0.0115;
      float gx = (hR - hL) * HT / (2.0 * uTextBox.z * tl.x);
      float gz = (hU - hD) * HT / (2.0 * uTextBox.w * tl.y);
      vec3 nc = normalize(vec3(-gx, 1.0, -gz));
      vec3 nv = normalize(vCkTX * nc.x + vCkTY * nc.y + vCkTZ * nc.z);
      float ink = smoothstep(0.015, 0.12, max(th, max(max(hL, hR), max(hD, hU)) * 0.6));
      vec3 red = ck_lin(vec3(0.53, 0.05, 0.075));
      col = mix(col, red * (0.88 + 0.22 * th), ink);
      rough = mix(rough, 0.3, ink);
      normal = normalize(mix(normal, nv, ink));
      ck_ao *= 1.0 - 0.5 * tx.b * tin * (1.0 - ink);
      ck_ao *= mix(1.0, 0.75 + 0.25 * smoothstep(0.0, 0.5, th), ink);
    }

    diffuseColor.rgb = col;
    roughnessFactor = rough;
    ck_wrap = 0.42;
    ck_sssTint = vec3(1.0, 0.82, 0.6);

    // --- occlusion: borders, swags, bows, rosettes, rim
    float side = 1.0 - isTop;
    ck_ao *= mix(1.0, 0.42 + 0.58 * smoothstep(0.015, 0.17, p.y), side);
    ck_ao *= 1.0 - side * 0.38 * smoothstep(CK_H - 0.13, CK_H - 0.035, p.y);
    float phi = atan(p.z, p.x);
    float seg = 6.2831853 / float(SWAG_N);
    float lt = mod(phi + 3.14159265 * 2.0, seg) / seg;
    float ys = SWAG_TOP - SWAG_SAG_ * pow(sin(3.14159265 * lt), 1.1);
    float dy = p.y - ys;
    ck_ao *= 1.0 - side * 0.5 * exp(-pow((dy + 0.018) / 0.048, 2.0));
    vec2 bd = vec2(min(lt, 1.0 - lt) * seg * CK_R, p.y - SWAG_TOP - 0.01);
    ck_ao *= 1.0 - side * 0.5 * exp(-dot(bd, bd) / (0.06 * 0.06));
    ck_ao *= 1.0 - isTop * 0.5 * smoothstep(0.83, 0.955, r);
    if (isTop > 0.01) {
      for (int i = 0; i < ${DECO_N}; i++) {
        vec3 dd = uDeco[i];
        float q = length(p.xz - dd.xy) / dd.z;
        ck_ao *= 1.0 - isTop * 0.5 * exp(-q * q);
      }
    }
  }
  `,
  piping: /* glsl */ `
  {
    vec3 p = vCk;
    float h = (ck_tex(p.xz * 7.0 + p.y * 3.0).b - 0.5) * 0.0006 + (ck_tex(p.zx * 2.1 + p.y).a - 0.5) * 0.0008;
    float v = ck_tex(p.xz * 1.7 + p.y * 0.5).r;
    diffuseColor.rgb *= 0.95 + 0.1 * v;
    #ifdef CK_AAO
      ck_ao *= vAO;
    #endif
    if (ck_inside) {
      diffuseColor.rgb *= 0.9;
      roughnessFactor = 0.7;
      ck_ao = 0.9;
      normal = ck_bump(normal, (ck_tex(p.xz * 31.0 + p.y * 17.0).b - 0.5) * 0.0004, 1.0);
    } else {
      normal = ck_bump(normal, h, faceDirection);
    }
    ck_wrap = 0.45;
    ck_sssTint = PIPE_SSS;
  }
  `,
  cap: /* glsl */ `
  {
    // ───── a cut through a real red-velvet layer cake, everything in cake space (3D noise: both faces of a
    // cut show the same crumb, the layer boundaries are wavy surfaces, not stripes)
    vec3 p = vCk;
    float r = length(p.xz);
    float y = p.y;
    vec2 tn = normalize(vec2(-vCkN.z, vCkN.x));
    float s = dot(p.xz, tn);
    // world size of one pixel here: detail finer than ~2 px fades to its average instead of sparkling
    float fw = max(length(fwidth(p)), 1e-5);

    // ---- outer buttercream coat: hand-spread, so its thickness wanders (sides 3.5–6.5 mm, top 4–6 mm)
    vec4 lo = ck_n3(p * 0.55 + vec3(0.31, 0.12, 0.71));
    vec4 mid = ck_n3(p * 2.6 + vec3(0.71, 0.43, 0.19));
    float crustS = CK_CRUST * (0.74 + 0.4 * lo.b + 0.22 * mid.a);
    float crustT = CK_CRUST * (0.78 + 0.34 * lo.a + 0.16 * mid.b);
    float dSide = CK_R - r;
    float dTop = ck_topY(min(r, CK_R)) - y;
    float dCoat = min(dSide - crustS, dTop - crustT);   // > 0 inside the sponge, < 0 in the buttercream

    // ---- crumb: a foam cut open. Bubbles cut at random heights leave round-ish pockets of every size:
    // three warped Worley fields (pockets ~0.15–0.5 mm radius), a few big holes, a fine granular relief
    vec3 q0 = p * 7.0 + (mid.baa - 0.5) * vec3(0.09, 0.06, 0.09);
    vec4 c4 = ck_n3(q0 * 3.7 + vec3(0.21, 0.83, 0.47));
    // a second, pore-scale warp: pockets are torn, never perfect circles
    vec3 q = q0 + (c4.bab - 0.5) * vec3(0.05, 0.035, 0.05);
    vec4 c1 = ck_n3(q);
    vec4 c2 = ck_n3(q * 0.43 + vec3(0.37, 0.11, 0.73));
    vec4 c3 = ck_n3(q * 1.93 + vec3(0.61, 0.29, 0.17));
    float pxPore = 0.009 / fw;                       // pore cell size in pixels
    float lod = smoothstep(1.3, 3.2, pxPore);        // 0 → too small to resolve
    float lodFine = smoothstep(2.6, 6.0, pxPore);
    // per-pocket size from slow noise, so neighbouring pockets differ
    float rA = 0.42 + 0.22 * (c2.b - 0.5) + 0.14 * (c4.a - 0.5);
    float rB = 0.36 + 0.18 * (c2.a - 0.5);
    float pa = 1.0 - smoothstep(rA * 0.3, rA, c1.r);
    float pb = (1.0 - smoothstep(rB * 0.3, rB, c3.r)) * smoothstep(0.3, 0.55, c1.g + 0.3 * c4.b);
    float pore = max(pa, pb * mix(1.0, 0.0, 1.0 - lodFine));
    float big = (1.0 - smoothstep(0.1, 0.22, c2.r)) * smoothstep(0.5, 0.66, c2.a);
    float gran = (1.0 - c4.r) * (1.0 - c4.r);        // granules of torn crumb, ~0.25 mm
    float grit = c3.b;
    float wall = 1.0 - smoothstep(0.0, 0.25, c1.g);  // the thin walls between neighbouring pockets

    // ---- three cream-cheese fillings: wavy, a little tilted, uneven in thickness, pressed into the open pores
    float fillAmt = 0.0;
    float fillT = 0.5;
    float dIf = 1.0;
    float below = y;
    float aaY = max(0.00022, fw * 0.75);
    float jag = (pore * 0.9 + big) * 0.0032 * lod + (c2.b - 0.5) * 0.0012;
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      vec4 bn = ck_n3(vec3(p.x * 0.42 + fk * 0.31, 0.23 + fk * 0.37, p.z * 0.42 - fk * 0.17));
      vec2 tilt = vec2(sin(fk * 2.4 + 0.7), cos(fk * 2.4 + 0.7)) * 0.012;
      float lift = (fk - 1.0) * 0.004 + (fk == 2.0 ? -0.003 : 0.0) + dot(p.xz, tilt);
      float b0 = (fk + 1.0) * CK_CRUMB + fk * CK_FILL + (bn.b - 0.5) * 0.042 + lift - jag;
      float b1 = (fk + 1.0) * (CK_CRUMB + CK_FILL) + (bn.a - 0.5) * 0.036 + lift + jag;
      float sd = min(y - b0, b1 - y);
      float f = smoothstep(-aaY, aaY, sd);
      if (f > fillAmt) { fillAmt = f; fillT = clamp((y - b0) / max(b1 - b0, 1e-4), 0.0, 1.0); }
      dIf = min(dIf, abs(sd));
      if (y > b1) below = min(below, y - b1);
    }

    // ---- colours (linear). Red velvet in soft light: a deep, slightly brown maroon, never candy red
    vec3 velMid = ck_lin(vec3(0.4, 0.085, 0.085));
    vec3 velTip = ck_lin(vec3(0.53, 0.15, 0.135));
    vec3 velDeep = ck_lin(vec3(0.19, 0.035, 0.038));
    vec3 velSkin = ck_lin(vec3(0.27, 0.07, 0.058));
    vec3 cream = ck_lin(vec3(0.945, 0.9, 0.81));
    vec3 frost = ck_lin(vec3(0.94, 0.918, 0.862));

    // sponge: per-layer tone, crumb clusters, light-catching granules, dark pockets, baked skins
    float layerId = floor((y + 0.5 * CK_FILL) / (CK_CRUMB + CK_FILL));
    float layerTone = 0.92 + 0.16 * fract(sin(layerId * 12.9898 + 4.1) * 43758.5453);
    float cluster = mix(0.5, c2.b, lod);
    vec3 crumb = velMid * layerTone * (0.8 + 0.4 * cluster) * (0.88 + 0.24 * lo.a);
    crumb = mix(crumb, velTip * layerTone, clamp(gran * 0.5 * lodFine + wall * 0.25 * lod, 0.0, 1.0));
    float skinB = 1.0 - smoothstep(0.0008, 0.003, below);
    float skinT = 1.0 - smoothstep(0.0006, 0.0026, dTop - crustT);
    float skinS = 1.0 - smoothstep(0.0012, 0.0045, dCoat);
    float skin = max(max(skinB, skinT * 0.85), skinS * 0.9);
    float poreV = pore * (1.0 - 0.75 * skin) * lod;
    float bigV = big * (1.0 - skin) * lod;
    crumb = mix(crumb, velSkin * (0.9 + 0.2 * grit), skin * 0.75);
    crumb = mix(crumb, velDeep, poreV * 0.8);
    crumb = mix(crumb, velDeep * 0.7, bigV * 0.85);
    // the knife drags a white haze of filling over the sponge right next to each filling (along the cut)
    float hazeN = ck_n3(vec3(s * 1.7, y * 55.0, 0.83)).a;
    float haze = (1.0 - smoothstep(0.0, 0.007, dIf)) * smoothstep(0.42, 0.8, hazeN) * (1.0 - fillAmt);
    crumb = mix(crumb, mix(frost, velTip, 0.5), haze * 0.4 * (1.0 - poreV));
    float crumbRough = 0.92 - 0.14 * smoothstep(0.78, 0.95, grit) * (1.0 - poreV) - 0.2 * haze;
    // right at a filling the open pockets are full of cream (it was spread onto the cut sponge)
    float filled = (1.0 - smoothstep(0.0004, 0.0011, dIf)) * smoothstep(0.35, 0.6, poreV) * (1.0 - fillAmt);
    crumb = mix(crumb, mix(frost, velTip, 0.15), filled * 0.85);
    float crumbH = -poreV * 0.0028 * (1.0 - filled) - bigV * 0.004 + gran * 0.0009 * lodFine + wall * 0.0006 * lod + (cluster - 0.5) * 0.001;

    // filling: smooth, a touch glossier, faint knife drag along the cut, crumbs pressed into its faces
    float drag = ck_n3(vec3(s * 0.45, y * 22.0, 0.37)).b;
    float edgeP = 1.0 - smoothstep(0.0, 0.0045, dIf);
    float specks = (1.0 - smoothstep(0.16, 0.24, c3.r)) * smoothstep(0.42, 0.58, c3.a) * lodFine;
    float flecks = clamp(specks * (edgeP * 1.2 + 0.05) + (1.0 - smoothstep(0.2, 0.3, c1.r)) * edgeP * edgeP * 0.7 * lod, 0.0, 1.0);
    vec3 fillCol = frost * (0.955 + 0.045 * sin(3.14159 * fillT)) * (0.98 + 0.035 * drag) * (0.97 + 0.06 * mid.b);
    fillCol = mix(fillCol, mix(frost, velTip, 0.3), edgeP * edgeP * edgeP * 0.55);    // crumbs smeared in at the faces
    fillCol = mix(fillCol, velMid * (0.85 + 0.35 * grit), flecks);
    float pit = (1.0 - smoothstep(0.05, 0.09, c1.r)) * step(0.8, c2.a) * lodFine;     // a few tiny air pockets
    fillCol *= 1.0 - 0.25 * pit;
    float fillH = (drag - 0.5) * 0.00025 - pit * 0.0004 + flecks * 0.0003 + (mid.b - 0.5) * 0.0008;

    vec3 col = mix(crumb, fillCol, fillAmt);
    float rough = mix(crumbRough, 0.38 + 0.1 * drag, fillAmt);
    float h = mix(crumbH, fillH, fillAmt);
    float ao = mix((1.0 - 0.5 * poreV) * (1.0 - 0.45 * bigV), 1.0, fillAmt);
    float wrapK = mix(0.3, 0.45, fillAmt);
    vec3 sss = mix(vec3(1.0, 0.42, 0.38), vec3(1.0, 0.88, 0.78), fillAmt);

    // crumb coat: a thin pink-flecked line just inside the buttercream
    float cc = 1.0 - smoothstep(0.0004, 0.0012, abs(dCoat + 0.0007));
    col = mix(col, mix(cream, velMid, 0.22 + 0.3 * grit), cc * 0.7);

    // outer buttercream (where dCoat < 0): the same cream as the outside, smooth where the knife went through
    float coat = 1.0 - smoothstep(-0.0005, 0.0003, dCoat);
    float cpit = (1.0 - smoothstep(0.06, 0.1, c1.r)) * step(0.72, c2.a) * lodFine;
    vec3 coatCol = cream * (0.965 + 0.05 * mid.b) * (1.0 - 0.18 * cpit);
    col = mix(col, coatCol, coat);
    rough = mix(rough, 0.52, coat);
    h = mix(h, (drag - 0.5) * 0.0002 - cpit * 0.0003 + (mid.a - 0.5) * 0.0006, coat);
    ao = mix(ao, 1.0, coat);
    wrapK = mix(wrapK, 0.45, coat);
    sss = mix(sss, vec3(1.0, 0.82, 0.6), coat);

    // the knife never leaves a perfect plane: a faint, slow waviness over the whole face
    h += (lo.b - 0.5) * 0.002;
    // contact with the doily / plate at the very bottom
    ao *= 0.7 + 0.3 * smoothstep(0.0, 0.05, y);
    normal = ck_bump(normal, h, faceDirection);
    diffuseColor.rgb = col;
    roughnessFactor = rough;
    ck_ao *= ao;
    ck_wrap = wrapK;
    ck_sssTint = sss;
    ck_fill = 0.6;
  }
  `,
  cherry: /* glsl */ `
  {
    vec3 p = vCk;
    #ifdef CK_AAO
      ck_ao *= vAO;
    #endif
    float v = ck_tex(p.xz * 4.0 + p.y * 2.0).r;
    if (ck_inside) {
      diffuseColor.rgb = ck_lin(vec3(0.42, 0.03, 0.07)) * (0.85 + 0.3 * v);
      roughnessFactor = 0.3;
      normal = ck_bump(normal, (ck_tex(p.xz * 25.0 + p.y * 9.0).b - 0.5) * 0.0006, 1.0);
      ck_wrap = 0.6;
      ck_sssTint = vec3(1.6, 0.2, 0.25);
    } else {
      // darker shoulders, deep red toward the bottom; faint mottling
      float up = clamp(vCkN.y * 0.5 + 0.5, 0.0, 1.0);
      diffuseColor.rgb = mix(ck_lin(vec3(0.3, 0.02, 0.04)), ck_lin(vec3(0.13, 0.008, 0.02)), smoothstep(0.2, 0.9, up)) * (0.85 + 0.3 * v);
      normal = ck_bump(normal, (ck_tex(p.xz * 18.0 + p.y * 6.0).b - 0.5) * 0.00025, faceDirection);
      ck_wrap = 0.55;
      ck_sssTint = vec3(2.2, 0.15, 0.2);
    }
  }
  `,
  stem: /* glsl */ `
  {
    float t = clamp(vCkL.y / 0.17, 0.0, 1.0);
    vec3 green = ck_lin(vec3(0.5, 0.52, 0.26));
    vec3 brown = ck_lin(vec3(0.42, 0.3, 0.17));
    diffuseColor.rgb = mix(green, brown, smoothstep(0.55, 0.95, t) * 0.8 + 0.15) * (0.9 + 0.2 * ck_tex(vCk.xz * 20.0 + vCk.y * 8.0).r);
    if (ck_inside) diffuseColor.rgb = ck_lin(vec3(0.62, 0.66, 0.4));
    roughnessFactor = 0.55;
    ck_wrap = 0.3;
  }
  `,
  candle: /* glsl */ `
  {
    vec3 p = vCkL;
    #ifdef CK_KIND
    if (vKind > 0.5) {
      // the wick: charred black cotton, a glowing ember bead at the curled tip while lit
      float t = clamp(p.y / 0.038, 0.0, 1.0);
      float tip = smoothstep(0.62, 0.95, t);
      diffuseColor.rgb = mix(vec3(0.045, 0.036, 0.03), vec3(0.012, 0.011, 0.01), tip);
      roughnessFactor = 0.85;
      ck_wrap = 0.2;
      totalEmissiveRadiance += vec3(1.0, 0.3, 0.05) * smoothstep(0.8, 1.0, t) * uCandle * 1.6;
    } else
    #endif
    {
      float h = (ck_tex(vec2(atan(p.z, p.x) * 0.3183, p.y * 3.0)).r - 0.5) * 0.0004;
      normal = ck_bump(normal, h, faceDirection);
      diffuseColor.rgb *= 0.96 + 0.06 * ck_tex(p.xz * 3.0 + p.y).r;
      ck_wrap = 0.7;
      ck_sssTint = vec3(1.0, 0.9, 0.76);
      // the lit candle glows warm just below the melted cup (wax lets the flame through)
      float top = smoothstep(0.06, 0.0, CANDLE_TOP - p.y);
      totalEmissiveRadiance += vec3(1.0, 0.52, 0.2) * top * top * uCandle * 0.3;
      ck_ao *= 0.75 + 0.25 * smoothstep(-0.01, 0.06, p.y);
    }
  }
  `,
  paper: /* glsl */ `
  {
    vec3 p = vCkW;
    vec4 a = ck_tex(p.xz * 0.35);
    vec4 c = ck_tex(vec2(p.x * 9.0, p.z * 3.2) + 0.13);
    float fib = smoothstep(0.55, 0.95, c.b) * 0.6 + smoothstep(0.62, 0.98, c.a) * 0.35;
    diffuseColor.rgb *= (0.955 + 0.06 * a.r + 0.03 * (a.a - 0.5)) * (1.0 - 0.035 * fib);
    float h = (a.a - 0.5) * 0.0012 + fib * 0.00035 + (c.r - 0.5) * 0.0003;
    normal = ck_bump(normal, h, faceDirection);
    ck_wrap = 0.25;
    ck_ground = ck_groundAt(p.xz);
    vec4 cs = ck_contact(p.xz);
    ck_ao *= 1.0 - 0.6 * cs.r - 0.32 * cs.g;
    // the doily's lace casts tiny shadows on the paper
    vec2 duv = (p.xz - vec2(0.03, 0.02)) / (2.0 * DOILY_R) + 0.5;
    vec2 dinr = step(vec2(0.0), duv) * step(duv, vec2(1.0));
    ck_ao *= 1.0 - 0.3 * texture2D(uDoily, clamp(duv, 0.0, 1.0)).b * dinr.x * dinr.y;
  }
  `,
  doily: /* glsl */ `
  {
    vec2 duv = vCk.xz / (2.0 * DOILY_R) + 0.5;
    vec4 d = texture2D(uDoily, duv);
    if (d.r < 0.5) discard;
    float h = d.g * 0.0012 + (ck_tex(vCkW.xz * 3.0).b - 0.5) * 0.0002;
    normal = ck_bump(normal, h, faceDirection);
    diffuseColor.rgb *= (0.965 + 0.05 * ck_tex(vCkW.xz * 1.3).r) * vec3(0.985, 0.995, 1.02);
    ck_wrap = 0.35;
    ck_ground = ck_groundAt(vCkW.xz);
    vec4 cs = ck_contact(vCkW.xz);
    ck_ao *= 1.0 - 0.6 * cs.r - 0.28 * cs.g;
  }
  `,
  plate: /* glsl */ `
  {
    vec4 cs = ck_contact(vCkW.xz);
    // a served slice sits in the well (~2.5 cm up): its contact shade lands there, not on the foot ring
    ck_ao *= 1.0 - 0.6 * cs.r * smoothstep(0.012, 0.02, vCkW.y);
    ck_ao *= 0.7 + 0.3 * smoothstep(0.0, 0.03, vCkW.y);
    ck_wrap = 0.2;
  }
  `,
  metal: /* glsl */ `
  {
    // brushed steel along the blade + the ground bevel toward the cutting edge (catches its own highlight)
    float h = (ck_tex(vec2(vCkL.x * 0.4, vCkL.y * 90.0)).b - 0.5) * 0.00014;
    normal = ck_bump(normal, h, faceDirection);
    #ifdef KNIFE_BLADE
      float bevel = smoothstep(-0.16, -0.235, vCkL.y);
      normal = normalize(normal - vCkTY * bevel * 0.55);
      roughnessFactor = mix(roughnessFactor, 0.1, bevel);
    #endif
  }
  `,
  ivory: /* glsl */ `
  {
    diffuseColor.rgb *= 0.96 + 0.06 * ck_tex(vCk.xy * 2.0).r;
    ck_wrap = 0.4;
    ck_sssTint = vec3(1.0, 0.85, 0.7);
  }
  `,
  prop: /* glsl */ `
  {
    float h = (ck_tex(vCkW.xz * 2.6).r - 0.5) * 0.0006 + (ck_tex(vCkW.xz * 11.0).b - 0.5) * 0.0002;
    normal = ck_bump(normal, h, faceDirection);
    ck_wrap = 0.2;
    vec4 cs = ck_contact(vCkW.xz);
    ck_ao *= 1.0 - 0.35 * cs.r * step(0.004, vCkW.y);
  }
  `,
  wax: /* glsl */ `
  {
    float h = (ck_tex(vCkW.xz * 3.0).r - 0.5) * 0.002 + (ck_tex(vCkW.xz * 14.0).b - 0.5) * 0.0004;
    #ifdef USE_MAP
      h += texture2D(map, vMapUv).r * 0.011;
    #endif
    normal = ck_bump(normal, h, faceDirection);
    diffuseColor.rgb = diffuse * (0.9 + 0.2 * ck_tex(vCkW.xz * 1.7).a);
    ck_wrap = 0.5;
    ck_sssTint = vec3(1.8, 0.25, 0.25);
  }
  `,
  edge: /* glsl */ `
  {
    float lines = ck_tex(vec2((vCkW.x + vCkW.z) * 0.6, vCkW.y * 150.0)).b;
    float lines2 = ck_tex(vec2((vCkW.x - vCkW.z) * 1.3, vCkW.y * 420.0)).b;
    diffuseColor.rgb *= 0.88 + 0.08 * lines + 0.06 * lines2;
    normal = ck_bump(normal, (lines - 0.5) * 0.0004 + (lines2 - 0.5) * 0.0002, faceDirection);
    ck_ao *= 0.8 + 0.2 * smoothstep(-0.05, 0.0, vCkW.y);
    ck_wrap = 0.2;
  }
  `,
  linen: /* glsl */ `
  {
    vec2 q = vCkW.xz * 110.0;
    float warp = 0.5 + 0.5 * sin(q.x * 3.14159265);
    float weft = 0.5 + 0.5 * sin(q.y * 3.14159265);
    float checker = step(0.5, fract(floor(q.x) * 0.5 + floor(q.y) * 0.5));
    float weave = mix(warp, weft, checker);
    float n = ck_tex(vCkW.xz * 2.5).r;
    float slub = ck_tex(vec2(vCkW.x * 40.0, vCkW.z * 2.0)).b;
    diffuseColor.rgb *= (0.78 + 0.3 * weave) * (0.85 + 0.3 * n) * (0.92 + 0.12 * slub);
    normal = ck_bump(normal, weave * 0.00035 + slub * 0.0002, faceDirection);
    ck_wrap = 0.3;
    ck_sssTint = vec3(1.2, 0.5, 0.45);
  }
  `,
  catcher: '',
};

export interface MatOptions {
  color?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  physical?: boolean;
  side?: THREE.Side;
  aao?: boolean;
  /** the geometry carries its pre-merge local position (aLoc) → vCkL */
  loc?: boolean;
  /** the geometry carries a per-vertex part id (aKind) → vKind */
  kind?: boolean;
  clip?: boolean;
  cutLine?: boolean;
  map?: THREE.Texture | null;
  defines?: Record<string, string | number>;
  envMapIntensity?: number;
  envMap?: THREE.Texture | null;
}

/** the page's key-light shadow comes from the soft ground texture instead of the shadow map */
const SPOT_SHADOW_LINE =
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;';
const LIGHTS_BEGIN_GROUND = THREE.ShaderChunk.lights_fragment_begin.includes(SPOT_SHADOW_LINE)
  ? THREE.ShaderChunk.lights_fragment_begin.replace(SPOT_SHADOW_LINE, 'directLight.color *= ck_ground;')
  : null;
const GROUND_KINDS: Kind[] = ['paper', 'doily'];

const DEFAULT_DEFINES: Record<string, string> = {
  PIPE_SSS: 'vec3(1.0, 0.85, 0.7)',
  CANDLE_TOP: '0.5',
  DOILY_R: '1.45',
};

/**
 * Build a patched material. `shared` uniforms are attached by reference, so one update reaches every material.
 */
export function makeMaterial(kind: Kind, shared: SharedUniforms, o: MatOptions = {}): THREE.MeshStandardMaterial {
  const physical = o.physical ?? (kind === 'cherry' || kind === 'plate' || kind === 'metal' || kind === 'ivory' || kind === 'wax');
  const base = {
    color: o.color ?? 0xffffff,
    roughness: o.roughness ?? 0.5,
    metalness: o.metalness ?? 0,
    side: o.side ?? THREE.FrontSide,
    map: o.map ?? null,
    envMapIntensity: o.envMapIntensity ?? 1,
    envMap: o.envMap ?? null,
  };
  const mat: THREE.MeshStandardMaterial = physical
    ? new THREE.MeshPhysicalMaterial({
        ...base,
        clearcoat: o.clearcoat ?? 0,
        clearcoatRoughness: o.clearcoatRoughness ?? 0.1,
        sheen: o.sheen ?? 0,
      })
    : new THREE.MeshStandardMaterial(base);
  const defines: Record<string, string | number> = { ...DEFAULT_DEFINES, ...(o.defines ?? {}) };
  if (o.aao) defines.CK_AAO = '';
  if (o.loc) defines.CK_LOC = '';
  if (o.kind) defines.CK_KIND = '';
  if (o.cutLine) defines.CK_CUTLINE = '';
  mat.defines = { ...(mat.defines ?? {}), ...defines };
  if (o.clip) {
    mat.clipShadows = true;
    mat.clippingPlanes = [];
    for (let i = 0; i < MAX_PLANES; i++) mat.clippingPlanes.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e4));
  }
  const key = `ck2-${kind}-${physical ? 'p' : 's'}-${JSON.stringify(defines)}`;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    if (LIGHTS_BEGIN_GROUND && GROUND_KINDS.includes(kind)) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', LIGHTS_BEGIN_GROUND);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${RE_OVERRIDE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BACKFACE}\n${SURF[kind]}`)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          // a bounce card beside the camera: faces turned toward the lens never fall into black
          float ckFacing = saturate(dot(normal, normalize(vViewPosition)));
          reflectedLight.indirectDiffuse += ck_fill * (0.3 + 0.7 * ckFacing) * uFill * BRDF_Lambert(material.diffuseContribution) * 3.14159265;
        }
        reflectedLight.indirectDiffuse *= ck_ao;
        reflectedLight.indirectSpecular *= mix(1.0, ck_ao, 0.8);
        reflectedLight.directDiffuse *= mix(1.0, ck_ao, 0.45);
        reflectedLight.directSpecular *= mix(1.0, ck_ao, 0.5);`,
      )
      .replace(
        '#include <tonemapping_fragment>',
        `gl_FragColor.rgb = ck_grade(gl_FragColor.rgb);
        #ifdef CK_CUTLINE
        {
          float h0, h1;
          float l0 = ck_cutLine(uCut0, h0);
          float l1 = ck_cutLine(uCut1, h1);
          float halo = max(h0, h1);
          float line = max(l0, l1);
          gl_FragColor.rgb *= 1.0 - 0.45 * halo;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.985, 0.96), line);
        }
        #endif`,
      );
  };
  // the vertex shader needs objectNormal before begin_vertex: it is defined in beginnormal_vertex (always present for lit materials)
  return mat;
}

/** set the per-piece clip planes (fills unused slots with planes that clip nothing) */
export function setClipPlanes(mat: THREE.Material, planes: THREE.Plane[]) {
  const arr = mat.clippingPlanes;
  if (!arr) return;
  for (let i = 0; i < MAX_PLANES; i++) {
    if (i < planes.length) arr[i].copy(planes[i]);
    else arr[i].set(new THREE.Vector3(0, 1, 0), 1e4);
  }
}
