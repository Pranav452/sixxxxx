/**
 * A screen-space rectangle that effects pass *behind* (the intro's invitation card): the FX
 * director draws it as an invisible depth-only plane at z = 0, so petals launched behind it are
 * hidden until they clear its edges, while the few launched in front still cross over it.
 * CSS px; `rot` in degrees (clockwise, as in CSS). Framework-agnostic, no bus contract needed.
 */
export interface FxOccluder {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
}

let current: FxOccluder | null = null;

export const fxOccluder = {
  get(): FxOccluder | null {
    return current;
  },
  set(o: FxOccluder | null) {
    current = o;
  },
};
