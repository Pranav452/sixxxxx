import { DRIP_GLSL } from '../model/ganache';

/** uniforms + helpers shared by the tier exterior and interior shaders */
const TIER_COMMON = /* glsl */ `
uniform float uTierR;
uniform float uTierY0;
uniform float uTierY1;
uniform float uFillet;
uniform float uCrust;
uniform float uHasGanache;
uniform float uSeed;
uniform vec3 uColBase;
uniform vec3 uColTop;
uniform vec3 uColTopSurf;
uniform vec3 uGanacheCol;
${DRIP_GLSL}

// pink ombré: deeper rose at the tier's base -> blush at its top
vec3 ck_creamColor(vec3 p) {
  float yRel = clamp((p.y - uTierY0) / (uTierY1 - uTierY0), 0.0, 1.0);
  float t = smoothstep(0.0, 1.0, pow(yRel, 0.85));
  vec3 c = mix(uColBase, uColTop, t);
  c *= 1.0 + 0.03 * ck_snoise(p * 2.6 + uSeed);
  return c;
}

// pore / bubble cavity on a (cut) plane. px = pixel footprint (object units) for anti-aliasing.
void ck_pore(vec3 p, float cell, float prob, float rmin, float rmax, vec3 n, float px,
             inout float depth, inout vec3 tilt, inout float avgDark) {
  CkCell c = ck_worley(p / cell);
  float rad = mix(rmin, rmax, fract(c.id * 37.7));
  float vis = 1.0 - smoothstep(0.7, 1.8, px / (rad * cell));
  avgDark += (1.0 - vis) * prob * rad * rad * 2.2;
  if (depth > 0.0 || c.id > prob) return;
  float x = c.f1 / rad;
  if (x >= 1.0) return;
  depth = sqrt(1.0 - x * x) * vis;
  vec3 rin = c.r - n * dot(c.r, n);
  float lr = length(rin);
  if (lr > 1e-6) tilt = (rin / lr) * x * 1.15 * vis;
}
`;

export const TIER_EXTERIOR_GLSL = /* glsl */ `
${TIER_COMMON}

// height (object units) of the scraped buttercream side wall
float ck_scrape(vec3 p, float th) {
  float u = th * uTierR;
  float y = p.y;
  float h = 0.00014 * ck_snoise(vec3(u * 1.6, y * 22.0, uSeed));          // broad scraper passes
  h += 0.00004 * ck_snoise(vec3(u * 4.5, y * 60.0, uSeed + 5.0));          // finer striations
  h += 0.00008 * ck_snoise(vec3(u * 6.0, y * 6.0, uSeed + 2.0));           // soft unevenness
  // scraper seam: where the turntable pass started/ended, a faint vertical ridge
  float seam = ck_wrapAngle(th - (uSeed * 1.7)) * uTierR;
  h += 0.00035 * exp(-pow(seam / 0.006, 2.0)) * (0.6 + 0.4 * ck_snoise(vec3(y * 30.0, uSeed, 1.0)));
  // tiny air pockets
  CkCell c = ck_worley(vec3(u, y, uSeed) * 55.0);
  float pit = step(0.955, c.id) * (1.0 - smoothstep(0.1, 0.32, c.f1));
  h -= 0.0009 * pit;
  return h;
}

float ck_topSwirl(vec3 p) {
  float r = length(p.xz);
  float a = atan(p.z, p.x);
  float h = 0.00012 * ck_snoise(vec3(r * 30.0, a * 1.5, uSeed + 11.0));
  h += 0.00006 * ck_snoise(vec3(p.x * 14.0, p.z * 14.0, uSeed));
  return h;
}

CakeSurface cakeSurface(vec3 p, vec3 n) {
  CakeSurface s = ck_surface(n);
  float r = max(length(p.xz), 1e-5);
  float th = atan(p.z, p.x);
  vec3 er = vec3(p.x / r, 0.0, p.z / r);
  vec3 eth = vec3(-er.z, 0.0, er.x);
  vec3 ey = vec3(0.0, 1.0, 0.0);
  float ySide = uTierY1 - uFillet;
  float v = ySide - p.y;
  bool onSide = v > 0.0 && n.y > -0.6 && p.y > uTierY0 + 0.0004;

  vec3 col = ck_creamColor(p);
  vec3 nb = n;
  if (onSide) {
    float e = 0.0011;
    float h0 = ck_scrape(p, th);
    float hu = ck_scrape(p, th + e / uTierR);
    float hv = ck_scrape(p + ey * e, th);
    nb = normalize(er - eth * (hu - h0) / e - ey * (hv - h0) / e);
  } else if (n.y > 0.4) {
    vec3 t = vec3(1.0, 0.0, 0.0), b = vec3(0.0, 0.0, 1.0);
    float e = 0.0015;
    float h0 = ck_topSwirl(p);
    float hx = ck_topSwirl(p + t * e);
    float hz = ck_topSwirl(p + b * e);
    vec3 nt = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
    float w = smoothstep(0.4, 0.95, n.y);
    nb = normalize(mix(n, nt, w));
    col = mix(col, uColTopSurf, w);
  }
  s.albedo = col;
  s.normal = nb;
  s.roughness = 0.5 + 0.05 * ck_snoise(p * 9.0 + uSeed);
  s.sheen = col * 0.32 + 0.035;
  s.specular = 0.85;
  s.sss = col * 0.18;

  if (uHasGanache > 0.5) {
    float gm = 1.0;
    vec3 ng = n;
    if (v > 0.0) {
      float bulb;
      float sd = ck_dripSDF(th, v, bulb);
      gm = 1.0 - smoothstep(-0.0009, 0.0005, sd);
      if (gm > 0.0) {
        float e = 0.0014;
        float t0 = ck_dripThickness(th, v);
        float tu = ck_dripThickness(th + e / uTierR, v);
        float tv = ck_dripThickness(th, v - e);
        ng = normalize(er - eth * (tu - t0) / e - ey * (tv - t0) / e);
      }
    }
    // gentle liquid undulation so reflections stay organic
    vec3 tt, bb; ck_basis(ng, tt, bb);
    float e2 = 0.004;
    float q0 = ck_snoise(p * 6.0 + 3.0);
    float q1 = ck_snoise((p + tt * e2) * 6.0 + 3.0);
    float q2 = ck_snoise((p + bb * e2) * 6.0 + 3.0);
    ng = normalize(ng - (tt * (q1 - q0) + bb * (q2 - q0)) * 0.05);
    s.albedo = mix(s.albedo, uGanacheCol, gm);
    s.normal = normalize(mix(s.normal, ng, gm));
    s.roughness = mix(s.roughness, 0.2, gm);
    s.clearcoat = gm;
    s.clearcoatRoughness = 0.03;
    s.sheen = mix(s.sheen, vec3(0.0), gm);
    s.sss = mix(s.sss, vec3(0.0), gm);
    s.specular = mix(s.specular, 1.0, gm);
  }
  return s;
}
`;

