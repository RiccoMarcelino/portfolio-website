import { Suspense, lazy, useCallback, useEffect, useState } from "react"
import LoadingScreen from "./loader/LoadingScreen"
import type { LoadedAssets } from "./loader/useAssetLoader"

// The splat renderer is around two megabytes of WebAssembly and shaders, and
// nothing before the ENTER gate needs a line of it. Split out, it downloads
// alongside the capture while the opening act plays rather than in front of it.
const SplatScene = lazy(() => import("./scene/SplatScene"))

/** `/?scene` jumps straight past the gate while developing, so the viewer can
 *  be worked on without sitting through the opening act on every reload.
 *  Nothing is pre-loaded that way, so the scene fetches its own bytes. */
const SKIP_GATE =
  import.meta.env.DEV && new URLSearchParams(window.location.search).has("scene")

export default function App() {
  // What the loading screen downloaded. Non-null is also what "we are past the
  // gate" means — the two can never disagree.
  const [assets, setAssets] = useState<LoadedAssets | null>(
    SKIP_GATE ? { objectUrls: {}, blobs: {} } : null
  )
  // Bumping this remounts the loader from scratch, so the whole sequence can
  // be replayed without a page refresh while you are tuning it.
  const [run, setRun] = useState(0)

  // Pull the viewer's chunk down during the loading screen, so pressing ENTER
  // is not the moment we start fetching two megabytes of renderer.
  useEffect(() => {
    void import("./scene/SplatScene")
  }, [])

  const back = useCallback(() => {
    setAssets(null)
    setRun((r) => r + 1)
  }, [])

  if (!assets) return <LoadingScreen key={run} onEnter={setAssets} />

  return (
    <Suspense fallback={<div className="scene" />}>
      <SplatScene assets={assets} onExit={back} />
    </Suspense>
  )
}
