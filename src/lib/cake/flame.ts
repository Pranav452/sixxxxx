import * as THREE from 'three';

/**
 * Candle flames (camera-facing teardrops with a blue base, bright core and licking flicker), a soft warm halo,
 * and the smoke ribbon that curls up when a flame is blown out. All unlit, additive.
 * In `preview` mode the shaders write alpha too, so the transparent PNG keeps the flames.
 */

const FLAME_VERT = /* glsl */ `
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
  float h = position.y;
  float sway = (sin(uTime * 2.1 + uSeed * 9.0) * 0.6 + sin(uTime * 4.7 + uSeed * 3.0) * 0.3) * 0.012 * h * h;
  float flick = 1.0 + 0.07 * sin(uTime * 17.0 + uSeed * 31.0) * sin(uTime * 5.3 + uSeed);
  vec2 size = uSize * vec2(mix(0.45, 1.0, uLife), mix(0.15, 1.0, uLife) * flick);
  vec3 wp = base + right * (position.x * size.x + sway) + vec3(0.0, 1.0, 0.0) * h * size.y + toCam * 0.004;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uLife;
uniform float uSeed;
uniform float uPreview;
varying vec2 vUv;
void main() {
  float life = uLife;
  if (life <= 0.001) discard;
  vec2 p = vUv;
  float t = uTime;
  float wob = (sin(t * 8.3 + uSeed * 5.0 + p.y * 4.0) * 0.5 + sin(t * 15.7 + uSeed * 2.0 + p.y * 9.0) * 0.25) * p.y * p.y * 0.2;
  p.x -= wob;
  float rB = 0.26;
  float tip = 0.97;
  float hw;
  if (p.y < rB) hw = sqrt(max(0.0, rB * rB - (p.y - rB) * (p.y - rB))) / rB;
  else hw = pow(max(0.0, 1.0 - (p.y - rB) / (tip - rB)), 0.72);
  float d = abs(p.x) - hw * 0.95;
  float body = 1.0 - smoothstep(-0.3, 0.06, d);
  float core = (1.0 - smoothstep(-0.9, -0.36, d)) * smoothstep(0.06, 0.22, p.y) * (1.0 - smoothstep(0.45, 0.8, p.y));
  float base = 1.0 - smoothstep(0.0, 0.22, p.y);
  float darkCone = (1.0 - smoothstep(0.0, 0.32, abs(p.x))) * smoothstep(0.02, 0.08, p.y) * (1.0 - smoothstep(0.1, 0.26, p.y));
  vec3 orange = mix(vec3(1.0, 0.6, 0.2), vec3(1.0, 0.32, 0.07), smoothstep(0.35, 0.95, p.y));
  vec3 col = orange * body * 2.6;
  col = mix(col, vec3(1.0, 0.92, 0.74) * 5.0, core);
  col = mix(col, vec3(0.25, 0.42, 1.0) * 1.3 * body, base * (1.0 - core) * 0.8);
  col *= 1.0 - darkCone * 0.4;
  col *= 1.0 - smoothstep(0.78, 1.0, p.y);
  col *= mix(0.15, 1.0, life) * life;
  // soft shoulder so it reads as light, then a gentle film curve so the core never clips to flat white
  col = col / (1.0 + col * 0.35);
  float a = uPreview > 0.5 ? clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) : 0.0;
  gl_FragColor = vec4(col, a);
}
`;

const HALO_VERT = /* glsl */ `
uniform float uScale;
varying vec2 vUv;
void main() {
  vUv = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uScale;
  gl_Position = projectionMatrix * mv;
}
`;

const HALO_FRAG = /* glsl */ `
uniform float uLife;
uniform float uFlicker;
uniform float uPreview;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float g = exp(-r * r * 7.0) * 0.4 + exp(-r * r * 55.0) * 0.5;
  float edge = 1.0 - smoothstep(0.75, 1.0, r);
  vec3 col = vec3(1.0, 0.55, 0.2) * g * 0.42 * uLife * uFlicker * edge;
  float a = 0.0;
  if (uPreview > 0.5) { col *= 0.45; a = clamp(g * 0.3 * uLife * edge, 0.0, 1.0); }
  gl_FragColor = vec4(col, a);
}
`;

const SMOKE_VERT = /* glsl */ `
uniform float uAge;
uniform float uSeed;
varying float vAlpha;
varying vec2 vUv;
varying float vH;
vec3 smokePath(float h, float age) {
  float ph = h * 9.0 - age * 3.0 + uSeed;
  float amp = 0.004 + 0.07 * h * h;
  float drift = 0.05 * h * sin(uSeed * 2.0 + age * 0.4);
  return vec3(sin(ph) * amp + drift + sin(h * 3.3 + uSeed * 1.7 - age * 0.8) * 0.04 * h,
              h,
              cos(ph * 0.87 + 1.3 + uSeed) * amp * 0.85 + 0.03 * h * cos(uSeed * 3.1));
}
void main() {
  float age = max(uAge, 0.0);
  float rise = 0.42;
  float emit = 1.6;
  float topH = min(age * rise, 1.5);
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
  float width = 0.006 + 0.05 * h;
  wp += side * position.x * width * 2.0;
  float ends = smoothstep(0.0, 0.1, s) * smoothstep(1.0, 0.8, s);
  vAlpha = ends * (1.0 - smoothstep(0.55, 1.5, h)) * (1.0 - smoothstep(2.6, 4.4, age)) * step(0.0, uAge);
  vUv = vec2(position.x * 2.0, h);
  vH = h;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const SMOKE_FRAG = /* glsl */ `
