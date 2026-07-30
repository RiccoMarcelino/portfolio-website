# Portfolio — 3D Gaussian Splat Site

A personal portfolio whose landing page is a **3D Gaussian splat capture of a real
room with me standing in it**, explorable in the browser.

A download that size needs somewhere to put the visitor while it streams — so
the loading screen is not a spinner. It is the first thing the site says, and it
is built to be watched, read, and played with.

Two things live here: **the loading experience**, and **the viewer past the
gate** — the capture rendered as Gaussian splats with a camera you drive
yourself, at whichever of three resolutions you ask for.

---

## The idea

Three rules drove the design:

1. **Explain the wait.** A progress bar with no context feels broken. This one
   tells you, in plain language, that you are downloading a room — what Gaussian
   splatting is, why geometry does not compress like text, and that the browser
   caches it so this only ever happens once.
2. **Be funny about it.** Nobody resents a wait they enjoyed. The copy is a
   short comedy script about the capture, the retakes, and the pose.
3. **Make the waiting room a toy.** Every scene is interactive. The dot grid
   follows the cursor, clicks throw ripples, and the words physically fight
   back when dragged. A rotating ticker in the corner keeps telling the visitor
   this — because most people assume a loading screen is inert and never try.

---

## The sequence — dealt, not scripted

Eight scenes, choreographed by [`useSceneDirector.ts`](src/loader/useSceneDirector.ts).
They are a **pool, not an order**: which one opens and what follows it is
shuffled at mount, and the copy pools start at a random offset. A portfolio
people revisit should not replay identically.

| Scene | Component | What it does |
|-------|-----------|--------------|
| Boot | `TypeLines` | Terminal lines type out with a blinking block cursor |
| Name | `FlickerText` | Dying-neon-tube flicker: invisible → outline → filled, letters keep guttering |
| Explain ×3 | `ScrambleText` | Copy decodes out of glyph noise, character by character |
| Morph | `TextMorph` | Words blur-morph into each other through an SVG gooey filter |
| Drag | `MeshText` | **WebGL.** Word on a 96×40 spring mesh; the cursor drags it like wet paint, with RGB fringing on fast motion |
| Chase | `SpringText` | Word on a spring chases the cursor, smearing a chromatic trail; click to kick it |

Then the **finale**: the real progress bar, and an `ENTER` gate that only unlocks
once the bytes are genuinely in memory. Hovering it floats a preview of what is
on the other side.

Behind all of it, two layers. [`InteractiveField`](src/loader/InteractiveField.tsx)
renders a cursor-reactive dot grid with click ripples that brightens as loading
progresses — and behind *that*, a motion field drawn fresh per visit by
[`backdrop.ts`](src/loader/backdrop.ts): either a WebGL particle **tornado** or a
canvas **black hole**, on randomised geometry and motion. A scrim between them
and the text holds the backdrop back wherever words land.

### Adaptive timing

- Scenes only ever change **at a boundary**, so no animation is cut mid-move.
- The finale is entered at the first boundary that is both past **12 s** and
  after the assets finished — fast connections still see the opening act.
- If the download is **slower** than the script, the director loops back to the
  first loopable scene and increments `cycle`. Every scene pulls copy from a
  pool indexed by `cycle`, so a second pass **reads differently** rather than
  repeating itself. There are 3–4 cycles of fresh copy before anything repeats.

---

## Progress is real, not a fake timer

[`useAssetLoader.ts`](src/loader/useAssetLoader.ts) streams each asset with a
`ReadableStream` reader and reports **actual arrived bytes**, reconciled against
`Content-Length` as headers land. Downloaded bodies are kept as object URLs and
handed to the viewer on `ENTER`, so the splat is never fetched twice.

With an empty manifest it runs a **simulated curve** instead — quick start, a
stall near 60 %, then a rush — which is what happens today, before the capture
exists. The UI is identical either way.

---

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

`npm run build` typechecks and bundles to `dist/`.

---

## Making it yours

### 1. The copy

**Everything the visitor reads is in [`src/loader/copy.ts`](src/loader/copy.ts).**
Start with the `ME` object at the top — every field is interpolated into the
script:

```ts
export const ME = {
  name: "RICCO MARCELINO",
  role: "3d / creative developer",
  city: "somewhere with bad wifi",
  vice: "cold coffee",
  poseSeconds: 40,
  photoCount: 312,
  sceneSizeMb: 300,
  retakes: 6,
}
```

Below it: `BOOT_LINES`, `MORPH_WORDS`, `EXPLAINERS`, `MESH_WORDS`,
`SPRING_WORDS`, `NUDGES` and the `FINALE` stage labels. Each is an array of
pools — add more entries and slow connections see more variety.

