import { MAX_DRUPES } from '../model/geometry/fruit';

export const MAX_CENTERS = 32;

export const DECO_KIND = {
  cream: 0,
  raspberry: 1,
  blackberry: 2,
  macaron: 3,
  chocolate: 4,
  gold: 5,
  dragee: 6,
} as const;

const DECO_COMMON = /* glsl */ `
#define CK_MAX_DRUPES ${MAX_DRUPES}
#define CK_MAX_CENTERS ${MAX_CENTERS}
uniform int uKind;
uniform float uSeed;
uniform vec3 uColA;
uniform vec3 uColB;
uniform mat4 uInv;           // rest space -> local template frame
uniform vec4 uSize;          // berry: (H, R, cy, -) | macaron: (yFill0, yFill1, H, R)
uniform vec4 uDrupe[CK_MAX_DRUPES];
uniform vec4 uCenters[CK_MAX_CENTERS];
uniform int uCenterCount;

vec3 ck_toLocal(vec3 p) { return (uInv * vec4(p, 1.0)).xyz; }
vec3 ck_normalToObj(vec3 nl) { return normalize(transpose(mat3(uInv)) * nl); }
vec3 ck_normalToLocal(vec3 n) { return normalize(inverse(transpose(mat3(uInv))) * n); }

// nearest drupelet (local frame). returns index, fills dist to nearest/second surface
int ck_nearestDrupe(vec3 pl, out float best, out float second) {
  best = 1e9; second = 1e9; int bi = 0;
  for (int i = 0; i < CK_MAX_DRUPES; i++) {
    vec4 d = uDrupe[i];
    float dist = length(pl - d.xyz) - d.w;
    if (dist < best) { second = best; best = dist; bi = i; }
    else if (dist < second) { second = dist; }
  }
  return bi;
}

void ck_creamSurface(vec3 p, vec3 n, inout CakeSurface s) {
  vec3 col = uColA * (1.0 + 0.04 * ck_snoise(p * 18.0 + uSeed));
  // fine grain of piped cream
  vec3 t, b; ck_basis(n, t, b);
  float e = 0.0012;
  float h0 = ck_snoise(p * 160.0);
  float h1 = ck_snoise((p + t * e) * 160.0);
  float h2 = ck_snoise((p + b * e) * 160.0);
  s.normal = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) * 0.012);
  s.albedo = col;
  s.roughness = 0.46;
  s.sheen = col * 0.35 + 0.03;
  s.specular = 0.85;
  s.sss = col * 0.2;
}
`;

