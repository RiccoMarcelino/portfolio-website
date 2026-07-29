/**
 * useSceneDirector — walks the loading script one scene at a time.
 *
 * Adaptive timing rules:
 *   · Scenes only ever change at a boundary, so no animation is cut mid-move.
 *   · The finale (progress bar) is entered at the first boundary that is both
 *     past MIN_TOTAL_MS and after the assets have finished. Fast connections
 *     therefore still see the whole opening act.
 *   · If the assets are slower than the script, the director loops back to the
 *     first loopable scene and increments `cycle`. Every scene pulls its copy
 *     from a pool indexed by `cycle`, so a second pass reads differently
 *     instead of repeating itself.
 */

import { useEffect, useRef, useState } from "react"

export type SceneId = "boot" | "flicker" | "explain" | "morph" | "mesh" | "spring"

export type ScriptEntry = {
  id: SceneId
  ms: number
  /** Which item of that scene's copy pool to show within a cycle. */
  variant?: number
  loopable?: boolean
}

/**
 * THE SCRIPT. Reorder freely — the director makes no assumptions beyond
 * "the first loopable entry is where a second pass restarts".
 * Boundaries land at 3.0 / 5.2 / 8.6 / 12.0 / 15.4 / 19.2 / 22.6 / 26.0s.
 */
export const SCRIPT: ScriptEntry[] = [
  { id: "boot", ms: 3000 },
  { id: "flicker", ms: 2200 },
  { id: "explain", ms: 3400, variant: 0, loopable: true },
  { id: "morph", ms: 3400, loopable: true },
  { id: "explain", ms: 3400, variant: 1, loopable: true },
  { id: "mesh", ms: 3800, loopable: true },
  { id: "explain", ms: 3400, variant: 2, loopable: true },
  { id: "spring", ms: 3400, loopable: true },
]

const MIN_TOTAL_MS = 12000
const FIRST_LOOPABLE = Math.max(0, SCRIPT.findIndex((s) => s.loopable))

export type DirectorState = {
  entry: ScriptEntry
  index: number
  /** How many times the script has wrapped. Copy pools key off this. */
  cycle: number
  finale: boolean
  elapsedMs: number
}

export function useSceneDirector(assetsReady: boolean): DirectorState {
  const [index, setIndex] = useState(0)
  const [cycle, setCycle] = useState(0)
  const [finale, setFinale] = useState(false)
  const [elapsedMs, setElapsed] = useState(0)

  const readyRef = useRef(assetsReady)
  readyRef.current = assetsReady

  const sceneStart = useRef(0)
  const mountedAt = useRef(0)
  const indexRef = useRef(0)
  const finaleRef = useRef(false)

  useEffect(() => {
    let raf = 0
    const tick = (now: number) => {
      if (!mountedAt.current) {
        mountedAt.current = now
        sceneStart.current = now
      }
      setElapsed(now - mountedAt.current)

      if (!finaleRef.current) {
        const entry = SCRIPT[indexRef.current]
        if (now - sceneStart.current >= entry.ms) {
          const total = now - mountedAt.current
          if (total >= MIN_TOTAL_MS && readyRef.current) {
            finaleRef.current = true
            setFinale(true)
          } else {
            let next = indexRef.current + 1
            if (next >= SCRIPT.length) {
              next = FIRST_LOOPABLE
              setCycle((c) => c + 1)
            }
            indexRef.current = next
            sceneStart.current = now
            setIndex(next)
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return { entry: SCRIPT[index], index, cycle, finale, elapsedMs }
}
