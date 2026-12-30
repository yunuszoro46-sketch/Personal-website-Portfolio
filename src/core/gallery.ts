import { dist, type V3 } from './math';

/** Where Yunus's paintings hang. `yaw` turns the picture: 0 faces +z. Drawn in `world/gallery.ts`, tested against the walls. */
export interface Art extends V3 { id: string; w: number; h: number; yaw: number; /** false: hangs in the air or lies on the road */ wall: boolean }
const E = Math.PI / 2, W = -Math.PI / 2, S = 0, N = Math.PI;
export const ARTS: Art[] = [
  { id: 'river', x: -66.2, y: 43, z: 192, w: 33, h: 45, yaw: E, wall: true },
  { id: 'shards', x: 71.7, y: 59, z: -192, w: 44, h: 58, yaw: W, wall: true },
  { id: 'poppies', x: 405, y: 40, z: 160.8, w: 18, h: 25, yaw: N, wall: true },
  { id: 'cliff', x: -314.3, y: 44, z: 0, w: 43, h: 61, yaw: W, wall: true },
  { id: 'crow', x: -384, y: 30, z: -354.8, w: 48, h: 31, yaw: S, wall: true },
  { id: 'mask', x: -317, y: 36, z: -480, w: 36, h: 56, yaw: W, wall: true },
  { id: 'swirl', x: 384, y: 78, z: -160.4, w: 45, h: 62, yaw: S, wall: true },
  { id: 'scroll', x: -96, y: 212, z: -451.4, w: 45, h: 124, yaw: S, wall: true },
  { id: 'face', x: 56, y: 66, z: 40, w: 27, h: 40, yaw: S, wall: false },
];
export const normalOf = (a: Art) => ({ x: Math.sin(a.yaw), z: Math.cos(a.yaw) });

/** Is this point on a painting, or up to `front` metres before it? Signs, screens and decks keep away. */
export function onArt(x: number, y: number, z: number, pad = 5, front = 18): boolean {
  return ARTS.some((a) => {
    if (!a.wall) return false;
    const n = normalOf(a), dx = x - a.x, dz = z - a.z, out = dx * n.x + dz * n.z, side = Math.abs(dx * n.z - dz * n.x);
    return out > -6 && out < front && side < a.w / 2 + pad && Math.abs(y - a.y) < a.h / 2 + pad;
  });
}

/** The painting the car is looking at from close by, if any. */
export function artNear(p: V3): Art | null {
  for (const a of ARTS) {
    const n = normalOf(a), out = (p.x - a.x) * n.x + (p.z - a.z) * n.z;
    if (dist(p, a) < Math.max(a.w, a.h) * 0.9 + 28 && (!a.wall || out > 2)) return a;
  }
  return null;
}