### 2. The capture

Paste your capture pipeline's manifest over `MANIFEST` in
[`src/loader/models.ts`](src/loader/models.ts) and everything downstream
follows — the download list, the byte counters, and the viewer's three
resolution tiers. Nothing is renamed on the way through, so the next paste is a
straight swap.

For local work, drop the same files in `splats/` at the repo root. A middleware
in [`vite.config.ts`](vite.config.ts) serves that folder at `/splats/` in dev
and `models.ts` points there automatically; a production build reads the CDN
URLs instead. The folder sits **outside** `public/` on purpose — anything in
there is copied into `dist/` on every build, and half a gigabyte of point cloud
has no business being copied anywhere.

Splat files are **gitignored** — far too large for a normal repo.

### 3. The look

Design tokens live at the top of [`src/index.css`](src/index.css) — background,
foreground, and the accent trio (`--accent` acid green, `--pink`, `--cyan`).
Change those four values and the whole loader re-skins.

### 4. The running order

Add, retime or remove entries in the `SCRIPT` pool in
[`useSceneDirector.ts`](src/loader/useSceneDirector.ts). It is shuffled per
visit, so think of it as a set of scenes that *can* play rather than an order
they play in.

---

## The viewer

Past the gate, [`SplatScene.tsx`](src/scene/SplatScene.tsx) renders the capture
with [Spark](https://sparkjs.dev/) on top of three — chosen because it reads
`.spz` natively, which the common alternatives do not.

- **WASD** move · **drag** look · **scroll** forward · **R** reset · **esc** back
- Three resolutions load in turn — draft (0.9 MB) → compressed (41 MB) → full
  res `.ply` (460 MB) — each replacing the last, so the picture only sharpens.
  The corner selector switches between them by hand.
- The camera frames itself off the **middle 92 % of splat centres**. A plain
  bounding box is useless here: a reconstruction leaves stray splats hundreds of
  units out and they own the box. That one measurement then sets camera
  distance, clip planes and fly speed, so a capture in any units frames itself.
- The lighter two come from the loading screen's memory rather than the network.
- A dissolving grid of pixels lifts as the capture comes up, and a readout in
  the corner names the GPU and the splat count.

Dev shortcuts: `/?scene` skips the gate, `&sky=0` drops the skybox.

---

## Structure

```
src/
├── App.tsx                     loader → viewer handoff
├── index.css                   all styling + design tokens
├── loader/
│   ├── copy.ts                 ← every word on screen
│   ├── models.ts               ← the capture manifest
│   ├── assets.ts               what gets downloaded, derived from models
│   ├── backdrop.ts             deals a motion field per visit
│   ├── LoadingScreen.tsx       composes all layers
│   ├── useSceneDirector.ts     the scene pool + adaptive timing
│   ├── useAssetLoader.ts       streaming byte progress
│   ├── InteractiveField.tsx    dot grid + ripples
│   ├── Vortex.tsx              WebGL particle tornado
│   ├── Explain.tsx             the explainer card
│   ├── Finale.tsx              real progress bar + ENTER gate
│   ├── LinkPreview.tsx         the gate's hover preview
│   └── text/
│       ├── TextMorph.tsx       gooey blur morph (CSS keyframes)
│       ├── FlickerText.tsx     neon flicker
│       ├── MeshText.tsx        WebGL2 spring mesh
│       ├── SpringText.tsx      cursor-chasing chromatic spring
│       ├── ScrambleText.tsx    glyph-noise decode
│       └── TypeLines.tsx       terminal typewriter
├── scene/
│   ├── SplatScene.tsx          the viewer
│   └── PixelReveal.tsx         the dissolve on the way in
└── components/originkit/ui/
    └── blackhole.tsx           canvas accretion disk
```

---

## Notes

- **Almost no animation library.** The loading script is CSS keyframes, one
  `requestAnimationFrame` loop per component, or raw WebGL2. `TextMorph` in
  particular is pure CSS, so it keeps moving smoothly even while the main thread
  is busy decoding a splat. `framer-motion` is pulled in by one component: the
  ENTER gate's hover preview.
- **WebGL2 degrades.** `MeshText` falls back to plain styled text if the context
  is unavailable, and the vortex fails to a transparent canvas.
- **`prefers-reduced-motion` is honoured** — strobing, pulsing and morphing all
  stop.
- **No `StrictMode`.** It double-invokes effects, and the two here that own a
  WebGL context answer that by opening a second one and force-losing the first
  mid-initialisation.
- The viewer is code-split and prefetched during the loading screen, so Spark's
  bulk never blocks first paint.
- Built with React 18 + TypeScript + Vite, on `three`, `@sparkjsdev/spark` and
  `framer-motion`.
