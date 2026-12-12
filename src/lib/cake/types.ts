import type * as THREE from 'three';

/**
 * CONTRACT between CAKE-LOOK (builds the cake) and CAKE-CUT (cuts it).
 *
 * Cake REST SPACE: +Y up, cake axis at x = z = 0, y = 0 is the top of the cake board
 * (= underside of the bottom tier). Units ≈ decimetres: bottom tier radius ≈ 1.0.
 * The uncut cake is placed at the world origin, so rest space == world space until pieces move.
 * Pieces only ever translate and rotate about +Y, so a vertical knife stays vertical in rest space.
 */

export interface CakePart {
  name: string;
  /** 'tier' parts are the structural bodies pieces are grouped around; everything else is 'decoration'. */
  role: 'tier' | 'decoration';
  /**
   * CLOSED, watertight, non-self-intersecting triangle mesh, in cake rest space.
   * Attributes: `position` and `normal` ONLY (no uv / color) so every part is CSG-compatible
   * with every knife brush. Parts may touch or slightly overlap OTHER parts (never CSG'd together).
   */
  geometry: THREE.BufferGeometry;
  /** Material of the original outer surface. */
  exterior: THREE.Material;
  /**
   * Material for faces created by knife cuts. Procedural in object (= rest) space,
   * so it looks correct on ANY cut surface (layers, crumb, cream, jam, crust…).
   */
  interior: THREE.Material;
}

/** Non-cuttable objects that ride along with whichever piece they sit on (candles, toppers). */
export interface CakeAttachment {
  name: string;
  /** positioned in cake rest space */
  object: THREE.Object3D;
  /** rest-space point that decides which piece it belongs to (e.g. a candle's base, just inside the cake) */
  anchor: THREE.Vector3;
}

export interface CakeDims {
  tiers: { radius: number; y0: number; y1: number }[];
  /** top of the whole cake (excluding candles) */
  height: number;
  /** radius of the stand plate that pieces can slide on (at y = 0) */
  standRadius: number;
  /** world y of the table surface the stand sits on (side plates go here) */
  tableY: number;
}

export interface CakeCandles {
  readonly lit: boolean;
  /** animated: flames die, smoke wisps rise */
  blowOut(): void;
  relight(): void;
}

export interface CakeModel {
  parts: CakePart[];
  attachments: CakeAttachment[];
  /** Never cut, never moves: stand, board, table. Add to the scene as-is. */
  fixtures: THREE.Object3D;
  dims: CakeDims;
  candles: CakeCandles;
  /** call every frame (flame flicker, smoke, shader time) */
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

export type CakeQuality = 'high' | 'medium' | 'low';

export interface BuildCakeOptions {
  quality?: CakeQuality;
}
