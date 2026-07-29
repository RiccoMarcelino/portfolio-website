/**
 * FlickerText — a dying-neon-tube entrance. The word cuts between invisible,
 * outline-only and filled states on an eased schedule (flickers cluster at the
 * start, then settle), while individual letters keep stuttering underneath.
 *
 * Written fresh rather than ported, but the phase model matches the Originkit
 * flicker component: a sequence of [invisible, visible] pairs whose intervals
 * are sampled from an easing curve, so the strobe decelerates into a hold.
 */

import { useEffect, useRef, useState } from "react"

type Phase = "invisible" | "outline" | "filled"

type Props = {
  text: string
  color?: string
  strokeColor?: string
  /** Seconds the whole flicker-in takes. */
  duration?: number
  /** How many on/off cycles to fit into `duration`. */
  flickerCount?: number
  /** How many of the early visible frames render as outline only. */
  strokeCount?: number
  fontSize?: string
  /** Keep single letters stuttering after the word has settled. */
  letterFlicker?: boolean
}

/** Ease-out: intervals start dense and stretch out toward the end. */
const easeOut = (t: number) => 1 - (1 - t) * (1 - t)

export default function FlickerText({
  text,
  color = "#F2F2F2",
  strokeColor = "#C6F24E",
  duration = 2.2,
  flickerCount = 6,
  strokeCount = 2,
  fontSize = "clamp(2.5rem, 12vw, 10rem)",
  letterFlicker = true,
}: Props) {
  const [phase, setPhase] = useState<Phase>("invisible")
  const [dim, setDim] = useState<Set<number>>(new Set())
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const stutter = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setPhase("invisible")
    setDim(new Set())

    const totalMs = duration * 1000
    const strokes = Math.min(strokeCount, flickerCount)

    // Visible frames: the first `strokes` are outline, the rest are filled.
    const visible: Phase[] = [
      ...Array<Phase>(strokes).fill("outline"),
      ...Array<Phase>(Math.max(1, flickerCount - strokes)).fill("filled"),
    ]
    // Interleave a blackout before every visible frame.
    const sequence: Phase[] = visible.flatMap((p) => ["invisible" as Phase, p])

    // Sample the ease curve to get per-step intervals.
    let prev = 0
    let cursor = 0
    sequence.forEach((p, i) => {
      const cur = easeOut((i + 1) / sequence.length) * totalMs
      const at = cursor
      timers.current.push(setTimeout(() => setPhase(p), at))
      cursor += Math.max(0, cur - prev)
      prev = cur
    })
    timers.current.push(setTimeout(() => setPhase("filled"), cursor))

    if (letterFlicker) {
      const indices = text
        .split("")
        .map((c, i) => (c.trim() ? i : -1))
        .filter((i) => i >= 0)

      // After the word settles, keep 1-2 random letters guttering on a loop.
      stutter.current = setInterval(() => {
        if (indices.length === 0) return
        const n = 1 + ((Math.random() * 2) | 0)
        const shuffled = [...indices].sort(() => Math.random() - 0.5)
        setDim(new Set(shuffled.slice(0, n)))
        timers.current.push(
          setTimeout(() => setDim(new Set()), 60 + Math.random() * 90)
        )
      }, 900)
    }

    return () => {
      timers.current.forEach(clearTimeout)
      timers.current = []
      if (stutter.current !== null) {
        clearInterval(stutter.current)
        stutter.current = null
      }
    }
  }, [text, duration, flickerCount, strokeCount, letterFlicker])

  const style: React.CSSProperties = {
    fontSize,
    opacity: phase === "invisible" ? 0 : 1,
    color: phase === "outline" ? "transparent" : color,
    WebkitTextStrokeWidth: phase === "outline" ? "1.5px" : "0px",
    WebkitTextStrokeColor: strokeColor,
    textShadow:
      phase === "filled"
        ? `0 0 24px ${strokeColor}55, 0 0 60px ${strokeColor}22`
        : "none",
  }

  return (
    <div className="fk-root">
      <span className="fk-word" style={style}>
        {text.split("").map((c, i) => (
          <span
            key={i}
            style={{ opacity: dim.has(i) ? 0.25 : 1 }}
            className="fk-char"
          >
            {c === " " ? " " : c}
          </span>
        ))}
      </span>
    </div>
  )
}
