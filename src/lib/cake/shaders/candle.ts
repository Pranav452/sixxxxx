/** Candle wax (spiral pink / black stripes on a fluted body), local candle space: base at y = 0. */
export const CANDLE_WAX_GLSL = /* glsl */ `
uniform vec3 uPink;
uniform vec3 uBlack;
uniform float uLen;
uniform float uTwist;
CakeSurface cakeSurface(vec3 p, vec3 n) {
  CakeSurface s = ck_surface(n);
  float k = (atan(p.z, p.x) + p.y * uTwist) / 6.28318530718 * 2.0;
  float tri = abs(fract(k) - 0.5) * 2.0;
  float stripe = smoothstep(0.44, 0.56, tri);
  vec3 col = mix(uPink, uBlack, stripe);
  // melted top: the wax pool is lighter & glossier
  float top = smoothstep(uLen - 0.012, uLen, p.y);
  col = mix(col, uPink * 1.1, top * 0.6);
  s.albedo = col * (0.96 + 0.06 * ck_snoise(p * 90.0));
  s.roughness = mix(0.34, 0.2, top);
  s.clearcoat = 0.35;
  s.clearcoatRoughness = 0.18;
  s.sheen = mix(uPink * 0.4, vec3(0.06), stripe);
  s.sss = mix(uPink * 0.35, vec3(0.0), stripe);
  return s;
}
`;

export const FLAME_VERT = /* glsl */ `
uniform float uTime;
uniform float uLife;
uniform float uSeed;
uniform vec2 uSize;
varying vec2 vUv;
void main() {
  vUv = vec2(position.x * 2.0, position.y);
  vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 toCam = cameraPosition - base;
  toCam.y = 0.0;
  toCam = normalize(toCam + vec3(1e-5, 0.0, 0.0));
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  float life = uLife;
  float h = position.y;
  float sway = (sin(uTime * 2.1 + uSeed * 9.0) * 0.6 + sin(uTime * 4.7 + uSeed * 3.0) * 0.3) * 0.009 * h * h;
  float flick = 1.0 + 0.07 * sin(uTime * 17.0 + uSeed * 31.0) * sin(uTime * 5.3 + uSeed);
  vec2 size = uSize * vec2(mix(0.45, 1.0, life), mix(0.2, 1.0, life) * flick);
  vec3 wp = base + right * (position.x * size.x + sway) + vec3(0.0, 1.0, 0.0) * h * size.y + toCam * 0.004;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

export const FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLife;
uniform float uSeed;
varying vec2 vUv;
void main() {
  float life = uLife;
  if (life <= 0.001) discard;
  vec2 p = vUv;               // x in [-1, 1], y in [0, 1]
  float t = uTime;
  // licking flicker: horizontal wobble that grows with height
  float wob = (sin(t * 8.3 + uSeed * 5.0 + p.y * 4.0) * 0.5 + sin(t * 15.7 + uSeed * 2.0 + p.y * 9.0) * 0.25) * p.y * p.y * 0.22;
  p.x -= wob;
  // teardrop distance (normalised): round base, pointed tip
  float rB = 0.27;
  float tip = 0.97;
  float hw;
  if (p.y < rB) hw = sqrt(max(0.0, rB * rB - (p.y - rB) * (p.y - rB))) / rB;
  else hw = pow(max(0.0, 1.0 - (p.y - rB) / (tip - rB)), 0.75);
  float d = abs(p.x) - hw * 0.95;
  float body = 1.0 - smoothstep(-0.32, 0.06, d);
  float core = (1.0 - smoothstep(-0.9, -0.38, d)) * smoothstep(0.08, 0.24, p.y) * (1.0 - smoothstep(0.45, 0.78, p.y));
  float base = (1.0 - smoothstep(0.0, 0.24, p.y));
  float darkCone = (1.0 - smoothstep(0.0, 0.35, abs(p.x))) * smoothstep(0.02, 0.1, p.y) * (1.0 - smoothstep(0.12, 0.3, p.y));
  vec3 orange = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.3, 0.06), smoothstep(0.35, 0.95, p.y));
  vec3 col = orange * body * 3.2;
  col = mix(col, vec3(1.0, 0.93, 0.78) * 7.5, core);
  col = mix(col, vec3(0.25, 0.42, 1.0) * 1.6 * body, base * (1.0 - core) * 0.85);
  col *= 1.0 - darkCone * 0.45;
  // soft fade of the tip
  col *= 1.0 - smoothstep(0.78, 1.0, p.y);
  col *= mix(0.15, 1.0, life) * life;
  gl_FragColor = vec4(col, 1.0);
}
`;

export const HALO_VERT = /* glsl */ `
uniform float uScale;
varying vec2 vUv;
void main() {
  vUv = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uScale;
  gl_Position = projectionMatrix * mv;
}
`;

export const HALO_FRAG = /* glsl */ `
uniform float uLife;
uniform float uFlicker;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float g = exp(-r * r * 9.0) * 0.55 + exp(-r * r * 60.0) * 0.6;
  vec3 col = vec3(1.0, 0.56, 0.22) * g * 0.5 * uLife * uFlicker;
  gl_FragColor = vec4(col, 1.0);
}
`;

export const SMOKE_VERT = /* glsl */ `
uniform float uAge;
uniform float uSeed;
uniform float uFade;
varying float vAlpha;
varying vec2 vUv;
varying float vH;
vec3 smokePath(float h, float age) {
  float ph = h * 10.0 - age * 3.2 + uSeed;
  float amp = 0.003 + 0.06 * h * h;
  float drift = 0.045 * h * sin(uSeed * 2.0 + age * 0.4);
  return vec3(sin(ph) * amp + drift + sin(h * 3.3 + uSeed * 1.7 - age * 0.8) * 0.035 * h,
              h,
              cos(ph * 0.87 + 1.3 + uSeed) * amp * 0.85 + 0.03 * h * cos(uSeed * 3.1));
}
void main() {
  float age = max(uAge, 0.0);
  float rise = 0.38;
  float emit = 1.5;
  float topH = min(age * rise, 1.4);
  float botH = max(0.0, (age - emit) * rise * 1.05);
  float s = position.y;
  float h = mix(botH, topH, s);
  vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 c = smokePath(h, age);
  vec3 c2 = smokePath(h + 0.01, age);
  vec3 tangent = normalize(c2 - c);
  vec3 wp = base + c;
  vec3 view = normalize(cameraPosition - wp);
  vec3 side = normalize(cross(tangent, view) + vec3(1e-5));
  float width = 0.005 + 0.045 * h;
  wp += side * position.x * width * 2.0;
  float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.82, s);
  vAlpha = ends * (1.0 - smoothstep(0.5, 1.4, h)) * (1.0 - smoothstep(2.5, 4.2, age)) * uFade * step(0.0, uAge);
  vUv = vec2(position.x * 2.0, h);
  vH = h;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

export const SMOKE_FRAG = /* glsl */ `
uniform float uAge;
uniform float uSeed;
varying float vAlpha;
varying vec2 vUv;
varying float vH;
void main() {
  float edge = 1.0 - smoothstep(0.2, 1.0, abs(vUv.x));
  float breakup = 0.55 + 0.45 * sin(vH * 37.0 - uAge * 4.0 + uSeed * 7.0) * sin(vH * 13.0 + uSeed);
  float a = vAlpha * edge * breakup * 0.42;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(0.62, 0.61, 0.66) * a, a);
}
`;
