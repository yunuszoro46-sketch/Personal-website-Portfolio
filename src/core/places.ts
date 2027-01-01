import type { V3 } from './math';

/** The places with a story. Built in `world/landmarks.ts`; what you overhear there is in `data/radio.ts`. */
export const STATION = { x: 384, z: 113, w: 58, d: 7, top: 1.3, train: { z: 120.2, w: 54, d: 5 } };
export const BAR = { x: 60.6, z: 205, w: 22, d: 8.4, h: 8 };
export const BOOTH = { x: 358, z: 74 };
/** An hourglass: `rAt` gives its half-width at height y. `steps` are rough boxes for the car to bump into. */
export const CALCULUS = { x: 384, z: -384, h: 230, waist: 0.56, steps: [[36, 52], [70, 38], [180, 26]] as [number, number][] };
export const calculusR = (v: number) => { const d = v - CALCULUS.waist; return 5 + 21 * Math.sqrt(1 + 26 * d * d) * Math.abs(d) * 1.72; };
/** The yard where small machines build all night. */
export const YARD = { x: -480, z: 0, w: 22, h: 72 };
/** The burning tower written from Yunus's journal. Its open door faces +x, toward the city. */
export const JOURNAL = { x: -480, z: 384, w: 40, base: 47, door: 22, low: 116, mid: 152, h: 208 };
/** A piece of rock with a small observatory, floating beyond the last roofs and facing the black hole. */
export const ISLE = { x: 250, y: 200, z: -640, r: 19 };
/** The last tower in the storm, where somebody sat down in the rain. */
export const ROOF = { x: -660, z: 110, w: 30, h: 112 };
/** A column of geometry made of light, over a crossing in the underground. Nothing solid: fly through it. */
export const GEOMETRY = { x: -528, z: -336, h: 250 };
/** The big spider's web, strung across a street between two towers. Light only: you can fly through it. */
export const WEB = { x: -240, y: 58, z: -192 };
/** The butterfly with something behind it, over a crossing in the east. */
export const MASK = { x: 240, y: 104, z: -144 };
/** A clock over the boulevard that only shows 1:11, 2:22, 3:33 and so on. */
export const CLOCK = { x: 92, y: 84, z: 480, r: 34, yaw: -0.42 };
/** The green mirror figure in the west. */
export const CHROME = { x: -288, y: 62, z: 192, s: 1.15, yaw: 2.2 };
/** The window into the Mandelbrot set, near the Tower of Calculus. */
export const FRACTAL = { x: 480, y: 104, z: -192, r: 42, yaw: -2.2 };
export const NAILS = { x: -576, z: 192, r: 27, h: 25 };
export const DANDELION = { x: 300, y: 262, z: -668, r: 26 };
/** The tower that comes apart every night and puts itself back. It stands in a darkness of its own, `dark` metres wide. */
export const RUIN = { x: 576, z: 480, w: 34, h: 196, stump: 26, dark: 150 };
export const SPOTS: Record<string, V3 & { r: number }> = {
  bar: { x: 40, y: 6, z: 205, r: 34 },
  window: { x: 40, y: 20, z: 20, r: 42 },
  fish: { x: 0, y: 34, z: -190, r: 62 },
  station: { x: 372, y: 8, z: 106, r: 34 },
  booth: { x: BOOTH.x, y: 4, z: BOOTH.z, r: 26 },
  welder: { x: -368, y: 6, z: -118, r: 40 },
  code: { x: -384, y: 20, z: -400, r: 60 },
  calculus: { x: 330, y: 60, z: -330, r: 72 },
  yard: { x: -440, y: 24, z: 30, r: 56 },
  journal: { x: JOURNAL.x + 40, y: 16, z: JOURNAL.z, r: 62 },
  astronomer: { x: ISLE.x, y: ISLE.y + 6, z: ISLE.z, r: 62 },
  tears: { x: ROOF.x, y: ROOF.h + 6, z: ROOF.z, r: 54 },
  cicada: { x: -300, y: 170, z: -440, r: 74 },
  desert: { x: 830, y: 40, z: 60, r: 80 },
  sphinx: { x: 880, y: 24, z: 200, r: 52 },
  crystals: { x: 1180, y: 60, z: -170, r: 80 },
  shore: { x: 0, y: 24, z: 860, r: 80 },
  planets: { x: -300, y: 90, z: 1500, r: 130 },
  clock: { x: 60, y: 60, z: 530, r: 62 },
  chrome: { x: CHROME.x + 44, y: 66, z: CHROME.z - 44, r: 58 },
  fractal: { x: 440, y: 100, z: -240, r: 62 },
  nails: { x: NAILS.x + 40, y: 30, z: NAILS.z + 36, r: 56 },
  dandelion: { x: DANDELION.x, y: DANDELION.y, z: DANDELION.z + 30, r: 74 },
  hands: { x: -430, y: 165, z: 0, r: 62 },
  roll: { x: 1420, y: 70, z: -790, r: 150 },
  fold: { x: -800, y: 60, z: -1270, r: 120 },
  geometry: { x: GEOMETRY.x, y: 60, z: GEOMETRY.z, r: 64 },
  web: { x: WEB.x, y: WEB.y, z: WEB.z, r: 62 },
  mask: { x: MASK.x, y: MASK.y, z: MASK.z, r: 70 },
  ruin: { x: RUIN.x - 48, y: 50, z: RUIN.z - 48, r: 76 },
  parting: { x: -150, y: 14, z: 1190, r: 84 },
  firestorm: { x: 1800, y: 40, z: 450, r: 110 },
  chamber: { x: 900, y: 14, z: -195, r: 30 },
  spiral: { x: 336, y: 120, z: 240, r: 60 },
  library: { x: -766, y: 15, z: -144, r: 34 },
  sponge: { x: -300, y: 150, z: 2250, r: 112 },
  bloom: { x: 1880, y: 40, z: -120, r: 110 },
  mandelbrot: { x: 144, y: 70, z: -170, r: 56 },
  julia: { x: -60, y: 60, z: 330, r: 52 },
  hubble: { x: 185, y: 215, z: 120, r: 92 },
  webb: { x: 900, y: 255, z: 400, r: 110 },
  voyager: { x: -235, y: 265, z: -700, r: 92 },
  seed: { x: 264, y: 60, z: -52, r: 56 },
  koch: { x: -262, y: 60, z: 140, r: 52 },
  sierpinski: { x: 158, y: 60, z: -340, r: 58 },
  fourth: { x: -192, y: 70, z: -340, r: 62 },
  golden: { x: 262, y: 50, z: 330, r: 56 },
  fern: { x: -480, y: 50, z: -150, r: 60 },
  kresling: { x: 150, y: 60, z: 528, r: 58 },
  miura: { x: -240, y: 60, z: 252, r: 56 },
  crane: { x: -192, y: 58, z: 432, r: 64 },
  chess: { x: 480, y: 60, z: 46, r: 64 },
  bench: { x: 0, y: 142, z: -505, r: 46 },
};

/** Inside the undercity, where a slab shuts out the sky and nothing falls. */
export const underSlab = (p: V3) => p.y < 66 && Math.abs(p.x + 384) < 64 && (Math.abs(p.z + 288) < 64 || Math.abs(p.z + 480) < 64);
