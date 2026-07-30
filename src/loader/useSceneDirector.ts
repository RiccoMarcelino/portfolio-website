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
 *
 * Nothing about a visit is fixed. The running order below is a pool, not a
 * sequence: it is dealt fresh on every mount, so which scene opens and what
 * follows it differ each time, and the copy pools start at a random offset so
 * even a first pass does not read like the last visitor's.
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
 * THE POOL. Reorder freely — the director makes no assumptions beyond
 * "the first loopable entry is where a second pass restarts". Every entry is
 * loopable, because any of them can open a visit.
 */
export const SCRIPT: ScriptEntry[] = [
  { id: "boot", ms: 3000, loopable: true },
  { id: "flicker", ms: 2200, loopable: true },
  { id: "explain", ms: 3400, variant: 0, loopable: true },
  { id: "morph", ms: 3400, loopable: true },
  { id: "explain", ms: 3400, variant: 1, loopable: true },
  { id: "mesh", ms: 3800, loopable: true },
  { id: "explain", ms: 3400, variant: 2, loopable: true },
  { id: "spring", ms: 3400, loopable: true },
]

const MIN_TOTAL_MS = 12000

/**
 * This visit's running order.
 *
 * A straight shuffle would happily deal the same scene twice in a row — two
 * explainers back to back reads as a stutter rather than a sequence — so equal
 * neighbours are swapped apart afterwards.
 */
function deal(): ScriptEntry[] {
  const order = [...SCRIPT]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  for (let i = 1; i < order.length; i++) {
    if (order[i].id !== order[i - 1].id) continue
    // Find something further along that neither matches its new neighbours nor
    // this one's. Failing that, leave it — a repeat beats a broken order.
    for (let k = i + 1; k < order.length; k++) {
      if (order[k].id === order[i - 1].id) continue
      if (k + 1 < order.length && order[k + 1].id === order[i].id) continue
      ;[order[i], order[k]] = [order[k], order[i]]
      break
    }
  }
  return order
}

export type DirectorState = {
  entry: ScriptEntry
  index: number
  /** How many times the script has wrapped. Copy pools key off this. */
  cycle: number
  finale: boolean
  elapsedMs: number
}

export function useSceneDirector(assetsReady: boolean): DirectorState {
  // Dealt once per mount. The loader is remounted by key on a replay, so a
  // second run through gets a second deal.
  const [order] = useState(deal)
  const [index, setIndex] = useState(0)
  // Where the copy pools start reading. Not zero, so the first pass is not the
  // same first pass everyone else got.
  const [cycle, setCycle] = useState(() => Math.floor(Math.random() * 12))
  const [finale, setFinale] = useState(false)
  const [elapsedMs, setElapsed] = useState(0)

  const orderRef = useRef(order)
  orderRef.current = order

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
        const script = orderRef.current
        const entry = script[indexRef.current]
        if (now - sceneStart.current >= entry.ms) {
          const total = now - mountedAt.current
          if (total >= MIN_TOTAL_MS && readyRef.current) {
            finaleRef.current = true
            setFinale(true)
          } else {
            let next = indexRef.current + 1
            if (next >= script.length) {
              next = Math.max(0, script.findIndex((s) => s.loopable))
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

  return { entry: order[index], index, cycle, finale, elapsedMs }
}
