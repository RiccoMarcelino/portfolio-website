/**
 * ScrambleText — text that decodes out of random glyph noise, character by
 * character, left to right. Used for the "why is this taking so long" copy so
 * that reading it feels like receiving a transmission.
 *
 * Driven by a single rAF loop that mutates one string of state per frame.
 */

import { useEffect, useRef, useState } from "react"

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$*<>/\\|{}[]^~"

type Props = {
  text: string
  /** Seconds before the decode starts. */
  delay?: number
  /** Characters revealed per second. */
  speed?: number
  className?: string
  style?: React.CSSProperties
}

export default function ScrambleText({
  text,
  delay = 0,
  speed = 34,
  className,
  style,
}: Props) {
  const [out, setOut] = useState("")
  const frame = useRef(0)

  useEffect(() => {
    let raf = 0
    let start = 0
    frame.current = 0

    // Locked characters are settled; everything past the cursor is noise.
    // Whitespace resolves for free so word shapes appear before the letters do.
    const tick = (now: number) => {
      if (!start) start = now
      const elapsed = (now - start) / 1000 - delay

      if (elapsed < 0) {
        raf = requestAnimationFrame(tick)
        return
      }

      const revealed = Math.floor(elapsed * speed)
      if (revealed >= text.length) {
        setOut(text)
        return
      }

      let s = ""
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        if (i < revealed || ch === " " || ch === "\n") {
          s += ch
        } else {
          // Re-roll only every few frames so it reads as texture, not static.
          s += GLYPHS[(Math.random() * GLYPHS.length) | 0]
        }
      }
      setOut(s)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [text, delay, speed])

  return (
    <span className={className} style={style}>
      {out}
    </span>
  )
}
