import * as THREE from 'three';

import { plateGeometry, slabGeometry } from './geo/objects';
import { makeMaterial, type SharedUniforms } from './materials';

/**
 * The photographic set around the cake: a procedural studio environment (one big soft box upper-left, dark
 * warm-navy room, cream bounce from below), the key/fill lights, the cream page the cake stands on, the
 * doily, a white porcelain plate, and flat scrapbook props. Also the transparent shadow-catcher used when the
 * cake is rendered alone for the page preview PNG.
 */

export const KEY_DIR = new THREE.Vector3(-1.0, 1.32, 0.62).normalize();
export const DOILY_R = 1.45;
export const PLATE = { x: 2.3, z: 0.9, r: 0.82 };

export function buildEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(24, 14, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#2c3046').multiplyScalar(0.55), side: THREE.BackSide }),
  );
  room.position.y = 5;
  scene.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#c9bba4').multiplyScalar(0.85) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.9;
  scene.add(floor);
  const panel = (w: number, h: number, color: string, k: number, pos: THREE.Vector3) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  // the big soft key (matches KEY_DIR), a gentle warm fill card camera-right, a faint top bounce
  panel(7, 5, '#fff4e6', 9, KEY_DIR.clone().multiplyScalar(9));
  panel(5, 4, '#ffe9d2', 1.2, new THREE.Vector3(7, 2.2, 4));
  panel(10, 10, '#f3ece2', 0.55, new THREE.Vector3(0, 9, 0));
  // a broad, soft back light at the camera's mirror angle: the satin sheen across the top of the cake
  panel(12, 4, '#fff6ea', 2.2, new THREE.Vector3(0, 5.4, -8.2));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.035);
  pmrem.dispose();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return rt.texture;
}

