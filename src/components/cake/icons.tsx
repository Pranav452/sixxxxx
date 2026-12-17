/** thin SF-Symbols-like glyphs for the cake view's white buttons (stroke = currentColor) */
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const IconClose = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconUndo = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...base}>
    <path d="M9 7H5V3" />
    <path d="M5.4 7.2A8 8 0 1 1 4 13" />
  </svg>
);

export const IconReset = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...base}>
    <path d="M20 5v4h-4" />
    <path d="M19.6 9A8 8 0 1 0 20 14" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </svg>
);

export const IconMic = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...base}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" />
  </svg>
);

export const IconBreath = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...base}>
    <path d="M3 9h11a3 3 0 1 0-3-3" />
    <path d="M3 13h15a3 3 0 1 1-3 3" />
    <path d="M3 17h6" />
  </svg>
);
