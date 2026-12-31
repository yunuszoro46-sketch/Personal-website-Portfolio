import type { Scene } from './score';

/** The quiet sounds of space: when each one comes and how it moves. Each follows something real, but all are made by the browser. */
export type SpaceSound = 'chirp' | 'pulsar' | 'whistler';

/** The two black holes in `world/cosmos.ts` become one every 46 seconds; the picture and the sound share this clock. */
export const MERGE = { every: 46, phase: 0.3, at: 0.86 };
/** Seconds the chirp climbs before the two touch. */
export const CLIMB = 2.4;
/** Pulsar B0329+54 turns once in this many seconds. */
export const SPIN = 0.7145;
export const TICKS = 20;

const PLAN: { sound: SpaceSound; every: number; first: number }[] = [
  { sound: 'chirp', every: MERGE.every, first: MERGE.every * (MERGE.at - MERGE.phase) - CLIMB },
  { sound: 'pulsar', every: 74, first: 34 },
  { sound: 'whistler', every: 53, first: 12 },
];
/** What begins after `a` and up to `b`, in seconds of game time. */
export const soundsBetween = (a: number, b: number): SpaceSound[] =>
  PLAN.filter((p) => Math.floor((b - p.first) / p.every) > Math.floor((a - p.first) / p.every) && b >= p.first).map((p) => p.sound);

/** Pitch of two black holes falling together, `left` seconds before they touch: slow for a long time, then all at once. */
export const chirpAt = (left: number) => Math.min(520, 74 * Math.pow(Math.max(left, 0.001) / CLIMB, -3 / 8));
/** Loudness of tick `i` as the pulsar's beam sweeps over and away. */
export const tickAt = (i: number) => Math.sin((Math.PI * (i + 0.5)) / TICKS) ** 2;
/** Pitch of a whistler, lightning heard from far out in space: high notes arrive first. */
export const whistleAt = (t: number) => 380 + 2700 / (1 + 2.1 * t) ** 2;

/** How near space feels, 0 to 1: faint in the streets, clear above the roofs, everywhere inside the black hole. */
export function depth(y: number, scene: Scene, covered = false): number {
  if (scene === 'trip') return 1;
  if (covered) return 0.12;
  const k = Math.min(1, Math.max(0, (y - 12) / 150)), up = k * k * (3 - 2 * k), low = scene === 'desert' || scene === 'shore' ? 0.7 : 0.4;
  return low + (1 - low) * up;
}
