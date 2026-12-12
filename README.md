# sixxxxx

**Happy 6 Months, Mimus** — an anniversary website (12 June → 12 December 2026).
Envelope intro → flowers → seven chapters of us → a real-time 3D cake you can cut → fireworks.

Built with Next.js 16, React 19, Three.js (React Three Fiber), three-bvh-csg, GSAP, Lenis, Tailwind 4.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start   # production
```

## Change things

- **All text + which photo belongs to which month:** `src/content/story.ts`
- **Photos:** drop originals into `photos-raw/` (git-ignored) and run `npm run photos` → resized, auto-rotated,
  metadata/location stripped, saved to `src/assets/photos/<date taken>.jpg`. Then point the chapter's `photo:` at it.

## Handy for testing

- `/?skipintro=1` skips the envelope
- `/lab/cake`, `/lab/cake-look`, `/lab/fx`, `/lab/intro` — isolated playgrounds
- `node scripts/shot.mjs <url> <out.png> [--actions '<json>']` — headless screenshots with system Chrome
