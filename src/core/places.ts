import type { V3 } from './math';

/** The places with a story. Built in `world/landmarks.ts`; what you overhear there is in `data/radio.ts`. */
export const STATION = { x: 384, z: 113, w: 58, d: 7, top: 1.3, train: { z: 120.2, w: 54, d: 5 } };
export const BAR = { x: 60.6, z: 205, w: 22, d: 8.4, h: 8 };
export const BOOTH = { x: 358, z: 74 };
export const SPOTS: Record<string, V3 & { r: number }> = {
  bar: { x: 40, y: 6, z: 205, r: 34 },
  window: { x: 40, y: 20, z: 20, r: 42 },
  fish: { x: 0, y: 34, z: -190, r: 62 },
  station: { x: 372, y: 8, z: 106, r: 34 },
  booth: { x: BOOTH.x, y: 4, z: BOOTH.z, r: 26 },
  welder: { x: -368, y: 6, z: -118, r: 40 },
  code: { x: -384, y: 20, z: -400, r: 60 },
  bench: { x: 0, y: 142, z: -505, r: 46 },
};
