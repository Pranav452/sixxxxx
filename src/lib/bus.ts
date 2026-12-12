/**
 * Tiny typed event bus — the only way parts of the site trigger each other's effects.
 * Screen coordinates are CSS pixels relative to the viewport.
 */
export type FxEvent =
  | { type: 'intro:opened' }
  | { type: 'flowers:burst'; x?: number; y?: number }
  | { type: 'confetti:cannons' }
  | { type: 'confetti:burst'; x: number; y: number; count?: number }
  | { type: 'fireworks:show'; durationMs?: number; intensity?: number }
  | { type: 'balloons:release'; count?: number }
  | { type: 'celebrate'; reason?: 'cake-cut' | 'candles-out' | 'finale' | 'manual' };

type Handler = (e: FxEvent) => void;

const handlers = new Set<Handler>();

export const bus = {
  emit(e: FxEvent) {
    handlers.forEach((h) => {
      try {
        h(e);
      } catch (err) {
        console.error('[bus]', e.type, err);
      }
    });
  },
  on(h: Handler) {
    handlers.add(h);
    return () => {
      handlers.delete(h);
    };
  },
};

if (typeof window !== 'undefined') {
  (window as unknown as { __bus: typeof bus }).__bus = bus;
}
