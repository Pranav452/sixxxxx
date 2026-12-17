'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode };

/** Top chrome: a thin white ring on the navy, barely-there fill; the selected view gets the bright ring. */
export const RingButton = forwardRef<HTMLButtonElement, BtnProps & { size?: number; active?: boolean }>(function RingButton(
  { label, children, size = 44, active = false, className = '', style, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`grid shrink-0 cursor-pointer place-items-center rounded-full text-white outline-none transition-[box-shadow,background-color,transform] duration-200 focus-visible:[outline:2px_solid_rgba(255,255,255,.85)] focus-visible:[outline-offset:3px] active:scale-95 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: active ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.025)',
        boxShadow: active ? 'inset 0 0 0 2px rgba(255,255,255,.93)' : 'inset 0 0 0 1.5px rgba(255,255,255,.16)',
        ...style,
      }}
      {...rest}
    >
      {children}
    </button>
  );
});

/** Bottom chrome: solid white discs with black glyphs, a soft shadow on the navy. */
export const DiscButton = forwardRef<HTMLButtonElement, BtnProps & { size?: number }>(function DiscButton(
  { label, children, size = 52, className = '', style, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className={`grid shrink-0 cursor-pointer place-items-center rounded-full bg-white text-[#141414] outline-none transition-[transform,opacity] duration-150 focus-visible:[outline:2px_solid_rgba(255,255,255,.9)] focus-visible:[outline-offset:3px] active:scale-[.93] disabled:cursor-default ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: '0 1px 1.5px rgba(10,12,30,.18), 0 5px 14px rgba(10,12,30,.26)',
        opacity: disabled ? 0.55 : 1,
        ...style,
      }}
      {...rest}
    >
      {children}
    </button>
  );
});
