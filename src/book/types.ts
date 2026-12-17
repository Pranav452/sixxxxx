import type { ComponentType } from 'react';

/** Every page is authored at this fixed design size (2:3) and scaled to fit — compositions never reflow. */
export const PAGE_W = 640;
export const PAGE_H = 960;

export type PageSide = 'left' | 'right' | 'single';

export interface PageProps {
  /** true while this page is visible in the current spread (start entrance animations / live content then) */
  active: boolean;
  side: PageSide;
}

export type PageComponent = ComponentType<PageProps>;

export interface SpreadDef {
  id: string;
  /** short label for the page list / grid view */
  label: string;
  left: PageComponent;
  right: PageComponent;
}
