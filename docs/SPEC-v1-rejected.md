# Mimus · 6 Months — build spec (shared by every agent)

## The gift
A one-page Next.js site: a 6-month anniversary gift (12 Jun → 12 Dec 2026) from Pranav to his girlfriend **Mimus** (pet name "babydoll"). She opens it **tonight**, on a laptop or a phone. It must feel luxurious, cinematic, romantic and expensive — like a high-end creative studio made it. **Pink & black.** Smooth: 60 fps on an M-series MacBook, graceful on a modern phone.

Flow of the page:
1. **Envelope intro** (full-screen overlay): black velvet stage, sealed envelope; the wax-seal **stamp** says "ready?". Click → seal cracks, flap opens, invitation card slides out, **flowers burst everywhere**, overlay dissolves into the site.
2. **Hero**: "Happy 6 Months" + "Mimus" (script), dates, live counter since 12 Jun 2026; 3D flowers from the burst settle into a wreath around the title.
3. **Timeline**: 7 chapters, June → December. June–November each have one photo; **December has NO photo** (typographic chapter). Each chapter: numeral, month, kicker, title, body, note.
4. **Cake**: an ultra-realistic interactive Three.js cake. Blow out 6 candles (one per month), then **cut it with the mouse/finger — the cut follows the exact stroke** and reveals a realistic layered interior; pieces can be pulled apart and served. Balloons, confetti and fireworks pop in the background.
5. **Finale**: love note + signature, fireworks, buttons to relaunch fireworks / replay the envelope.

A fixed, transparent **global FX canvas** sits behind the content for the whole page (petals, balloons, confetti, fireworks), driven by the event bus.

## Design language
- Tokens (Tailwind v4, see `src/app/globals.css`): `ink #070406` (page bg), `night #0e070b`, `plum #1a0b13`, `rose #ff5fa2`, `hotpink #ff2e88`, `blush #ffd3e4`, `petal #f6a9c9`, `gold #e8c48a`, `champagne #f3dfc1`; easing `ease-luxe`. Pink is the light, black is the stage, gold only as a sparing accent (foil, hairlines).
- Fonts (classes): `font-display` Cormorant Garamond (headings/body, lovely italics) · `font-script` Pinyon Script (names, flourishes — use BIG) · `font-sans` Manrope (tiny uppercase eyebrows with wide tracking, UI) · `font-bodoni` Bodoni Moda (numerals, dates).
- Texture & depth: soft pink glows and vignettes, hairline gold rules, real shadows, parallax. Body already has subtle film grain (`.grain`). Nothing flat or template-like. No emoji in UI.
- Motion: GSAP (+ ScrollTrigger, `@gsap/react` `useGSAP`) with expo/power3 easing, 0.8–1.6 s. `prefers-reduced-motion` → reduce, never break.
- Mobile is first-class: everything works at 375×812, including touch cutting.

## Stack — already installed. Do NOT add/remove dependencies or edit package.json.
next 16.5 (App Router, Turbopack; this Next is newer than your training data — if an API errors, read `node_modules/next/dist/docs/`), react 19.3, TypeScript, tailwindcss 4, three 0.187 (`three/addons/...`), @react-three/fiber 9, @react-three/drei 10, @react-three/postprocessing 3 + postprocessing 6, three-bvh-csg 0.0.19 + three-mesh-bvh 0.10, gsap 3.15 + @gsap/react, lenis, zustand 5. Dev: puppeteer-core, sharp, @types/three.

## Shared contracts (exist now — read them; do not change their signatures)
- `src/content/story.ts` — ALL copy, chapters and photo imports (`StaticImageData`). Never hardcode copy elsewhere.
- `src/lib/bus.ts` — typed event bus `bus.emit(e) / bus.on(fn)`: `flowers:burst`, `confetti:cannons`, `confetti:burst`, `fireworks:show`, `balloons:release`, `celebrate`.
- `src/lib/store.ts` — zustand `useSite`: `opened`, `introDone`, `muted`, `candlesOut`, `cuts`, `replay()`.
- `src/lib/audio/sfx.ts` — `sfx.unlock() / play(name, opts) / setMuted()` (stub now; FX implements).
- `src/lib/cake/types.ts` — cake model contract between CAKE-LOOK and CAKE-CUT (read the comments carefully).
- `src/app/layout.tsx`, `globals.css`, `next.config.ts` — shared; don't edit (CSS Modules / Tailwind inside your own folder instead). If a shared file truly needs a change, say so in your final report.

