import type * as THREE from 'three';

/** Every FX system is framework-agnostic: add `object3d` to any scene, tick `update`, call `dispose`. */
export interface FxSystem {
  readonly object3d: THREE.Object3D;
  update(dt: number, t: number): void;
  dispose(): void;
}

export type FxQuality = 'low' | 'medium' | 'high';

export interface FxCommonOptions {
  quality?: FxQuality;
  /** multiplies on-screen sizes (1 ≈ desktop; the director passes ~0.6 on phones) */
  sizeUnit?: number;
  reducedMotion?: boolean;
}
