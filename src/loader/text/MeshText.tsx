/**
 * MeshText — the word is rasterised to a texture, mapped onto a 96×40 vertex
 * grid, and every vertex is a damped spring. Dragging the cursor across it
 * pulls the mesh like wet paint; RGB fringing appears on the fast-moving parts.
 *
 * Adapted from the Originkit WebGL component. Changes for the loading screen:
 * pointer is tracked at window level, the font is awaited before rasterising
 * (otherwise the canvas silently falls back to a system font), and there is a
 * plain-DOM fallback when WebGL2 is unavailable.
 */

import { useEffect, useRef, useState } from "react"

const GRID_W = 96
const GRID_H = 40
const SPRING_K = 0.08
const DAMPING = 0.9
const DT = 0.1
const CHROMA = 0.005

const VERT_SRC = `#version 300 es
in vec2 aPos;
in vec2 aUv;
in vec2 aDisp;
out vec2 vUv;
out float vMag;
void main() {
  gl_Position = vec4(aPos + aDisp, 0.0, 1.0);
  vUv = aUv;
  vMag = length(aDisp);
}`

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
in float vMag;
out vec4 outColor;
uniform sampler2D uTex;
uniform float uChroma;
uniform vec3 uColorA;
uniform vec3 uColorB;
void main() {
  vec4 base = texture(uTex, vUv);
  if (uChroma > 0.0) {
    float o = uChroma * ${CHROMA.toFixed(5)} * clamp(vMag * 8.0, 0.0, 1.0);
    float aOff = texture(uTex, vUv + vec2(o, 0.0)).a;
    float bOff = texture(uTex, vUv - vec2(o, 0.0)).a;
    // Solid glyph colour, plus colour A on the +offset fringe and colour B on
    // the -offset fringe.
    vec3 col = base.rgb * base.a;
    col += uColorA * max(0.0, aOff - base.a);
    col += uColorB * max(0.0, bOff - base.a);
    outColor = vec4(col, max(base.a, max(aOff, bOff)));
  } else {
    outColor = base;
  }
}`

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.error("shader compile:", gl.getShaderInfoLog(sh))
    gl.deleteShader(sh)
    return null
  }
  return sh
}

function parseColor(v: string): [number, number, number] {
  const s = v.trim()
  if (s.startsWith("#")) {
    let h = s.slice(1)
    if (h.length === 3) h = h.split("").map((c) => c + c).join("")
    if (h.length >= 6) {
      return [
        parseInt(h.slice(0, 2), 16) / 255,
        parseInt(h.slice(2, 4), 16) / 255,
        parseInt(h.slice(4, 6), 16) / 255,
      ]
    }
  }
  return [1, 1, 1]
}

type Props = {
  text: string
  color?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: number
  /** 0-50. How hard the cursor drags the mesh. */
  force?: number
  colorSplit?: boolean
  splitColors?: string[]
}

export default function MeshText({
  text,
  color = "#F2F2F2",
  fontSize = 150,
  fontFamily = "Inter",
  fontWeight = 900,
  force = 18,
  colorSplit = true,
  splitColors = ["#C6F24E", "#FF3D81", "#4EE1F2"],
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [failed, setFailed] = useState(false)

  const splitRef = useRef(colorSplit)
  splitRef.current = colorSplit
  const colorsRef = useRef<[number, number, number][]>([])
  colorsRef.current = splitColors.map(parseColor)
  const forceRef = useRef(force / 10)
  forceRef.current = force / 10

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    })
    if (!gl) {
      setFailed(true)
      return
    }

    /* ── grid geometry ─────────────────────────────────────────────────── */
    const vertCount = (GRID_W + 1) * (GRID_H + 1)
    const positions = new Float32Array(vertCount * 2)
    const uvs = new Float32Array(vertCount * 2)
    for (let y = 0; y <= GRID_H; y++) {
      for (let x = 0; x <= GRID_W; x++) {
        const i = y * (GRID_W + 1) + x
        const u = x / GRID_W
        const v = y / GRID_H
        positions[i * 2] = u * 2 - 1
        positions[i * 2 + 1] = 1 - v * 2
        uvs[i * 2] = u
        uvs[i * 2 + 1] = v
      }
    }
    const indexCount = GRID_W * GRID_H * 6
    const indices = new Uint32Array(indexCount)
    let idx = 0
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const a = y * (GRID_W + 1) + x
        const c = a + (GRID_W + 1)
        indices[idx++] = a
        indices[idx++] = c
        indices[idx++] = a + 1
        indices[idx++] = a + 1
        indices[idx++] = c
        indices[idx++] = c + 1
      }
    }

    const disp = new Float32Array(vertCount * 2)
    const vel = new Float32Array(vertCount * 2)

    /* ── gl setup ──────────────────────────────────────────────────────── */
    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) {
      setFailed(true)
      return
    }
    const program = gl.createProgram()!
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("program link:", gl.getProgramInfoLog(program))
      setFailed(true)
      return
    }

    const aPos = gl.getAttribLocation(program, "aPos")
    const aUv = gl.getAttribLocation(program, "aUv")
    const aDisp = gl.getAttribLocation(program, "aDisp")
    const uTex = gl.getUniformLocation(program, "uTex")
    const uChroma = gl.getUniformLocation(program, "uChroma")
    const uColorA = gl.getUniformLocation(program, "uColorA")
    const uColorB = gl.getUniformLocation(program, "uColorB")

    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)

    const mkBuf = (data: BufferSource, loc: number, usage: number) => {
      const b = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, data, usage)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      return b
    }
    const posBuf = mkBuf(positions, aPos, gl.STATIC_DRAW)
    const uvBuf = mkBuf(uvs, aUv, gl.STATIC_DRAW)
    const dispBuf = mkBuf(disp, aDisp, gl.DYNAMIC_DRAW)

    const idxBuf = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)

    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    let cancelled = false

    const rebuildTex = async () => {
      const w = Math.max(2, canvas.width)
      const h = Math.max(2, canvas.height)
      const dpr = window.devicePixelRatio || 1
      const px = fontSize * dpr

      // Wait for the webfont, or canvas2d silently rasterises a system font.
      try {
        await document.fonts?.load(`${fontWeight} ${px}px ${fontFamily}`)
        await document.fonts?.ready
      } catch {
        /* font API unavailable — fall through with whatever is loaded */
      }
      if (cancelled) return

      const c2 = document.createElement("canvas")
      c2.width = w
      c2.height = h
      const ctx = c2.getContext("2d")!
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = color
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.font = `${fontWeight} ${px}px ${fontFamily}, sans-serif`
      ctx.fillText(text, w / 2, h / 2)

      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2)
    }

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const rect = wrap.getBoundingClientRect()
      const w = Math.max(2, Math.round(rect.width * dpr))
      const h = Math.max(2, Math.round(rect.height * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
        rebuildTex()
      }
    }
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)
    resize()
    rebuildTex()

    /* ── pointer ───────────────────────────────────────────────────────── */
    const cursor = { x: 99, y: 99, px: 99, py: 99, vx: 0, vy: 0, inside: false }
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const y = 1 - ((e.clientY - rect.top) / rect.height) * 2
      if (!cursor.inside) {
        cursor.px = x
        cursor.py = y
        cursor.inside = true
      }
      cursor.x = x
      cursor.y = y
    }
    const onLeave = () => {
      cursor.inside = false
      cursor.x = 99
      cursor.y = 99
      cursor.vx = 0
      cursor.vy = 0
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    document.addEventListener("pointerleave", onLeave)

    /* ── loop ──────────────────────────────────────────────────────────── */
    let raf = 0
    const tick = () => {
      cursor.vx = cursor.x - cursor.px
      cursor.vy = cursor.y - cursor.py
      // A teleporting cursor (tab-in, scroll jump) would launch the mesh.
      if (Math.hypot(cursor.vx, cursor.vy) > 0.3) {
        cursor.vx = 0
        cursor.vy = 0
      }
      cursor.px = cursor.x
      cursor.py = cursor.y

      const fpull = forceRef.current
      for (let i = 0; i < vertCount; i++) {
        const i2 = i * 2
        const dx = disp[i2]
        const dy = disp[i2 + 1]

        const cx = cursor.x - (positions[i2] + dx)
        const cy = cursor.y - (positions[i2 + 1] + dy)
        const proximity = Math.max(0, 1 / (1 + Math.hypot(cx, cy) / 0.05) - 0.1)

        let vx = vel[i2] + cursor.vx * fpull * proximity
        let vy = vel[i2 + 1] + cursor.vy * fpull * proximity
        vx -= dx * SPRING_K
        vy -= dy * SPRING_K
        vx *= DAMPING
        vy *= DAMPING
        vel[i2] = vx
        vel[i2 + 1] = vy

        disp[i2] = Math.max(-1, Math.min(1, dx + vx * DT))
        disp[i2 + 1] = Math.max(-1, Math.min(1, dy + vy * DT))
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, dispBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, disp)

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1i(uTex, 0)
      gl.uniform1f(uChroma, splitRef.current ? 1 : 0)

      // Advance through the palette so the fringe colour drifts over time.
      const cols = colorsRef.current
      let cA: [number, number, number] = [1, 0, 0]
      let cB: [number, number, number] = [0, 0, 1]
      if (cols.length === 1) {
        cA = cB = cols[0]
      } else if (cols.length > 1) {
        const i = Math.floor(performance.now() / 400) % cols.length
        cA = cols[i]
        cB = cols[(i + 1) % cols.length]
      }
      gl.uniform3f(uColorA, cA[0], cA[1], cA[2])
      gl.uniform3f(uColorB, cB[0], cB[1], cB[2])

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.bindVertexArray(vao)
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0)

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener("pointermove", onMove)
      document.removeEventListener("pointerleave", onLeave)
      ;[posBuf, uvBuf, dispBuf, idxBuf].forEach((b) => gl.deleteBuffer(b))
      gl.deleteTexture(tex)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [text, color, fontSize, fontFamily, fontWeight])

  if (failed) {
    // No WebGL2 — still show the word rather than an empty stage.
    return (
      <div className="mt-root">
        <span className="mt-fallback" style={{ color }}>
          {text}
        </span>
      </div>
    )
  }

  return (
    <div ref={wrapRef} className="mt-root">
      <canvas ref={canvasRef} className="mt-canvas" />
    </div>
  )
}