export const TIER_INTERIOR_GLSL = /* glsl */ `
${TIER_COMMON}
uniform float uLayerY[7];
uniform vec3 uSponge;
uniform vec3 uSpongeDark;
uniform vec3 uFilling;
uniform vec3 uJam;
uniform vec3 uJamBright;

// signed distance to the buttercream body (side + filleted top); negative inside. The bottom is open.
float ck_bodyDist(float r, float y) {
  vec2 q = vec2(r - (uTierR - uFillet), y - (uTierY1 - uFillet));
  if (q.x > 0.0 && q.y > 0.0) return length(q) - uFillet;
  return max(r - uTierR, y - uTierY1);
}

float ck_layerWave(vec2 xz, float i) {
  return 0.0065 * ck_snoise(vec3(xz * 2.1, i * 7.13 + uSeed)) + 0.003 * ck_snoise(vec3(xz * 6.3, i * 3.71 + uSeed + 2.0));
}

void ck_sponge(vec3 p, vec3 n, float px, float tone, float soak, inout CakeSurface s) {
  float lf = ck_snoise(p * 6.5 + uSeed) * 0.5 + 0.5;
  vec3 base = mix(uSpongeDark, uSponge, 0.45 + 0.55 * lf) * tone;
  float depth = 0.0; vec3 tilt = vec3(0.0); float avgDark = 0.0;
  ck_pore(p, 0.019, 0.5, 0.3, 0.52, n, px, depth, tilt, avgDark);
  ck_pore(p + 1.37, 0.0095, 0.62, 0.26, 0.5, n, px, depth, tilt, avgDark);
  ck_pore(p + 4.11, 0.005, 0.7, 0.26, 0.46, n, px, depth, tilt, avgDark);
  // crumb grain: tiny lighter crumbs on the cell walls
  CkCell g = ck_worley(p / 0.0034 + 7.7);
  float grainVis = 1.0 - smoothstep(0.6, 1.6, px / 0.0016);
  float crumb = (1.0 - smoothstep(0.0, 0.42, g.f1)) * step(0.5, g.id) * grainVis;
  vec3 col = base * (1.0 + 0.25 * crumb) * (1.0 - clamp(avgDark, 0.0, 0.5));
  col = mix(col, uJam * 0.9, soak);
  s.albedo = col * mix(1.0, 0.2, depth);
  s.normal = normalize(n + tilt);
  s.ao = mix(1.0, 0.2, depth);
  s.roughness = mix(0.58, 0.85, depth);
  s.specular = 0.6;
  s.sheen = vec3(0.025);
}

void ck_creamCut(vec3 p, vec3 n, float px, vec3 tint, inout CakeSurface s) {
  float m = ck_snoise(p * 11.0 + uSeed * 3.0);
  vec3 col = tint * (1.0 + 0.045 * m);
  float st = smoothstep(0.45, 0.85, ck_snoise(vec3(p.x * 16.0, p.y * 52.0, p.z * 16.0) + 4.0));
  col = mix(col, tint * vec3(0.82, 0.56, 0.66), st * 0.32);
  float depth = 0.0; vec3 tilt = vec3(0.0); float avgDark = 0.0;
  ck_pore(p + 9.1, 0.0075, 0.2, 0.16, 0.3, n, px, depth, tilt, avgDark);
  col *= mix(1.0, 0.7, depth) * (1.0 - avgDark * 0.5);
  s.albedo = col;
  s.normal = normalize(n + tilt * 0.7);
  s.ao = mix(1.0, 0.55, depth);
  s.roughness = 0.4;
  s.specular = 0.8;
  s.sheen = col * 0.22;
  s.sss = col * 0.15;
}

void ck_jamCut(vec3 p, vec3 n, float px, inout CakeSurface s) {
  float m = ck_snoise(p * vec3(26.0, 55.0, 26.0) + 2.0) * 0.5 + 0.5;
  vec3 col = mix(uJam, uJamBright, 0.15 + 0.7 * m);
  CkCell c = ck_worley(p * vec3(1.0, 1.5, 1.0) / 0.009);
  float sd = step(c.id, 0.3) * (1.0 - smoothstep(0.14, 0.22, c.f1)) * (1.0 - smoothstep(0.8, 2.0, px / 0.0018));
  col = mix(col, vec3(0.05, 0.02, 0.008), sd * 0.8);
  vec3 rin = c.r - n * dot(c.r, n);
  s.albedo = col;
  s.normal = normalize(n - rin * sd * 1.5);
  s.roughness = 0.12;
  s.clearcoat = 1.0;
  s.clearcoatRoughness = 0.05;
  s.specular = 1.1;
  s.sss = col * 0.5;
}

void ck_crustCut(vec3 p, vec3 n, float px, float depthIn, inout CakeSurface s) {
  vec3 col = ck_creamColor(p) * 1.02;
  CkCell c = ck_worley(p / 0.0055 + 3.3);
  float speckP = mix(0.0, 0.5, smoothstep(0.62, 1.0, depthIn));
  float speck = step(c.id, speckP) * (1.0 - smoothstep(0.18, 0.34, c.f1));
  col = mix(col, uSponge * 1.15, speck * 0.9);
  float depth = 0.0; vec3 tilt = vec3(0.0); float avgDark = 0.0;
  ck_pore(p + 5.5, 0.0075, 0.16, 0.16, 0.3, n, px, depth, tilt, avgDark);
  col *= mix(1.0, 0.72, depth) * (1.0 - avgDark * 0.5);
  s.albedo = col;
  s.normal = normalize(n + tilt * 0.7);
  s.ao = mix(1.0, 0.55, depth);
  s.roughness = 0.44;
  s.specular = 0.8;
  s.sheen = col * 0.22;
  s.sss = col * 0.15;
}

CakeSurface cakeSurface(vec3 p, vec3 n) {
  CakeSurface s = ck_surface(n);
  float px = max(length(fwidth(p)), 1e-5);
  float r = length(p.xz);
  float d = ck_bodyDist(r, p.y);
  if (uHasGanache > 0.5 && d > 0.0025) {
    float m = ck_snoise(p * 40.0) * 0.5 + 0.5;
    s.albedo = uGanacheCol * (0.9 + 0.25 * m);
    s.roughness = 0.26;
    s.clearcoat = 0.6;
    s.clearcoatRoughness = 0.12;
    s.specular = 1.0;
    return s;
  }
  float crustT = uCrust * (1.0 + 0.24 * ck_snoise(p * 8.0 + uSeed));
  if (d > -crustT) {
    ck_crustCut(p, n, px, clamp(-d / crustT, 0.0, 1.0), s);
    return s;
  }
  int layer = 6;
  float lo = uLayerY[0];
  float hi = 1e3;
  for (int i = 1; i < 7; i++) {
    float by = uLayerY[i] + ck_layerWave(p.xz, float(i));
    if (p.y < by) { layer = i - 1; hi = by; break; }
    lo = by;
  }
  if (layer == 1 || layer == 4 || layer == 6) {
    ck_creamCut(p, n, px, uFilling, s);
    // crumbs pressed into the cream at its borders
    float edge = min(p.y - lo, hi - p.y);
    CkCell c = ck_worley(p / 0.005 + 1.9);
    float crumb = step(c.id, 0.5) * (1.0 - smoothstep(0.2, 0.36, c.f1)) * (1.0 - smoothstep(0.0, 0.006, edge));
    s.albedo = mix(s.albedo, uSponge, crumb * 0.85);
  } else if (layer == 2) {
    ck_jamCut(p, n, px, s);
  } else {
    float tone = layer == 0 ? 0.94 : (layer == 3 ? 1.03 : 0.98);
    // jam soaks into the sponge just above it
    float soak = layer == 3 ? (1.0 - smoothstep(0.0, 0.016, p.y - lo)) * 0.45 : 0.0;
    ck_sponge(p, n, px, tone, soak, s);
  }
  return s;
}
`;
