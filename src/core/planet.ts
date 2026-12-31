import { clamp, type V3 } from './math';

/**
 * The world is a small planet. Near the car it is as flat as a street; far away the ground falls below the horizon and takes the towers with it.
 * All the land lies round `CENTRE`, with open sea on every side. Keep going straight and the sea hands you back to the place you left.
 */
export const CENTRE = { x: 400, z: 600 };
/** Half the way round. `LAND`: nothing stands farther out than this. `SAND`: the desert goes under the sea between these two. */
export const ROUND = 6600, LAND = 3350, SAND = [2950, 3400] as const;
/** The ground starts to fall `flat` metres from the eye, by `k` times the distance squared. */
export const CURVE = { flat: 900, k: 2.5e-4 };
export const dropAt = (d: number) => CURVE.k * Math.max(0, d - CURVE.flat) ** 2;
/** From this far away a thing `top` metres high is below the horizon, for an eye `y` metres up. */
export const hiddenFrom = (y: number, top: number) => Math.sqrt(CURVE.flat ** 2 + Math.max(y, 0) / CURVE.k) + Math.sqrt(top / CURVE.k);
/** How far below eye level the horizon lies, as a slope: none in the street, plenty from high up. */
export const dipAt = (y: number) => 2 * CURVE.k * (Math.sqrt(CURVE.flat ** 2 + Math.max(y, 0) / CURVE.k) - CURVE.flat);
const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
export const fromCentre = (x: number, z: number) => Math.hypot(x - CENTRE.x, z - CENTRE.z);
/** 0 on land, 1 out on the open sea. */
export const openSea = (x: number, z: number) => ease((fromCentre(x, z) - SAND[1]) / 700);
/** How much faster the boost runs: over open sea, where there is nothing to miss, and above every roof. */
export const swift = (p: V3) => 1 + 2.6 * ease((fromCentre(p.x, p.z) - SAND[1]) / 1300) + 1.1 * ease((p.y - 660) / 160) * (1 - openSea(p.x, p.z));

/**
 * How far to move a car that has gone half way round, or null. `x`, `z` is the way it moves, length 1.
 * It comes out on the other side of the same straight line, so one lap ends exactly where it began.
 */
export function comeRound(p: { x: number; z: number }, x: number, z: number): { x: number; z: number } | null {
  if (fromCentre(p.x, p.z) < ROUND) return null;
  const out = (p.x - CENTRE.x) * x + (p.z - CENTRE.z) * z; if (out <= 0) return null;
  return { x: -2 * out * x, z: -2 * out * z };
}
