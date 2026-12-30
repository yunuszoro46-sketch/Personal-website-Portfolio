import { CEILING, LIMIT } from './city';
import { clamp, type V3 } from './math';

/** Where the city ends you can keep flying: a blue desert in the east, a coast without an end in the south. */
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export const CITY_RECT: Rect = { x0: -LIMIT, x1: LIMIT, z0: -LIMIT, z1: LIMIT };
export const DESERT: Rect = { x0: LIMIT, x1: 2150, z0: -330, z1: LIMIT };
/** The wall stands on the east side, the sea lies to the west. */
export const SHORE: Rect = { x0: -620, x1: 118, z0: LIMIT, z1: 2700 };
const RECTS = [CITY_RECT, DESERT, SHORE];
export type Region = 'city' | 'desert' | 'shore';
export const REGION_NAMES = { desert: 'Blue Desert', shore: 'The Long Shore' } as const;

export const regionAt = (x: number, z: number): Region => (x > LIMIT ? 'desert' : z > LIMIT ? 'shore' : 'city');

export interface Pyramid { id: 'galaxy' | 'lights' | 'crystal' | 'blue'; x: number; z: number; r: number; h: number }
/** `r` is half the width of the base. */
export const PYRAMIDS: Pyramid[] = [
  { id: 'galaxy', x: 1560, z: 30, r: 250, h: 350 },
  { id: 'lights', x: 1330, z: 545, r: 190, h: 210 },
  { id: 'crystal', x: 1130, z: -205, r: 52, h: 104 },
  { id: 'crystal', x: 1235, z: -265, r: 70, h: 146 },
  { id: 'crystal', x: 1305, z: -165, r: 46, h: 88 },
  { id: 'blue', x: 1010, z: 330, r: 74, h: 112 },
];
/** Two pyramids tip to tip in the air, covered in scales. */
export const DIAMOND = { x: 985, y: 150, z: -40, r: 46, h: 58 };
export const SPHINX = { x: 905, z: 236, yaw: -0.55 };

/** How far outside the city a place is. */
export const outside = (x: number, z: number) => Math.max(0, x - LIMIT, z - LIMIT);
const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** There is more sky out there. */
export const ceilingAt = (x: number, z: number) => CEILING + 170 * ease(outside(x, z) / 240);

/** Height of the sand. Dunes with a soft side and a sharp side; flat by the city and around the pyramids. The same sum draws them. */
export function dune(x: number, z: number): number {
  const wave = (a: number, b: number, l: number, h: number) => { const t = (x * a + z * b) / l + 0.55 * Math.sin((z * a - x * b) / (l * 1.9)), f = t - Math.floor(t); return h * (f < 0.72 ? ease(f / 0.72) : 1 - ease((f - 0.72) / 0.28)); };
  let k = ease((x - 790) / 220);
  for (const p of PYRAMIDS) k *= 0.12 + 0.88 * ease((Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) - p.r) / 130);
  k *= 0.1 + 0.9 * ease((Math.hypot(x - SPHINX.x, z - SPHINX.z) - 50) / 90);
  return k * (wave(0.94, 0.34, 210, 24) + wave(0.76, -0.65, 124, 11) + wave(0.99, 0.12, 58, 3));
}

/** The lowest a car can be: the street, the sand, or the side of a pyramid, which it rides up instead of hitting. */
export function landAt(x: number, z: number): number {
  if (x <= LIMIT) return 0;
  let y = dune(x, z);
  for (const p of PYRAMIDS) y = Math.max(y, p.h * (1 - Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) / p.r) + 3);
  return y;
}

/** Puts a point back inside the world and out of the diamond. Returns whether it had to be moved. */
export function keepIn(p: V3): boolean {
  let moved = false;
  if (!RECTS.some((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1)) {
    let best = Infinity, bx = p.x, bz = p.z;
    for (const r of RECTS) { const x = clamp(p.x, r.x0, r.x1), z = clamp(p.z, r.z0, r.z1), d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; bx = x; bz = z; } }
    p.x = bx; p.z = bz; moved = true;
  }
  const d = DIAMOND, dx = p.x - d.x, dy = p.y - d.y, dz = p.z - d.z, n = Math.hypot(dx, dy, dz), r = d.h + 6;
  if (n < r) { const k = r / Math.max(n, 0.01); p.x = d.x + (n < 0.01 ? r : dx * k); p.y = d.y + dy * k; p.z = d.z + dz * k; moved = true; }
  return moved;
}

/** The autopilot only knows the city: from outside it first comes home along a street. `null` when it is home. */
export function wayHome(p: V3): V3 | null {
  if (p.x > LIMIT - 8) return { x: LIMIT - 40, y: Math.max(40, landAt(p.x - 60, p.z) + 24, landAt(p.x, p.z) + 12), z: 48 };
  if (p.z > LIMIT - 8) return { x: 0, y: 24, z: LIMIT - 60 };
  return null;
}
