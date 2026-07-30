import { SPLATS } from "./models"
import type { AssetSpec } from "./useAssetLoader"

/**
 * THE MANIFEST — what the loading screen actually downloads.
 *
 * Built from `models.ts` rather than written by hand, so a new capture is one
 * paste over there and nothing to change here.
 *
 * Three bodies per splat, in the order they are wanted:
 *   1. the downsample — small, so something can be on screen early
 *   2. the compressed cloud — the real thing, and the bulk of the wait
 *   3. the skybox — what surrounds it
 *
 * The raw .ply is deliberately left out: it is the same geometry uncompressed,
 * and hundreds of megabytes of it.
 *
 * `bytes` are the sizes these URLs report today, used only to weight the bar
 * before headers land — the real Content-Length replaces each one as soon as it
 * arrives, so they going stale costs nothing.
 */
export const ASSETS: AssetSpec[] = SPLATS.flatMap((splat) =>
  [
    { url: splat.downSamplePath, bytes: 942_545 },
    { url: splat.spzPath, bytes: 41_423_931 },
    { url: splat.skyboxPath, bytes: 793_834 },
  ].filter((a) => a.url)
)
