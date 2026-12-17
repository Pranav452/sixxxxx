import * as THREE from 'three';

/**
 * One tileable 512² RGBA noise texture rendered once on the GPU, sampled by every cake shader:
 *   R = fbm value noise · G = Worley F1 (cells / pores) · B = fine value noise · A = second fbm
 */
const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 17.17)); }
float vnoise(vec2 p, float per) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(mod(i, per));
  float b = hash(mod(i + vec2(1.0, 0.0), per));
  float c = hash(mod(i + vec2(0.0, 1.0), per));
  float d = hash(mod(i + vec2(1.0, 1.0), per));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p, float per, float seed) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { s += a * vnoise(p + seed, per); p *= 2.0; per *= 2.0; a *= 0.5; }
  return s / 0.984;
}
float worley(vec2 p, float per) {
  vec2 i = floor(p); vec2 f = fract(p);
  float d = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = hash2(mod(i + g, per));
    vec2 r = g + o - f;
    d = min(d, dot(r, r));
  }
  return sqrt(d);
}
void main() {
  vec2 uv = vUv;
  float r = fbm(uv * 8.0, 8.0, 0.0);
  float g = clamp(worley(uv * 32.0, 32.0) * 0.9, 0.0, 1.0);
  float b = vnoise(uv * 128.0, 128.0) * 0.6 + vnoise(uv * 256.0, 256.0) * 0.4;
  float a = fbm(uv * 4.0 + 3.7, 4.0, 11.0);
  gl_FragColor = vec4(r, g, b, a);
}
`;

export function makeNoiseTexture(renderer: THREE.WebGLRenderer, size = 512): THREE.Texture {
  const rt = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.UnsignedByteType,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  rt.texture.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const scene = new THREE.Scene();
  scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(prev);
  mat.dispose();
  quad.geometry.dispose();
  rt.texture.anisotropy = 4;
  (rt.texture as THREE.Texture & { __rt?: THREE.WebGLRenderTarget }).__rt = rt;
  return rt.texture;
}

/**
 * A tileable 3D noise volume (the crumb of the cake is a 3D material: both faces of one cut show the same
 * pores, and layer boundaries are surfaces, not stripes). Rendered once on the GPU, layer by layer, mipmapped.
 *   R = Worley F1 (16 cells / tile) · G = Worley F2 − F1 (cell walls) · B, A = two independent fbm (base 4 / tile)
 */
const FRAG3 = /* glsl */ `
precision highp float;
uniform float uZ;
varying vec2 vUv;
vec3 h3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
float h1(vec3 p, float seed) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)) + seed) * 43758.5453); }
vec2 worley(vec3 p, float per) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 9.0;
  float d2 = 9.0;
  for (int z = -1; z <= 1; z++)
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = h3(mod(i + g, per));
    vec3 r = g + 0.08 + o * 0.84 - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(vec2(d1, d2));
}
float vnoise(vec3 p, float per, float seed) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = h1(mod(i, per), seed);
  float b = h1(mod(i + vec3(1, 0, 0), per), seed);
  float c = h1(mod(i + vec3(0, 1, 0), per), seed);
  float d = h1(mod(i + vec3(1, 1, 0), per), seed);
  float e = h1(mod(i + vec3(0, 0, 1), per), seed);
  float g = h1(mod(i + vec3(1, 0, 1), per), seed);
  float h = h1(mod(i + vec3(0, 1, 1), per), seed);
  float k = h1(mod(i + vec3(1, 1, 1), per), seed);
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}
float fbm(vec3 p, float per, float seed) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p, per, seed + float(i) * 7.31);
    p *= 2.0;
    per *= 2.0;
    a *= 0.5;
  }
  return s / 0.9375;
}
void main() {
  vec3 p = vec3(vUv, uZ);
  vec2 w = worley(p * 16.0, 16.0);
  float b = fbm(p * 4.0, 4.0, 1.7);
  float a = fbm(p * 4.0, 4.0, 5.3);
  // stretch the fbm toward the full 0..1 range (value-noise sums bunch up around 0.5)
  b = clamp((b - 0.5) * 1.7 + 0.5, 0.0, 1.0);
  a = clamp((a - 0.5) * 1.7 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(clamp(w.x, 0.0, 1.0), clamp((w.y - w.x) * 1.25, 0.0, 1.0), b, a);
}
`;

export function makeNoise3D(renderer: THREE.WebGLRenderer, size = 96): THREE.Data3DTexture {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  const tex = rt.texture;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  // mipmaps once, after the last layer (not after each of them)
  tex.mipmapsAutoUpdate = false;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uZ: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG3,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const scene = new THREE.Scene();
  scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prev = renderer.getRenderTarget();
  for (let z = 0; z < size; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / size;
    if (z === size - 1) tex.mipmapsAutoUpdate = true;
    renderer.setRenderTarget(rt, z);
    renderer.render(scene, cam);
  }
  tex.mipmapsAutoUpdate = false;
  renderer.setRenderTarget(prev);
  mat.dispose();
  quad.geometry.dispose();
  (tex as THREE.Data3DTexture & { __rt?: THREE.WebGL3DRenderTarget }).__rt = rt;
  return tex;
}

/** deterministic PRNG for geometry jitter */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
