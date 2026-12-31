import { LIMIT } from './city';
import { airAt, type DistrictId } from './districts';
import { clamp } from './math';
import { openSea } from './planet';

/** How long one round of boulevard weather lasts, in seconds. Mostly clear, with one passing shower. */
export const CYCLE = 300;
const START = 118, END = 176, RAMP = 14;

/** Rain on the boulevard at a given time, 0 (dry) to 0.7. */
export function showerAt(t: number): number {
  const s = ((t % CYCLE) + CYCLE) % CYCLE, k = clamp(Math.min(s - START, END - s) / RAMP, 0, 1);
  return 0.7 * k * k * (3 - 2 * k);
}

/** What falls from the sky in each district. The boulevard and the skyline are dry apart from the shower. */
export const SKY: Record<DistrictId, { rain: number; snow: number; storm: number; dusk: number; blue: number; cloud: number; /** the green air of the underground */ jade: number }> = {
  boulevard: { rain: 0, snow: 0, storm: 0, dusk: 0, blue: 0, cloud: 0.12, jade: 0 },
  memory: { rain: 0, snow: 0, storm: 0, dusk: 1, blue: 0, cloud: 0.34, jade: 0 },
  machine: { rain: 1.15, snow: 0, storm: 1, dusk: 0, blue: 0, cloud: 1, jade: 0 },
  underground: { rain: 0, snow: 1, storm: 0, dusk: 0, blue: 0, cloud: 0.3, jade: 1 },
  skyline: { rain: 0, snow: 0, storm: 0, dusk: 0, blue: 1, cloud: 0.1, jade: 0 },
};
export type Sky = (typeof SKY)[DistrictId];
export const KEYS = ['rain', 'snow', 'storm', 'dusk', 'blue', 'cloud', 'jade'] as const;

/** The sky over a district right now. */
export function skyOf(id: DistrictId, t: number): Sky {
  const s = { ...SKY[id] };
  if (id === 'boulevard' || id === 'skyline') { const r = showerAt(t); s.rain = r; s.cloud = Math.max(s.cloud, r); }
  return s;
}

/**
 * What drifts through the air, besides weather: every part of the world is stuck in its own season.
 * Autumn leaves in the sunset, fireflies on a summer night in the skyline, blossom on the coast, sand in the desert.
 * Winter and the monsoon are the snow and the storm above.
 */
export interface Season { leaf: number; bloom: number; fly: number; sand: number }
export function seasonAt(x: number, z: number): Season {
  const land = 1 - openSea(x, z), a = airAt(x, z), far = (v: number) => { const k = clamp((v - LIMIT + 60) / 160, 0, 1); return k * k * (3 - 2 * k); }, sand = far(x), bloom = far(z) * (1 - sand);
  return { leaf: a.memory, bloom: bloom * land, sand: sand * land, fly: Math.max(0, a.skyline - sand - bloom) * land };
}
