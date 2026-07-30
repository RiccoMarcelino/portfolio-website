import { createReadStream, statSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { join, normalize } from "node:path"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"

const SPLAT_DIR = fileURLToPath(new URL("./splats/", import.meta.url))

/**
 * Serves `./splats/` at `/splats/` while developing.
 *
 * The captures live outside `public/` on purpose: anything in there is copied
 * into `dist/` on every build, and half a gigabyte of point cloud has no
 * business being copied anywhere. This hands the same files straight off disk
 * instead, dev only — a production build reads them from the CDN.
 */
function serveSplats(): Plugin {
  return {
    name: "serve-splats",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/splats", (req, res, next) => {
        const name = decodeURIComponent((req.url ?? "").split("?")[0]).replace(/^\/+/, "")
        const file = normalize(join(SPLAT_DIR, name))
        // Anything that climbed out of the folder is not ours to serve.
        if (!name || !file.startsWith(normalize(SPLAT_DIR))) return next()

        let size: number
        try {
          const stat = statSync(file)
          if (!stat.isFile()) return next()
          size = stat.size
        } catch {
          return next()
        }

        // A real Content-Length is the point of this: the loading screen's
        // progress bar is driven by it.
        res.setHeader("Content-Type", "application/octet-stream")
        res.setHeader("Content-Length", String(size))
        res.setHeader("Cache-Control", "no-cache")
        createReadStream(file).pipe(res)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), serveSplats()],
  server: { host: true },
  build: {
    // Splats and other multi-hundred-MB assets must never be inlined.
    assetsInlineLimit: 0,
  },
  // .splat / .ply / .ksplat are served verbatim from /public; listing them here
  // lets you `import url from "...splat?url"` from src/ too.
  assetsInclude: ["**/*.splat", "**/*.ksplat", "**/*.ply", "**/*.spz"],
})
