import * as THREE from 'three';

import { NOISE_GLSL } from './noise';

/**
 * Turns a MeshPhysicalMaterial into a procedural "cake surface" material.
 * The object-space position/normal (= cake rest space, because pieces only translate/rotate)
 * are passed to the fragment shader, where a GLSL function
 *    CakeSurface cakeSurface(vec3 p, vec3 n)
 * (supplied by `spec.header`) decides albedo, roughness, normal, clearcoat, sheen, AO, emissive.
 * Works identically on the original exterior and on any CSG cut face.
 */
export const SURFACE_GLSL = /* glsl */ `
struct CakeSurface {
  vec3 albedo;
  float roughness;
  float metalness;
  vec3 normal;          // object space
  float clearcoat;
  float clearcoatRoughness;
  vec3 sheen;
  float specular;       // F0 multiplier
  float ao;             // micro occlusion
  vec3 emissive;
  vec3 sss;             // cheap translucency tint added to diffuse
};
CakeSurface ck_surface(vec3 n) {
  CakeSurface s;
  s.albedo = vec3(0.5); s.roughness = 0.5; s.metalness = 0.0; s.normal = n;
  s.clearcoat = 0.0; s.clearcoatRoughness = 0.1; s.sheen = vec3(0.0);
  s.specular = 1.0; s.ao = 1.0; s.emissive = vec3(0.0); s.sss = vec3(0.0);
  return s;
}
`;

export interface CakeShaderSpec {
  /** program cache key: same key => same GLSL */
  key: string;
  uniforms: Record<string, THREE.IUniform>;
  /** GLSL: uniform declarations, helpers and `CakeSurface cakeSurface(vec3 p, vec3 n)` */
  header: string;
}

export interface CakeMaterialOptions {
  clearcoat?: boolean;
  sheen?: boolean;
  side?: THREE.Side;
  envMapIntensity?: number;
}

export function makeCakeMaterial(spec: CakeShaderSpec, opts: CakeMaterialOptions = {}): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0,
    // non-zero enables the code paths; the real values come from the surface function per fragment
    clearcoat: opts.clearcoat ? 1 : 0,
    clearcoatRoughness: 0.1,
    sheen: opts.sheen ? 1 : 0,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(1, 1, 1),
    side: opts.side ?? THREE.FrontSide,
    envMapIntensity: opts.envMapIntensity ?? 1,
  });
  patchCakeMaterial(mat, spec);
  mat.userData.cakeUniforms = spec.uniforms;
  mat.userData.cakeShadow = true;
  return mat;
}

export function patchCakeMaterial(mat: THREE.MeshPhysicalMaterial, spec: CakeShaderSpec) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, spec.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvObjNormal = objectNormal;');

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vObjPos;
varying vec3 vObjNormal;
uniform mat3 normalMatrix;
${SURFACE_GLSL}
${NOISE_GLSL}
${spec.header}
`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
CakeSurface S = cakeSurface(vObjPos, normalize(vObjNormal));
diffuseColor.rgb = S.albedo;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = S.roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = S.metalness;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( normalMatrix * S.normal );')
      .replace(
        '#include <clearcoat_normal_fragment_begin>',
        '#ifdef USE_CLEARCOAT\n  vec3 clearcoatNormal = normal;\n#endif',
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += S.emissive;')
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
material.specularColor *= S.specular;
material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#ifdef USE_CLEARCOAT
  material.clearcoat = saturate( S.clearcoat );
  material.clearcoatRoughness = min( max( S.clearcoatRoughness, 0.045 ) + geometryRoughness, 1.0 );
#endif
#ifdef USE_SHEEN
  material.sheenColor = S.sheen;
#endif`,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
reflectedLight.directDiffuse += S.sss * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse );
reflectedLight.indirectDiffuse *= S.ao;
reflectedLight.indirectSpecular *= mix( 1.0, S.ao, 0.85 );
reflectedLight.directDiffuse *= mix( 1.0, S.ao, 0.55 );
reflectedLight.directSpecular *= mix( 1.0, S.ao, 0.5 );
#if defined( USE_CLEARCOAT )
  clearcoatSpecularIndirect *= S.ao;
#endif
#if defined( USE_SHEEN )
  sheenSpecularIndirect *= S.ao;
#endif`,
      );
  };
  mat.customProgramCacheKey = () => `cake-${spec.key}`;
}
