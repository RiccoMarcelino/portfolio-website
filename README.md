# Portfolio — 3D Gaussian Splat Site

A personal portfolio whose landing page is a **3D Gaussian splat capture of a real
room with me standing in it**, explorable in the browser.

That capture is roughly **300 MB**. A download that size needs somewhere to put
the visitor while it streams — so the loading screen is not a spinner. It is the
first thing the site says, and it is built to be watched, read, and played with.

**This repo currently contains the loading experience only.** The landing page
past the gate is intentionally empty; the splat viewer goes there next.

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

## The sequence

Eight scenes play in order, choreographed by [`useSceneDirector.ts`](src/loader/useSceneDirector.ts).
Boundaries land at 3.0 / 5.2 / 8.6 / 12.0 / 15.4 / 19.2 / 22.6 / 26.0 seconds.

| # | Scene | Component | What it does |
|---|-------|-----------|--------------|
| 1 | Boot | `TypeLines` | Terminal lines type out with a blinking block cursor |
| 2 | Name | `FlickerText` | Dying-neon-tube flicker: invisible → outline → filled, letters keep guttering |
| 3 | Explain | `ScrambleText` | Copy decodes out of glyph noise, character by character |
| 4 | Morph | `TextMorph` | Words blur-morph into each other through an SVG gooey filter |
| 5 | Explain | `ScrambleText` | Second explainer card |
| 6 | Drag | `MeshText` | **WebGL.** Word on a 96×40 spring mesh; the cursor drags it like wet paint, with RGB fringing on fast motion |
| 7 | Explain | `ScrambleText` | Third explainer card |
| 8 | Chase | `SpringText` | Word on a spring chases the cursor, smearing a chromatic trail; click to kick it |

Then the **finale**: the real progress bar, and an `ENTER` gate that only unlocks
once the bytes are genuinely in memory.

Behind all of it, [`InteractiveField`](src/loader/InteractiveField.tsx) renders a
cursor-reactive dot grid with click ripples that brightens as loading progresses.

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

### 2. The assets

Drop the capture in `public/assets/` and list it in
[`src/loader/assets.ts`](src/loader/assets.ts):

```ts
export const ASSETS: AssetSpec[] = [
  { url: "/assets/room.splat", bytes: 300_000_000 },
]
```

`bytes` is only an opening estimate — the real `Content-Length` replaces it as
soon as headers arrive, so a rough number is fine.

Splat files are **gitignored** — they are far too large for a normal repo. Use
Git LFS or host them on a CDN and point `url` at that.

### 3. The look

Design tokens live at the top of [`src/index.css`](src/index.css) — background,
foreground, and the accent trio (`--accent` acid green, `--pink`, `--cyan`).
Change those four values and the whole loader re-skins.

### 4. The running order

Reorder, retime or duplicate entries in the `SCRIPT` array in
[`useSceneDirector.ts`](src/loader/useSceneDirector.ts). The director makes no
assumptions beyond "the first `loopable` entry is where a second pass restarts".

---

## Structure

```
src/
├── App.tsx                     loader → site handoff (site is empty for now)
├── index.css                   all styling + design tokens
└── loader/
    ├── copy.ts                 ← every word on screen
    ├── assets.ts               ← the download manifest
    ├── LoadingScreen.tsx       composes all layers
    ├── useSceneDirector.ts     the script + adaptive timing
    ├── useAssetLoader.ts       streaming byte progress
    ├── InteractiveField.tsx    dot grid + ripples
    ├── Explain.tsx             the explainer card
    ├── Finale.tsx              real progress bar + ENTER gate
    └── text/
        ├── TextMorph.tsx       gooey blur morph (CSS keyframes)
        ├── FlickerText.tsx     neon flicker
        ├── MeshText.tsx        WebGL2 spring mesh
        ├── SpringText.tsx      cursor-chasing chromatic spring
        ├── ScrambleText.tsx    glyph-noise decode
        └── TypeLines.tsx       terminal typewriter
```

---

## Notes

- **No animation library.** Everything is CSS keyframes, one `requestAnimationFrame`
  loop per component, or raw WebGL2. `TextMorph` in particular is pure CSS, so it
  keeps moving smoothly even while the main thread is busy decoding a splat.
- **WebGL2 degrades.** `MeshText` falls back to plain styled text if the context
  is unavailable.
- **`prefers-reduced-motion` is honoured** — strobing, pulsing and morphing all
  stop.
- Built with React 18 + TypeScript + Vite. Three runtime dependencies: `react`,
  `react-dom`, and nothing else.
