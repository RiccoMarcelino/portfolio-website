/**
 * InteractiveField — the canvas that sits behind every loading scene.
 *
 * A grid of dots that the cursor pushes away from itself, plus expanding rings
 * on click. This is the layer that makes the promise in the copy true: the
 * screen reacts everywhere, not only where the text is.
 *
 * Deliberately cheap — one canvas, no per-dot allocation in the loop, and it
 * throttles itself to a coarser grid on small screens.
 */

import { useEffect, useRef } from "react"

type Ripple = { x: number; y: number; t: number }

type Props = {
  /** 0-1. Dots brighten as the real load progresses. */
  progress: number
  color?: string
  accent?: string
}

export default function InteractiveField({
  progress,
  color = "#2A2A2A",
  accent = "#C6F24E",
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const progressRef = useRef(progress)
  progressRef.current = progress

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let w = 0
    let h = 0
    let dpr = 1
    let spacing = 34
    let cols = 0
    let rows = 0

    // Offsets are stored flat and integrated every frame — no objects per dot.
    let ox = new Float32Array(0)
    let oy = new Float32Array(0)

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      spacing = w < 700 ? 42 : 34
      cols = Math.ceil(w / spacing) + 1
      rows = Math.ceil(h / spacing) + 1
      ox = new Float32Array(cols * rows)
      oy = new Float32Array(cols * rows)
    }
    resize()
    window.addEventListener("resize", resize)

    const cursor = { x: -9999, y: -9999 }
    const onMove = (e: PointerEvent) => {
      cursor.x = e.clientX
      cursor.y = e.clientY
    }
    const onLeave = () => {
      cursor.x = -9999
      cursor.y = -9999
    }

    const ripples: Ripple[] = []
    const onDown = (e: PointerEvent) => {
      ripples.push({ x: e.clientX, y: e.clientY, t: 0 })
      if (ripples.length > 6) ripples.shift()
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown)
    document.addEventListener("pointerleave", onLeave)

    const RADIUS = 150
    const accentRgb = accent

    let raf = 0
    const tick = () => {
      ctx.clearRect(0, 0, w, h)

      const p = progressRef.current
      // Base dots dim → bright as loading completes.
      const baseAlpha = 0.25 + p * 0.35

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c
          const bx = c * spacing
          const by = r * spacing

          // Cursor repulsion, falling off smoothly to zero at RADIUS.
          let tx = 0
          let ty = 0
          const dx = bx - cursor.x
          const dy = by - cursor.y
          const d2 = dx * dx + dy * dy
          if (d2 < RADIUS * RADIUS) {
            const d = Math.sqrt(d2) || 1
            const f = (1 - d / RADIUS) ** 2 * 46
            tx = (dx / d) * f
            ty = (dy / d) * f
          }

          // Ripples shove dots outward as the ring passes over them.
          for (let k = 0; k < ripples.length; k++) {
            const rp = ripples[k]
            const rdx = bx - rp.x
            const rdy = by - rp.y
            const rd = Math.hypot(rdx, rdy) || 1
            const ringR = rp.t * 620
            const band = Math.abs(rd - ringR)
            if (band < 60) {
              const f = (1 - band / 60) * (1 - rp.t) * 40
              tx += (rdx / rd) * f
              ty += (rdy / rd) * f
            }
          }

          ox[i] += (tx - ox[i]) * 0.14
          oy[i] += (ty - oy[i]) * 0.14

          const px = bx + ox[i]
          const py = by + oy[i]
          const disp = Math.hypot(ox[i], oy[i])

          // Displaced dots grow and take the accent colour.
          const heat = Math.min(1, disp / 30)
          const size = 1 + heat * 1.8
          ctx.fillStyle = heat > 0.04 ? accentRgb : color
          ctx.globalAlpha = heat > 0.04 ? 0.3 + heat * 0.7 : baseAlpha
          ctx.beginPath()
          ctx.arc(px, py, size, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      ctx.globalAlpha = 1

      // Advance and retire ripples.
      for (let k = ripples.length - 1; k >= 0; k--) {
        ripples[k].t += 0.016
        if (ripples[k].t >= 1) ripples.splice(k, 1)
      }

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      document.removeEventListener("pointerleave", onLeave)
    }
  }, [color, accent])

  return <canvas ref={canvasRef} className="field" aria-hidden />
}
