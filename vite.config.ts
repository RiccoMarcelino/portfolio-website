import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  server: { host: true },
  build: {
    // Splats and other multi-hundred-MB assets must never be inlined.
    assetsInlineLimit: 0,
  },
  // .splat / .ply / .ksplat are served verbatim from /public; listing them here
  // lets you `import url from "...splat?url"` from src/ too.
  assetsInclude: ["**/*.splat", "**/*.ksplat", "**/*.ply"],
})
