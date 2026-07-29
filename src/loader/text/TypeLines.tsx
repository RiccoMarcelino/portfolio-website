/**
 * TypeLines — a terminal that types a list of lines in sequence with a blinking
 * block cursor. Used for the boot scene.
 */

import { useEffect, useState } from "react"

type Props = {
  lines: string[]
  /** Characters per second. */
  cps?: number
  /** Seconds to pause at the end of each line. */
  linePause?: number
}

export default function TypeLines({ lines, cps = 55, linePause = 0.22 }: Props) {
  const [done, setDone] = useState<string[]>([])
  const [current, setCurrent] = useState("")

  useEffect(() => {
    let cancelled = false
    setDone([])
    setCurrent("")

    const run = async () => {
      const wait = (ms: number) =>
        new Promise<void>((r) => setTimeout(r, ms))

      for (const line of lines) {
        for (let i = 1; i <= line.length; i++) {
          if (cancelled) return
          setCurrent(line.slice(0, i))
          await wait(1000 / cps)
        }
        if (cancelled) return
        await wait(linePause * 1000)
        if (cancelled) return
        setDone((d) => [...d, line])
        setCurrent("")
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [lines, cps, linePause])

  return (
    <div className="tl-root">
      {done.map((l, i) => (
        <div key={i} className="tl-line tl-done">
          {l}
        </div>
      ))}
      {current && (
        <div className="tl-line">
          {current}
          <span className="tl-caret" />
        </div>
      )}
    </div>
  )
}
