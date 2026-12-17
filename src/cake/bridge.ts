/**
 * Tiny client-side hand-off between the page preview (s10 right page) and the full-screen cake view:
 * where the preview sat on screen when it was tapped, so the live cake can grow out of exactly that spot.
 */
let lastRect: { x: number; y: number; w: number; h: number } | null = null;
let previewEl: HTMLElement | null = null;

export const PREVIEW_SRC = '/cake/cake-preview.png';
/** natural size of the preview image (px) */
export const PREVIEW_IMG = { w: 1040, h: 920 };
/** where the cake + doily (CakeEngine.cakeRect) sit inside the preview image, as fractions of it */
export const PREVIEW_BOX = { x: 0.0729, y: 0.0238, w: 0.8541, h: 0.9425 };

export const cakeBridge = {
  register(el: HTMLElement | null) {
    previewEl = el;
  },
  capture() {
    if (!previewEl) return;
    const r = previewEl.getBoundingClientRect();
    if (r.width > 4 && r.height > 4) lastRect = { x: r.left, y: r.top, w: r.width, h: r.height };
  },
  /** rect of the preview image at tap time (CSS px), or null if it was never on screen */
  rect() {
    return lastRect;
  },
  clear() {
    lastRect = null;
  },
};
