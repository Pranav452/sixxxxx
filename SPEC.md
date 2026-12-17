# Love Story — the scrapbook rebuild (spec v2, shared by every agent)

## Why this rebuild
v1 (a black/pink scrolling site, archived in docs/SPEC-v1-rejected.md) was rejected by the person it's for:
"the bg is absolute vibe coded slop" and the 3D cake "is shit" — it **looks fake/cartoony, cutting feels wrong,
the scene around it is ugly (purple background, black plates, toolbar), and it's slow/laggy**.

The new direction is precise: **recreate a Pinterest pin one-to-one** — a digital couples scrapbook shown as an iPad
app screen — filled with this couple's photos and words, and put a completely rebuilt, genuinely realistic cake on
the **last page**. The gift: a 6-month anniversary (12 Jun → 12 Dec 2026) from **Pranav** to his girlfriend
**Mimus** ("babydoll"). Quality bar: it should feel like a premium, hand-made digital scrapbook — not "a website".

### Reference (LOOK AT THESE before designing anything) — in `.ref/` (git-ignored, third-party, never commit or ship)
- `.ref/pin-screen.jpg` — the main frame (1224×1632): the whole app screen.
- `.ref/pin-all-frames.png` — 30 frames of the 19 s pin video: every spread and the closing cover.
- `.ref/pin-page-turn.png` — the page-turn motion at 10 fps.
- `.ref/spread-01.png … spread-12.png` — each spread at 720 px wide (12 = the closed book's front cover).
- `.ref/pin-video.mp4` — the video itself (extract more frames with ffmpeg if you need detail).
Reproduce the *style, density, layering, materials and layout language*; never copy their photos or their text.

## The screen (one-to-one with `.ref/pin-screen.jpg`)
- One full-viewport app screen, no page scroll. Background: flat slate navy with a very subtle vertical gradient
  `#474d6f` (top) → `#394065` (bottom), a soft dark elliptical shadow under the book (`#394063`, heavily blurred)
  and the book's faint "reflection" shadow below it. Nothing else: no glows, no grain, no particles at rest.
- Top-left: two 44 px circular buttons, 1.5 px white outline (~70%), barely-there fill — thin white line icons:
  book (book view) and 2×2 grid (all pages). Top-right: magnifier (page list / jump to a month) and ≡ menu
  (sound on/off, replay the envelope). Draw your own simple SF-Symbols-like outline SVGs.
- Title **story.book.title** ("Love Story"): `font-ui` 700, white, ≈ 56 px on a 1440×900 screen, centred; under it
  a small row: a slashed-pencil-ish icon + "20 Pages" (13 px, 600, white 85%). Under that the caption
  **story.book.caption** in `font-display` (Cormorant) ≈ 28 px, white.
- The book, centred, below the caption (≈ 64% of viewport height on desktop). Shadow below.
- Bottom centre: four 52 px **solid white** circles with ~1.8 px black glyphs, 14 px apart (pin: … ⇧ 🗑 +).
  Ours: `‹` previous · `•••` menu · `⇧` share (Web Share API, fallback copy link) · `›` next.
- Responsive: desktop landscape → spreads (two pages). Narrow/portrait phones (width < 720 or aspect < 0.9) →
  single-page mode (one page at a time, same stacks on both sides). Everything scales; nothing overflows at 375×667.

## The book (`.ref/pin-page-turn.png`)
- Page = a card with rounded OUTER corners (spine corners tight), cream paper, 1 px darker edge, soft shadow.
  Every page is authored at a **fixed design size 640×960 px** (`PAGE_W/PAGE_H` in src/book/types.ts) and
  **scaled to fit** — compositions are absolute-positioned and never reflow.
- Closed state: the **front cover** (`COVER.front`) centred, like `.ref/spread-12.png`. Tap / → opens it: the cover
  swings open around the spine (3D) and the first spread lands. After the last spread, → closes the book on the
  back cover; → again (or the menu) reopens from the start.
- Current spread lies flat. **Previous pages** pile on the LEFT behind the current left page: the most recent one
  peeks out ≈ 15–18% of a page width (pin shows "My Dear Denis" sliver), older ones a few % each, receding.
  **Upcoming pages** fan on the RIGHT: each successive page shifted ≈ 4–6% right and rotated about its vertical axis
  (≈ −40° … −75°, increasing), receding in depth, max ~5 visible, `perspective ≈ 1600px`.
- Turn: the next spread slides in from the right stack over the current one in ≈ 0.32 s (power3.out); the old left
  page tucks into the left stack. Implement page transforms as a continuous function of a float position so drag
  follows the pointer 1:1 and release snaps with velocity. Input: horizontal drag/swipe (mouse + touch), trackpad
  horizontal wheel, ←/→ keys, clicking either stack, the bottom buttons. Grid view: all pages as thumbnails on the
  navy background (4–5 columns desktop, 2 on phones); tap one to jump.
- Sound: `sfx.play('page')` on each turn (exists).
- Performance: only mount full page content for pages within ±3 of the current one (others: paper only);
  `will-change: transform`; **no CSS filters on 3D-transformed elements** (pre-render textures instead).

## Palette (sampled from the pin) — Tailwind tokens in globals.css
navy `#474d6f` → navy-deep `#394065`, navy-shadow `#2f3555` · paper `#f4efea`, paper-2 `#eeeae7`, paper-cool
`#f6f7f9` · ink `#1d1a1a` · wine `#551116` (crumpled red paper), rosewood `#64272a` (pressed flowers), cherry
`#8b1a1f` (accent red) · kraft `#c2a97d` · bottle `#374339` (dark green) · newsprint `#e8e1d0` · gold `#c9a45c`.
Photos keep natural colour with a gentle vintage grade (slightly warm, lifted blacks, fine grain) so they sit in paper.

## Fonts (next/font, wired in layout.tsx — use these Tailwind classes)
`font-hand` Homemade Apple (handwritten letters, captions — the pin's letter body) · `font-script` Mrs Saint
Delafield ("My dear Mimus,", signatures) · `font-marker` Reenie Beanie (quick notes, labels) · `font-type` Special
Elite (typewriter, tickets) · `font-news` Old Standard TT + `font-blackletter` UnifrakturMaguntia (newspapers) ·
`font-varsity` Graduate (varsity letters) · `font-display` Cormorant Garamond · `font-bodoni` Bodoni Moda ·
`font-ui` system stack (SF Pro on Apple devices, Inter fallback) for app chrome.

## Content
- `src/content/story.ts` — all long copy: `book`, `letter`, `us`, `chapters` (June…December paragraphs + notes),
  `envelope`, `cake`, `finale`. Month paragraphs MUST come from here, verbatim. Spreads may add short
  scrapbook microcopy (labels, dates, captions, "our song", "xoxo") directly in their files.
- `src/content/photos.ts` — every photo with month, who's in it (`both|her|him|…`), orientation, focus point,
  face boxes and a description (PHOTOS agent fills it). Use `photosFor('june')` etc. Photos are `next/image`
  static imports — render with `next/image` (`sizes` appropriate, `quality={90}`) or `src.src` inside SVG.
- Facts you may use: they said the words on 12 June 2026 in Fanaswadi (Mumbai); July had a five-day stretch together;
  August mostly apart (calls/texts); September adventures + "darubazi" (drinks nights); October a trip, then garba every
  night (Navratri); November Diwali and lazy days; December is her birthday month; 183 days on 12 Dec 2026.
  Don't invent other personal facts.

## Spreads (10 spreads = 20 pages, + covers). Each spread should be as dense, layered and tactile as the pin's.
| spread | left page | right page | pin reference |
|---|---|---|---|
| cover | **front**: deep-red linen hardcover (`#5e1218`-ish, woven texture, worn edges), "the story of us" (story.book.coverTitle) in script, cream/gold; a **heart-shaped mosaic of ~12 of their photos**; tiny coverSub | **back** (PAGES-C): same linen, small story.book.backCover + a tiny gold heart | spread-12 |
| s01 | the **letter** (story.letter) handwritten on torn cream paper over crumpled `wine` paper, a pressed red flower + a dried rose on its stem, date top-left | grid of **vintage objects holding photos**: CRT TV, wax seal, sealed envelope, lighter-free matchbook "12.06.26", vinyl "our song", heart locket with two face crops, clipboard + photo-booth strip, cassette "mimus mix", label-tape "the day we said it — 12/06/2026" | spread-01 |
| s02 | **"M"** varsity letter + "Mimus" circled + her photos + handwritten notes (story.us.her) + "my girlfriend", navy/blue torn paper, newspaper strip, a bow | **"P"** + "Pranav" + his photos + notes (story.us.him) + "your boyfriend", bottle-green torn paper | spread-02 |
| s03 June | kraft "**where it all began**" + **heart-shaped map** cut-out (stylised Mumbai streets) with a red pin on Fanaswadi, red paper hearts, "mimus & pranav", "12 · 06 · 2026" | June photo (B&W grade) full-bleed + a white "**our love story**" note card with chapter June body + note | spread-03 |
| s04 July | **search page** parody: a "Mimus" logo in Google-ish colours (not Google's), query "how to know she's the one", a grid of July photos | the July 4:3 photo as an instant print + July body on a torn notebook page + "5 days" ticket strip + denim swatch + red wax heart | spread-04 |
| s05 August | a **phone** on a FaceTime call showing the tall August photo, call timer, iMessage bubbles ("miss you", "together, differently") | August body as an **airmail letter** (envelope, stamps, postmarks) + polaroids | (letter pages 01/07) |
| s06 September | "**back at it**" — diagonal **film strips** + photo-booth strip of September photos, "adventures" stamp | September body on a **bar receipt / cocktail napkin** ("darubazi"), bottle caps, ticket stubs | spread-06/07 |
| s07 October | "**OUR FIRST trip**" travel collage — trip photos, gingham strip, bus/boarding ticket, map scrap, stickers | "**garba nights**" — dandiya sticks, mirror-work/bandhani fabric swatch, garba photos, October body | spread-09 |
| s08 November | "**PHOTO DUMP**" — a CD printed with November photos (like the pin) | newspaper "LOVE" clippings with red hearts + diyas + November body ("bhot tez gaya") | spread-08 |
| s09 December | "**Girlfriend Appreciation Post**" newspaper page ("Thank you for…" — the coincidences, the five days, the garba nights, doing nothing together, being exactly you) with photos | birthday: "happy birthday, babygirl" card, December body, tear-off calendar with the **live "183 days" counter**, "6 months" rosette | spread-11 |
| s10 | "**make a wish**": "six candles, one for every month", story.finale lines, "I love you, Mimus.", signature, a matchbook | **`<CakePreview/>`** (from `@/cake/CakePreview`) sitting on the paper + hand-lettered "tap to cut the cake ♡" with a drawn arrow | — |

## Ownership — only write inside your own paths (read anything). All agents run AT THE SAME TIME in this folder.
| agent | owns |
|---|---|
| SHELL | `src/app/page.tsx`, `src/book/**` except `src/book/spreads/**` + `src/book/cover/**`, deletes `src/components/sections/**` + `src/components/ui/**`, `src/app/lab/book/**` |
| KIT-A (paper world) | `src/kit/paper/**`, `public/tex/**`, `scripts/make-textures.mjs`, `src/app/lab/kit-a/**` |
| KIT-B (objects) | `src/kit/objects/**`, `public/props/**`, `src/app/lab/kit-b/**` |
| PHOTOS | `photos-raw/**` (add), `src/assets/photos/**` (add — never rename the 6 existing files), `src/content/photos.ts`, `scripts/process-photos.mjs` |
| CAKE | `src/cake/**`, `src/lib/cake/**`, `src/components/cake/**`, `public/cake/**`, `src/app/lab/cake/**`, `src/app/lab/cake-look/**` (delete) |
| INTRO | `src/components/intro/**`, `src/lib/fx/**`, `src/components/fx/**`, `src/lib/audio/**`, `src/app/lab/intro/**`, `src/app/lab/fx/**` |
| PAGES-A | `src/book/cover/Front.tsx`, `src/book/spreads/s01..s03/**` |
| PAGES-B | `src/book/spreads/s04..s07/**` |
| PAGES-C | `src/book/cover/Back.tsx`, `src/book/spreads/s08..s10/**` |
Shared (orchestrator's — don't edit; ask in your report): `SPEC.md`, `src/book/types.ts`, `src/book/registry.ts`,
`src/content/story.ts`, `src/lib/store.ts`, `src/lib/bus.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `next.config.ts`, `package.json`.
Placeholders others import from you already exist — keep them compiling at every moment.

## Contracts
- Book: `SPREADS`, `COVER`, `PAGE_COUNT` (src/book/registry.ts); `PageProps {active, side}`; `PageFrame` (SHELL may refine, keep props).
- Store (`useSite`): `opened`, `introDone`, `muted`, `bookOpen`, `spread`, `pageInSpread`, `atBackCover`, `view`,
  `cakeOpen` / `openCake()` / `closeCake()`, `candlesOut`, `cuts`, `replay()`.
- Bus: `celebrate {reason}`, `fireworks:show`, `confetti:burst {x,y}`, `confetti:cannons`, `balloons:release`, `flowers:burst {x,y}`.
- `sfx.play(name)`: pop, boom, crackle, whoosh, slice, paper, seal, chime, sparkle, blow, **page**.
- Cake: `@/cake/CakeView` (default, mounted once by SHELL at app level, shows when `cakeOpen`) and
  `@/cake/CakePreview` (default, used on s10 right page; fixed design-px size, clicking calls `openCake()`).
- Kit: `import { … } from '@/kit'` (KIT-A exports from src/kit/paper, KIT-B from src/kit/objects).

## Runtime rules
- Client-only APIs inside `'use client'` components; nothing touches `window` at module top level.
- **No runtime network fetches** (no CDN textures/HDRIs/fonts). Generate textures procedurally (scripts → `public/tex`).
- Dispose/cleanup on unmount (StrictMode double-mounts in dev).
- No dependency changes. No emoji in the UI chrome (the caption's ✨ is fine).
- `?skipintro=1` skips the envelope (QA); `?spread=N` opens the book at spread N (QA, SHELL).

## Verification loop — do it, don't ship blind
- Dev server already running at **http://localhost:3000** (never start/kill one).
- `node scripts/shot.mjs <url> .shots/<agent>/<name>.png [--w 1440 --h 900 --dpr 1|2 --wait 6000 --full --transparent --actions '<json>']`
  then **Read the PNG**. Actions: wait, click, move, drag, scroll, key, eval, shot, fps (see the script header).
- `/lab/spread?s=N` renders spread N flat (s=0 front cover, s=11 back cover, `&scale=1` for 1:1 design px).
- Put your reference frame and your screenshot side by side mentally — match the pin's density, layering, shadow
  softness, paper texture, type sizes. Iterate until a stranger couldn't tell yours from the pin's style.
- Typecheck: `npx tsc --noEmit -p . 2>&1 | grep -E "<your paths>"` → zero errors in your files.

## Final report (your return value, ≤ 250 words)
Files · how to see it · what's verified (screenshot paths) · known gaps · anything you need from another agent.

---

## SHELL — the app screen and the book engine
Build everything in "The screen" and "The book" above: `src/app/page.tsx` mounts (z-order bottom→top) the navy
backdrop, `<FxCanvas/>` (behind the book), the app chrome + book, `<Intro/>` (above, until `introDone`), `<CakeView/>`
(top). Page list sheet (magnifier), menu sheet (sound toggle → `setMuted` + `sfx.setMuted`; "replay the envelope" →
`replay()`), share, grid view, cover open/close, keyboard/drag/wheel, single-page mode, URL `?spread=N`. The intro
hands off when `introDone` flips: the closed cover scales/fades in (≈ 0.9 s) and the chrome fades in.
Lab `/lab/book` (book without intro). Verify desktop 1440×900 against `.ref/pin-screen.jpg` side by side, iPad
portrait 1024×1366, phone 390×844; measure turn smoothness with the `fps` action while dragging. Delete the old
`src/components/sections/**` and `src/components/ui/**` once page.tsx no longer uses them.

## KIT-A — the paper world (textures, paper, photos, marks)
Make the materials that make everything feel real, as React components with realistic shading (layered gradients,
pre-rendered textures, soft multi-layer drop shadows that differ by object thickness).
- `scripts/make-textures.mjs` (node + sharp, deterministic noise) → `public/tex/*.webp`: cream paper (fibres),
  cool white paper, kraft (fibres + flecks), newsprint, **crumpled red paper** (`wine`, light-baked creases),
  crumpled white, grid paper, lined notebook paper (blue lines, red margin, punched holes variant), gingham red,
  denim, red linen (book cover), felt (varsity), cardboard. 1024–2048 px, seamless where tiled. Run it.
- Components (export from `src/kit/paper/index.ts`): `Paper` (kind, torn edges on chosen sides with the white
  fibrous tear rim real torn coloured paper has, deterministic per `seed`), `Tape` (masking/washi, translucent,
  jagged ends), `Photo` (next/image + grade: 'vintage'|'bw'|'none', grain, `focus`), `Polaroid`, `InstantPrint`
  (Instax mini), `PhotoBoothStrip` (4 frames), `FilmStrip` (35 mm, sprockets, frame numbers, black or amber base,
  straight or diagonal), `NoteCard` (white/lined index card), `StickyNote`, `Receipt` (thermal paper, ragged edge),
  `Ticket` (stub with perforation), `NewspaperClipping` + `NewspaperPage` (masthead, columns, halftone photo),
  `LabelTape` (Dymo-style embossed), `Stamp` (postage, perforated) + `Postmark`, `Handwriting` (font, ink colour,
  slight per-line drift), `Doodle` (heart, arrow, circle, underline, star, scribble — wobbly ink SVG), `Sticker`
  (die-cut white border), `PressedFlower` (red flower, flat, with veins and translucency) + `DriedRose` (on stem),
  `Bow` (ribbon), `VarsityLetter` (chenille felt with stitched border), `FabricSwatch` (gingham/denim/bandhani with
  pinked edges), `PaperHeart`. Props are design px. Shadows via a shared `elevation(n)` helper.
- Lab `/lab/kit-a`: a showcase board of every component on cream paper. Compare to `.ref/spread-*.png` crops.

## KIT-B — vintage objects (photographic quality)
The pin's objects are real product cut-outs. Ours must read as real objects, not clip-art: build each as layered
SVG/CSS with careful lighting (specular highlights, ambient occlusion, bevels, material noise) — and/or render
them once in three.js offline into transparent PNGs in `public/props/` (a prop-studio page + `shot.mjs --transparent
--dpr 2`) when that looks more real. Each takes photos/labels as props. Export from `src/kit/objects/index.ts`:
`CrtTv` (photo on a curved screen with glass reflection + faint scanlines), `Vinyl` (grooves, sheen sweep, label),
`Cassette` (label, reels, screws, window), `CdDisc` (iridescent, photo print — for PHOTO DUMP), `Matchbook` and
`Matchbox` (red-tipped matches, printed cover/date, optional photo), `Locket` (gold heart, open, 2 photos),
`WaxSeal` (wine/red, embossed heart or initial), `Envelope` (small, sealed), `Clipboard` (metal clip, holds
children), `PhoneFaceTime` (modern iPhone, FaceTime UI over a photo, timer) + `MessageBubbles`, `SearchPage`
(the "Mimus" search parody), `MusicPlayer` ("now playing" card), `TearOffCalendar` (accepts live text),
`DigitalCamera` (silver compact with photo on its screen — pin spread 05), `HeartMap` (heart-shaped cut-out of a
stylised street map + red pin + label), `Diya` (lit clay lamp), `Dandiya` (pair of decorated sticks),
`BottleCap`, `Rosette` ("6 months" ribbon award). Lab `/lab/kit-b`: every object on cream paper.

## PHOTOS — make all photos usable and described
- Add the extra photos the user approved (they go in the public repo): everything in
  `/Users/pranavnair/Documents/Adobe/After Effects 2026/User Libraries/lkfndf/` (top level: *.JPG *.jpg *.HEIC
  *.png) and the `bdayy/` subfolder (lp_image 5/6.HEIC etc.) — `cp -p` into `photos-raw/`, **dedupe** (identical
  bytes, and visual duplicates like "FullSizeRender.JPG" = "FullSizeRender 2.JPG"), skip videos, skip anything that
  is a designed graphic/screenshot rather than a photo of them (look at it). Keep the 6 existing output names stable.
- Run `npm run photos` (fix the script if needed: stable names, `-2`/`-3` suffixes for same-day photos).
- LOOK at every photo (make small copies with `sips -Z 512` into .shots/photos/ and Read them). Fill
  `src/content/photos.ts`: static imports + id, date, month (by capture date; 12 Jun–30 Jun = june …), who
  (both/her/him/group/none — judge by appearance consistency across photos; "her" = Mimus, "him" = Pranav),
  orientation, focus (object-position), faces (% boxes, for locket/strip crops), a one-line factual desc, bestFor.
- Report a table: id · month · who · orientation · desc. Finish fast — the PAGES agents wait for you.

## INTRO — restyle the envelope to the pin's world; restyle FX
- `src/components/intro/**`: navy background (same as the app screen), a **cream/ivory paper envelope** (texture,
  realistic edges, soft shadow) sealed with a **deep-red wax seal** embossed with a heart and the word "ready?"
  (story.envelope.seal) — the seal is the button; a small vintage postage stamp + postmark; "for my babydoll" in
  `font-hand`; hint "tap the stamp". No black velvet, no pink, no bokeh. Click: seal cracks → flap opens → a cream
  invitation card rises ("You're invited to…", "the story of us", dates) → `setOpened(true)` + a gentle burst of
  pressed deep-red & cream petals (`flowers:burst`) → the stage fades into the app screen where the closed book cover
  appears → `setIntroDone(true)`. Keep `?skipintro=1` and `replay()` working. Reduced motion: crossfade.
- `src/lib/fx/**`: recolour/retune to the pin palette — flowers/petals → deep reds (wine/rosewood/cherry) + cream,
  fewer and more elegant; remove the hero wreath; no ambient petals at rest. Balloons → cream, cherry red, navy,
  gold foil. Confetti → paper confetti (cream, cherry, kraft, gold, navy). Fireworks → warm white, gold, cherry on the
  navy sky behind the book. FxCanvas sits behind the book (SHELL mounts it), transparent.

## PAGES-A / PAGES-B / PAGES-C — compose the spreads (start after KIT-A, KIT-B and PHOTOS finish)
Compose your spreads from the table above using `@/kit`, `@/content/photos`, `@/content/story`. Each page is a
640×960 absolute-positioned collage inside `PageFrame` (the frame gives you the cream paper; full-bleed papers on top
are fine). Study the matching `.ref/spread-XX.png` frames AND the kit labs first. Rules: dense, layered, slightly
rotated pieces with believable shadows and overlaps (tape over photos, photos over paper), every photo real,
handwriting legible at ~0.55 scale (body ≥ 22 design px in `font-hand`), month paragraphs verbatim from story.ts,
no empty-looking areas, no two spreads alike. Respect `active` for small entrance flourishes only (pages must look
complete when inactive). Verify each spread at `/lab/spread?s=N` (1440×900) and `&scale=1`, and in the real book.

## CAKE — rebuilt from zero (the last page)
All four complaints must be gone. You may delete v1 (`src/lib/cake/**`, `src/components/cake/**`, labs) and salvage
only what is genuinely good (e.g. a flame shader).
- **Where**: s10 right page shows `<CakePreview/>` — a pre-rendered transparent PNG of the new cake (render it from
  the live scene with `shot.mjs --transparent --dpr 2` into `public/cake/`) sitting on the paper with a soft contact
  shadow; click → `openCake()`. `<CakeView/>` (lazy, `next/dynamic`) = a full-screen view that grows out of the page
  (book + chrome fade/scale back), shows the live cake, and returns to the book on close. Nothing 3D loads before the
  reader reaches spread 9 (preload then).
- **Look — photographic, vintage, belongs in this scrapbook**: a classic **round vintage "Lambeth" cake**: cream
  buttercream, deep-red piping (shell borders top & bottom, side swags/garlands, small bows), glossy dark cherries with
  stems on top, "6 months" piped in red script on top (height/normal + colour map on the top surface — crisp,
  believable relief), six slim cream candles with real flames. It stands on a **white paper lace doily** on the cream
  scrapbook paper (the page is the table), with a couple of flat scrapbook props around it (a matchbook, a polaroid of
  them, a wax seal) casting real shadows; beyond the paper: the navy app background, which becomes the night sky
  for fireworks after the first cut. Light: big soft key from upper-left, gentle fill, warm; soft real shadows;
  candle glow when lit. NO coloured rim lights, no purple, no bokeh, no black plates. Camera ~40 mm, 30–38° above the
  horizon, slight DOF, subtle grain + warm vintage grade so it matches the photos.
- **Interior — red velvet**: deep red crumb (fine pores, soft variation), three slightly uneven layers of white
  cream-cheese frosting, the outer cream crust following sides & top, a faint crumb-coat line. Seamless with the outside.
- **Materials**: buttercream with subsurface feel (wrap diffuse + thickness tint), micro-noise + spatula marks, satin
  sheen; piping ridges from star-tip cross-sections; cherries high-gloss + deep translucent red; wax slightly
  translucent near flames. References: real patisserie photography. It must not look like a toy.
- **Cutting — precise and instant (no CSG)**: a drag across the cake = a **straight full cut** along the line through
  the stroke's start and end (least-squares fit), projected exactly onto the cake. While dragging: a live thin cut-line
  preview on the surface. On release: a small, real-scale cake knife plunges at one end and slices along the line
  (~0.45 s) then lifts out; the pieces part slightly (2–4% of the radius) so the cut faces show.
  Tech: each **piece** = cake ∩ convex region (half-planes from cuts). Render every piece by drawing the cake meshes
  with that piece's world-space **clipping planes** (cloned materials per piece). Close cut faces with **analytic
  caps**: vertical cap meshes along each cut edge of the piece polygon whose top follows the cake's analytic top
  profile (same function that built the cake, incl. the rounded edge), shaded with the interior material. Decorations
  (piping, cherries, candles, doily stays uncut) are clipped by the same planes and use the **back-face trick** (back
  faces drawn flat with the inside colour and the cap normal) — so everything cuts at any angle with zero lag. Each
  new cut splits every convex piece the line crosses (polygon clipping); pieces move by translation + rotation about Y.
- **Interaction**: drag on the cake = cut; drag on empty space = gentle orbit (yaw ±50°, pitch 22–50°);
  double-click/tap a piece = **serve** it onto a small white porcelain plate beside the cake, turned so its layered
  cut face faces the camera; undo; reset. "Make a wish": candles first — a white pill button "blow out the candles"
  (+ optional mic blow detection) → flames die, smoke curls. Two fingers can cut at once. Cut sound (`slice`), toast
  lines from story.cake.toasts, first cut → `bus.emit({type:'celebrate', reason:'cake-cut'})`.
- **UI**: white circular buttons with black glyphs like the app (undo, reset, close) and a handwritten white hint.
- **Performance**: 60 fps at DPR 2 on M-series, smooth on a recent iPhone; < 150k triangles; instanced piping;
  compile shaders before revealing; cutting does no heavy geometry work.
- Debug: `window.__cake = { cut([[x,z],[x,z]]), cutScreen([[x,y],[x,y]]), serve(i), undo(), reset(), blow(), relight(), stats() }`.
- Lab `/lab/cake`: CakeView open full-screen. Verify: hero shot, after 2 crossing cuts, a served slice close-up
  (the red-velvet layers must look delicious), mobile 390×844, fps while cutting.
