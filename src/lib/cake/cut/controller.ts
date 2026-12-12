/* Tiny external store shared by the 3D rig (writes) and the DOM overlay (reads). */

export type CakeMode = 'knife' | 'move' | 'rotate';
export type MicState = 'off' | 'starting' | 'listening' | 'denied' | 'unsupported';

export interface CakeUiState {
  mode: CakeMode;
  ready: boolean;
  lit: boolean;
  busy: boolean;
  canUndo: boolean;
  pieces: number;
  /** through-cuts made in this session (since the last reset) */
  slices: number;
  toast: { id: number; text: string } | null;
  mic: MicState;
  /** 0…1 live blow level while the mic listens */
  micLevel: number;
  /** a stroke is in progress */
  cutting: boolean;
}

export interface CakeActions {
  setMode(m: CakeMode): void;
  undo(): void;
  reset(): void;
  blowOut(): void;
  relight(): void;
  zoom(dir: 1 | -1): void;
}

export class CakeController {
  state: CakeUiState = {
    mode: 'knife',
    ready: false,
    lit: true,
    busy: false,
    canUndo: false,
    pieces: 1,
    slices: 0,
    toast: null,
    mic: 'off',
    micLevel: 0,
    cutting: false,
  };
  actions: CakeActions = {
    setMode: (m) => this.set({ mode: m }),
    undo: () => {},
    reset: () => {},
    blowOut: () => {},
    relight: () => {},
    zoom: () => {},
  };
  private listeners = new Set<() => void>();

  set(p: Partial<CakeUiState>): void {
    let changed = false;
    for (const k in p) {
      const key = k as keyof CakeUiState;
      if (this.state[key] !== p[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.state = { ...this.state, ...p };
    this.listeners.forEach((l) => l());
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = (): CakeUiState => this.state;
}
