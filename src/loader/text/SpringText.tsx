/**
 * SpringText — a word on a spring that chases the cursor, smearing coloured
 * copies of itself behind it as it accelerates (a cheap chromatic trail built
 * from stacked text-shadows).
 *
 * Adapted from the Originkit spring component with two changes for the loading
 * screen: the pointer is tracked at window level (the word chases you anywhere
 * on the page, not only inside its own box), and clicking kicks it with an
 * impulse so there is something to actually *do* while waiting.
 */

import { useEffect, useRef } from "react"

const DAMPING = 0.82
const MAX_CHROMA = 5

type Props = {
  text: string
  color?: string
  /** 0-20. Higher snaps harder toward the cursor. */
  snap?: number
  /** Pixel spacing between chromatic trail copies. */
  gap?: number
  chromaColors?: string[]
  fontSize?: string
}

export default function SpringText({
  text,
  color = "#F2F2F2",
  snap = 10,
  gap = 18,
  chromaColors = ["#C6F24E", "#FF3D81", "#4EE1F2"],
  fontSize = "clamp(2.5rem, 12vw, 10rem)",
}: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const wordRef = useRef<HTMLSpanElement | null>(null)

  // Live config in a ref so prop tweaks apply without restarting the loop.
  const cfgRef = useRef({ springK: 0, gap, colors: chromaColors })
  cfgRef.current = {
    springK: 0.001 * Math.pow(20, Math.max(0, Math.min(20, snap)) / 20),
    gap,
    colors: chromaColors.filter(Boolean).slice(0, MAX_CHROMA),
  }

  useEffect(() => {
    const wrap = wrapRef.current
    const word = wordRef.current
    if (!wrap || !word) return

    let center = { x: 0, y: 0 }
    let limitX = 0
    let limitY = 0

    // Measure with the transform stripped, otherwise the rect we read is the
    // displaced one and the centre drifts a little further every frame.
    const measure = () => {
      const prev = word.style.transform
      word.style.transform = ""
      const r = word.getBoundingClientRect()
      const w = wrap.getBoundingClientRect()
      word.style.transform = prev
      center = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      limitX = Math.max(0, (w.width - r.width) / 2)
      limitY = Math.max(0, (w.height - r.height) / 2)
    }
    measure()

    const ro = new ResizeObserver(measure)
    ro.observe(wrap)
    ro.observe(word)
    window.addEventListener("resize", measure)

    let dispX = 0
    let dispY = 0
    let velX = 0
    let velY = 0

    const trailX = new Float32Array(MAX_CHROMA)
    const trailY = new Float32Array(MAX_CHROMA)

    const cursor = { x: -9999, y: -9999, active: false }

    const onMove = (e: PointerEvent) => {
      cursor.active = true
      cursor.x = e.clientX
      cursor.y = e.clientY
    }
    const onLeave = () => {
      cursor.active = false
    }
    // Clicking anywhere throws the word away from the click point.
    const onDown = (e: PointerEvent) => {
      const dx = center.x + dispX - e.clientX
      const dy = center.y + dispY - e.clientY
      const d = Math.max(40, Math.hypot(dx, dy))
      velX += (dx / d) * 26
      velY += (dy / d) * 26
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown)
    document.addEventListener("pointerleave", onLeave)

    let raf = 0
    const tick = () => {
      const cfg = cfgRef.current

      let targetX = 0
      let targetY = 0
      if (cursor.active) {
        targetX = cursor.x - center.x
        targetY = cursor.y - center.y
      }
      targetX = Math.max(-limitX, Math.min(limitX, targetX))
      targetY = Math.max(-limitY, Math.min(limitY, targetY))

      velX += (targetX - dispX) * cfg.springK
      velY += (targetY - dispY) * cfg.springK
      velX *= DAMPING
      velY *= DAMPING
      dispX += velX
      dispY += velY

      const mag = Math.hypot(dispX, dispY)
      word.style.transform =
        mag < 0.1 ? "" : `translate3d(${dispX.toFixed(2)}px, ${dispY.toFixed(2)}px, 0)`

      const n = cfg.colors.length
      if (n === 0 || cfg.gap === 0) {
        word.style.textShadow = ""
      } else {
        // Trail lags behind the velocity vector; each copy sits one `gap`
        // further back, eased toward its target so it feels like inertia.
        const speed = Math.hypot(velX, velY)
        const ramp = Math.min(1, speed / 2)
        const dirX = speed > 0.001 ? (velX / speed) * ramp : 0
        const dirY = speed > 0.001 ? (velY / speed) * ramp : 0
        const parts: string[] = []
        for (let i = 0; i < n; i++) {
          const offX = -dirX * cfg.gap * (i + 1)
          const offY = -dirY * cfg.gap * (i + 1)
          trailX[i] += (offX - trailX[i]) * 0.25
          trailY[i] += (offY - trailY[i]) * 0.25
          parts.push(
            `${trailX[i].toFixed(2)}px ${trailY[i].toFixed(2)}px 0 ${cfg.colors[i]}`
          )
        }
        word.style.textShadow = parts.join(",")
      }

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener("resize", measure)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      document.removeEventListener("pointerleave", onLeave)
    }
  }, [text])

  return (
    <div ref={wrapRef} className="sp-root">
      <span
        ref={wordRef}
        className="sp-word"
        style={{ color, fontSize }}
      >
        {text}
      </span>
    </div>
  )
}
