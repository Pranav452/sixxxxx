import type { CakeQuality } from '../types';

/** Cake rest-space dimensions (decimetres). y = 0 is the top of the gold board. */
export const DIM = {
  bottom: { R: 1.0, y0: 0, y1: 0.85 },
  top: { R: 0.68, y0: 0.85, y1: 1.57 },
  fillet: 0.035,
  crust: 0.036,
  board: { R: 1.17, thickness: 0.014 },
  standRadius: 1.36,
  tableY: -0.74,
  ganache: { pool: 0.019, side: 0.02, sideLow: 0.015, bulb: 0.016, edge: 0.014 },
};

export interface QualityPreset {
  /** angular segments of tiers */
  tierSeg: number;
  /** vertical ring spacing in the drip zone */
  dripStep: number;
  ropeSeg: number;
  ropeRing: number;
  rosetteSeg: number;
  rosetteRings: number;
  berryFreq: number;
  macaronSeg: number;
  dragee: number;
  shadowMap: number;
}

export const QUALITY: Record<CakeQuality, QualityPreset> = {
  high: {
    tierSeg: 256,
    dripStep: 0.0105,
    ropeSeg: 440,
    ropeRing: 18,
    rosetteSeg: 64,
    rosetteRings: 22,
    berryFreq: 11,
    macaronSeg: 80,
    dragee: 4,
    shadowMap: 2048,
  },
  medium: {
    tierSeg: 200,
    dripStep: 0.014,
    ropeSeg: 340,
    ropeRing: 14,
    rosetteSeg: 52,
    rosetteRings: 17,
    berryFreq: 8,
    macaronSeg: 56,
    dragee: 3,
    shadowMap: 1536,
  },
  low: {
    tierSeg: 150,
    dripStep: 0.02,
    ropeSeg: 240,
    ropeRing: 12,
    rosetteSeg: 40,
    rosetteRings: 13,
    berryFreq: 6,
    macaronSeg: 40,
    dragee: 2,
    shadowMap: 1024,
  },
};

/** sRGB palette (converted to linear where used). Pink is the light, black is the stage. */
export const PALETTE = {
  creamBase: '#d4738f',
  creamTop: '#f5c6d3',
  creamLedge: '#f3c2cf',
  rosette: '#e98aa8',
  rosetteDeep: '#d4607f',
  filling: '#ea8fab',
  jam: '#5e0726',
  jamBright: '#9c0f43',
  sponge: '#4a2216',
  spongeDark: '#2b130c',
  ganache: '#170b07',
  gold: '#efc47c',
};
