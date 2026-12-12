import * as THREE from 'three';

import { CANDLE_WAX_GLSL, FLAME_FRAG, FLAME_VERT, HALO_FRAG, HALO_VERT, SMOKE_FRAG, SMOKE_VERT } from '../shaders/candle';
import { makeCakeMaterial } from '../shaders/patch';
import type { CakeAttachment, CakeCandles, CakeQuality } from '../types';
import { buildStrips } from './geometry/strips';
import { mulberry32, range } from './rng';

const CANDLE_R = 0.031;
const CANDLE_LEN = 0.52; // total, incl. the part pushed into the cake
const INSERT = 0.045;

/** fluted, gently twisted candle body with a slightly melted top (wax pool + rounded rim) */
function buildCandleGeometry(seg: number) {
  const L = CANDLE_LEN;
  const twist = (Math.PI * 2 * 1.25) / L;
  const flutes = 6;
  const rAt = (th: number, y: number, k = 1) => CANDLE_R * (1 + 0.075 * k * Math.cos(flutes * (th + y * twist)));
  const rings: Float32Array[] = [];
  const ys: number[] = [];
  const nBody = 40;
  for (let i = 0; i <= nBody; i++) ys.push(((L - 0.008) * i) / nBody);
  const ring = (fn: (th: number) => [number, number, number]) => {
    const r = new Float32Array(seg * 3);
    for (let j = 0; j < seg; j++) {
      const [x, y, z] = fn((j / seg) * Math.PI * 2);
      r[j * 3] = x;
      r[j * 3 + 1] = y;
      r[j * 3 + 2] = z;
    }
    return r;
  };
  for (const y of ys) rings.push(ring((th) => [Math.cos(th) * rAt(th, y), y, Math.sin(th) * rAt(th, y)]));
  // rounded melted rim, then the pool dipping toward the wick
  const rim: [number, number][] = [
    [0.97, L - 0.004],
    [0.88, L - 0.0008],
    [0.74, L - 0.0006],
    [0.6, L - 0.003],
    [0.4, L - 0.0055],
    [0.2, L - 0.0062],
  ];
  for (const [k, y] of rim) rings.push(ring((th) => [Math.cos(th) * rAt(th, L, k) * k, y, Math.sin(th) * rAt(th, L, k) * k]));
  const g = buildStrips(
    [{ startPole: new THREE.Vector3(0, 0, 0), rings, endPole: new THREE.Vector3(0, L - 0.0064, 0) }],
    seg,
  );
  return { geometry: g, twist };
}

function buildWickGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, CANDLE_LEN - 0.008, 0),
    new THREE.Vector3(0.001, CANDLE_LEN + 0.014, 0),
    new THREE.Vector3(0.004, CANDLE_LEN + 0.03, 0.001),
    new THREE.Vector3(0.009, CANDLE_LEN + 0.042, 0.002),
  ]);
  const g = new THREE.TubeGeometry(curve, 10, 0.0032, 6, false);
  return { geometry: g, tip: new THREE.Vector3(0.009, CANDLE_LEN + 0.042, 0.002) };
}

interface CandleState {
  group: THREE.Group;
  flameMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
  smokeMats: THREE.ShaderMaterial[];
  ember: THREE.MeshBasicMaterial;
  life: number;
  target: number;
  delay: number;
  smokeAge: number;
  smokeFade: number;
  seed: number;
}

