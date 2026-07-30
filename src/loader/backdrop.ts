/**
 * The backdrop is dealt, not fixed.
 *
 * Two motion fields can sit behind the loading screen, and which one turns up —
 * along with how it turns, how fast, and from where — is decided once per
 * visit. Nobody should see the same opening twice.
 *
 * Only motion and geometry are drawn from. The palettes stay as their presets:
 * the point is a screen that reads differently every time, not one that looks
 * like a different site every time.
 */

import type { VortexProps } from "./Vortex"

export type Backdrop =
  | { kind: "vortex"; props: VortexProps }
  | { kind: "blackhole"; props: BlackHoleDeal }

/** The props this app passes the Black Hole. Its own type is not exported, and
 *  every field here is optional on it. */
export type BlackHoleDeal = {
  particleCount: number
  particleSize: number
  outerRadius: number
  tilt: number
  tiltSideway: number
  trail: number
  orbitSpeed: number
  pullSpeed: number
  centre: { voidRadius: number; voidX: number; voidY: number }
}

const between = (a: number, b: number) => a + Math.random() * (b - a)
const whole = (a: number, b: number) => Math.round(between(a, b))
const coin = (odds = 0.5) => Math.random() < odds

/** The tornado, drawn around the tuned preset. Recognisably the same form,
 *  never the same run of it. */
function vortex(): VortexProps {
  return {
    background: "#000000",
    topRadius: whole(300, 460),
    waistRadius: whole(38, 74),
    // Where it pinches is what most changes the silhouette, so it gets the
    // widest range of anything here.
    waistPosition: whole(34, 66),
    bottomRadius: whole(950, 1350),
    twist: Number(between(2.2, 4.2).toFixed(2)),
    zoom: whole(66, 84),
    speed: whole(7, 14),
    direction: coin() ? "right" : "left",
    lineOptions: { count: 240, color: "#ffffff", glow: 10 },
    dots: true,
    dotOptions: {
      count: 8000,
      size: whole(16, 24),
      color: "#ffffff",
      glow: 10,
      flicker: whole(7, 10),
    },
    comets: true,
    cometOptions: {
      count: whole(7, 14),
      speed: whole(4, 8),
      color: "#F9731A",
      glow: 6,
      tail: whole(14, 24),
      // How long before the first one runs, and the gap between them.
      delay: whole(5, 11),
      collide: whole(4, 9),
    },
    repel: false,
    repelOptions: { radius: 60, strength: 10 },
  }
}

/** The accretion disk. Tilt and the off-centre void are what make one draw
 *  read as a different sky from the last. */
function blackhole(): BlackHoleDeal {
  return {
    particleCount: whole(1100, 2400),
    // The component maps 1–50 onto half a pixel to four and a half. Anything
    // under ten is a disk you have to hunt for on a large screen.
    particleSize: whole(12, 26),
    outerRadius: whole(58, 84),
    tilt: whole(6, 34),
    tiltSideway: whole(120, 210),
    trail: whole(34, 50),
    orbitSpeed: whole(2, 7),
    // Mostly a stable orbit; now and then everything is falling in.
    pullSpeed: coin(0.25) ? whole(1, 4) : 0,
    centre: {
      voidRadius: whole(28, 52),
      voidX: whole(38, 62),
      voidY: whole(38, 62),
    },
  }
}

/** One visit's backdrop. Call once, at mount. */
export function dealBackdrop(): Backdrop {
  return coin() ? { kind: "vortex", props: vortex() } : { kind: "blackhole", props: blackhole() }
}
