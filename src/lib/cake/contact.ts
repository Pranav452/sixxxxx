import * as THREE from 'three';

/**
 * Ground contact occlusion: footprints of everything standing on the paper are drawn top-down into a small
 * target and blurred twice (R = tight contact darkening, G = wide soft occlusion). Re-rendered only when
 * something moves (a cut parts the pieces, a slice is served), so it costs nothing at rest.
 */
const BLUR_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uDir;      // one texel step along the blur direction
uniform vec2 uSigma;    // sigma (texels) for R and G
varying vec2 vUv;
void main() {
  vec2 accR = vec2(0.0);
  vec2 accG = vec2(0.0);
  for (int i = -12; i <= 12; i++) {
    float fi = float(i);
    float w = exp(-0.5 * fi * fi / 16.0);
    accR += vec2(texture2D(tSrc, vUv + uDir * fi * uSigma.x / 4.0).r * w, w);
    accG += vec2(texture2D(tSrc, vUv + uDir * fi * uSigma.y / 4.0).g * w, w);
  }
  gl_FragColor = vec4(accR.x / accR.y, accG.x / accG.y, 0.0, 1.0);
}
`;

export class ContactShadows {
  readonly box: THREE.Vector4;
  readonly texture: THREE.Texture;
  readonly scene = new THREE.Scene();
  private rtA: THREE.WebGLRenderTarget;
  private rtB: THREE.WebGLRenderTarget;
  private cam: THREE.OrthographicCamera;
  private blur: THREE.ShaderMaterial;
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private size: number;
  dirty = true;

  /** box = (minX, minZ, sizeX, sizeZ) in world units */
  constructor(box: THREE.Vector4, size = 512) {
    this.box = box;
    this.size = size;
    const opts = { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtA = new THREE.WebGLRenderTarget(size, size, opts);
    this.rtB = new THREE.WebGLRenderTarget(size, size, opts);
    this.texture = this.rtA.texture;
    // looking straight down: x → right, z → down the texture (v grows with z)
    this.cam = new THREE.OrthographicCamera(box.x, box.x + box.z, -box.y, -(box.y + box.w), 0.1, 50);
    this.cam.position.set(0, 20, 0);
    this.cam.up.set(0, 0, -1);
    this.cam.lookAt(0, 0, 0);
    this.cam.updateMatrixWorld();
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() }, uSigma: { value: new THREE.Vector2(3, 14) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: BLUR_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur));
  }

  /** a flat footprint mesh: colour (r, g) = (tight strength, wide strength) */
  footprint(shape: THREE.Shape | THREE.BufferGeometry, r: number, g: number) {
    const geo = shape instanceof THREE.Shape ? new THREE.ShapeGeometry(shape, 24) : shape;
    if (shape instanceof THREE.Shape) geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, 0), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
    this.scene.add(m);
    this.dirty = true;
    return m;
  }

  remove(m: THREE.Mesh) {
    this.scene.remove(m);
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
    this.dirty = true;
  }

  render(renderer: THREE.WebGLRenderer) {
    if (!this.dirty) return;
    this.dirty = false;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevAuto = renderer.autoClear;
    const prevClip = renderer.localClippingEnabled;
    renderer.localClippingEnabled = false;
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(this.rtA);
    renderer.render(this.scene, this.cam);
    const texel = 1 / this.size;
    const pxPerUnit = this.size / this.box.z;
    this.blur.uniforms.uSigma.value.set(0.045 * pxPerUnit, 0.2 * pxPerUnit);
    this.blur.uniforms.tSrc.value = this.rtA.texture;
    this.blur.uniforms.uDir.value.set(texel, 0);
    renderer.setRenderTarget(this.rtB);
    renderer.render(this.quadScene, this.quadCam);
    this.blur.uniforms.tSrc.value = this.rtB.texture;
    this.blur.uniforms.uDir.value.set(0, texel);
    renderer.setRenderTarget(this.rtA);
    renderer.render(this.quadScene, this.quadCam);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);
    renderer.autoClear = prevAuto;
    renderer.localClippingEnabled = prevClip;
  }

  dispose() {
    this.rtA.dispose();
    this.rtB.dispose();
    this.blur.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }
}
