# Build Progress

Running log of what exists, what it does, and what comes next. Update this at
the end of each session so work can resume cold.

---

## Status — 30 Jul 2026

**Phase 1 (loading experience) complete. Phase 2 (splat viewer) built, one
thing unconfirmed.**

- `npm run dev` → http://localhost:5173 ✅ serving
- `npx tsc -b` → exit 0, no errors ✅
- `npm run build` → ✅ (loader 238 kB gzip, viewer split to its own 1.76 MB chunk)
- The real capture is wired up and downloads for real ✅
- **Open:** splats decode and the camera frames them correctly, but nothing
  paints under a software rasterizer. Needs one look on a real GPU. See
  *Known unknown* below.

<sub>Previously, 29 Jul: phase 1 shipped — the eight-scene loading script, the
interactive dot field, the real byte-progress bar and the ENTER gate.</sub>

---

## Session — 30 Jul 2026

### Backdrops, dealt per visit

Two motion fields now sit behind the loading screen, and **which one appears —
and how it turns — is drawn fresh on every visit**.

- `Vortex.tsx` — the Originkit "Tornado", vendored. WebGL2 particle vortex:
  240 strands on a pinched hyperboloid, 8 000 flickering dots riding them,
  comets that race the strands and knock dots out with a shockwave.
- `components/originkit/ui/blackhole.tsx` — the Originkit "Black Hole", pulled
  in with `npx originkit add blackhole`. Canvas accretion disk with Z-sorted
  particles occluding behind the event horizon. **Needs no Tailwind** despite
  the CLI's warning — it is zero `className`s, pure inline styles.
- `backdrop.ts` — deals one of the two per visit and randomises its motion and
  geometry (waist, twist, direction, speed; tilt, orbit, void position).
  Palettes are left alone deliberately: the screen should read differently each
  time, not look like a different site.
- `scrim` layer — holds the backdrop back where text lands (centre ellipse for
  the scenes, top and bottom bands for the HUD). Weighted per backdrop: the
  tornado is a wall of lit strands and needs 0.86, the sparse disk 0.55.
- `--muted` lifted `#6b6b6b` → `#a6a6a6`, and a shared `--lift` text-shadow, so
  secondary text survives a lit background.

### The sequence is dealt too

`useSceneDirector` no longer walks a fixed script. The eight entries are a
**pool**, shuffled per mount with equal neighbours swapped apart, and the copy
pools start at a random cycle offset — so which scene opens, what follows it,
and which lines you read all differ per visit.

### The viewer — `src/scene/`

- `SplatScene.tsx` — three + **Spark** (`@sparkjsdev/spark`), which reads `.spz`
  natively. WASD + drag-look + scroll via `SparkControls`, `R` resets, `esc`
  leaves.
- **Three resolutions, loaded in turn**: draft (0.9 MB) → compressed (41 MB) →
  full res `.ply` (460 MB). Each replaces the last on screen, so the picture
  only sharpens; the corner selector switches manually and shows live percent.
- Camera framing measures the **middle 92 % of splat centres**, not a bounding
  box — this capture's box is 400 units tall around a room a few units across,
  all outliers. That one number then sets camera distance, clip planes and fly
  speed, so any capture in any units frames itself.
- The lighter two come from the loading screen's memory, not the network.
- `PixelReveal.tsx` — the Originkit pixel dissolve, vendored, gated on the
  capture being up. Sits **under** the HUD and lifts after 4 s no matter what:
  a cover that hides its own way out is a trap.
- Bottom-left readout: splat count + the actual GPU string, so "nothing is
  visible" is an answerable question without a console.

### The capture is real now

- `models.ts` — the capture manifest verbatim, plus a dev/prod path switch.
- `assets.ts` — derives the download list from it. The loading bar reports
  genuine bytes (43 MB) instead of the simulated curve.
- `splats/` served at `/splats/` in dev by a middleware in `vite.config.ts`,
  kept out of `public/` so builds never copy half a gigabyte into `dist/`.
- `useAssetLoader` also keeps the `Blob`s. Object URLs are revoked when the
  loader unmounts; the blobs are what survive the hand-off.

### ENTER gate

Now the Originkit **Link Preview** — an underlined word that floats a still of
the destination on hover, leaning toward the cursor. Adapted with `onActivate`
so it opens the gate instead of navigating. Point `ME.poster` at a still when
one exists; until then it shows a placeholder panel rather than a broken image.

### Also

- **StrictMode removed.** It double-invokes effects, and the two that own a
  WebGL context answered by opening a second one and force-losing the first
  mid-init. Browsers cap live contexts and the effects it exists to catch are
  third-party ones we cannot make idempotent.
- Viewer is `lazy()`-loaded and prefetched during the loading screen, so
  Spark's 1.76 MB never blocks first paint.
