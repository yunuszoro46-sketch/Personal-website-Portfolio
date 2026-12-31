import { RADIUS } from './flight';
import { ANGELS } from '../data/angels';
import { BLOCK, collide, PITCH, type City } from './city';
import { onArt } from './gallery';
import { dist, rng, type V3 } from './math';
import { CLOCK } from './places';
import { placeBoards } from './tour';

/** Forty-five stopped clocks on the walls of the city, one for each number in `data/angels.ts`. Drawn in `world/hours.ts`. */
export interface Hour extends V3 { n: number; text: string; says: string; /** 0 faces +z */ yaw: number; r: number; style: number; h: number; m: number }
export const STYLES = 5, NEAR = 58;
/** 111 is 1:11, 2525 is 25:25: past midnight this city has hours of its own. */
export const asTime = (n: number) => { const s = String(n), k = s.length - 2; return `${s.slice(0, k)}:${s.slice(k)}`; };

/** Finds a wall for each clock that a car can fly up to: flat, wide enough, with clear air in front, away from paintings, boards and other clocks. */
export function placeHours(city: City, boardIds: string[]): Hour[] {
  const r = rng(1111), out: Hour[] = [], boards = placeBoards(boardIds);
  const walls = city.boxes.filter((b) => b.solid && !b.round && b.y0 === 0 && b.y1 > 26 && [0, 2, 4].includes(b.style) && b.w <= BLOCK + 1 && b.d <= BLOCK + 1 && Math.min(b.w, b.d) > 13);
  ANGELS.forEach(([n, text], i) => {
    for (let apart = 150; apart >= 60; apart -= 15) for (let t = 0; t < 160; t++) {
      const b = walls[Math.floor(r() * walls.length)], turn = Math.floor(r() * 4), nx = [0, 1, 0, -1][turn], nz = [1, 0, -1, 0][turn], size = nx ? b.d : b.w, rad = Math.min(5.2 + r() * 4.2, size / 2 - 1.2), low = rad + 9, high = Math.min(b.y1 - rad - 3, 82); if (high < low) continue;
      const p = { x: b.x + nx * (b.w / 2 + 1.7), y: low + r() * (high - low), z: b.z + nz * (b.d / 2 + 1.7) };
      if (out.some((o) => dist(o, p) < apart) || dist(p, CLOCK) < 120 || onArt(p.x, p.y, p.z, rad + 4) || boards.some((q) => dist(q.pos, p) < 62)) continue;
      // Nothing else may hang here, and the street before it must be open
      const near = (q: V3, m: number) => city.boxes.some((o) => o !== b && Math.abs(q.x - o.x) < o.w / 2 + m && Math.abs(q.z - o.z) < o.d / 2 + m && q.y > o.y0 - m && q.y < o.y1 + m);
      if (near(p, 1.5) || [-0.7, 0.7].some((u) => near({ x: p.x + nz * rad * u, y: p.y, z: p.z + nx * rad * u }, 1.2)) || [9, 13, 17, 20, 24].some((d) => collide(city, { x: p.x + nx * d, y: p.y, z: p.z + nz * d }, RADIUS))) continue;
      const says = asTime(n), [h, m] = says.split(':').map(Number);
      out.push({ ...p, n, text, says, h, m, yaw: Math.atan2(nx, nz), r: rad, style: i % STYLES }); return;
    }
  });
  return out;
}
/** The clock the car is passing, if it can see its face. */
export function hourNear(all: Hour[], p: V3, skip: Set<number>): Hour | null {
  for (const o of all) if (!skip.has(o.n) && dist(o, p) < NEAR && (p.x - o.x) * Math.sin(o.yaw) + (p.z - o.z) * Math.cos(o.yaw) > 3) return o;
  return null;
}

/** Swarms of small stars that run round towers and along streets. `w` and `d` are half the size of the loop, whose corners are street corners or a block's own. */
export interface Fleet { x: number; z: number; w: number; d: number; y0: number; y1: number; speed: number; tint: number; many: number }
export function planFleets(city: City): Fleet[] {
  const tops = new Map<string, { x: number; z: number; h: number }>(), out: Fleet[] = [];
  for (const b of city.boxes) if (b.solid && b.w < BLOCK + 2 && b.d < BLOCK + 2) { const i = Math.round(b.x / PITCH), j = Math.round(b.z / PITCH), k = `${i},${j}`; if (i && b.y1 > (tops.get(k)?.h ?? 0)) tops.set(k, { x: i * PITCH, z: j * PITCH, h: b.y1 }); }
  for (const t of [...tops.values()].filter((q) => q.h > 95 && q.h < 262).sort((a, b) => b.h - a.h)) {
    if (out.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 230)) continue; if (out.length >= 16) break;
    for (const s of [1, -1]) out.push({ ...t, w: BLOCK / 2 + 8, d: BLOCK / 2 + 8, y0: 26, y1: t.h + 14, speed: s * (48 + (out.length % 5) * 7), tint: out.length % 4, many: 1 });
  }
  // Two that take the long way, down the middle of the streets
  out.push({ x: 0, z: 0, w: 2.5 * PITCH, d: 3.5 * PITCH, y0: 84, y1: 112, speed: 74, tint: 1, many: 3 }, { x: 0, z: 0, w: 4.5 * PITCH, d: 5.5 * PITCH, y0: 72, y1: 104, speed: -66, tint: 0, many: 3 });
  return out;
}