export const DECO_EXTERIOR_GLSL = /* glsl */ `
${DECO_COMMON}

void ck_berryExt(vec3 p, vec3 n, bool black, inout CakeSurface s) {
  vec3 pl = ck_toLocal(p);
  vec3 ngl = ck_normalToLocal(n);
  float best, second;
  int bi = ck_nearestDrupe(pl, best, second);
  vec4 D = uDrupe[bi];
  vec3 nl = normalize(pl - D.xyz);
  float crev = 1.0 - smoothstep(0.0, 0.0065, second - best);
  float open = smoothstep(0.012, 0.0, best + 0.004);   // outside every drupelet: receptacle opening / gaps
  nl = normalize(mix(nl, ngl, max(crev * 0.55, open)));
  float h = ck_hash11(float(bi) * 7.13 + uSeed * 3.1);
  // radial position inside the drupelet: centre = translucent & bright, edges deeper
  float rr = clamp(length(pl - D.xyz) / D.w, 0.0, 1.4);
  vec3 col;
  if (black) {
    col = mix(uColA, uColB, smoothstep(0.2, 1.1, rr)) * (0.85 + 0.3 * h);
    col = mix(col, uColB * 0.5, crev * 0.6);
    s.roughness = 0.2;
    s.clearcoat = 1.0;
    s.clearcoatRoughness = 0.06;
    s.sss = vec3(0.05, 0.0, 0.02);
  } else {
    col = mix(uColA, uColB, smoothstep(0.35, 1.15, rr)) * (0.86 + 0.28 * h);
    col = mix(col, uColB * 0.55, crev * 0.7);
    s.roughness = 0.34;
    s.clearcoat = 0.55;
    s.clearcoatRoughness = 0.14;
    s.sss = uColA * 0.55;
    // the pale receptacle opening at the base of a raspberry
    float base = smoothstep(uSize.x * 0.12, uSize.x * 0.02, pl.y) * open;
    col = mix(col, vec3(0.42, 0.18, 0.12), base);
  }
  s.albedo = col;
  s.ao = mix(1.0, 0.35, crev);
  s.normal = ck_normalToObj(nl);
  s.specular = 1.0;
}

void ck_macaronExt(vec3 p, vec3 n, inout CakeSurface s) {
  vec3 pl = ck_toLocal(p);
  float yF0 = uSize.x, yF1 = uSize.y, H = uSize.z, R = uSize.w;
  float r = length(pl.xz);
  float foot = smoothstep(0.004, 0.0, abs(r - R * 1.0) - 0.012) * (1.0 - smoothstep(0.0, 0.01, max(yF0 - R * 0.11 - pl.y, pl.y - (yF1 + R * 0.11))));
  bool filling = pl.y > yF0 + 0.001 && pl.y < yF1 - 0.001 && r < R * 0.96;
  vec3 col = uColA;
  vec3 ngl = ck_normalToLocal(n);
  if (filling) {
    col = uColB;
    s.roughness = 0.32;
    s.clearcoat = 0.4;
    s.sheen = vec3(0.0);
  } else {
    // shell: matte sugar crust with a tiny speckle; feet are bubbly and rougher
    float sp = ck_snoise(pl * 260.0);
    col *= 0.97 + 0.04 * sp;
    vec3 t, b; ck_basis(ngl, t, b);
    float e = 0.0012;
    float amp = mix(0.003, 0.03, foot);
    float f = mix(90.0, 220.0, foot);
    float h0 = ck_snoise(pl * f), h1 = ck_snoise((pl + t * e) * f), h2 = ck_snoise((pl + b * e) * f);
    ngl = normalize(ngl - (t * (h1 - h0) + b * (h2 - h0)) * amp / 0.0012 * 0.01);
    col *= mix(1.0, 0.9, foot);
    s.roughness = mix(0.42, 0.75, foot);
    s.sheen = col * 0.25;
    s.ao = mix(1.0, 0.75, foot);
  }
  s.albedo = col;
  s.normal = ck_normalToObj(ngl);
  s.specular = 0.7;
}

CakeSurface cakeSurface(vec3 p, vec3 n) {
  CakeSurface s = ck_surface(n);
  if (uKind == 0) {
    ck_creamSurface(p, n, s);
  } else if (uKind == 1 || uKind == 2) {
    ck_berryExt(p, n, uKind == 2, s);
  } else if (uKind == 3) {
    ck_macaronExt(p, n, s);
  } else if (uKind == 4) {
    // tempered dark chocolate: mirror gloss, faint ruby marbling
    float m = ck_fbm(p * 9.0 + uSeed);
    float marble = smoothstep(0.32, 0.5, abs(m)) * (1.0 - smoothstep(0.5, 0.62, abs(m)));
    s.albedo = mix(uColA, uColB, marble * 0.55);
    s.roughness = 0.16;
    s.clearcoat = 0.8;
    s.clearcoatRoughness = 0.04;
    vec3 t, b; ck_basis(n, t, b);
    float e = 0.003;
    float h0 = ck_snoise(p * 14.0), h1 = ck_snoise((p + t * e) * 14.0), h2 = ck_snoise((p + b * e) * 14.0);
    s.normal = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) * 0.04);
  } else if (uKind == 5) {
    vec3 t, b; ck_basis(n, t, b);
    float e = 0.0015;
    float f0 = ck_snoise(p * 140.0), f1 = ck_snoise((p + t * e) * 140.0), f2 = ck_snoise((p + b * e) * 140.0);
    s.normal = normalize(n - (t * (f1 - f0) + b * (f2 - f0)) * 0.45);
    s.albedo = uColA * (0.9 + 0.15 * ck_snoise(p * 40.0));
    s.metalness = 1.0;
    s.roughness = 0.22;
  } else {
    s.albedo = uColA;
    s.metalness = 1.0;
    s.roughness = 0.13 + 0.05 * ck_snoise(p * 80.0);
  }
  return s;
}
`;

