import type { AssetSpec } from "./useAssetLoader"

/**
 * THE MANIFEST.
 *
 * While this array is empty the loading screen runs on a simulated progress
 * curve, so you can build and tune the whole sequence before the splat exists.
 *
 * When your capture is ready, drop it in `public/assets/` and list it here.
 * `bytes` is only an initial estimate — the real Content-Length replaces it as
 * soon as response headers land, so a rough number is fine.
 *
 *   export const ASSETS: AssetSpec[] = [
 *     { url: "/assets/room.splat", bytes: 300_000_000 },
 *     { url: "/assets/env.ktx2",   bytes:   8_000_000 },
 *   ]
 */
export const ASSETS: AssetSpec[] = []
