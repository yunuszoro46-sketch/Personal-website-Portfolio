import type { V3 } from './math';

/** Three machines that left home, hanging in the sky over the city. Each is built in its real metres (`world/craft.ts`) and
 *  enlarged `size` times. `yaw`, `pitch` and `roll` turn it; `solid` are balls in its own space, [x, y, z, r] in real metres. */
export interface Craft { id: 'hubble' | 'webb' | 'voyager'; x: number; y: number; z: number; size: number; yaw: number; pitch: number; roll: number; solid: [number, number, number, number][] }
export const CRAFT: Craft[] = [
  { id: 'hubble', x: 185, y: 215, z: 120, size: 5, yaw: 0.9, pitch: -0.32, roll: 0.3, solid: [-5, -2.4, 0.2, 2.8, 5.2].map((z) => [0, 0, z, 2.3]) },
  { id: 'webb', x: 900, y: 255, z: 400, size: 4.6, yaw: -1.9, pitch: 0.16, roll: 0.1, solid: [[0, 1.6, 0, 3.4], [0, -3.4, -4.5, 2.8], [0, -3.4, 0, 3.6], [0, -3.4, 4.5, 2.8], [3.6, -3.2, 0, 2.6], [-3.6, -3.2, 0, 2.6]] },
  { id: 'voyager', x: -235, y: 265, z: -700, size: 8, yaw: 0.5, pitch: 0.5, roll: -0.35, solid: [[0, 0, 0.3, 2.1]] },
];
/** From a craft's own metres to the city: roll, then pitch, then yaw (three.js order YXZ). */
export function place(c: Craft, [x, y, z]: readonly number[]): V3 {
  const r = [Math.cos(c.roll), Math.sin(c.roll)], p = [Math.cos(c.pitch), Math.sin(c.pitch)], w = [Math.cos(c.yaw), Math.sin(c.yaw)], k = c.size;
  const x1 = x * r[0] - y * r[1], y1 = x * r[1] + y * r[0], y2 = y1 * p[0] - z * p[1], z2 = y1 * p[1] + z * p[0];
  return { x: c.x + k * (x1 * w[0] + z2 * w[1]), y: c.y + k * y2, z: c.z + k * (z2 * w[0] - x1 * w[1]) };
}
const BALLS = CRAFT.map((c) => ({ c, reach: 9 * c.size, balls: c.solid.map((s) => ({ ...place(c, s), r: s[3] * c.size })) }));
/** Keeps the car out of them. Moves `p` and gives the way out, or null. */
export function bump(p: V3, radius: number): V3 | null {
  let hit: V3 | null = null;
  for (const { c, reach, balls } of BALLS) {
    if (Math.abs(p.x - c.x) > reach || Math.abs(p.z - c.z) > reach || Math.abs(p.y - c.y) > reach) continue;
    for (const b of balls) {
      const x = p.x - b.x, y = p.y - b.y, z = p.z - b.z, d = Math.hypot(x, y, z), far = b.r + radius; if (d >= far) continue;
      const n = d > 1e-6 ? { x: x / d, y: y / d, z: z / d } : { x: 0, y: 1, z: 0 }; p.x = b.x + n.x * far; p.y = b.y + n.y * far; p.z = b.z + n.z * far; hit = { ...n, y: n.y || 1e-6 };
    }
  }
  return hit;
}