export const DECO_INTERIOR_GLSL = /* glsl */ `
${DECO_COMMON}

CakeSurface cakeSurface(vec3 p, vec3 n) {
  CakeSurface s = ck_surface(n);
  if (uKind == 0) {
    ck_creamSurface(p, n, s);
    CkCell c = ck_worley(p / 0.0075 + uSeed);
    float bub = step(c.id, 0.18) * (1.0 - smoothstep(0.14, 0.26, c.f1));
    s.albedo *= mix(1.0, 0.72, bub);
    s.ao = mix(1.0, 0.6, bub);
    s.roughness = 0.42;
  } else if (uKind == 1 || uKind == 2) {
    vec3 pl = ck_toLocal(p);
    float H = uSize.x, R = uSize.y;
    float ra = length(pl.xz);
    float best, second;
    int bi = ck_nearestDrupe(pl, best, second);
    vec4 D = uDrupe[bi];
    float cellEdge = 1.0 - smoothstep(0.0, 0.004, second - best);
    float rr = length(pl - D.xyz) / D.w;
    bool rasp = uKind == 1;
    float coreR = R * (rasp ? 0.45 : 0.48) * (1.0 - 0.35 * clamp(pl.y / H, 0.0, 1.0));
    if (rasp && ra < coreR && pl.y < H * 0.8) {
      s.albedo = uColB * 0.25;
      s.ao = 0.25;
      s.roughness = 0.5;
    } else if (!rasp && ra < coreR) {
      float fib = 0.5 + 0.5 * ck_snoise(vec3(atan(pl.z, pl.x) * 6.0, pl.y * 30.0, 1.0));
      s.albedo = mix(vec3(0.62, 0.52, 0.36), vec3(0.78, 0.7, 0.52), fib);
      s.roughness = 0.45;
      s.sss = vec3(0.1, 0.08, 0.04);
    } else {
      vec3 flesh = rasp ? mix(uColA * 1.25, uColA * 0.8, rr) : mix(vec3(0.16, 0.0, 0.05), uColB, rr);
      float seed = 1.0 - smoothstep(0.18, 0.26, length((pl - D.xyz) / D.w * vec3(1.0, 1.4, 1.0)));
      flesh = mix(flesh, rasp ? vec3(0.55, 0.32, 0.18) : vec3(0.35, 0.2, 0.1), seed * 0.8);
      flesh = mix(flesh, rasp ? uColA * 1.6 : uColA * 2.0, cellEdge * 0.35);
      s.albedo = flesh;
      s.roughness = 0.22;
      s.clearcoat = 0.6;
      s.clearcoatRoughness = 0.08;
      s.sss = flesh * 0.6;
    }
  } else if (uKind == 3) {
    vec3 pl = ck_toLocal(p);
    float yF0 = uSize.x, yF1 = uSize.y, H = uSize.z, R = uSize.w;
    float r = length(pl.xz);
    if (pl.y > yF0 && pl.y < yF1) {
      s.albedo = uColB;
      s.roughness = 0.36;
      s.sheen = uColB * 0.2;
    } else {
      float shellH = R * 0.3;
      float q = clamp(r / R, 0.0, 1.0);
      float dome = pl.y < yF0 ? pl.y - shellH * (1.0 - sqrt(1.0 - q * q)) * 0.92 : (H - shellH * (1.0 - sqrt(1.0 - q * q))) - pl.y;
      float edge = min(dome, R * 1.0 - r);
      float crust = 1.0 - smoothstep(0.004, 0.008, edge);
      CkCell c = ck_worley(pl / 0.006 + uSeed);
      float pore = step(c.id, 0.45) * (1.0 - smoothstep(0.18, 0.34, c.f1));
      vec3 inner = mix(uColA, vec3(1.0, 0.94, 0.9), 0.45) * mix(1.0, 0.78, pore);
      s.albedo = mix(inner, uColA * 0.95, crust);
      s.roughness = 0.7;
      s.ao = mix(1.0, 0.7, pore * (1.0 - crust));
    }
  } else if (uKind == 4) {
    float g = ck_snoise(p * 220.0);
    s.albedo = uColA * (1.05 + 0.08 * g);
    s.roughness = 0.42;
    s.specular = 0.8;
  } else if (uKind == 5) {
    s.albedo = uColA;
    s.metalness = 1.0;
    s.roughness = 0.3;
  } else {
    float best = 1e9; vec4 C = vec4(0.0, 0.0, 0.0, 1.0);
    for (int i = 0; i < CK_MAX_CENTERS; i++) {
      if (i >= uCenterCount) break;
      float d = length(p - uCenters[i].xyz) - uCenters[i].w;
      if (d < best) { best = d; C = uCenters[i]; }
    }
    float rr = length(p - C.xyz) / C.w;
    float shell = smoothstep(0.84, 0.9, rr);
    vec3 sugar = vec3(0.86, 0.83, 0.79) * (0.92 + 0.1 * ck_snoise(p * 400.0));
    s.albedo = mix(sugar, uColA, shell);
    s.metalness = shell;
    s.roughness = mix(0.65, 0.2, shell);
  }
  return s;
}
`;
