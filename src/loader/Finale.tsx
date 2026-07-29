/**
 * Finale — the last loading scene: the actual progress bar.
 *
 * Everything before this was theatre. This part is honest: the percentage is
 * the byte count, the stage label tracks it, and ENTER only appears once the
 * data is genuinely in memory (plus a short dwell so the bar is seen filling
 * rather than snapping to 100).
 */

import { useEffect, useState } from "react"
import { FINALE, FINALE_ASIDES, ME, cycled } from "./copy"
import ScrambleText from "./text/ScrambleText"

const MIN_DWELL_MS = 2400

type Props = {
  progress: number
  loadedBytes: number
  totalBytes: number
  done: boolean
  cycle: number
  onEnter: () => void
}

function stageFor(p: number): string {
  let label = FINALE.stages[0].label
  for (const s of FINALE.stages) if (p >= s.at) label = s.label
  return label
}

const mb = (b: number) => (b / 1_000_000).toFixed(1)

export default function Finale({
  progress,
  loadedBytes,
  totalBytes,
  done,
  cycle,
  onEnter,
}: Props) {
  const [dwelled, setDwelled] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDwelled(true), MIN_DWELL_MS)
    return () => clearTimeout(t)
  }, [])

  const ready = done && dwelled && progress > 0.995
  const pct = Math.round(progress * 100)

  // Before a real manifest exists there are no byte counts to show, so fall
  // back to the declared scene size from copy.ts.
  const shownTotal = totalBytes > 0 ? totalBytes : ME.sceneSizeMb * 1_000_000
  const shownLoaded = totalBytes > 0 ? loadedBytes : shownTotal * progress

  return (
    <div className="fin">
      <div className="fin-head">
        <ScrambleText text={FINALE.heading} speed={26} className="fin-heading" />
        <span className="fin-aside">{cycled(FINALE_ASIDES, cycle)}</span>
      </div>

      <div className="fin-numbers">
        <span className="fin-pct">
          {String(pct).padStart(3, "0")}
          <em>%</em>
        </span>
        <span className="fin-bytes">
          {mb(shownLoaded)} / {mb(shownTotal)} MB
        </span>
      </div>

      <div className="fin-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="fin-fill" style={{ transform: `scaleX(${progress})` }} />
        {/* Tick marks give the bar a sense of scale as it crawls. */}
        <div className="fin-ticks" aria-hidden>
          {Array.from({ length: 40 }, (_, i) => (
            <span key={i} className={i / 40 < progress ? "on" : ""} />
          ))}
        </div>
      </div>

      <div className="fin-stage">
        <span className="fin-dot" data-done={ready} />
        {ready ? FINALE.stages[FINALE.stages.length - 1].label : stageFor(progress)}
      </div>

      <button
        className="fin-enter"
        data-ready={ready}
        disabled={!ready}
        onClick={onEnter}
      >
        <span className="fin-enter-label">{FINALE.enterLabel}</span>
        <span className="fin-enter-hint">{FINALE.enterHint}</span>
      </button>
    </div>
  )
}
