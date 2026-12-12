import type { SVGProps } from 'react';

/* Fine-line inline icons for the cake toolbar (24×24, currentColor). */

type P = SVGProps<SVGSVGElement>;
const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function IconKnife(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M20.2 3.8c-1.9-.4-6.6 1.9-10.9 6.6l3.1 3.1c4.2-3.7 8.5-8 7.8-9.7Z" />
      <path d="m9.3 10.4 3.1 3.1" />
      <path d="m11 15.2-4.9 4.9a1.6 1.6 0 0 1-2.3-2.3l4.9-4.9" />
      <path d="m5.6 18.4.6-.6" />
    </svg>
  );
}

export function IconMove(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M12 3v18M3 12h18" />
      <path d="m9.5 5.5 2.5-2.5 2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5" />
    </svg>
  );
}

export function IconOrbit(p: P) {
  return (
    <svg {...base} {...p}>
      <ellipse cx="12" cy="12" rx="9" ry="3.6" />
      <path d="M17.6 9.2 19.8 8l.4 2.5" />
      <circle cx="12" cy="12" r="1.6" />
    </svg>
  );
}

export function IconUndo(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M8.5 7.5 4.5 11.5l4 4" />
      <path d="M4.8 11.5h9.7a5 5 0 0 1 0 10h-2" />
    </svg>
  );
}

export function IconReset(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.2 3.8v3.6h3.6" />
    </svg>
  );
}

export function IconFlame(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M12 21.2c3.4 0 5.8-2.3 5.8-5.6 0-3.9-3.3-5.8-4.2-10.4-2.7 1.8-4 4.3-3.6 6.7-1-.4-1.8-1.3-2.1-2.6-1.2 1.4-1.7 3.1-1.7 4.8 0 4.6 2.8 7.1 5.8 7.1Z" />
      <path d="M12 21.2c-1.5 0-2.6-1.1-2.6-2.7 0-1.8 1.6-2.6 2.2-4.4 1.6 1.2 3 2.6 3 4.4 0 1.6-1.1 2.7-2.6 2.7Z" />
    </svg>
  );
}

export function IconMic(p: P) {
  return (
    <svg {...base} {...p}>
      <rect x="9" y="3" width="6" height="11.5" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
    </svg>
  );
}

export function IconPlus(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  );
}

export function IconMinus(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M5.5 12h13" />
    </svg>
  );
}

export function IconSlice(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M3.5 15.5 20.5 8v6.5L3.5 20Z" />
      <path d="M3.5 15.5v4.5M20.5 11.2l-17 6.3" />
      <path d="M20.5 8c-.9-1.6-2.2-2.6-3.6-3" />
    </svg>
  );
}

export function IconSparkle(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M12 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5Z" />
      <path d="M18.5 16.5c.2 1.4.8 2 2.2 2.2-1.4.2-2 .8-2.2 2.2-.2-1.4-.8-2-2.2-2.2 1.4-.2 2-.8 2.2-2.2Z" />
    </svg>
  );
}