## File ownership — only write inside your own paths (read anything)
| Agent | Owns |
|---|---|
| CAKE-LOOK | `src/lib/cake/model/**`, `src/lib/cake/shaders/**`, `src/components/cake/CakeStage.tsx`, `src/app/lab/cake-look/**` |
| CAKE-CUT | `src/lib/cake/cut/**`, `src/components/cake/CakeExperience.tsx`, `src/components/cake/ui/**`, `src/components/cake/Knife*.tsx`, `src/app/lab/cake/**` |
| FX | `src/lib/fx/**`, `src/lib/audio/**`, `src/components/fx/**`, `src/app/lab/fx/**` |
| INTRO | `src/components/intro/**`, `src/app/lab/intro/**` |
| SECTIONS | `src/app/page.tsx`, `src/components/sections/**`, `src/components/ui/**` |

All five agents work **at the same time** in this folder. Files other agents import from you (`buildCake`, `CakeStage`, `CakeExperience`, `FxCanvas`, `Intro`, `sfx`) already exist as placeholders: keep them compiling at every moment (build new code in new files, switch the export over when it works).

## Runtime rules
- WebGL / DOM APIs only in client components (`'use client'`), never at module top level (SSR). Default-export the entry components.
- **No runtime network fetches**: no CDN HDRIs (no drei `Environment preset=`/`files=`), no remote textures/fonts/models. Generate everything procedurally (drei `<Environment>` + `<Lightformer>`, canvas textures, GLSL noise, procedural geometry).
- Clean up on unmount (dispose geometry/materials/textures/render targets, remove listeners, kill tweens). React StrictMode double-mounts in dev.
- Performance: pause rendering when off-screen/tab hidden, clamp DPR (cake ≤ 2, FX ≤ 1.5), degrade on weak GPUs (drei `PerformanceMonitor`) and small screens. Honour `?quality=low|medium|high` to force quality (QA).
- `?skipintro=1` skips the envelope (QA). Dev debug hooks: `window.__bus` (exists), `window.__cake` (CAKE-CUT), `window.__lenis` (SECTIONS).

## Verification loop — do it, don't ship blind
- A Next dev server is ALREADY running at http://localhost:3000 — use it; never start/kill another. Iterate on your lab route.
- Screenshot + interact headlessly with system Chrome (separate profile, safe to run in parallel):
  `node scripts/shot.mjs <url> .shots/<agent>/<name>.png [--w 1440 --h 900 --dpr 1 --wait 6000 --full --actions '<json>']`
  then **Read the PNG** to look at it. Actions: `wait{ms}`, `click{x,y}`, `move{x,y}`, `drag{path:[[x,y],…],ms}`, `scroll{y}`, `key{key}`, `eval{js}`, `shot{path}`, `fps{ms}` (see header of scripts/shot.mjs). It prints the GPU renderer + console errors. First compile of a new route can take 20–60 s: use a generous `--wait`.
- Typecheck your files: `npx tsc --noEmit -p . 2>&1 | grep -E "<your paths>"` → zero errors in your files (others may be mid-edit).
- Look critically at your screenshots several times while working (desktop 1440×900 AND mobile 390×844). Ask: "would this fool someone into thinking it's real / made by a top studio?" Fix whatever looks fake, flat, cheap or broken.
- Speed matters (she opens it tonight): get a complete, working version first, then spend the rest on realism and polish.

## Final report (your return value), ≤ 250 words
Files you built · how to drive/test it · what's verified (with screenshot paths) · known gaps · any change needed in shared files or from another agent.

---

