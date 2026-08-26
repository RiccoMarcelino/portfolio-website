import { useState } from "react"
import { Analytics } from "@vercel/analytics/react"
import LoadingScreen from "./loader/LoadingScreen"

export default function App() {
  const [entered, setEntered] = useState(false)
  // Bumping this remounts the loader from scratch, so the whole sequence can
  // be replayed without a page refresh while you are tuning it.
  const [run, setRun] = useState(0)

  return (
    <>
      {!entered ? (
        <LoadingScreen key={run} onEnter={() => setEntered(true)} />
      ) : (
        // ── Landing page: intentionally empty ─────────────────────────────
        // The gaussian-splat viewer mounts here later. Until then the only
        // thing past the gate is a way back into the loading sequence.
        <main className="site">
          <button
            className="site-replay"
            onClick={() => {
              setEntered(false)
              setRun((r) => r + 1)
            }}
          >
            replay loading sequence
          </button>
        </main>
      )}
      <Analytics />
    </>
  )
}
