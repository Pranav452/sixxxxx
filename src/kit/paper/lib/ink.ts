/** pen colours used by Handwriting, captions, doodles and stamps */
export const INKS = {
  black: '#1d1a1a',
  navy: '#1f2a5c',
  blue: '#28479a',
  red: '#8b1a1f',
  cherry: '#a3161c',
  wine: '#551116',
  pencil: '#4d4a46',
  brown: '#4b3326',
  green: '#2c4433',
  white: '#f7f3ec',
  gold: '#b48a3c',
} as const;

export type InkName = keyof typeof INKS;

/** an ink name or any CSS colour */
export const ink = (c: InkName | string | undefined, fallback: InkName = 'black') =>
  c ? ((INKS as Record<string, string>)[c] ?? c) : INKS[fallback];

export type HandFont = 'hand' | 'script' | 'marker' | 'type' | 'display' | 'news' | 'bodoni' | 'varsity' | 'ui';

/** Tailwind font class for a font key (classes are defined in globals.css) */
export const FONT_CLASS: Record<HandFont, string> = {
  hand: 'font-hand',
  script: 'font-script',
  marker: 'font-marker',
  type: 'font-type',
  display: 'font-display',
  news: 'font-news',
  bodoni: 'font-bodoni',
  varsity: 'font-varsity',
  ui: 'font-ui',
};
