/**
 * SplatScene — what is on the other side of the ENTER gate.
 *
 * The capture, rendered as Gaussian splats with Spark on top of three, and a
 * camera you drive yourself. The skybox goes in once and stays; the capture
 * itself comes in at whichever of three resolutions is asked for, and can be
 * swapped at any time from the control in the corner.
 *
 * The two lighter ones come from the loading screen rather than the network —
 * it has just spent the whole opening act downloading them, and fetching them
 * again here would make that act a lie. The full one is nearly half a gigabyte
 * and is only ever fetched on request.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import * as THREE from "three"
import {
  SparkControls,
  SparkRenderer,
  SplatFileType,
  SplatMesh,
  type SplatMeshOptions,
} from "@sparkjsdev/spark"
import type { LoadedAssets } from "../loader/useAssetLoader"
import { SPLATS, type SplatPaths } from "../loader/models"
import PixelReveal from "./PixelReveal"

type Props = {
  assets: LoadedAssets
  onExit: () => void
}

/** Captures come out of the pipeline with Y pointing down — a half turn about
 *  X is what stands them back up. */
const UPRIGHT = new THREE.Quaternion(1, 0, 0, 0)

/** The share of splats trimmed off each end of each axis before the capture is
 *  measured. A reconstruction always leaves a scatter of stray splats hundreds
 *  of units out, and a plain bounding box is all outlier — this capture's box
 *  is 400 units tall around a room a few units across. Cutting the outer 4%
 *  off each end leaves the part that is actually the room. */
const TRIM = 0.04

export type Quality = "coarse" | "compressed" | "full"

/**
 * What you can ask for, lightest first. `bytes` is what these files measure
 * today — it is label text, and the real figure replaces it while a download
 * is running.
 */
const LEVELS: {
  id: Quality
  label: string
  note: string
  bytes: number
  fileType: SplatFileType
  url: (s: SplatPaths) => string
}[] = [
  {
    id: "coarse",
    label: "draft",
    note: "thinned cloud",
    bytes: 942_545,
    fileType: SplatFileType.SPZ,
    url: (s) => s.downSamplePath,
  },
  {
    id: "compressed",
    label: "compressed",
    note: "every splat, packed",
    bytes: 41_423_931,
    fileType: SplatFileType.SPZ,
    url: (s) => s.spzPath,
  },
  {
    id: "full",
    label: "full res",
    note: "raw point cloud — heavy",
    bytes: 460_075_454,
    fileType: SplatFileType.PLY,
    url: (s) => s.plyPath,
  },
]

/** The order they are pulled in. Each replaces the one before it on screen, so
 *  the capture sharpens twice: something to look at in a second, everything a
 *  moment later, and the raw cloud once it has finished arriving. */
const CHAIN: Quality[] = ["coarse", "compressed", "full"]

/** However the capture is going, the cover comes off by now. A reveal that
 *  waits forever for a load that failed is just a white screen. */
const REVEAL_DEADLINE_MS = 4000

/** Dev-only switches off the query string, e.g. `/?scene&sky=0`. */
const FLAGS = new Set(
  import.meta.env.DEV ? window.location.search.replace(/^\?/, "").split("&") : []
)

const size = (bytes: number) =>
  bytes >= 1_000_000_000
    ? `${(bytes / 1_000_000_000).toFixed(2)} GB`
    : `${Math.round(bytes / 1_000_000)} MB`

/** Read the middle of the cloud: where it is and how big. */
function measure(mesh: SplatMesh) {
  const n = mesh.numSplats
  const axes = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]
  let i = 0
  mesh.forEachSplat((_index, center) => {
    if (i >= n) return
    axes[0][i] = center.x
    axes[1][i] = center.y
    axes[2][i] = center.z
    i++
  })

  const min = new THREE.Vector3()
  const max = new THREE.Vector3()
  const lo = Math.floor(i * TRIM)
  const hi = Math.max(lo, Math.ceil(i * (1 - TRIM)) - 1)
  for (let a = 0; a < 3; a++) {
    const values = axes[a].subarray(0, i)
    values.sort()
    min.setComponent(a, values[lo] ?? 0)
    max.setComponent(a, values[hi] ?? 0)
  }

  const box = new THREE.Box3(min, max).applyMatrix4(mesh.matrixWorld)
  const extent = box.getSize(new THREE.Vector3())
  return {
    center: box.getCenter(new THREE.Vector3()),
    // Half the diagonal of the trimmed body — one number for "how big is this",
    // which then sets the camera distance, its clip planes and how fast you
    // fly. A capture in centimetres and one in metres both come out usable.
    radius: Math.max(extent.length() / 2, 0.001),
  }
}

