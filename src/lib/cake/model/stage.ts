import * as THREE from 'three';

import { mulberry32, range } from './rng';

/**
 * Studio set pieces (vanilla three, no DOM):
 *  - backdrop: seamless deep black with a soft magenta-pink glow, drawn at the far plane (screen space)
 *  - bokeh: out-of-focus fairy lights far behind the cake (world space, so they parallax when orbiting)
 */
export function makeBackdrop() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: true,
    uniforms: {
      uBase: { value: new THREE.Color('#050204') },
      uGlow: { value: new THREE.Color('#3d0a22') },
      uGlow2: { value: new THREE.Color('#2a0716') },
      uWarm: { value: new THREE.Color('#1a0a08') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vAspect;
      void main() {
        vUv = position.xy * 0.5 + 0.5;
        vAspect = projectionMatrix[1][1] / projectionMatrix[0][0];
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase; uniform vec3 uGlow; uniform vec3 uGlow2; uniform vec3 uWarm;
      varying vec2 vUv; varying float vAspect;
      void main() {
        vec2 p = vUv - vec2(0.5, 0.64);
        p.x *= vAspect;
        float g = exp(-dot(p, p) * 2.6);
        vec2 p2 = vUv - vec2(0.12, 0.92); p2.x *= vAspect;
        float g2 = exp(-dot(p2, p2) * 3.4);
        vec2 p3 = vUv - vec2(0.9, 0.8); p3.x *= vAspect;
        float g3 = exp(-dot(p3, p3) * 4.0);
        vec3 col = uBase + uGlow * g + uGlow2 * g2 + uWarm * g3;
        col *= mix(0.35, 1.0, smoothstep(0.0, 0.6, vUv.y));
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        col += (n - 0.5) * (1.5 / 255.0) * (0.3 + col * 6.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'cake-backdrop';
  return {
    mesh,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function makeBokeh(count: number, seed = 7) {
  const rng = mulberry32(seed);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  const centers = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const warm = new THREE.Color('#ffc98f');
  const pink = new THREE.Color('#ff5fa2');
  const blush = new THREE.Color('#ffb3d1');
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    // mostly behind the cake from the default view (-z), some all around for orbiting
    const a = rng() < 0.7 ? range(rng, Math.PI * 1.1, Math.PI * 1.9) : range(rng, 0, Math.PI * 2);
    const rad = range(rng, 7.5, 13);
    centers[i * 3] = Math.cos(a) * rad;
    centers[i * 3 + 1] = range(rng, 0.6, 5.6) + (rad - 7.5) * 0.3;
    centers[i * 3 + 2] = Math.sin(a) * rad;
    sizes[i] = range(rng, 0.16, 0.52) * (rad / 9);
    const k = rng();
    c.copy(k < 0.62 ? warm : k < 0.88 ? pink : blush);
    const intensity = range(rng, 0.03, 0.16) * (k < 0.62 ? 1 : 1.25);
    colors[i * 3] = c.r * intensity;
    colors[i * 3 + 1] = c.g * intensity;
    colors[i * 3 + 2] = c.b * intensity;
    phases[i] = rng();
  }
  geo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 1));
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter; attribute float aSize; attribute vec3 aColor; attribute float aPhase;
      uniform float uTime;
      varying vec2 vUv; varying vec3 vColor; varying float vSeed;
      void main() {
        vUv = position.xy * 2.0;
        vec3 c = aCenter + vec3(sin(uTime * 0.13 + aPhase * 40.0), cos(uTime * 0.11 + aPhase * 17.0), 0.0) * 0.06;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        mv.xy += position.xy * aSize;
        gl_Position = projectionMatrix * mv;
        vColor = aColor * (0.72 + 0.28 * sin(uTime * (0.4 + aPhase * 0.5) + aPhase * 6.283));
        vSeed = aPhase;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vColor; varying float vSeed;
      void main() {
        // slightly polygonal aperture (9 blades) for a real-lens look
        float a = atan(vUv.y, vUv.x);
        float blades = 9.0;
        float poly = cos(3.14159 / blades) / cos(mod(a + vSeed * 6.0, 6.28318 / blades) - 3.14159 / blades);
        float r = length(vUv) / mix(1.0, poly, 0.35);
        float disc = 1.0 - smoothstep(0.72, 1.0, r);
        float rim = smoothstep(0.5, 0.92, r) * disc;
        vec3 col = vColor * disc * (0.82 + rim * 0.3);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -900;
  mesh.name = 'cake-bokeh';
  return {
    mesh,
    update(t: number) {
      mat.uniforms.uTime.value = t;
    },
    dispose() {
      base.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}