- Dev shortcuts: `/?scene` skips the gate, `&sky=0` drops the skybox.

### Known unknown

Splats do not paint under headless SwiftShader. Everything around them checks
out — 85 000 splats decoded with sane coordinates, camera framing proved with a
test cube that renders fine in the same frame, SwiftShader reports every
extension Spark needs, and Spark disables its own frustum culling. The
remaining suspect is the software rasterizer failing Spark's GPU sort/readback,
which cannot be reproduced without a GPU. **Open `/?scene`, read the two lines
bottom-left.** If a real GPU is named, a splat count is shown, and the view is
still empty, Spark is the wrong renderer here and PlayCanvas' engine is the
next `.spz`-native option.

---

## Decisions locked

| Decision | Choice | Why |
|---|---|---|
| Stack | Vite + React 18 + TypeScript | Fastest dev loop; trivial to serve 300 MB+ splat assets; static deploy. No SSR fighting the WebGL canvas. |
| Copy strategy | Placeholders + TODO markers in one file | Nothing blocks on personal details. Swap ~15 strings in `copy.ts` and it is done. |
| Loading duration | Min 12 s, adaptive | Guarantees the full script plays. Holds to a scene boundary so no animation is cut mid-move; loops gracefully with fresh copy if the download is slower. |
| Landing page | The splat viewer | Built 30 Jul. `.site` placeholder is gone. |
| Splat renderer | Spark (`@sparkjsdev/spark`) | Reads `.spz` natively and is three-based. `@mkkellogg/gaussian-splats-3d` cannot read `.spz` at all, and the raw `.ply` is 460 MB. |
| Animation libraries | CSS / rAF / WebGL2, plus framer-motion | Only the vendored Link Preview needs it; nothing in the loading script does. |
| Progress bar | Real bytes, not a timer | Streaming reader reports actual arrived bytes; simulated curve only while the manifest is empty. |
| Opening sequence | Dealt per visit, not fixed | A portfolio people revisit should not replay identically. Order, backdrop and copy offset are all drawn at mount. |
| Splat storage | `splats/` outside `public/`, served by a dev middleware | `public/` is copied into `dist/` on every build, and half a gigabyte of point cloud has no business being copied anywhere. |

---

## Built

### Config (4 files)
- `package.json` — React 18, Vite 5, TS 5. Scripts: `dev`, `build`, `preview`.
- `vite.config.ts` — `assetsInlineLimit: 0` so splats are never inlined; `.splat`/`.ksplat`/`.ply` registered as assets.
- `tsconfig.json` — strict, `noUnusedLocals`, `noUnusedParameters`.
- `index.html` — Inter + JetBrains Mono; background painted pre-mount so there is no white flash.

### Copy — `src/loader/copy.ts`
Single source of every word on screen.
- `ME` object — name set to **Ricco Marcelino**; the other 7 fields are TODO placeholders, interpolated throughout.
- `BOOT_LINES` — 3 cycles of terminal boot text.
- `MORPH_WORDS` — 4 cycles of morphing word sets.
- `EXPLAINERS` — 3 cycles × 3 cards. The actual "why is this slow" content: what Gaussian splatting is, why geometry does not compress, the pose/retakes joke, the dial-up perspective line, the bell-curve fact.
- `MESH_WORDS`, `SPRING_WORDS` — interaction prompts as the content itself.
- `NUDGES` — 10 rotating lines telling visitors the screen is interactive.
- `FINALE` — 7 progress stage labels + ENTER strings; `FINALE_ASIDES`.
- `cycled()` helper — wraps any pool by cycle index forever.

### Text animation components — `src/loader/text/` (6)
| File | Technique | Interactive |
|---|---|---|
| `TextMorph.tsx` | SVG gooey `feColorMatrix` filter + pure CSS keyframes | — |
| `FlickerText.tsx` | Eased phase sequence (invisible/outline/filled) + per-letter stutter interval | — |
| `MeshText.tsx` | WebGL2, 96×40 vertex grid, per-vertex damped springs, chroma fringe shader | ✅ cursor drag |
| `SpringText.tsx` | Spring physics + stacked text-shadow chromatic trail | ✅ chase + click kick |
| `ScrambleText.tsx` | rAF glyph-noise decode, left to right | — |
| `TypeLines.tsx` | Sequential typewriter + blinking block caret | — |

Ported from the supplied Originkit components: `TextMorph`, `MeshText`,
`SpringText` — de-Framer'd, given real props, pointer tracking moved to window
level so words react anywhere on screen. `FlickerText` was written fresh (the
supplied source was truncated) but keeps the same phase model.

