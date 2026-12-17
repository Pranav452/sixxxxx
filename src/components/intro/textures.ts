/**
 * Baked paper textures for the intro (seamless tiles, see ./tex/make-textures.mjs).
 * Static imports → hashed, cached assets; no runtime generation, no network.
 */
import card from './tex/card.webp';
import envelope from './tex/envelope.webp';
import liner from './tex/liner.webp';

export const TEX = {
  /** cream wove envelope stock, 512 px tile */
  envelope: envelope.src,
  /** heavy cotton invitation card, 512 px tile */
  card: card.src,
  /** deep wine liner paper, 256 px tile */
  liner: liner.src,
};

export const cssUrl = (src: string) => `url("${src}")`;
