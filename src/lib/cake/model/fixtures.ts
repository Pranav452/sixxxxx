import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { makeCakeMaterial } from '../shaders/patch';
import { DIM, PALETTE } from './config';
import { orientOutward } from './geometry/strips';

/** smooth lathe (welded seam, outward normals) from a profile of [r, y] going bottom-centre -> top-centre */
function lathe(profile: [number, number][], seg: number) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y));
  let g: THREE.BufferGeometry = new THREE.LatheGeometry(pts, seg);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-6);
  orientOutward(g);
  g.computeVertexNormals();
  return g;
}

/** rounded-corner polyline helper: arc from angle a0 to a1 around (cx, cy) */
function arc(cx: number, cy: number, rad: number, a0: number, a1: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  return out;
}

const GOLD_GLSL = /* glsl */ `
uniform vec3 uGold;
uniform float uFoil;
CakeSurface cakeSurface(vec3 p, vec3 n) {
  CakeSurface s = ck_surface(n);
  vec3 t, b; ck_basis(n, t, b);
  float e = 0.002;
  float f0 = ck_snoise(p * 38.0) + 0.5 * ck_snoise(p * 95.0);
  float f1 = ck_snoise((p + t * e) * 38.0) + 0.5 * ck_snoise((p + t * e) * 95.0);
  float f2 = ck_snoise((p + b * e) * 38.0) + 0.5 * ck_snoise((p + b * e) * 95.0);
  s.normal = normalize(n - (t * (f1 - f0) + b * (f2 - f0)) * uFoil);
  s.albedo = uGold * (0.94 + 0.06 * ck_snoise(p * 7.0));
  s.metalness = 1.0;
  s.roughness = 0.3 + 0.06 * ck_snoise(p * 21.0);
  return s;
}
`;

export function makeGoldMaterial(foil = 0.012) {
  const m = makeCakeMaterial({
    key: 'gold',
    uniforms: { uGold: { value: new THREE.Color(PALETTE.gold) }, uFoil: { value: foil } },
    header: GOLD_GLSL,
  });
  m.name = 'gold';
  return m;
}

export interface Fixtures {
  group: THREE.Group;
  dispose(): void;
}

export function buildFixtures(): Fixtures {
  const group = new THREE.Group();
  group.name = 'cake-fixtures';
  const disposables: { dispose(): void }[] = [];
  const add = <T extends THREE.Object3D>(o: T) => {
    group.add(o);
    return o;
  };

  // ── gold cake board ─────────────────────────────────────────────────
  const B = DIM.board;
  const bt = B.thickness;
  const boardProfile: [number, number][] = [
    [0, -bt],
    [B.R - 0.006, -bt],
    ...arc(B.R - 0.006, -bt + 0.006, 0.006, -Math.PI / 2, 0, 5).slice(1),
    ...arc(B.R - 0.006, -0.004, 0.004, 0, Math.PI / 2, 4).slice(1),
    [0, 0],
  ];
  const boardGeo = lathe(boardProfile, 160);
  const gold = makeGoldMaterial(0.0035);
  const board = add(new THREE.Mesh(boardGeo, gold));
  board.name = 'board';
  board.receiveShadow = true;
  board.castShadow = true;
  disposables.push(boardGeo, gold);

  // ── glossy black pedestal stand ─────────────────────────────────────
  const top = -bt; // plate top surface
  const ty = DIM.tableY;
  const SR = DIM.standRadius;
  const standProfile: [number, number][] = [
    [0, ty],
    [0.62, ty],
    ...arc(0.62, ty + 0.012, 0.012, -Math.PI / 2, 0, 4).slice(1),
    ...arc(0.62, ty + 0.03, 0.018, 0, Math.PI / 2, 5).slice(1),
    [0.52, ty + 0.06],
    [0.34, ty + 0.1],
    [0.22, ty + 0.15],
    [0.15, ty + 0.22],
    [0.115, ty + 0.3],
    [0.1, ty + 0.38],
    [0.105, ty + 0.45],
    [0.13, ty + 0.52],
    [0.19, ty + 0.58],
    [0.34, top - 0.085],
    [0.8, top - 0.07],
    [SR - 0.03, top - 0.05],
    ...arc(SR - 0.022, top - 0.022, 0.022, -Math.PI / 2, Math.PI / 2, 10).slice(1),
    [0, top],
  ];
  const standGeo = lathe(standProfile, 180);
  const blackGloss = new THREE.MeshPhysicalMaterial({
    color: '#070506',
    roughness: 0.14,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.025,
    specularIntensity: 1,
  });
  blackGloss.userData.cakeShadow = true;
  const stand = add(new THREE.Mesh(standGeo, blackGloss));
  stand.name = 'stand';
  stand.castShadow = true;
  stand.receiveShadow = true;
  disposables.push(standGeo, blackGloss);

  // fine gold rims
  const rimGold = makeGoldMaterial(0.0015);
  disposables.push(rimGold);
  const rim1Geo = new THREE.TorusGeometry(SR - 0.002, 0.0065, 12, 220);
  rim1Geo.rotateX(Math.PI / 2).translate(0, top - 0.022, 0);
  rim1Geo.deleteAttribute('uv');
  const rim1 = add(new THREE.Mesh(rim1Geo, rimGold));
  rim1.castShadow = true;
  const rim2Geo = new THREE.TorusGeometry(0.638, 0.0055, 10, 160);
  rim2Geo.rotateX(Math.PI / 2).translate(0, ty + 0.03, 0);
  rim2Geo.deleteAttribute('uv');
  add(new THREE.Mesh(rim2Geo, rimGold));
  const rim3Geo = new THREE.TorusGeometry(0.106, 0.005, 10, 80);
  rim3Geo.rotateX(Math.PI / 2).translate(0, ty + 0.45, 0);
  rim3Geo.deleteAttribute('uv');
  add(new THREE.Mesh(rim3Geo, rimGold));
  disposables.push(rim1Geo, rim2Geo, rim3Geo);

  // ── seamless black table that melts into the backdrop ───────────────
  const tableGeo = new THREE.CircleGeometry(18, 128);
  tableGeo.rotateX(-Math.PI / 2).translate(0, ty, 0);
  const tableMat = new THREE.MeshPhysicalMaterial({
    color: '#0b0709',
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    transparent: true,
  });
  tableMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTableW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTableW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTableW;')
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\nfloat tFade = 1.0 - smoothstep(1.6, 6.5, length(vTableW.xz));\ngl_FragColor.a *= tFade;',
      );
  };
  tableMat.customProgramCacheKey = () => 'cake-table';
  const table = add(new THREE.Mesh(tableGeo, tableMat));
  table.name = 'table';
  table.receiveShadow = true;
  table.renderOrder = -10;
  disposables.push(tableGeo, tableMat);

  // soft contact shadow under the foot (analytic radial falloff)
  const csGeo = new THREE.PlaneGeometry(2.4, 2.4);
  csGeo.rotateX(-Math.PI / 2).translate(0, ty + 0.0015, 0);
  const csMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uR: { value: 0.64 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uR; varying vec2 vP;
      void main(){
        float r = length(vP);
        float a = 0.92 * (1.0 - smoothstep(uR - 0.06, uR + 0.035, r));
        a += 0.55 * (1.0 - smoothstep(uR - 0.2, uR + 0.42, r));
        gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(a, 0.0, 0.94));
      }`,
  });
  const cs = add(new THREE.Mesh(csGeo, csMat));
  cs.renderOrder = 1;
  disposables.push(csGeo, csMat);

  return {
    group,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
