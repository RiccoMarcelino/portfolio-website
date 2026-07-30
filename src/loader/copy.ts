/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  ALL LOADING-SCREEN COPY LIVES HERE.
 *
 *  Everything the user reads while the splat downloads is in this one file so
 *  you can rewrite the jokes without touching a single component.
 *
 *  START BY EDITING `ME` BELOW — every TODO is interpolated into the script.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const ME = {
  /** Your name, as it should appear huge on screen. */
  name: "RICCO MARCELINO",
  /** TODO: what you do, lowercase-ish, short. */
  role: "3d / creative developer",
  /** TODO: where you are. Used for a timezone joke. */
  city: "somewhere with bad wifi",
  /** TODO: the drink/snack that funded this website. */
  vice: "cold coffee",
  /** TODO: how long you actually held the pose for the capture. */
  poseSeconds: 40,
  /** TODO: how many photos went into the splat. */
  photoCount: 312,
  /** TODO: roughly how big the scene is, in MB. Shown as a real number. */
  sceneSizeMb: 300,
  /** TODO: how many times you re-shot the capture before it worked. */
  retakes: 6,
  /** TODO: a still of the capture, revealed when ENTER is hovered. Drop one in
   *  `public/` and point at it, e.g. "/poster.jpg". Left empty the panel holds
   *  a placeholder rather than a broken image. */
  poster: "",
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  SCENE 1 — BOOT. Terminal lines that type out one after another.           */
/* ────────────────────────────────────────────────────────────────────────── */

export const BOOT_LINES: string[][] = [
  [
    "> establishing connection ................ ok",
    "> negotiating bandwidth ................. ok",
    "> locating a human ...................... found 1",
    `> subject: ${ME.name.toLowerCase()} — ${ME.role}`,
    "> warning: payload is unreasonably large",
    "> proceeding anyway",
  ],
  [
    "> still downloading",
    "> yes, really",
    "> checking if you left ................... you are still here",
    "> respect",
    "> continuing",
  ],
  [
    "> reticulating splines (legally required)",
    "> pretending this bar is linear",
    "> it is not linear",
    "> almost",
  ],
]

/* ────────────────────────────────────────────────────────────────────────── */
/*  SCENE 2 — MORPH. Big words that blur-morph into each other.               */
/*  Keep each entry SHORT. These render at ~120px.                            */
/* ────────────────────────────────────────────────────────────────────────── */

export const MORPH_WORDS: string[][] = [
  ["HELLO", "THIS", "TAKES", "A SECOND"],
  ["BREATHE", "IT IS", "WORTH IT", "PROMISE"],
  ["STILL", "GOING", "SORRY", "ART IS SLOW"],
  ["ALMOST", "THERE", "REALLY", "THIS TIME"],
]

/* ────────────────────────────────────────────────────────────────────────── */
/*  SCENE 3 — THE EXPLANATION. Why it is actually taking this long.           */
/*  Rendered as scramble-decoding paragraphs. Real information, told badly.   */
/* ────────────────────────────────────────────────────────────────────────── */

export type Explainer = { heading: string; body: string }

export const EXPLAINERS: Explainer[][] = [
  [
    {
      heading: "WHAT IS HAPPENING",
      body: `You are not loading a webpage. You are downloading a room. ${ME.sceneSizeMb}MB of one, with me standing in it.`,
    },
    {
      heading: "GAUSSIAN SPLATTING",
      body: `${ME.photoCount} photographs got fed to an algorithm that reconstructed the space as millions of tiny translucent blobs. Each blob remembers a position, a colour, a rotation and how squished it is. Together they remember a room.`,
    },
    {
      heading: "WHY NOT A NORMAL PHOTO",
      body: "Because a photo has one angle and no opinion. This has every angle, and you get to move through it.",
    },
  ],
  [
    {
      heading: "THE HONEST ANSWER",
      body: `Normal websites ship text. This one ships geometry. Text compresses beautifully. Geometry does not care about your feelings.`,
    },
    {
      heading: "THE POSE",
      body: `I held still for ${ME.poseSeconds} seconds while a camera orbited me. ${ME.retakes} takes. My face in the first ${ME.retakes - 1} looked like I was being audited.`,
    },
    {
      heading: "GOOD NEWS",
      body: "This only happens once. Your browser caches it. Every visit after this one is instant, and you will never know this screen existed.",
    },
  ],
  [
    {
      heading: "IN 1998",
      body: `${ME.sceneSizeMb}MB over dial-up was an eleven hour download. You have been waiting seconds. Perspective is free.`,
    },
    {
      heading: "ABOUT ME, BRIEFLY",
      body: `${ME.name.toLowerCase()} — ${ME.role}, based in ${ME.city}, powered largely by ${ME.vice}. I build things that take too long to load and are hopefully worth it.`,
    },
    {
      heading: "FUN FACT",
      body: "Every blob you are about to see is mathematically a 3D bell curve. You are downloading several million bell curves. Statistics finally did something beautiful.",
    },
  ],
]

/* ────────────────────────────────────────────────────────────────────────── */
/*  SCENE 4 — DRAG ME. The WebGL mesh word the cursor pushes around.          */
/* ────────────────────────────────────────────────────────────────────────── */

export const MESH_WORDS: string[] = ["DRAG ME", "AGAIN", "HARDER", "NICE"]

/* ────────────────────────────────────────────────────────────────────────── */
/*  SCENE 5 — SPRING. The chromatic word that chases the cursor.              */
/* ────────────────────────────────────────────────────────────────────────── */

export const SPRING_WORDS: string[] = ["CHASE", "IT", "MOVES", "TOO"]

/* ────────────────────────────────────────────────────────────────────────── */
/*  INTERACTION NUDGES — the permanent bottom-left ticker.                    */
/*  The whole point: tell people this screen is a toy, not a waiting room.    */
/* ────────────────────────────────────────────────────────────────────────── */

export const NUDGES: string[] = [
  "everything on this screen is interactive — go on",
  "drag the words. they fight back",
  "your cursor has weight here. use it",
  "click anywhere. something happens",
  "this is not a static loading screen. poke it",
  "the dots behind the text follow you",
  "yes, that word is draggable too",
  "boredom is a design failure. sorry. try clicking",
  "throw the text across the screen. no rules",
  "still loading. still playable",
]

/* ────────────────────────────────────────────────────────────────────────── */
/*  FINALE — progress bar stage.                                             */
/* ────────────────────────────────────────────────────────────────────────── */

export const FINALE = {
  heading: "ASSEMBLING THE ROOM",
  /** Shown under the bar, keyed to progress thresholds (ascending). */
  stages: [
    { at: 0.0, label: "fetching splat data" },
    { at: 0.25, label: "unpacking gaussians" },
    { at: 0.45, label: "sorting by depth" },
    { at: 0.65, label: "uploading to gpu" },
    { at: 0.82, label: "warming shaders" },
    { at: 0.94, label: "putting me in the room" },
    { at: 1.0, label: "ready" },
  ],
  enterLabel: "ENTER",
  enterHint: "click to step inside",
}

/** Rotating micro-copy shown to the right of the percentage. */
export const FINALE_ASIDES: string[] = [
  "this is a real number, not a fake bar",
  "no, seriously, it is the actual byte count",
  "we would not lie to you at this stage",
]

/** Pick an item from a pool by cycle index, wrapping forever. */
export function cycled<T>(pool: T[], cycle: number): T {
  return pool[cycle % pool.length]
}
