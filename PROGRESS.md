# Build Progress

Running log of what exists, what it does, and what comes next. Update this at
the end of each session so work can resume cold.

---

## Status — 29 Jul 2026

**Phase 1 (loading experience) is complete and running.**
Landing page past the gate is intentionally empty, by decision.

- `npm run dev` → http://localhost:5173 ✅ serving
- `npx tsc -b` → exit 0, no errors ✅
- Repo: public, pushed to the `RiccoMarcelino` account ✅

---

## Decisions locked

| Decision | Choice | Why |
|---|---|---|
| Stack | Vite + React 18 + TypeScript | Fastest dev loop; trivial to serve 300 MB+ splat assets; static deploy. No SSR fighting the WebGL canvas. |
| Copy strategy | Placeholders + TODO markers in one file | Nothing blocks on personal details. Swap ~15 strings in `copy.ts` and it is done. |
| Loading duration | Min 12 s, adaptive | Guarantees the full script plays. Holds to a scene boundary so no animation is cut mid-move; loops gracefully with fresh copy if the download is slower. |
| Landing page | Empty for now | Only the loading screen and its animations are in scope this phase. |
| Animation libraries | None | CSS keyframes / raw rAF / WebGL2 only. Three runtime deps total. |
| Progress bar | Real bytes, not a timer | Streaming reader reports actual arrived bytes; simulated curve only while the manifest is empty. |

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
- **`useSceneDirector.ts`** — the `SCRIPT` array (8 entries) + adaptive timing. Advances only at boundaries; enters finale at the first boundary past 12 s *and* after assets finish; wraps to the first `loopable` entry with `cycle + 1` when the download outlasts the script.
- **`useAssetLoader.ts`** — streaming `ReadableStream` reader, per-asset byte accounting, `Content-Length` reconciliation, gzip overshoot guard, failed-asset guard (a 404 cannot wedge the bar at 99 %), object-URL retention, rAF-smoothed output value. Falls back to a shaped simulation curve when the manifest is empty.
- **`assets.ts`** — the download manifest. Currently `[]` → simulated mode.
- **`InteractiveField.tsx`** — canvas dot grid, cursor repulsion, expanding click ripples, brightness keyed to progress. Flat `Float32Array` offsets, zero per-frame allocation, coarser grid under 700 px.
- **`Explain.tsx`** — explainer card; heading decodes, body follows a beat later.
- **`Finale.tsx`** — real progress bar, 40 tick marks, MB counter, stage label, ENTER gate (unlocks only on `done && dwelled && progress > 0.995`).
- **`LoadingScreen.tsx`** — composes all four layers; HUD with corner metadata, the nudge ticker, and a hairline bottom-edge progress line; exit bloom transition.

### Shell
- `src/index.css` — all styling, design tokens at top (`--accent` acid green `#C6F24E`, `--pink`, `--cyan`), full `prefers-reduced-motion` handling.
- `src/App.tsx` — loader → site handoff. Empty landing page with a **replay** button so the sequence can be re-watched without a refresh.
- `src/main.tsx` — React root.
- `.gitignore` — `node_modules`, `dist`, and **all splat files** (too large for git).

---

## Scene running order

Boundaries: **3.0 / 5.2 / 8.6 / 12.0 / 15.4 / 19.2 / 22.6 / 26.0 s**

1. `boot` 3000 ms — terminal
2. `flicker` 2200 ms — the name, neon
3. `explain` 3400 ms — card 0 ← *first loopable; a second pass restarts here*
4. `morph` 3400 ms — gooey word morph
5. `explain` 3400 ms — card 1
6. `mesh` 3800 ms — WebGL drag
7. `explain` 3400 ms — card 2
8. `spring` 3400 ms — cursor chase

→ **finale** (min 2.4 s dwell) → ENTER

---

## Next up

### Immediate — yours, not code
- [ ] Fill in the remaining 7 `ME` fields in `src/loader/copy.ts` (`role`, `city`, `vice`, `poseSeconds`, `photoCount`, `sceneSizeMb`, `retakes`). Everything else reads from them.
- [ ] Review the jokes in `EXPLAINERS` — they are written in a voice, and the voice should be yours.

### Phase 2 — the splat landing page
- [ ] Capture and process the Gaussian splat scene.
- [ ] Pick a renderer (`@mkkellogg/gaussian-splats-3d` or a `gsplat.js` / R3F setup).
- [ ] Mount the viewer in `App.tsx` where the empty `.site` is, wired to the object URLs the loader hands over on ENTER — the bytes are already in memory, so it must not refetch.
- [ ] Add the file to `ASSETS` in `assets.ts` and confirm the bar reports real bytes.
- [ ] Camera path / orbit constraints so visitors cannot get lost inside the room.

### Phase 3 — the rest of the site
- [ ] Info pages with scroll animations.
- [ ] Routing, and a decision on whether the loader runs once per session or once per visit (`sessionStorage` gate).

### Polish backlog
- [ ] Mobile pass — the WebGL mesh scene needs touch-drag testing on a real device.
- [ ] Test the loader against a genuinely throttled connection to confirm the cycle-looping copy reads well on pass 2 and 3.
- [ ] Consider audio on ENTER (needs the click as the user-gesture unlock — the ENTER gate already provides it).
- [ ] Splat hosting decision: Git LFS vs CDN/object store.