/** brighter studio for polished steel / porcelain: a warm sky, a cream table bounce below, a strip light */
export function buildChromeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(20, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        vec3 d = normalize(vP);
        vec3 sky = mix(vec3(0.55, 0.53, 0.55), vec3(1.25, 1.18, 1.08), smoothstep(-0.05, 0.7, d.y));
        vec3 ground = mix(vec3(0.62, 0.56, 0.48), vec3(0.35, 0.33, 0.38), smoothstep(-0.05, -0.8, d.y));
        vec3 c = d.y > 0.0 ? sky : ground;
        float strip = smoothstep(0.12, 0.0, abs(d.y - 0.32)) * smoothstep(-0.2, 0.6, -d.x);
        c += vec3(3.0, 2.85, 2.6) * strip;
        float box = smoothstep(0.35, 0.15, length(d - normalize(vec3(-1.0, 1.32, 0.62))));
        c += vec3(5.0, 4.7, 4.3) * box;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(geo, mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  geo.dispose();
  mat.dispose();
  return rt.texture;
}

export function buildLights(scene: THREE.Scene, preview: boolean) {
  // a big soft key from upper-left: a wide spot so the light pools on the cake and falls off across the page
  // physical falloff (decay 2): like a real window a metre away, the near side of the cake is a touch brighter
  const KEY_DIST = 9.5;
  const key = new THREE.SpotLight(new THREE.Color('#fff2e4'), 3.9 * KEY_DIST * KEY_DIST, 0, 0.85, 1.0, 2); // wide cone: lights the whole open book evenly
  key.position.copy(KEY_DIR).multiplyScalar(KEY_DIST);
  key.target.position.set(0.25, 0.3, 0.35);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.camera.near = 4;
  key.shadow.camera.far = 16;
  key.shadow.focus = preview ? 0.55 : 0.8;
  key.shadow.radius = 8;
  key.shadow.blurSamples = 10;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.01;
  scene.add(key, key.target);

  const hemi = new THREE.HemisphereLight(new THREE.Color('#eef0f6'), new THREE.Color('#8d7f70'), 0.13);
  scene.add(hemi);

  // a bounce card beside the camera: keeps cut faces and the cake front readable (no shadows)
  const bounce = new THREE.DirectionalLight(new THREE.Color('#fff4e8'), 0.42);
  bounce.position.set(1.5, 2.2, 6);
  scene.add(bounce);

  const candle = new THREE.PointLight(new THREE.Color('#ffb070'), 0, 2.6, 2);
  scene.add(candle);
  return { key, hemi, candle, bounce };
}

/** open-book layout: the cake stands on the RIGHT page; the spine (gutter) runs along z at x = SPINE_X */
export const BOOK = { pageW: 5.7, pageD: 7.2, spineX: -2.5, block: 0.2, corner: 0.22 };

/**
 * One page of the open book as a displaced grid: flat where things stand, curving down into the gutter,
 * rounded outer corners (like the scrapbook's pages). `side` = +1 right page, −1 left page.
 */
function pageTopGeometry(side: 1 | -1) {
  const { pageW: w, pageD: d, corner: rc } = BOOK;
  const nx = 56;
  const nz = 28;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      let x = w * Math.pow(i / nx, 1.7);
      let z = -d / 2 + d * (j / nz);
      // round the two outer corners
      const cx = w - rc;
      const cz = Math.sign(z) * (d / 2 - rc);
      if (x > cx && Math.abs(z) > d / 2 - rc) {
        const dx = x - cx;
        const dz = z - cz;
        const L = Math.hypot(dx, dz);
        if (L > rc) {
          x = cx + (dx / L) * rc;
          z = cz + (dz / L) * rc;
        }
      }
      const y = -0.1 * Math.exp(-x / 0.24) - 0.025 * Math.exp(-x / 0.05);
      pos.push(side * x, y, z);
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const e = c + 1;
      if (side > 0) idx.push(a, c, b, b, c, e);
      else idx.push(a, b, c, b, e, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the walls (stacked page edges) along back → outer → front
  const ring: number[] = [];
  for (let i = 0; i <= nx; i++) ring.push(i);
  for (let j = 1; j <= nz; j++) ring.push(j * (nx + 1) + nx);
  for (let i = nx - 1; i >= 0; i--) ring.push(nz * (nx + 1) + i);
  const wp: number[] = [];
  const wi: number[] = [];
  const T = BOOK.block;
  ring.forEach((k, n) => {
    const x = pos[k * 3];
    const y = pos[k * 3 + 1];
    const z = pos[k * 3 + 2];
    wp.push(x, y, z, x, Math.min(y, 0) - T, z);
    if (n > 0) {
      const a = (n - 1) * 2;
      if (side > 0) wi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      else wi.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  });
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  walls.setIndex(wi);
  walls.computeVertexNormals();
  return { top: g, walls };
}

/** the open scrapbook the cake stands on (page tops at y = 0), its red linen cover, and a soft shadow */
export function buildBook(shared: SharedUniforms) {
  const group = new THREE.Group();
  const paperMat = makeMaterial('paper', shared, { color: '#ece5d9', roughness: 0.9, envMapIntensity: 0.55 });
  const edgeMat = makeMaterial('edge', shared, { color: '#e4dccd', roughness: 0.85, envMapIntensity: 0.5 });
  for (const side of [1, -1] as const) {
    const { top, walls } = pageTopGeometry(side);
    const t = new THREE.Mesh(top, paperMat);
    t.receiveShadow = true;
    // the page is the receiver of the soft ground shadow (ground.ts): in the depth map it would shade itself
    t.castShadow = false;
    const w = new THREE.Mesh(walls, edgeMat);
    w.receiveShadow = true;
    group.add(t, w);
  }
  // hard cover: deep red linen, a little larger than the pages
  const m = 0.1;
  const cw = BOOK.pageW * 2 + m * 2;
  const cd = BOOK.pageD + m * 2;
  const cover = new THREE.Mesh(slabGeometry(cw, cd, 0.045, 0.12, 0.006), makeMaterial('linen', shared, { color: '#5b1319', roughness: 0.82, envMapIntensity: 0.4 }));
  cover.position.y = -BOOK.block - 0.004;
  cover.receiveShadow = true;
  group.add(cover);
  group.position.x = BOOK.spineX;
  group.updateMatrixWorld(true);

  // soft drop shadow under the book on the navy
  const sh = document.createElement('canvas');
  sh.width = 256;
  sh.height = 256;
  const c = sh.getContext('2d')!;
  c.filter = 'blur(16px)';
  c.fillStyle = 'rgba(0,0,0,1)';
  c.fillRect(44, 44, 168, 168);
  const tex = new THREE.CanvasTexture(sh);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(cw * 1.3, cd * 1.3),
    new THREE.MeshBasicMaterial({ color: 0x0a0d1b, alphaMap: tex, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(BOOK.spineX + 0.3, -BOOK.block - 0.08, 0.35);
  shadow.renderOrder = -2;
  return { book: group, shadow };
}

export function buildDoily(shared: SharedUniforms) {
  const g = new THREE.CircleGeometry(DOILY_R, 160);
  g.rotateX(-Math.PI / 2);
  const mat = makeMaterial('doily', shared, { color: '#ffffff', roughness: 0.78, envMapIntensity: 0.7, defines: { DOILY_R: DOILY_R.toFixed(3) } });
  const m = new THREE.Mesh(g, mat);
  m.position.y = 0.0016;
  m.receiveShadow = true;
  m.castShadow = false;
  return m;
}

export function buildPlate(shared: SharedUniforms, chrome: THREE.Texture | null) {
  const group = new THREE.Group();
  const geo = plateGeometry(PLATE.r);
  const mat = makeMaterial('plate', shared, { color: '#f6f3ed', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.55, envMap: chrome });
  const plate = new THREE.Mesh(geo, mat);
  plate.castShadow = true;
  plate.receiveShadow = true;
  const rimR = PLATE.r * 0.975;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(rimR, 0.0045, 6, 160),
    makeMaterial('metal', shared, { color: '#d6b46a', metalness: 1, roughness: 0.28, physical: true, envMap: chrome }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.093 * PLATE.r * 0.9 + 0.001;
  group.add(plate, rim);
  group.position.set(PLATE.x, 0, PLATE.z);
  /** height of the well surface (where a served slice sits) */
  const top = 0.034 * PLATE.r * 0.9;
  return { group, top };
}

export function buildProps(shared: SharedUniforms, tex: { polaroid: THREE.Texture | null; matchbook: THREE.Texture; seal: THREE.Texture }) {
  const group = new THREE.Group();
  // polaroid of the two of them, back-left
  if (tex.polaroid) {
    const pol = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.007, 1.07),
      makeMaterial('prop', shared, { color: '#ffffff', roughness: 0.55, map: tex.polaroid, envMapIntensity: 0.8 }),
    );
    pol.name = 'polaroid';
    pol.position.set(-3.15, 0.0035, -0.35);
    pol.rotation.y = 0.16;
    pol.castShadow = true;
    pol.receiveShadow = true;
    group.add(pol);
  }
  // matchbook, front-left
  const mb = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.028, 0.62),
    makeMaterial('prop', shared, { color: '#ffffff', roughness: 0.62, map: tex.matchbook, envMapIntensity: 0.7 }),
  );
  mb.name = 'matchbook';
  mb.position.set(-1.9, 0.014, 1.4);
  mb.rotation.y = -0.38;
  mb.castShadow = true;
  mb.receiveShadow = true;
  group.add(mb);
  // deep red wax seal, front-right of the cake
  const sg = new THREE.CylinderGeometry(0.17, 0.182, 0.032, 64, 1);
  const p = sg.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const k = 1 + 0.045 * Math.sin(a * 5 + 1.3) + 0.03 * Math.sin(a * 11 + 0.4) + 0.02 * Math.sin(a * 23);
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
  }
  sg.computeVertexNormals();
  const seal = new THREE.Mesh(sg, makeMaterial('wax', shared, { color: '#4f0a0f', roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25, map: tex.seal }));
  seal.name = 'seal';
  seal.position.set(1.32, 0.016, 1.5);
  seal.rotation.y = 0.5;
  seal.castShadow = true;
  seal.receiveShadow = true;
  group.add(seal);
  return group;
}

/** preview mode: an invisible floor that only keeps the shadows (alpha) for the transparent PNG */
export function buildCatcher(shared: SharedUniforms) {
  const mat = new THREE.ShadowMaterial({ color: 0x1b1410, opacity: 0.3, transparent: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uContact = shared.uContact;
    shader.uniforms.uContactBox = shared.uContactBox;
    shader.uniforms.uDoily = shared.uDoily;
    shader.uniforms.uGround = shared.uGround;
    shader.uniforms.uGroundBox = shared.uGroundBox;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform sampler2D uContact;\nuniform vec4 uContactBox;\nuniform sampler2D uDoily;\nuniform sampler2D uGround;\nuniform vec4 uGroundBox;')
      .replace(
        'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',
        `vec2 cuv = (vW.xz - uContactBox.xy) / uContactBox.zw; cuv.y = 1.0 - cuv.y;
         vec2 cinr = step(vec2(0.0), cuv) * step(cuv, vec2(1.0));
         vec4 cs = texture2D(uContact, clamp(cuv, 0.0, 1.0)) * cinr.x * cinr.y;
         vec2 guv = (vW.xz - uGroundBox.xy) / uGroundBox.zw;
         vec2 ginr = step(vec2(0.0), guv) * step(guv, vec2(1.0));
         float gs = mix(1.0, texture2D(uGround, clamp(guv, 0.0, 1.0)).r, ginr.x * ginr.y);
         float aS = opacity * (1.0 - gs);
         vec2 duv = (vW.xz - vec2(0.03, 0.02)) / (2.0 * ${DOILY_R.toFixed(3)}) + 0.5;
         vec2 dinr = step(vec2(0.0), duv) * step(duv, vec2(1.0));
         float lace = texture2D(uDoily, clamp(duv, 0.0, 1.0)).b * dinr.x * dinr.y;
         float aC = clamp(0.62 * cs.r + 0.3 * cs.g + 0.42 * lace, 0.0, 1.0);
         gl_FragColor = vec4(color, 1.0 - (1.0 - aS) * (1.0 - aC));`,
      );
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.0005;
  m.receiveShadow = true;
  return m;
}