## CAKE-LOOK — the most realistic cake ever rendered in a browser
Photography-grade patisserie product shot: black set, pink rim light, glossy chocolate, satin buttercream.
- **Model** (`buildCake(opts): CakeModel`, rest space per types.ts): two tiers on a thin gold cake board, on a glossy black pedestal cake stand with a fine gold rim (stand/board/table = `fixtures`). Bottom tier r = 1.0, y 0 → 0.85; top tier r ≈ 0.68, y 0.85 → ≈1.57. Fill `dims` truthfully.
- **Exterior buttercream**: pink, smooth-scraped with faint horizontal spatula marks and tiny imperfections, soft satin sheen, ombré (deeper rose at each tier's base → blush at its top). Rounded top edges (fillet ≈ 0.035) — no CG-sharp edges.
- **Ganache drip** on the top tier: near-black glossy dark chocolate (clearcoat, crisp reflections) — a pool on top and irregular drips of varied length with bulbous rounded ends. (Optional finer drip on the bottom tier.) Implement as an analytic 2D SDF on the tier side (shared by geometry displacement + material mask) so geometry and shading agree.
- **Piping**: twisted rope / shell border at the base of each tier (star cross-section swept & twisted around a circle); piped **rosettes** (open-star swirl, 2–2.5 turns) on top & on the bottom-tier ledge.
- **Decorations**: fresh raspberries (drupelet clusters, slight translucency) & blackberries, pink macarons (feet + filling), glossy dark-chocolate shards/discs, gold leaf flakes, gold dragées. Arrange like a pastry chef would: generous crescent on the top tier, rhythm of rosettes + berries on the ledge.
- **6 candles** (one per month): slim, pink/black spiral stripes, slightly melted top, wick. Flames: layered emissive shader (blue base, white-yellow core, orange tip, flicker, sway), warm flickering light, bloom. `blowOut()`: flames die in ~0.4 s, then thin curling smoke wisps for ~3 s; `relight()` reverses. Candles are `attachments` (anchor at their base inside the top tier).
- **Interior — the cut reveal, the most important part**: per tier, horizontal layers with gently wavy boundaries: dark cocoa sponge (deep brown-black, visible crumb — 3D cellular-noise pores, darker cavities, micro-normal), pink strawberry buttercream (smooth, tiny air bubbles), thin glossy raspberry jam (deep magenta, seed specks); sequence sponge/cream/jam/sponge/cream/sponge; plus the outer buttercream crust that follows the tier side & top (from radial distance / height, so ANY cut shows the crust ring correctly), ganache cap on the top tier, gold board under. The same analytic GLSL functions drive exterior & interior so they meet seamlessly. Decorations get matching interiors (rosette → buttercream, berry → berry flesh, macaron → shell + filling, chocolate → chocolate).
- **Tech**: `MeshPhysicalMaterial` + `onBeforeCompile` (object-space `position` → varying; albedo/roughness/clearcoat/normal in fragment) with shared GLSL in `src/lib/cake/shaders/`. Procedural geometry in TS; every part closed/watertight, attributes `position` + `normal` ONLY (delete `uv`); assert in dev that boundary-edge count is 0 after `mergeVertices` on position. Triangle budget for parts: high ≈ 250k, medium ≈ ½, low ≈ ¼.
- **`CakeStage`** (default export; goes INSIDE a `<Canvas>` that CAKE-CUT owns): background (deep black seamless with a soft magenta-pink gradient glow + out-of-focus bokeh fairy lights), environment = drei `<Environment resolution={256}>` with `<Lightformer>`s (large soft top box, pink rim back-left, white strip back-right, warm fill), key light with soft shadows, contact shadow under the stand, post (`@react-three/postprocessing`: N8AO for crevices, mipmap Bloom for flames/gold, SMAA, subtle Vignette/Noise, Neutral/AgX tone mapping). Export `CAKE_CAMERA` {position, target, fov} framing the cake nicely at 16:9 and portrait. Prop `quality`.
- **Lab `/lab/cake-look`**: (a) hero shot of the full cake; (b) the cake with a 90° wedge removed via three-bvh-csg SUBTRACTION (brush material = each part's `interior`) so the layered interior is visible — this proves CSG compatibility. Screenshot both; iterate until it looks like a photo.

## CAKE-CUT — precise, physical cutting
The knife goes exactly where the pointer goes.
- **`CakeExperience`** (default export, client) fills its parent (`relative h-full w-full`): `<Canvas shadows dpr={[1,2]} gl={{ antialias:false, powerPreference:'high-performance' }}>` + `<CakeStage quality>` (CAKE-LOOK) + the cake pieces + knife + controls, and a DOM overlay UI. Build the cake with `buildCake({quality})`. The placeholder model exists now; the real one lands while you work — **re-test with the real one before finishing** (it will be much denser, and decorations/attachments will exist).
- **Candles first**: a "Make a wish" step — button `story.cake.wishButton` (+ optional "use mic": getUserMedia, sustained loud low-frequency energy ≈ 0.4 s = blow; only on tap; graceful if denied) → `candles.blowOut()`, `sfx.play('blow')`, `useSite.setCandlesOut(true)`, `bus.emit({type:'celebrate', reason:'candles-out'})`. Cutting is allowed anytime (hint copy guides the order).
- **Knife mode** (default): pointer-drag across the canvas draws a cut. Live: a realistic 3D cake knife (long stainless blade — metallic, roughness ≈ 0.18, crisp env highlights — black handle with pink accent) follows the pointer: blade vertical, edge down, oriented along the stroke, tip just sunk into the surface; a thin guide line is drawn along the projected path on the cake.
- **Projection**: raycast each pointer sample against the current piece meshes → world hit; on a miss, intersect the plane y = last hit y (or top of the bottom tier). Keep the XZ path; resample ≈ 0.01, simplify (RDP ε ≈ 0.004) to ≤ 48 points; if the stroke starts/ends outside the cake footprint, extend the ends by 0.2 so the cut fully exits. A stroke that starts/ends INSIDE the cake makes a partial slit (realistic).
- **Cut on release**: animate the knife sweeping down and along the path (350–600 ms) while you:
  - Build the brush: a thin vertical ribbon solid from the XZ polyline (kerf ≈ 0.006; y from −0.1 to top + 0.3), one closed watertight mesh (mitred joins with a miter limit; split the stroke at turns > 100°).
  - For every part of every piece whose AABB intersects the brush: brush into that piece's local frame (pieces only translate + rotate about Y), `Evaluator.evaluate(partBrush, knifeBrush, SUBTRACTION)` with `attributes = ['position','normal']`, `useGroups = true`; set the knife brush's material to that part's `interior` before each evaluate so the new faces get it; map result groups → material array. Never recompute smooth normals across the cut.
  - Split results into connected components (merge by position with epsilon → union-find over triangles); drop slivers.
  - Regroup into pieces: each `tier` component of the bottom tier is a root; other tier components join the root they rest on (raycast down from the centroid); decoration components + attachments join the closest piece beneath/around them.
  - Through-cuts: spring the new pieces apart ≈ 0.02 along the stroke normal so a hairline gap shows (AO makes it read). Slits stay closed.
  - Budget < 150 ms per cut on M-series at high quality: only intersecting parts, reuse BVHs, chunk heavy work across frames so the knife animation never hitches.
- **Move mode**: drag a piece to slide it on the stand plane (lifted slightly while dragging; constrain to the stand radius). **Double-click/double-tap a separated piece → serve**: it lifts in a smooth arc onto a small black dessert plate beside the stand (plates added as your fixtures), turned so the cut face faces the camera.
- **Orbit**: right-drag / two-finger, or Rotate mode — OrbitControls with damping, polar 20°–75°, distance clamps, no pan, NO wheel zoom (the page must keep scrolling) — zoom with ± buttons, ctrl/⌘+wheel, or pinch.
- **Both of us can cut**: track pointers by `pointerId`; two fingers on a touchscreen can each draw a cut (two knives); cuts queue.
- **Toolbar** (DOM, glass-black pill, pink accents, inline-SVG icons): Knife · Move · Rotate · Undo · Reset · Make a wish / Relight, plus a hint line (`story.cake.cutHint`) and a slice counter. Keys: K / M / R, ⌘/Ctrl+Z undo, Esc cancels a stroke. Toasts from `story.cake.toasts` after each cut.
- After each through-cut: `sfx.play('slice')`, `useSite.addCut()`; first cut → `bus.emit({type:'celebrate', reason:'cake-cut'})`; later cuts → `bus.emit({type:'confetti:burst', x, y})` at the cut's screen position.
- Undo (stack of piece snapshots) and Reset (rebuild). Pause rendering when off-screen (IntersectionObserver → `frameloop`).
- Touch: `touch-action: none` on the canvas; the parent leaves page margins on mobile so the page still scrolls.
- **Dev hook**: `window.__cake = { cutXZ(points:[x,z][]), cutScreen(points:[x,y][]), undo(), reset(), pieces(), blowOut(), relight(), stats() }`.
- **Lab `/lab/cake`**: full-viewport CakeExperience. Verify with `drag` actions and screenshots: straight cut, curved cut, two crossing cuts → a wedge you move and serve, partial slit, undo, reset, mobile size.

## FX — hyper-real celebration effects
Vanilla three.js systems in `src/lib/fx/**` (framework-agnostic, reusable in any scene: `{ object3d, update(dt, t), trigger…(), dispose() }`), mounted by the global canvas.
- **`FxCanvas`** (default export, client): `fixed inset-0 pointer-events-none`, transparent (alpha). z-index from the store: `z-[60]` from `opened` until `introDone` (the flower burst plays over the dissolving envelope), then `z-0` behind content (content is `relative z-10`; body bg is ink). DPR ≤ 1.5; pause when the tab is hidden. Listens to `bus`:
  - `flowers:burst {x,y}` → 3D flower explosion from that screen point: 120–200 procedural flowers (roses in pink / blush / deep magenta + a few near-black "Black Baccara" roses, peonies, small blossoms) + 600+ petals flung outward with spin, drag and gravity; most tumble off-screen. ~24 flowers fly into a **wreath / crescent framing the hero title** (upper-middle of the first viewport), land with a spring settle and gentle bob; the wreath scrolls with the page (offset by scrollY) and fades once the hero is passed.
  - Ambient: a few petals (20–40) always drifting slowly; none in reduced motion.
  - `balloons:release {count}` → latex balloons float up from below (pink pearl with subtle iridescence, glossy black, blush, a big chrome rose-gold foil "6"), curly ribbon strings (verlet), sway/rotation, backlit translucency (faked). Clicking a balloon (window `pointerdown` + raycast; ignore clicks on buttons/links/inputs/the cake canvas) **pops** it: latex shreds, a flash, a confetti puff, `sfx 'pop'`. A few auto-pop now and then. Confetti-filled clear balloons are a bonus.
  - `confetti:cannons` / `confetti:burst {x,y,count}` → instanced confetti: paper and metallic-foil rectangles, circles, little hearts, curled streamers; two-sided shading, realistic flutter (tumbling, orientation-dependent drag, sway); pink / hotpink / blush / black / gold / white.
  - `fireworks:show {durationMs, intensity}` → rockets with sparkle trails rising from the bottom; shells: peony, chrysanthemum (trails), gold willow (falling glitter), **pink hearts**, ring, crossette, strobing crackle; hot-white → colour → ember cooling; motion-streaked particles (instanced quads stretched along velocity), additive blending + bloom, faint lit smoke, brief sky glow; `sfx 'whoosh'/'boom'/'crackle'` with distance delay. Default 9 s.
  - `celebrate {reason}` → orchestrated combo (confetti cannons + balloons + fireworks; `cake-cut` is the big one).
- **Procedural rose**: petals as curved, cupped, edge-curled surfaces placed by golden angle with growing size/openness; velvet `MeshPhysicalMaterial` (sheen), per-vertex colour gradient (darker at base). 3–4 variants, drawn with `InstancedMesh`.
- **`src/lib/audio/sfx.ts`** — WebAudio synthesis, no files: pop, boom (deep, distance low-pass), crackle, whoosh, slice (soft knife swish + squish), paper (rustle), seal (wax crack), chime (soft bell arpeggio), sparkle, blow. Master gain; obeys `useSite.muted` + `setMuted`; `unlock()` on first gesture; cap concurrent voices. Tasteful, not cartoonish.
- **Lab `/lab/fx`**: buttons for every event over a mock dark page. Screenshot mid-burst / mid-firework / balloons.

## INTRO — the first ten seconds
Luxury wedding-invitation unboxing.
- **`Intro`** (default export, client): fixed full-screen overlay `z-50` until `introDone`; locks page scroll while visible (`document.documentElement.style.overflow='hidden'` + `window.__lenis?.stop()`); honour `?skipintro=1` (set opened + introDone immediately) — keep that behaviour from the stub.
- **Stage**: deep black velvet (layered radial gradients + slow drifting pink/gold dust motes), soft spotlight; eyebrow `story.envelope.toLine`, and the hint `story.envelope.hint` fading in after ~1.5 s.
- **Envelope** (CSS 3D + SVG, not WebGL): seen from the back, landscape ≈ 4:3, responsive (≤ 620 px wide desktop, ≈ 88 vw mobile). Black textured paper (SVG feTurbulence + lighting fibre, faint sheen), gold-foil hairline, visible paper edges/thickness, soft contact shadow; recipient "Mimus" in script on the front? (we see the back — put a small gold-foil "Mimus" on the flap or a tag). Triangular flap with softly rounded tip; blush liner with a tiny heart/floral pattern visible when open. Gentle 3D tilt toward the cursor + breathing.
- **The STAMP (the CTA)**: glossy pink **wax seal** at the flap tip, embossed (SVG lighting) with a heart and the word "ready?" (`story.envelope.seal`) in script; irregular wax rim; specular highlight; hover lift + glow pulse; `<button aria-label="Open the invitation">`, keyboard Enter/Space. Also a small decorative **postage stamp** (perforated edges, rose illustration, `story.envelope.stamp`, inked postmark) in a corner — clicking it opens too.
- **Sequence** (GSAP timeline ≈ 3.8 s; a second click fast-forwards): `sfx.unlock()`; seal presses then cracks into 2–3 wax pieces that fall away (`sfx 'seal'`); flap rotates open (hinge at the top, z-order flips past 90°; `sfx 'paper'`); the invitation card (warm-white card, gold-foil type from `story.envelope.card`) slides up out of the envelope and grows toward the viewer; at its peak → `useSite.setOpened(true)` + `bus.emit({type:'flowers:burst', x, y})` from the envelope mouth + `sfx 'chime'`; the stage dissolves (fade + blur + scale) revealing the hero; then `setIntroDone(true)` and unmount. Reduced motion: simple crossfade.
- **Lab `/lab/intro`**: Intro over a placeholder page; also mount `<FxCanvas/>` (stub now, real later) so you can see the burst once FX lands. Screenshot closed state, mid-open, card-out.

## SECTIONS — the editorial, cinematic scroll story + page composition
- **`src/app/page.tsx`**: `<FxCanvas/>` + `<Intro/>` + your client `<Experience/>` (`src/components/sections/Experience.tsx`) containing: Lenis smooth scroll synced with GSAP ScrollTrigger (expose `window.__lenis`; stopped until `introDone`), `Hero`, `Timeline`, `CakeSection`, `Finale`, `SoundToggle`. Content wrapper `relative z-10`; sections have NO opaque backgrounds (the FX canvas lives behind) — use alpha gradients/vignettes only.
- **Hero** (100svh): eyebrow dates; "Happy 6 Months" (display serif, huge, airy tracking); "Mimus" (script, giant, pink with a slow gold-foil sheen sweep); tagline; live counter (days · hours · minutes · seconds since `story.start`, Bodoni numerals, ticking); scroll cue. Choreographed reveal (staggered letters/lines) when `introDone` flips. Keep space around the title — the FX flower wreath frames it.
- **Timeline**: 7 chapters, each a near-full-height scene; alternate photo left/right on desktop, stacked on mobile. Giant outlined month word behind (parallax), numeral I–VII in Bodoni, kicker in tracked caps, title in display serif, body in Cormorant 19–22 px with generous leading, note in pink italic/script. Photos via `next/image` (`placeholder="blur"`, correct `sizes`, `quality={90}`), **intrinsic aspect ratio preserved** — frames adapt: 3:4 portraits, tall 9:16 / 9:19.5 phone shots (cap height ≈ 78vh so they never become enormous), 4:3 landscape (wider). Frame: black matte + gold hairline + soft pink glow, subtle tilt on hover (desktop). Reveal with a clip-path wipe + slight scale, text lines rising. A thin glowing pink thread runs down the timeline with a heart that travels with scroll progress. **December (no photo)**: a typographic centrepiece (huge "12·12", birthday flourish, the paragraphs set like a handwritten-feel letter) that leads into the cake.
- **CakeSection** (client): heading from `story.cake` (eyebrow, "Make a wish", sub) + a big stage (desktop height ≈ min(86vh, 900px), width up to 1400px, `rounded-[28px]`, black with a soft inner pink glow border) rendering `CakeExperience` via `next/dynamic(() => import('@/components/cake/CakeExperience'), { ssr:false, loading: <elegant skeleton> })`. Mobile: ≈ 72vh tall with 12px side margins so the page can still be scrolled.
- **Finale**: `story.finale` — love note, signature (`story.from`) in script, buttons "Light up the sky again" (`bus fireworks:show`) and "Open the envelope again" (`useSite.replay()` + scroll to top). On entering view (once): `bus.emit({type:'fireworks:show'})` + `balloons:release`.
- **SoundToggle**: small fixed pill bottom-right → `useSite.setMuted` + `sfx.setMuted`.
- Ornaments: custom inline-SVG floral flourishes and dividers (fine line art), gold hairlines.
- Look at the photos (make small copies with `sips -Z 500 <in> --out .shots/sections/<n>.jpg` and Read them) before designing frames; prefer no cropping.
- Verify at `http://localhost:3000/?skipintro=1` (desktop + mobile, full-page screenshots and scroll positions).
