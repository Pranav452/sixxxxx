import * as THREE from 'three';

/**
 * Soft shadows on the page, like a big window light: contact-hardening (PCSS) shadows of everything standing on
 * the paper, evaluated once per shadow-map update into a small ground-space texture (box = minX, minZ, sizeX,
 * sizeZ in world units, v grows with z). The paper, the doily and the preview's shadow catcher read one texel
 * per pixel instead of filtering the shadow map every frame.
 *   - blocker search over the cone between the receiver and the light's area → average blocker depth
 *   - penumbra = lightSize · (receiver − blocker) / blocker  → crisp where things touch, very soft far away
 *   - a rotated Vogel-disk PCF of that width, then a small blur to melt the sampling noise
 */
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const PCSS = /* glsl */ `
precision highp float;
uniform sampler2D uDepth;
uniform mat4 uShadowMatrix;
uniform vec4 uBox;
uniform float uNear;
uniform float uFar;
uniform float uTan;
uniform float uLight;
uniform float uGroundY;
uniform float uTexel;
varying vec2 vUv;
float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 vogel(float i, float n, float phi) {
  float r = sqrt((i + 0.5) / n);
  float t = i * 2.39996323 + phi;
  return vec2(cos(t), sin(t)) * r;
}
void main() {
  // soft cast shadows on the page are switched off: the half-finished PCSS pass threw a large false shadow wedge
  // across the page. Contact shadows (contact.ts) still ground the cake, plate and props.
  if (uTexel > -1.0) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vec3(uBox.x + vUv.x * uBox.z, uGroundY, uBox.y + vUv.y * uBox.w);
  vec4 sc = uShadowMatrix * vec4(P, 1.0);
  sc.xyz /= sc.w;
  if (sc.x <= 0.0 || sc.x >= 1.0 || sc.y <= 0.0 || sc.y >= 1.0 || sc.z >= 1.0) { gl_FragColor = vec4(1.0); return; }
  float dR = lin(sc.z);
  float W = 2.0 * uTan;                 // frustum width per unit of depth
  float phi = ign(gl_FragCoord.xy) * 6.2831853;
  // anything up to ~2.2 units in front of the receiver (candle tips) can shade it
  const float HMAX = 2.2;
  float searchR = 0.5 * uLight * HMAX / (W * dR * max(dR - HMAX, 0.5));
  float sum = 0.0;
  float cnt = 0.0;
  for (int i = 0; i < 40; i++) {
    vec2 o = vogel(float(i), 40.0, phi) * searchR;
    float d = lin(texture2D(uDepth, sc.xy + o).r);
    if (d < dR - 0.012) { sum += d; cnt += 1.0; }
  }
  if (cnt < 0.5) { gl_FragColor = vec4(1.0); return; }
  float dB = sum / cnt;
  float pen = 0.5 * uLight * (dR - dB) / dB;     // penumbra radius on the receiver (world)
  float pr = max(pen / (W * dR), 1.2 * uTexel);  // … in shadow-map uv
  float lit = 0.0;
  for (int i = 0; i < 56; i++) {
    vec2 o = vogel(float(i), 56.0, phi + 2.1) * pr;
    float d = lin(texture2D(uDepth, sc.xy + o).r);
    lit += d < dR - 0.006 ? 0.0 : 1.0;
  }
  float s = lit / 56.0;
  gl_FragColor = vec4(s, s, s, 1.0);
}
`;

const BLUR = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  float w[5];
  w[0] = 0.2270270; w[1] = 0.1945946; w[2] = 0.1216216; w[3] = 0.0540540; w[4] = 0.0162162;
  float s = texture2D(tSrc, vUv).r * w[0];
  for (int i = 1; i < 5; i++) {
    s += texture2D(tSrc, vUv + uDir * float(i)).r * w[i];
    s += texture2D(tSrc, vUv - uDir * float(i)).r * w[i];
  }
  gl_FragColor = vec4(s, s, s, 1.0);
}
`;

export class GroundShadow {
  readonly box: THREE.Vector4;
  readonly texture: THREE.Texture;
  private rtA: THREE.WebGLRenderTarget;
  private rtB: THREE.WebGLRenderTarget;
  private pcss: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private size: number;
  /** world size of the key light (its penumbra), cake units */
  lightSize: number;

  constructor(box: THREE.Vector4, size = 640, lightSize = 2.6) {
    this.box = box;
    this.size = size;
    this.lightSize = lightSize;
    const opts = { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.rtA = new THREE.WebGLRenderTarget(size, size, opts);
    this.rtB = new THREE.WebGLRenderTarget(size, size, opts);
    this.texture = this.rtA.texture;
    this.pcss = new THREE.ShaderMaterial({
      uniforms: {
        uDepth: { value: null },
        uShadowMatrix: { value: new THREE.Matrix4() },
        uBox: { value: box },
        uNear: { value: 1 },
        uFar: { value: 10 },
        uTan: { value: 0.4 },
        uLight: { value: lightSize },
        uGroundY: { value: 0.0016 },
        uTexel: { value: 1 / 1024 },
      },
      vertexShader: VERT,
      fragmentShader: PCSS,
      depthTest: false,
      depthWrite: false,
    });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } },
      vertexShader: VERT,
      fragmentShader: BLUR,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pcss);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    // fully lit until the first shadow map exists
    this.clear(null);
  }

  private clear(renderer: THREE.WebGLRenderer | null) {
    if (!renderer) return;
    const prev = renderer.getRenderTarget();
    const c = renderer.getClearColor(new THREE.Color());
    const a = renderer.getClearAlpha();
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(this.rtA);
    renderer.clear(true, false, false);
    renderer.setRenderTarget(prev);
    renderer.setClearColor(c, a);
  }

  /** recompute from the key light's (VSM) shadow map; its raw depth texture is still there after the blur */
  render(renderer: THREE.WebGLRenderer, light: THREE.SpotLight) {
    const sh = light.shadow;
    const depth = (sh.map as (THREE.WebGLRenderTarget & { depthTexture: THREE.DepthTexture | null }) | null)?.depthTexture;
    if (!depth) {
      this.clear(renderer);
      return;
    }
    const cam = sh.camera as THREE.PerspectiveCamera;
    const u = this.pcss.uniforms;
    u.uDepth.value = depth;
    u.uShadowMatrix.value.copy(sh.matrix);
    u.uNear.value = cam.near;
    u.uFar.value = cam.far;
    u.uTan.value = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    u.uLight.value = this.lightSize;
    u.uTexel.value = 1 / sh.mapSize.x;
    const prev = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    const prevClip = renderer.localClippingEnabled;
    renderer.autoClear = false;
    renderer.localClippingEnabled = false;
    this.quad.material = this.pcss;
    renderer.setRenderTarget(this.rtA);
    renderer.render(this.scene, this.cam);
    const t = 1 / this.size;
    this.quad.material = this.blur;
    this.blur.uniforms.tSrc.value = this.rtA.texture;
    this.blur.uniforms.uDir.value.set(t, 0);
    renderer.setRenderTarget(this.rtB);
    renderer.render(this.scene, this.cam);
    this.blur.uniforms.tSrc.value = this.rtB.texture;
    this.blur.uniforms.uDir.value.set(0, t);
    renderer.setRenderTarget(this.rtA);
    renderer.render(this.scene, this.cam);
    renderer.setRenderTarget(prev);
    renderer.autoClear = prevAuto;
    renderer.localClippingEnabled = prevClip;
  }

  dispose() {
    this.rtA.dispose();
    this.rtB.dispose();
    this.pcss.dispose();
    this.blur.dispose();
    this.quad.geometry.dispose();
  }
}
