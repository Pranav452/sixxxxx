import * as THREE from 'three';

import { makeCakeMaterial } from '../shaders/patch';
import { TIER_EXTERIOR_GLSL, TIER_INTERIOR_GLSL } from '../shaders/tier';
import { DIM, PALETTE } from './config';
import { type DripField, dripUniforms, makeDripField } from './ganache';

const col = (hex: string) => new THREE.Color(hex);

export interface TierMaterialOptions {
  R: number;
  y0: number;
  y1: number;
  seed: number;
  drips?: DripField;
  /** 7 layer boundaries (absolute y): sponge/cream/jam/sponge/cream/sponge */
  layerY: number[];
  colBase?: string;
  colTop?: string;
}

export function makeTierMaterials(o: TierMaterialOptions) {
  const drips = o.drips ?? makeDripField(o.R, 22, 1);
  const uniforms: Record<string, THREE.IUniform> = {
    uTierR: { value: o.R },
    uTierY0: { value: o.y0 },
    uTierY1: { value: o.y1 },
    uFillet: { value: DIM.fillet },
    uCrust: { value: DIM.crust },
    uHasGanache: { value: o.drips ? 1 : 0 },
    uSeed: { value: o.seed },
    uColBase: { value: col(o.colBase ?? PALETTE.creamBase) },
    uColTop: { value: col(o.colTop ?? PALETTE.creamTop) },
    uColTopSurf: { value: col(PALETTE.creamLedge) },
    uGanacheCol: { value: col(PALETTE.ganache) },
    ...dripUniforms(drips),
    uLayerY: { value: o.layerY },
    uSponge: { value: col(PALETTE.sponge) },
    uSpongeDark: { value: col(PALETTE.spongeDark) },
    uFilling: { value: col(PALETTE.filling) },
    uJam: { value: col(PALETTE.jam) },
    uJamBright: { value: col(PALETTE.jamBright) },
  };
  const exterior = makeCakeMaterial(
    { key: 'tier-ext', uniforms, header: TIER_EXTERIOR_GLSL },
    { clearcoat: true, sheen: true },
  );
  exterior.name = 'tier-exterior';
  const interior = makeCakeMaterial({ key: 'tier-int', uniforms, header: TIER_INTERIOR_GLSL }, { clearcoat: true, sheen: true });
  interior.name = 'tier-interior';
  return { exterior, interior, uniforms };
}

/** layer boundaries for a tier: sponge / cream / jam / sponge / cream / sponge, then the crust on top */
export function tierLayers(y0: number, y1: number, crust: number) {
  const inner = y1 - crust - y0;
  // relative thicknesses
  const rel = [0.285, 0.088, 0.028, 0.26, 0.088, 0.251];
  const sum = rel.reduce((a, b) => a + b, 0);
  const out = [y0];
  let y = y0;
  for (const r of rel) {
    y += (r / sum) * inner;
    out.push(y);
  }
  return out;
}