export default function SplatScene({ assets, onExit }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [quality, setQuality] = useState<Quality>(CHAIN[0])
  /** What the scene actually contains, shown in the corner. When something is
   *  wrong the first question is always "is anything in there", and this is
   *  the answer without a console. */
  const [stats, setStats] = useState({ splats: 0, gpu: "" })
  /** Which level is being fetched, and how far in. Null when nothing is. */
  const [busy, setBusy] = useState<{ id: Quality; pct: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState(true)
  const [revealed, setRevealed] = useState(false)

  // Set by the engine below so the buttons can reach into it without the whole
  // scene being rebuilt every time the choice changes.
  const switchRef = useRef<((id: Quality) => void) | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    // Everything built here is torn down in the cleanup below, so a replay
    // never leaves a second GL context or loop behind.
    let disposed = false
    let frame = 0
    let renderer: THREE.WebGLRenderer

    try {
      renderer = new THREE.WebGLRenderer({
        // Spark asks for this off: MSAA does nothing for splats and costs a
        // great deal.
        antialias: false,
        powerPreference: "high-performance",
      })
    } catch (err) {
      setError((err as Error).message)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(host.clientWidth, host.clientHeight, false)
    host.appendChild(renderer.domElement)

    // Which GPU is actually behind this. A software rasterizer will not render
    // splats at any useful rate, and saying so beats a black screen.
    const gl = renderer.getContext()
    const info = gl.getExtension("WEBGL_debug_renderer_info")
    const gpu = String(
      info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    )
    setStats((s) => ({ ...s, gpu }))

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(
      65,
      host.clientWidth / Math.max(1, host.clientHeight),
      0.05,
      1000
    )
    // Replaced by a real one the moment the first cloud is measured — a
    // capture can be in any units and sit anywhere, so nothing is assumed.
    const home = { position: new THREE.Vector3(0, 0, 2.5), target: new THREE.Vector3() }

    const spark = new SparkRenderer({ renderer })
    scene.add(spark)

    // WASD/arrows to move, drag to look, wheel to go forward. Spark's own,
    // which also picks up touch and a gamepad if one is plugged in.
    const controls = new SparkControls({ canvas: renderer.domElement })

    /* ---------------------------------------- loading */

    const splat = SPLATS[0]
    /** The capture as currently shown. Swapped when the level changes. */
    let main: SplatMesh | null = null
    let sky: SplatMesh | null = null
    let loading = false

    const add = async (
      url: string,
      fileType: SplatFileType,
      onProgress?: (event: ProgressEvent) => void
    ) => {
      const blob = assets.blobs[url]
      // Pre-loaded ones are already in memory and arrive whole; anything else
      // is handed to Spark as a URL so it can stream and report as it goes.
      const options: SplatMeshOptions = blob
        ? { fileBytes: new Uint8Array(await blob.arrayBuffer()), fileType }
        : { url, fileType, onProgress }
      if (disposed) return null

      const mesh = new SplatMesh(options)
      mesh.quaternion.copy(UPRIGHT)
      // Added before the wait, not after: Spark decodes on its own render
      // pump, and a mesh outside the scene is never pumped — awaiting first
      // waits forever.
      scene.add(mesh)
      await mesh.initialized
      if (disposed) {
        scene.remove(mesh)
        mesh.dispose()
        return null
      }
      return mesh
    }

    /** Point the camera at a cloud that has just arrived, and scale everything
     *  that depends on how big it turned out to be. */
    const frameOn = (mesh: SplatMesh) => {
      mesh.updateMatrixWorld(true)
      const { center, radius } = measure(mesh)

      // Far enough out that the whole body is in frame, along +Z because
      // nothing in the file says which way is the front.
      home.target.copy(center)
      home.position.copy(center).add(new THREE.Vector3(0, 0, radius * 1.9))
      camera.position.copy(home.position)
      camera.lookAt(home.target)

      camera.near = radius / 500
      camera.far = radius * 60
      camera.updateProjectionMatrix()

      // Fly across the whole thing in about four seconds, whatever its units.
      controls.fpsMovement.moveSpeed = radius * 0.5
    }

    /** Bring one level in and put it on screen. The one already showing stays
     *  until the new one is ready, so a swap sharpens rather than blinks. */
    const show = async (id: Quality) => {
      const level = LEVELS.find((l) => l.id === id)
      if (!level || loading) return
      loading = true
      setBusy({ id, pct: 0 })
      setError(null)
      try {
        const mesh = await add(level.url(splat), level.fileType, (e) => {
          if (disposed) return
          const total = e.total || level.bytes
          setBusy({ id, pct: total > 0 ? Math.min(1, e.loaded / total) : 0 })
        })
        if (disposed || !mesh) return
        // The first cloud in decides the framing; later ones are the same
        // capture at a different density, so the camera must not jump.
        if (!main) frameOn(mesh)
        const previous = main
        main = mesh
        if (previous) {
          scene.remove(previous)
          previous.dispose()
        }
        setQuality(id)
        setReady(true)
        setStats((s) => ({ ...s, splats: mesh.numSplats }))
      } catch (err) {
        if (disposed) return
        console.error("[SplatScene]", err)
        setError((err as Error).message)
      } finally {
        loading = false
        if (!disposed) setBusy(null)
      }
    }

    switchRef.current = (id) => {
      void show(id)
    }

    const boot = async () => {
      // The skybox goes in first — a megabyte, and it is what surrounds
      // everything else. `?sky=0` leaves it out while working on the capture.
      if (splat.skyboxPath && !FLAGS.has("sky=0")) {
        sky = await add(splat.skyboxPath, SplatFileType.SPZ)
      }
      // Then the capture, every copy of it in turn: the draft is on screen in
      // a second, the packed cloud replaces it, and the raw point cloud
      // replaces that. Each waits for the last, so the picture only ever
      // sharpens and the heavy one never competes for bandwidth.
      for (const id of CHAIN) {
        if (disposed) return
        await show(id)
      }
    }

    boot().catch((err) => {
      if (disposed) return
      console.error("[SplatScene]", err)
      setError((err as Error).message)
    })

    /* ---------------------------------------- loop */

    const resize = () => {
      const w = host.clientWidth || 1
      const h = host.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    const tick = () => {
      frame = requestAnimationFrame(tick)
      controls.update(camera)
      renderer.render(scene, camera)
    }
    frame = requestAnimationFrame(tick)

    /* ---------------------------------------- keys */

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit()
      if (e.key.toLowerCase() === "r") {
        camera.position.copy(home.position)
        camera.lookAt(home.target)
      }
    }
    window.addEventListener("keydown", onKey)

    return () => {
      disposed = true
      switchRef.current = null
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("keydown", onKey)
      for (const mesh of [main, sky]) {
        if (!mesh) continue
        scene.remove(mesh)
        mesh.dispose()
      }
      spark.dispose?.()
      renderer.dispose()
      renderer.forceContextLoss?.()
      renderer.domElement.remove()
    }
  }, [assets, onExit])

  // The cover comes off when the capture is up, or when the deadline passes —
  // whichever is first. Nothing is allowed to leave the screen white.
  const [deadline, setDeadline] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDeadline(true), REVEAL_DEADLINE_MS)
    return () => clearTimeout(t)
  }, [])

  // The movement hint is worth showing until they have actually moved.
  useEffect(() => {
    const go = () => setHint(false)
    window.addEventListener("keydown", go, { once: true })
    window.addEventListener("pointerdown", go, { once: true })
    return () => {
      window.removeEventListener("keydown", go)
      window.removeEventListener("pointerdown", go)
    }
  }, [])

  const pick = useCallback((id: Quality) => switchRef.current?.(id), [])

  return (
    <div className="scene" ref={hostRef}>
      {/* The way in. A sheet of pixels sits over the scene from the first
          frame and dissolves upward the moment there is a capture underneath
          it to reveal — so the white the loading screen blooms out to carries
          straight through instead of cutting to black. */}
      {!revealed && (
        <div className="scene-reveal">
          <PixelReveal
            imageSrc=""
            play={ready || deadline}
            onRevealComplete={() => setRevealed(true)}
          />
        </div>
      )}

      <div className="scene-hud">
        <button className="scene-exit" onClick={onExit}>
          ← back
        </button>

        {error ? (
          <span className="scene-stage" data-stage="failed">
            {error}
          </span>
        ) : (
          <div className="scene-levels" role="group" aria-label="capture resolution">
            {LEVELS.map((level) => {
              const active = level.id === quality
              const pending = busy?.id === level.id
              return (
                <button
                  key={level.id}
                  className="scene-level"
                  data-active={active}
                  data-pending={pending}
                  disabled={busy !== null}
                  title={level.note}
                  onClick={() => pick(level.id)}
                >
                  <span className="scene-level-name">{level.label}</span>
                  <span className="scene-level-size">
                    {pending
                      ? `${Math.round((busy?.pct ?? 0) * 100)}%`
                      : size(level.bytes)}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* What is actually in the scene. If the view is empty this says whether
          the capture is in memory and what is drawing it. */}
      <div className="scene-readout">
        <span>{stats.splats.toLocaleString()} splats</span>
        <span>{stats.gpu || "no gl"}</span>
      </div>

      {hint && (
        <div className="scene-hint">
          <span>
            <b>W A S D</b> move
          </span>
          <span>
            <b>drag</b> look
          </span>
          <span>
            <b>scroll</b> forward
          </span>
          <span>
            <b>R</b> reset · <b>esc</b> back
          </span>
        </div>
      )}
    </div>
  )
}
