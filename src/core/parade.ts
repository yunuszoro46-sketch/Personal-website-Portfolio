import { SUNS } from '../data/suns';
import { PITCH } from './city';
import type { V3 } from './math';

/** The parade of stars: they follow each other down four real streets, smallest first, all night. */
const X0 = -2.5 * PITCH, X1 = 1.5 * PITCH, Z0 = -1.5 * PITCH, Z1 = 4.5 * PITCH, R = 26;
export const PACE = 58;
const W = X1 - X0 - 2 * R, D = Z1 - Z0 - 2 * R, BEND = (Math.PI / 2) * R;
export const ROUND = 2 * (W + D) + 4 * BEND;
/** A point `s` metres along the loop, with round corners. */
export function streetAt(s: number): { x: number; z: number } {
  s = ((s % ROUND) + ROUND) % ROUND;
  const turn = (cx: number, cz: number, from: number) => { const a = from + s / R; return { x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R }; };
  if (s < W) return { x: X1 - R - s, z: Z1 }; s -= W; if (s < BEND) return turn(X0 + R, Z1 - R, Math.PI / 2); s -= BEND;
  if (s < D) return { x: X0, z: Z1 - R - s }; s -= D; if (s < BEND) return turn(X0 + R, Z0 + R, Math.PI); s -= BEND;
  if (s < W) return { x: X0 + R + s, z: Z0 }; s -= W; if (s < BEND) return turn(X1 - R, Z0 + R, -Math.PI / 2); s -= BEND;
  if (s < D) return { x: X1, z: Z0 + R + s }; s -= D; return turn(X1 - R, Z1 - R, 0);
}
/** How far each star is behind the first. */
export const GAPS = SUNS.map((_, i) => SUNS.slice(0, i).reduce((a, q, j) => a + q.r + SUNS[j + 1].r + 16, 0));
/** Where star `i` is on the loop, in metres. */
export const alongAt = (i: number, t: number) => t * PACE - GAPS[i] + 60;
export function sunAt(i: number, t: number): V3 { const r = SUNS[i].r; return { ...streetAt(alongAt(i, t)), y: 3.4 + r + Math.sin(t * 1.6 + i * 1.7) * 0.6 }; }
