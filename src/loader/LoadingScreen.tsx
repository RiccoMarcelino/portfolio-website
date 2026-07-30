/**
 * LoadingScreen — the whole opening act.
 *
 * Layers, back to front:
 *   1. Vortex              WebGL particle tornado, the deepest layer
 *   2. InteractiveField    cursor-reactive dot grid + click ripples
 *   3. the current scene   chosen by useSceneDirector
 *   4. the HUD             always-on corner data + the interaction ticker
 *   5. Finale              real progress bar, then the ENTER gate
 */

import { useEffect, useMemo, useState } from "react"
import {
  BOOT_LINES,
  EXPLAINERS,
  ME,
  MESH_WORDS,
  MORPH_WORDS,
  NUDGES,
  SPRING_WORDS,
  cycled,
} from "./copy"
import BlackHole from "../components/originkit/ui/blackhole"
import Explain from "./Explain"
import Finale from "./Finale"
import InteractiveField from "./InteractiveField"
import Vortex from "./Vortex"
import { dealBackdrop } from "./backdrop"
import { ASSETS } from "./assets"
import { useAssetLoader, type LoadedAssets } from "./useAssetLoader"
import { useSceneDirector } from "./useSceneDirector"
import FlickerText from "./text/FlickerText"
import MeshText from "./text/MeshText"
import SpringText from "./text/SpringText"
import TextMorph from "./text/TextMorph"
import TypeLines from "./text/TypeLines"

const NUDGE_INTERVAL_MS = 4200

type Props = {
  /** Called once the visitor clicks ENTER. Hand-off point to the 3D scene:
   *  everything downloaded goes with it, so the viewer starts from memory. */
  onEnter: (assets: LoadedAssets) => void
}

export default function LoadingScreen({ onEnter }: Props) {
  const loader = useAssetLoader(ASSETS)
  const { entry, cycle, finale, elapsedMs } = useSceneDirector(loader.done)
  const [leaving, setLeaving] = useState(false)
  const [nudge, setNudge] = useState(0)
  // Drawn once, at mount. A replay remounts this component, so it draws again.
  const [backdrop] = useState(dealBackdrop)

  // The interaction ticker runs on its own clock, independent of scenes.
  useEffect(() => {
    const id = setInterval(
      () => setNudge((n) => (n + 1) % NUDGES.length),
      NUDGE_INTERVAL_MS
    )
    return () => clearInterval(id)
  }, [])

  const scene = useMemo(() => {
    // `key` forces a fresh mount per scene occurrence so entrance animations
    // replay on every pass instead of freezing after the first cycle.
    const k = `${entry.id}-${entry.variant ?? 0}-${cycle}`

    switch (entry.id) {
      case "boot":
        return <TypeLines key={k} lines={cycled(BOOT_LINES, cycle)} />

      case "flicker":
        // Sized off the name's length so a long one still fits on one line.
        return (
          <FlickerText
            key={k}
            text={ME.name}
            fontSize={`clamp(1.6rem, ${Math.min(12, 150 / ME.name.length)}vw, 8rem)`}
          />
        )

      case "explain": {
        const pool = cycled(EXPLAINERS, cycle)
        return <Explain key={k} item={pool[(entry.variant ?? 0) % pool.length]} />
      }

      case "morph":
        return <TextMorph key={k} words={cycled(MORPH_WORDS, cycle)} />

      case "mesh":
        return <MeshText key={k} text={cycled(MESH_WORDS, cycle)} />

      case "spring":
        return <SpringText key={k} text={cycled(SPRING_WORDS, cycle)} />
    }
  }, [entry, cycle])

  const handleEnter = () => {
    setLeaving(true)
    // Let the exit transition play before unmounting the loader.
    setTimeout(
      () => onEnter({ objectUrls: loader.objectUrls, blobs: loader.blobs }),
      900
    )
  }

  const pct = Math.round(loader.progress * 100)
  const seconds = Math.floor(elapsedMs / 1000)

  return (
    <div className="ls-root" data-leaving={leaving}>
      {/* Whichever motion field this visit drew, on whatever settings. It sits
          under the dot field, so its black background only ever replaces the
          page's own. */}
      <div className="backdrop-layer" aria-hidden>
        {backdrop.kind === "vortex" ? (
          <Vortex {...backdrop.props} />
        ) : (
          <BlackHole {...backdrop.props} style={{ width: "100%", height: "100%" }} />
        )}
      </div>

      {/* Holds the backdrop back everywhere text lands. */}
      <div className="scrim" data-backdrop={backdrop.kind} aria-hidden />

      <InteractiveField progress={loader.progress} />

      <div className="ls-stage">{finale ? null : scene}</div>

      {finale && (
        <div className="ls-finale">
          <Finale
            progress={loader.progress}
            loadedBytes={loader.loadedBytes}
            totalBytes={loader.totalBytes}
            done={loader.done}
            cycle={cycle}
            onEnter={handleEnter}
          />
        </div>
      )}

      {/* ── HUD ───────────────────────────────────────────────────────── */}
      <div className="hud">
        <div className="hud-tl">
          <span className="hud-label">{ME.name}</span>
          <span className="hud-sub">{ME.role}</span>
        </div>

        <div className="hud-tr">
          <span className="hud-sub">
            {String(pct).padStart(3, "0")}% · {String(seconds).padStart(2, "0")}s
          </span>
        </div>

        {/* The whole reason this screen exists: tell people to play with it. */}
        <div className="hud-bl">
          <span className="hud-pulse" />
          <span key={nudge} className="hud-nudge">
            {NUDGES[nudge]}
          </span>
        </div>

        <div className="hud-br">
          <span className="hud-sub">
            {ME.sceneSizeMb}MB · {ME.photoCount} photos · 1 human
          </span>
        </div>

        {/* Thin always-visible progress line pinned to the bottom edge. */}
        <div className="hud-line">
          <div style={{ transform: `scaleX(${loader.progress})` }} />
        </div>
      </div>
    </div>
  )
}
