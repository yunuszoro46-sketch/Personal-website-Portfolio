import { clamp, dist, type V3 } from './math';

export const BOARD_W = 46, BOARD_H = 28.75;

export interface Board { id: string; pos: V3; normal: V3; yaw: number; /** Which way a car slides off it: -1, 1, or 0 for the nearer end. */ slide: number }

/** One place per billboard. The main projects line the boulevard; the rest are landmarks of their districts. */
const PLACES: Record<string, [x: number, y: number, z: number, yaw: number]> = {
  rokkha: [-42, 31, 262, 0.46], club: [42, 31, 112, -0.46], stayon: [-42, 31, -56, 0.46],
  about: [415, 31, 96, -Math.PI / 2],
  skills: [-415, 31, 96, Math.PI / 2], wins: [-415, 31, -96, Math.PI / 2],
  projectx: [-415, 31, -288, Math.PI / 2], teammate: [-415, 31, -480, Math.PI / 2],
  contact: [0, 166, -524, 0],
};

export function placeBoards(ids: string[]): Board[] {
  return ids.map((id) => {
    const [x, y, z, yaw] = PLACES[id];
    return { id, yaw, pos: { x, y, z }, normal: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, slide: Math.abs(x) < 60 ? -Math.sign(x) : 0 };
  });
}

/** Where to hover to read a board. Narrow screens need to stand further back. */
export function viewSpot(b: Board, aspect: number): V3 {
  const back = clamp(52 / Math.max(aspect, 0.4), 34, 74);
  return { x: b.pos.x + b.normal.x * back, y: b.pos.y - 15.5, z: b.pos.z + b.normal.z * back };
}

/** The board a driver can read right now: close by and seen from the front. */
export function readable(boards: Board[], p: V3): Board | null {
  let best: Board | null = null, d = 98;
  for (const b of boards) {
    const front = (p.x - b.pos.x) * b.normal.x + (p.z - b.pos.z) * b.normal.z;
    const far = dist(p, b.pos);
    if (front > 4 && far < d) { d = far; best = b; }
  }
  return best;
}

/** Boards are solid. Slides the car along the face and off its end; true on contact. */
export function bumpBoards(boards: Board[], p: V3, dt: number): boolean {
  for (const b of boards) {
    const dx = p.x - b.pos.x, dz = p.z - b.pos.z;
    const front = dx * b.normal.x + dz * b.normal.z, along = dx * b.normal.z - dz * b.normal.x;
    if (Math.abs(front) > 5 || Math.abs(along) > BOARD_W / 2 + 3 || Math.abs(p.y - b.pos.y) > BOARD_H / 2 + 3) continue;
    const s = front < 0 ? -1 : 1, push = 5 - Math.abs(front);
    const slip = (b.slide || Math.sign(along) || 1) * 48 * dt;
    p.x += b.normal.x * s * push + b.normal.z * slip;
    p.z += b.normal.z * s * push - b.normal.x * slip;
    return true;
  }
  return false;
}

/** Distance on the ground plan from a point to the board's face line. */
function gap(b: Board, x: number, z: number): number {
  const dx = x - b.pos.x, dz = z - b.pos.z;
  const along = dx * b.normal.z - dz * b.normal.x, over = Math.max(Math.abs(along) - BOARD_W / 2, 0);
  return Math.hypot(dx * b.normal.x + dz * b.normal.z, over);
}

/** Would driving straight from a to b clip a billboard? Moving away from one already touched is fine. */
export function crossesBoard(boards: Board[], a: V3, b: V3): boolean {
  const n = Math.max(1, Math.ceil(dist(a, b) / 3));
  for (const q of boards) {
    const need = Math.min(8, gap(q, a.x, a.z) - 0.2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (Math.abs(a.y + (b.y - a.y) * t - q.pos.y) > BOARD_H / 2 + 4) continue;
      if (gap(q, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) < need) return true;
    }
  }
  return false;
}

export function readSave(raw: string | null, ids: string[]): Set<string> {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => ids.includes(x as string)) : []);
  } catch {
    return new Set();
  }
}
