/**
 * useAssetLoader — streams the real assets and reports real byte progress.
 *
 * Each asset is fetched with a streaming reader so progress reflects bytes that
 * have actually arrived, not a timer pretending to be one. Downloaded bodies
 * are kept as object URLs, so the splat viewer that mounts after the loading
 * screen reads from memory instead of hitting the network a second time.
 *
 * With an empty manifest it runs a simulated curve instead — which is what
 * happens today, before you drop your .splat in. Swap `ASSETS` in
 * `assets.ts` and the same UI starts reporting genuine numbers.
 */

import { useEffect, useRef, useState } from "react"

export type AssetSpec = {
  url: string
  /** Best-guess byte size, used to weight progress until headers arrive. */
  bytes?: number
}

export type LoaderState = {
  /** Smoothed 0-1, safe to drive UI with — never jumps or goes backwards. */
  progress: number
  /** Unsmoothed 0-1. */
  raw: number
  loadedBytes: number
  totalBytes: number
  /** True once every asset has finished (or failed). */
  done: boolean
  /** url → object URL of the downloaded body. */
  objectUrls: Record<string, string>
  /** url → the body itself. Object URLs are revoked when this screen goes, so
   *  the blobs are what actually survive the hand-off to the viewer: nothing
   *  frees them but the garbage collector, once the viewer drops its last
   *  reference. */
  blobs: Record<string, Blob>
  errors: string[]
}

/** What the loading screen hands the viewer on its way out. */
export type LoadedAssets = {
  objectUrls: Record<string, string>
  blobs: Record<string, Blob>
}

const SIM_DURATION_MS = 14000

export function useAssetLoader(assets: AssetSpec[]): LoaderState {
  const [state, setState] = useState<LoaderState>({
    progress: 0,
    raw: 0,
    loadedBytes: 0,
    totalBytes: assets.reduce((s, a) => s + (a.bytes ?? 0), 0),
    done: false,
    objectUrls: {},
    blobs: {},
    errors: [],
  })

  // Smoothed value lives in a ref and is pushed to state each frame; the raw
  // value is written by the fetch loops.
  const rawRef = useRef(0)
  const smoothRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    const created: string[] = []

    /* ── simulated path (no assets wired up yet) ─────────────────────── */
    if (assets.length === 0) {
      const start = performance.now()
      // Realistic shape: quick start, a stall around 60%, then a rush to 100%.
      const curve = (t: number) => {
        if (t < 0.35) return t * 1.6
        if (t < 0.55) return 0.56 + (t - 0.35) * 0.35
        if (t < 0.75) return 0.63 + (t - 0.55) * 0.55
        return Math.min(1, 0.74 + (t - 0.75) * 1.04)
      }
      const id = setInterval(() => {
        if (cancelled) return
        const t = Math.min(1, (performance.now() - start) / SIM_DURATION_MS)
        rawRef.current = Math.min(1, curve(t))
        if (t >= 1) {
          rawRef.current = 1
          clearInterval(id)
          setState((s) => ({ ...s, done: true }))
        }
      }, 100)
      return () => {
        cancelled = true
        clearInterval(id)
      }
    }

    /* ── real path ───────────────────────────────────────────────────── */
    const loaded = new Array(assets.length).fill(0)
    const totals = assets.map((a) => a.bytes ?? 0)
    const errors: string[] = []
    const urls: Record<string, string> = {}
    const bodies: Record<string, Blob> = {}

    const recompute = () => {
      const total = totals.reduce((s, n) => s + n, 0)
      const got = loaded.reduce((s, n) => s + n, 0)
      rawRef.current = total > 0 ? Math.min(1, got / total) : 0
      setState((s) => ({ ...s, loadedBytes: got, totalBytes: total }))
    }

    const fetchOne = async (spec: AssetSpec, i: number) => {
      try {
        const res = await fetch(spec.url)
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)

        const len = Number(res.headers.get("content-length"))
        if (Number.isFinite(len) && len > 0) {
          totals[i] = len
          recompute()
        }

        // No streaming body (or a compressed response with no length) — fall
        // back to a single blob read and jump this asset to complete.
        if (!res.body) {
          const blob = await res.blob()
          loaded[i] = totals[i] || blob.size
          totals[i] = totals[i] || blob.size
          const u = URL.createObjectURL(blob)
          created.push(u)
          urls[spec.url] = u
          bodies[spec.url] = blob
          recompute()
          return
        }

        const reader = res.body.getReader()
        const chunks: Uint8Array[] = []
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (cancelled) {
            reader.cancel()
            return
          }
          chunks.push(value)
          loaded[i] += value.byteLength
          // A gzipped body can exceed its declared content-length; keep the
          // ratio sane rather than letting the bar overshoot.
          if (loaded[i] > totals[i]) totals[i] = loaded[i]
          recompute()
        }

        const blob = new Blob(chunks as BlobPart[])
        const u = URL.createObjectURL(blob)
        created.push(u)
        urls[spec.url] = u
        bodies[spec.url] = blob
        loaded[i] = totals[i]
        recompute()
      } catch (err) {
        errors.push(`${spec.url}: ${(err as Error).message}`)
        // A failed asset must not wedge the bar at 99% forever.
        loaded[i] = totals[i]
        recompute()
      }
    }

    recompute()
    Promise.all(assets.map(fetchOne)).then(() => {
      if (cancelled) return
      rawRef.current = 1
      setState((s) => ({ ...s, done: true, objectUrls: urls, blobs: bodies, errors }))
    })

    return () => {
      cancelled = true
      created.forEach((u) => URL.revokeObjectURL(u))
    }
    // The manifest is a module constant; re-running on identity change would
    // restart every download.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Smooth toward the raw value so the bar always glides.
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const target = rawRef.current
      smoothRef.current += (target - smoothRef.current) * 0.07
      if (target - smoothRef.current < 0.001) smoothRef.current = target
      setState((s) =>
        Math.abs(s.progress - smoothRef.current) < 0.0005
          ? s
          : { ...s, progress: smoothRef.current, raw: target }
      )
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return state
}
