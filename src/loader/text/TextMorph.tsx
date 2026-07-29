/**
 * TextMorph — words blur-morph into one another through an SVG gooey filter.
 * Adapted from the Originkit component; de-Framer'd and given real props.
 *
 * The whole animation is pure CSS keyframes, so it costs no JS per frame and
 * keeps running smoothly even while the main thread is busy decoding a splat.
 */

import { useId, useMemo } from "react"

type Props = {
  words: string[]
  color?: string
  /** Seconds one word takes to morph into the next. */
  morph?: number
  /** Seconds a word sits fully visible before morphing out. */
  hold?: number
  fontSize?: string
  fontWeight?: number
  letterSpacing?: string
}

export default function TextMorph({
  words,
  color = "#F2F2F2",
  morph = 0.9,
  hold = 1.1,
  fontSize = "clamp(2.5rem, 11vw, 9rem)",
  fontWeight = 900,
  letterSpacing = "-0.03em",
}: Props) {
  const rawId = useId()
  const safeId = rawId.replace(/:/g, "")
  const filterId = `tm-goo-${safeId}`
  const animName = `tm-rot-${safeId}`

  const list = useMemo(() => words.filter(Boolean), [words])
  const count = Math.max(1, list.length)

  // Each word owns a slot of (morph + hold). The full loop is count slots and
  // every word runs the whole loop offset by its slot index, so word i morphs
  // out exactly as word i+1 morphs in.
  const m = Math.max(0.1, morph)
  const h = Math.max(0, hold)
  const slot = m + h
  const cycle = slot * count
  const pct = (s: number) => Math.min(100, (s / cycle) * 100).toFixed(4)

  const keyframes = `
@keyframes ${animName} {
  0%                { opacity: 0; filter: blur(20px); transform: translate(-50%,-50%) scale(0.8); }
  ${pct(m)}%        { opacity: 1; filter: blur(0px);  transform: translate(-50%,-50%) scale(1); }
  ${pct(m + h)}%    { opacity: 1; filter: blur(0px);  transform: translate(-50%,-50%) scale(1); }
  ${pct(2 * m + h)}%, 100% { opacity: 0; filter: blur(20px); transform: translate(-50%,-50%) scale(1.2); }
}`

  const longest = list.reduce((a, w) => (w.length > a.length ? w : a), "")

  return (
    <div className="tm-root">
      <style>{keyframes}</style>

      <svg className="tm-defs" aria-hidden>
        <defs>
          <filter id={filterId}>
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0
                      0 1 0 0 0
                      0 0 1 0 0
                      0 0 0 25 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        className="tm-stage"
        style={{ filter: `url(#${filterId})`, fontSize, fontWeight, letterSpacing }}
      >
        <div className="tm-anchor">
          {/* Invisible longest word reserves the width so nothing reflows. */}
          <span className="tm-ghost">{longest || " "}</span>

          {list.map((word, i) => (
            <span
              key={`${word}-${i}`}
              className="tm-word"
              style={{
                color,
                // Delay must live inside the `animation` shorthand — a separate
                // animationDelay longhand gets clobbered by the shorthand's
                // implicit `0s`.
                animation: `${animName} ${cycle}s ${(slot * i).toFixed(3)}s infinite ease-in-out`,
              }}
            >
              {word}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