export function buildCandles(o: { quality: CakeQuality; surfaceY: number }) {
  const rng = mulberry32(77);
  const seg = o.quality === 'low' ? 18 : o.quality === 'medium' ? 24 : 32;
  const { geometry: bodyGeo, twist } = buildCandleGeometry(seg);
  const { geometry: wickGeo, tip } = buildWickGeometry();
  const flameGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  const smokeGeo = new THREE.PlaneGeometry(1, 1, 1, 72).translate(0, 0.5, 0);
  const emberGeo = new THREE.SphereGeometry(0.0042, 10, 8);

  const wax = makeCakeMaterial(
    {
      key: 'candle-wax',
      uniforms: {
        uPink: { value: new THREE.Color('#ff6aa8') },
        uBlack: { value: new THREE.Color('#130a0f') },
        uLen: { value: CANDLE_LEN },
        uTwist: { value: twist },
      },
      header: CANDLE_WAX_GLSL,
    },
    { clearcoat: true, sheen: true },
  );
  wax.name = 'candle-wax';
  const wickMat = new THREE.MeshStandardMaterial({ color: '#17110e', roughness: 0.9 });

  const lightRig = new THREE.Group();
  lightRig.name = 'candle-light-rig';
  const light = new THREE.PointLight('#ffad5e', 0, 5, 2);
  light.castShadow = false;
  lightRig.add(light);

  const states: CandleState[] = [];
  const attachments: CakeAttachment[] = [];
  const ringR = 0.27;
  for (let i = 0; i < 6; i++) {
    // rotated 15° so no two candles line up from the front
    const phi = Math.PI / 2 + Math.PI / 12 + (i / 6) * Math.PI * 2 + range(rng, -0.04, 0.04);
    const group = new THREE.Group();
    group.name = `candle-${i + 1}`;
    const baseY = o.surfaceY - INSERT;
    group.position.set(Math.cos(phi) * ringR, baseY, Math.sin(phi) * ringR);
    group.rotation.set(range(rng, -0.025, 0.025), range(rng, 0, Math.PI * 2), range(rng, -0.025, 0.025));

    const body = new THREE.Mesh(bodyGeo, wax);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    const wick = new THREE.Mesh(wickGeo, wickMat);
    wick.castShadow = true;
    group.add(wick);
    const ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.1, 0.25), toneMapped: false });
    const emberMesh = new THREE.Mesh(emberGeo, ember);
    emberMesh.position.copy(tip);
    group.add(emberMesh);

    const seed = rng() * 10;
    const flameMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLife: { value: 1 }, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(0.072, 0.19) } },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.copy(tip).add(new THREE.Vector3(0, -0.026, 0));
    flame.frustumCulled = false;
    flame.renderOrder = 10;
    flame.userData.noCakeShadow = true;
    group.add(flame);

    const haloMat = new THREE.ShaderMaterial({
      uniforms: { uLife: { value: 1 }, uFlicker: { value: 1 }, uScale: { value: 0.5 } },
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.copy(tip).add(new THREE.Vector3(0, 0.05, 0));
    halo.frustumCulled = false;
    halo.renderOrder = 11;
    group.add(halo);

    const smokeMats: THREE.ShaderMaterial[] = [];
    for (let k = 0; k < 2; k++) {
      const sm = new THREE.ShaderMaterial({
        uniforms: { uAge: { value: -1 }, uSeed: { value: seed * 3 + k * 2.3 }, uFade: { value: 1 } },
        vertexShader: SMOKE_VERT,
        fragmentShader: SMOKE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        premultipliedAlpha: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      });
      const smoke = new THREE.Mesh(smokeGeo, sm);
      smoke.position.copy(tip).add(new THREE.Vector3(0, 0.004, 0));
      smoke.frustumCulled = false;
      smoke.renderOrder = 12;
      smoke.visible = false;
      group.add(smoke);
      smokeMats.push(sm);
    }

    states.push({ group, flameMat, haloMat, smokeMats, ember, life: 1, target: 1, delay: 0, smokeAge: -1, smokeFade: 1, seed });
    attachments.push({
      name: group.name,
      object: group,
      anchor: new THREE.Vector3(group.position.x, o.surfaceY - 0.03, group.position.z),
    });
  }

  let lit = true;
  const api: CakeCandles = {
    get lit() {
      return lit;
    },
    blowOut() {
      if (!lit) return;
      lit = false;
      states.forEach((s) => {
        s.target = 0;
        s.delay = range(rng, 0, 0.14);
      });
    },
    relight() {
      if (lit) return;
      lit = true;
      states.forEach((s, i) => {
        s.target = 1;
        s.delay = i * 0.09;
      });
    },
  };

  const flamePos = new THREE.Vector3();
  const avg = new THREE.Vector3();
  const update = (dt: number, t: number) => {
    let litSum = 0;
    avg.set(0, 0, 0);
    let n = 0;
    for (const s of states) {
      if (s.delay > 0) s.delay -= dt;
      else if (s.target === 0 && s.life > 0) {
        const before = s.life;
        s.life = Math.max(0, s.life - dt / 0.4);
        if (before > 0 && s.life <= 0.55 && s.smokeAge < 0) s.smokeAge = 0;
      } else if (s.target === 1 && s.life < 1) {
        s.life = Math.min(1, s.life + dt / 0.55);
        if (s.smokeAge >= 0) s.smokeFade = Math.max(0, s.smokeFade - dt * 3);
      }
      if (s.smokeAge >= 0) {
        s.smokeAge += dt;
        if (s.smokeAge > 4.5 || s.smokeFade <= 0) {
          s.smokeAge = -1;
          s.smokeFade = 1;
        }
      }
      const flick = 0.86 + 0.14 * Math.sin(t * 11.3 + s.seed * 7) * Math.sin(t * 3.7 + s.seed);
      s.flameMat.uniforms.uTime.value = t;
      s.flameMat.uniforms.uLife.value = s.life;
      s.haloMat.uniforms.uLife.value = s.life;
      s.haloMat.uniforms.uFlicker.value = flick;
      const emberGlow = s.life > 0 ? 1 : Math.max(0, 1 - s.smokeAge / 2.2);
      s.ember.color.setRGB(3 * emberGlow + 0.06, 1.1 * emberGlow + 0.04, 0.25 * emberGlow + 0.03);
      for (const sm of s.smokeMats) {
        sm.uniforms.uAge.value = s.smokeAge;
        sm.uniforms.uFade.value = s.smokeFade;
      }
      s.group.children.forEach((c) => {
        if ((c as THREE.Mesh).material && s.smokeMats.includes((c as THREE.Mesh).material as THREE.ShaderMaterial)) c.visible = s.smokeAge >= 0;
      });
      litSum += s.life * flick;
      s.group.getWorldPosition(flamePos);
      avg.add(flamePos);
      n++;
    }
    if (n) {
      avg.multiplyScalar(1 / n);
      light.position.set(avg.x, avg.y + CANDLE_LEN + 0.12, avg.z);
    }
    light.intensity = 0.07 * litSum;
  };

  return {
    attachments,
    api,
    /** add to the scene once (the warm flicker light that follows the candles) */
    lightRig,
    update,
    dispose() {
      bodyGeo.dispose();
      wickGeo.dispose();
      flameGeo.dispose();
      haloGeo.dispose();
      smokeGeo.dispose();
      emberGeo.dispose();
      wax.dispose();
      wickMat.dispose();
      states.forEach((s) => {
        s.flameMat.dispose();
        s.haloMat.dispose();
        s.ember.dispose();
        s.smokeMats.forEach((m) => m.dispose());
      });
      light.dispose();
    },
  };
}
