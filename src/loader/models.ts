/**
 * MODELS — the splat manifest, kept verbatim as the capture service returned it.
 *
 * Paste a new response over `MANIFEST` and everything downstream follows: the
 * loading screen's asset list, its byte counters, and later the viewer itself.
 * Nothing here is rewritten or renamed, so the next paste is a straight swap.
 *
 * The four bodies each capture ships:
 *   plyPath         the raw point cloud. Hundreds of MB — never for the web.
 *   spzPath         the same cloud compressed. This is the one you render.
 *   downSamplePath  a thinned version, small enough to show almost at once.
 *   skyboxPath      the surrounding environment, as its own splat.
 */

export type SplatPaths = {
  splatElementId: string
  plyPath: string
  spzPath: string
  kooAssetPath: string
  downSamplePath: string
  sogPath: string
  skyboxPath: string
}

export type SplatManifest = {
  c: string
  m: string
  d: { splatPaths: SplatPaths[] }
  f: unknown
}

export const MANIFEST: SplatManifest = {
  c: "0",
  m: "",
  d: {
    splatPaths: [
      {
        splatElementId: "596d0deb-4c4c-48c7-99a4-fa96744fc8d2",
        plyPath:
          "https://holo-cos.aholo3d.cn/3dgs-common/3FO4F8PNBXBQ/2026/7/26/54adaf59d3c249579ef013b00c9a9c8f_point_cloud.ply",
        spzPath:
          "https://holo-cos.aholo3d.cn/3dgs/2026/7/26/3dgs-common/3FO4F8PNBXBQ/54adaf59d3c249579ef013b00c9a9c8f_point_cloud_compressed.spz",
        kooAssetPath:
          "3dgs/2026/7/26/3dgs-common/3FO4F8PNBXBQ/54adaf59d3c249579ef013b00c9a9c8f_point_cloud_compressed.spz",
        downSamplePath:
          "https://holo-cos.aholo3d.cn/3dgs-common/3FO4F8PNBXBQ/2026/7/26/54adaf59d3c249579ef013b00c9a9c8f_point_cloud_downsample.spz",
        sogPath: "",
        skyboxPath:
          "https://holo-cos.aholo3d.cn/3dgs-common/3FO4F8PNBXBQ/2026/7/26/54adaf59d3c249579ef013b00c9a9c8f_background.spz",
      },
    ],
  },
  f: null,
}

/**
 * Where a body is actually read from.
 *
 * Developing, that is `./splats/` off disk — 43MB over the CDN on every reload
 * is a minute of nothing, and the same bytes come off localhost instantly.
 * Built, it is the CDN URL the manifest carries. Same filenames either way, so
 * the switch is only ever the part in front.
 *
 * A file missing from `splats/` 404s rather than falling back: a silent CDN
 * fetch would hide the gap and cost the minute anyway.
 */
export const source = (url: string): string =>
  import.meta.env.DEV && url ? `/splats/${url.split("/").pop()}` : url

/** The manifest with every path already pointed at wherever it is being read
 *  from — what the rest of the app should use. */
export const SPLATS: SplatPaths[] = MANIFEST.d.splatPaths.map((splat) => ({
  ...splat,
  plyPath: source(splat.plyPath),
  spzPath: source(splat.spzPath),
  downSamplePath: source(splat.downSamplePath),
  skyboxPath: source(splat.skyboxPath),
}))