### Systems — `src/loader/`
- **`useSceneDirector.ts`** — the `SCRIPT` pool (8 entries) + adaptive timing. *Dealt fresh per mount* (30 Jul). Advances only at boundaries; enters finale at the first boundary past 12 s *and* after assets finish; wraps to the first `loopable` entry with `cycle + 1` when the download outlasts the script.
- **`useAssetLoader.ts`** — streaming `ReadableStream` reader, per-asset byte accounting, `Content-Length` reconciliation, gzip overshoot guard, failed-asset guard (a 404 cannot wedge the bar at 99 %), object URLs *and* retained blobs, rAF-smoothed output value. Falls back to a shaped simulation curve when the manifest is empty.
- **`assets.ts`** — the download manifest, derived from `models.ts`. Real now: draft + compressed + skybox, 43 MB.
- **`models.ts`** — the capture manifest verbatim, with a dev (`/splats/`) vs prod (CDN) path switch.
- **`backdrop.ts`** — deals one randomised motion field per visit.
- **`InteractiveField.tsx`** — canvas dot grid, cursor repulsion, expanding click ripples, brightness keyed to progress. Flat `Float32Array` offsets, zero per-frame allocation, coarser grid under 700 px.
- **`Explain.tsx`** — explainer card; heading decodes, body follows a beat later.
- **`Finale.tsx`** — real progress bar, 40 tick marks, MB counter, stage label, ENTER gate (unlocks only on `done && dwelled && progress > 0.995`).
- **`LoadingScreen.tsx`** — composes all four layers; HUD with corner metadata, the nudge ticker, and a hairline bottom-edge progress line; exit bloom transition.

### Shell
- `src/index.css` — all styling, design tokens at top (`--accent` acid green `#C6F24E`, `--pink`, `--cyan`, `--lift` text-shadow), full `prefers-reduced-motion` handling.
- `src/App.tsx` — loader → viewer handoff, viewer `lazy()`-loaded and prefetched. `esc`/back returns to a freshly dealt loading screen.
- `src/main.tsx` — React root. No StrictMode, on purpose — see 30 Jul notes.
- `.gitignore` — `node_modules`, `dist`, `.originkit/`, and **all splat files** including `splats/` (too large for git).

---

## Scene running order

There isn't one any more. The eight entries below are a **pool**; the order,
the opener and the copy offset are dealt at mount, so no two visits read alike.

| Scene | ms | What |
|---|---|---|
| `boot` | 3000 | terminal |
| `flicker` | 2200 | the name, neon |
| `explain` ×3 | 3400 | the explainer cards |
| `morph` | 3400 | gooey word morph |
| `mesh` | 3800 | WebGL drag |
| `spring` | 3400 | cursor chase |

Timing rules are unchanged: scenes only turn over at a boundary, and the finale
is entered at the first boundary past **12 s** *and* after the assets land.

→ **finale** (min 2.4 s dwell) → ENTER

---

## Next up

### Immediate — blocking
- [ ] **Open `/?scene` on a real GPU** and read the bottom-left readout. This is
      the one thing standing between "built" and "working". If it is empty with
      a real GPU named, swap Spark for PlayCanvas' engine.

### Immediate — yours, not code
- [ ] Fill in the remaining `ME` fields in `src/loader/copy.ts`. Note
      `sceneSizeMb` still says **300** while the loader now counts to **43** —
      the explainer copy quotes it, so it reads as a contradiction on screen.
- [ ] Drop a still of the capture in `public/` and point `ME.poster` at it, so
      hovering ENTER previews the room instead of a placeholder.
- [ ] Review the jokes in `EXPLAINERS` — they are written in a voice, and the
      voice should be yours.

### Phase 2 — finishing the viewer
- [ ] Camera constraints so visitors cannot fly out of the room and lose it.
- [ ] Decide what the full-res `.ply` costs in memory on a mid-range machine —
      460 MB of file is several times that once decoded, and it currently loads
      automatically after the compressed one.
- [ ] Production splat hosting: the CDN paths work, but confirm they are stable
      and consider a bucket of your own.
- [ ] Mobile: Spark handles touch, but the 41 MB tier may be the ceiling there.

### Phase 3 — the rest of the site
- [ ] Info pages with scroll animations.
- [ ] Routing, and whether the loader runs once per session or once per visit
      (`sessionStorage` gate) — worth weighing against the per-visit dealing,
      which exists precisely so a repeat visit is still worth watching.

### Polish backlog
- [ ] Mobile pass — the WebGL mesh scene needs touch-drag testing on a real device.
- [ ] Test the loader against a genuinely throttled connection to confirm the cycle-looping copy reads well on pass 2 and 3.
- [ ] Consider audio on ENTER (needs the click as the user-gesture unlock — the ENTER gate already provides it).
- [ ] Trim the viewer chunk: 1.76 MB gzip is Spark's inlined WASM, and it is
      prefetched rather than blocking, but it is still a lot.
