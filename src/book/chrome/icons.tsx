import type { SVGProps } from 'react';

/** Thin SF-Symbols-like outline glyphs on a 24-unit grid; they take `currentColor`. */
type P = Omit<SVGProps<SVGSVGElement>, 'stroke'> & { size?: number; weight?: number };

function G({ size = 22, weight = 1.8, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

/** open book: two pages, outer edges taller (the pin's book-view glyph) */
export const IconBook = (p: P) => (
  <G {...p}>
    <path d="M12 7.6 6.2 5.3c-.9-.35-1.7.2-1.7 1.1v11.2c0 .8.5 1.4 1.2 1.6l6.3 1.7" />
    <path d="M12 7.6l5.8-2.3c.9-.35 1.7.2 1.7 1.1v11.2c0 .8-.5 1.4-1.2 1.6L12 20.9" />
    <path d="M12 7.6v13.3" />
  </G>
);

export const IconGrid = (p: P) => (
  <G {...p}>
    <rect x="4.2" y="4.2" width="6.4" height="6.4" rx="1.6" />
    <rect x="13.4" y="4.2" width="6.4" height="6.4" rx="1.6" />
    <rect x="4.2" y="13.4" width="6.4" height="6.4" rx="1.6" />
    <rect x="13.4" y="13.4" width="6.4" height="6.4" rx="1.6" />
  </G>
);

export const IconSearch = (p: P) => (
  <G {...p}>
    <circle cx="10.4" cy="10.4" r="5.9" />
    <path d="m14.8 14.8 4.6 4.6" />
  </G>
);

export const IconMenu = (p: P) => (
  <G {...p}>
    <path d="M5 7h14M5 12h14M5 17h14" />
  </G>
);

export const IconChevronLeft = (p: P) => (
  <G {...p}>
    <path d="M14.6 5.5 8.2 12l6.4 6.5" />
  </G>
);

export const IconChevronRight = (p: P) => (
  <G {...p}>
    <path d="M9.4 5.5 15.8 12l-6.4 6.5" />
  </G>
);

export const IconDots = ({ size = 22, ...p }: Omit<P, 'weight'>) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <circle cx="5.6" cy="12" r="1.75" />
    <circle cx="12" cy="12" r="1.75" />
    <circle cx="18.4" cy="12" r="1.75" />
  </svg>
);

/** square.and.arrow.up */
export const IconShare = (p: P) => (
  <G {...p}>
    <path d="M12 3.8v11" />
    <path d="M8.2 7.4 12 3.6l3.8 3.8" />
    <path d="M8.6 10.6H7.4c-1 0-1.8.8-1.8 1.8v6.2c0 1 .8 1.8 1.8 1.8h9.2c1 0 1.8-.8 1.8-1.8v-6.2c0-1-.8-1.8-1.8-1.8h-1.2" />
  </G>
);

/** the pin's little "pencil.slash" next to the page count */
export const IconPencilSlash = (p: P) => (
  <G {...p}>
    <path d="m14.6 6.1 3.3 3.3" />
    <path d="M16.3 4.4a1.6 1.6 0 0 1 2.3 0l1 1a1.6 1.6 0 0 1 0 2.3L9.2 18.1 5 19l.9-4.2z" />
    <path d="M3.6 3.6 20.4 20.4" />
  </G>
);

export const IconSpeaker = ({ muted, ...p }: P & { muted?: boolean }) => (
  <G {...p}>
    <path d="M4.5 9.5h3l4.3-3.6c.5-.4 1.2 0 1.2.6v11c0 .6-.7 1-1.2.6L7.5 14.5h-3c-.6 0-1-.4-1-1v-3c0-.6.4-1 1-1z" />
    {muted ? (
      <path d="m16.5 9.5 5 5m0-5-5 5" />
    ) : (
      <>
        <path d="M16.2 9.2a4 4 0 0 1 0 5.6" />
        <path d="M18.8 6.8a7.4 7.4 0 0 1 0 10.4" />
      </>
    )}
  </G>
);

export const IconEnvelope = (p: P) => (
  <G {...p}>
    <rect x="3.5" y="6" width="17" height="12.4" rx="2" />
    <path d="m4.2 7.2 7.8 6 7.8-6" />
  </G>
);

export const IconRestart = (p: P) => (
  <G {...p}>
    <path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3" />
    <path d="M4.4 4.6v4.2h4.2" />
  </G>
);

export const IconClose = (p: P) => (
  <G {...p}>
    <path d="m6.5 6.5 11 11m0-11-11 11" />
  </G>
);

export const IconLink = (p: P) => (
  <G {...p}>
    <path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l3-3a3.6 3.6 0 1 0-5.1-5.1l-1 1" />
    <path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-3 3a3.6 3.6 0 1 0 5.1 5.1l1-1" />
  </G>
);
