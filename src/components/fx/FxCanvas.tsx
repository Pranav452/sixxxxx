'use client';

/**
 * The global transparent effects canvas (pressed petals, paper confetti, balloons, fireworks).
 * SHELL mounts it behind the book; it lifts itself above the envelope while the intro's petals
 * fly. Renders a bare <canvas> on the server; three.js loads lazily in the browser.
 */
export { default } from './FxCanvasImpl';