uniform float uAge;
uniform float uSeed;
varying float vAlpha;
varying vec2 vUv;
varying float vH;
void main() {
  float edge = 1.0 - smoothstep(0.15, 1.0, abs(vUv.x));
  float breakup = 0.55 + 0.45 * sin(vH * 37.0 - uAge * 4.0 + uSeed * 7.0) * sin(vH * 13.0 + uSeed);
  float a = vAlpha * edge * breakup * 0.34;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(0.78, 0.77, 0.8) * a, a);
}
`;

export interface Flame {
  group: THREE.Group;
  flame: THREE.Mesh;
  halo: THREE.Mesh;
  smoke: THREE.Mesh;
  life: number;
  target: number;
  delay: number;
  smokeAge: number;
  seed: number;
}

const flameGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 1, 8);
  g.translate(0, 0.5, 0);
  return g;
})();
const haloGeo = new THREE.PlaneGeometry(1, 1);
const smokeGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 1, 64);
  g.translate(0, 0.5, 0);
  return g;
})();

export function makeFlame(seed: number, time: { value: number }, preview: boolean): Flame {
  const pv = { value: preview ? 1 : 0 };
  const blending = preview ? THREE.CustomBlending : THREE.AdditiveBlending;
  // additive in the live view: premultiplied → blendFunc(ONE, ONE), so light adds and the canvas alpha is untouched
  const common = { transparent: true, depthWrite: false, blending, premultipliedAlpha: !preview };
  const fm = new THREE.ShaderMaterial({
    ...common,
    uniforms: { uTime: time, uLife: { value: 1 }, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(0.062, 0.175) }, uPreview: pv },
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
  });
  const hm = new THREE.ShaderMaterial({
    ...common,
    uniforms: { uScale: { value: 0.42 }, uLife: { value: 1 }, uFlicker: { value: 1 }, uPreview: pv },
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
  });
  if (preview) {
    for (const m of [fm, hm]) {
      m.blendSrc = THREE.OneFactor;
      m.blendDst = THREE.OneMinusSrcAlphaFactor;
      m.blendSrcAlpha = THREE.OneFactor;
      m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    }
  }
  const sm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uAge: { value: -1 }, uSeed: { value: seed * 3.1 } },
    vertexShader: SMOKE_VERT,
    fragmentShader: SMOKE_FRAG,
    side: THREE.DoubleSide,
  });
  const group = new THREE.Group();
  const flame = new THREE.Mesh(flameGeo, fm);
  flame.position.y = -0.012;
  flame.renderOrder = 12;
  flame.frustumCulled = false;
  const halo = new THREE.Mesh(haloGeo, hm);
  halo.position.y = 0.06;
  // in daylight on the page a candle has no visible halo; only the live (night) view gets one
  if (preview) halo.layers.set(31);
  halo.renderOrder = 11;
  halo.frustumCulled = false;
  const smoke = new THREE.Mesh(smokeGeo, sm);
  smoke.renderOrder = 13;
  smoke.frustumCulled = false;
  smoke.visible = false;
  group.add(flame, halo, smoke);
  return { group, flame, halo, smoke, life: 1, target: 1, delay: 0, smokeAge: -1, seed };
}

/** advance one flame; returns true while anything is still animating */
export function updateFlame(f: Flame, dt: number, t: number): boolean {
  let busy = false;
  if (f.delay > 0) {
    f.delay -= dt;
    busy = true;
  } else if (f.life !== f.target) {
    const k = f.target > f.life ? dt * 2.2 : dt * 3.4;
    f.life = f.target > f.life ? Math.min(f.target, f.life + k) : Math.max(f.target, f.life - k);
    if (f.target === 0 && f.life === 0 && f.smokeAge < 0) f.smokeAge = 0;
    busy = true;
  }
  const fu = (f.flame.material as THREE.ShaderMaterial).uniforms;
  fu.uLife.value = f.life;
  const hu = (f.halo.material as THREE.ShaderMaterial).uniforms;
  hu.uLife.value = f.life;
  hu.uFlicker.value = 0.9 + 0.1 * Math.sin(t * 13 + f.seed * 7) * Math.sin(t * 3.1 + f.seed);
  f.flame.visible = f.life > 0.001;
  f.halo.visible = f.life > 0.001;
  if (f.smokeAge >= 0) {
    f.smokeAge += dt;
    f.smoke.visible = f.smokeAge < 4.6;
    (f.smoke.material as THREE.ShaderMaterial).uniforms.uAge.value = f.smokeAge;
    if (f.smokeAge < 4.6) busy = true;
  }
  return busy || f.life > 0;
}

export function disposeFlame(f: Flame) {
  (f.flame.material as THREE.Material).dispose();
  (f.halo.material as THREE.Material).dispose();
  (f.smoke.material as THREE.Material).dispose();
}
