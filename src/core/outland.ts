import { smooth, taken, wayOut } from './bent';
import { CEILING, LIMIT, PITCH } from './plan';
import { clamp, type V3 } from './math';
import { MAZE_RECT, inMaze } from './maze';
import { CENTRE, fromCentre, ROUND, SAND } from './planet';

/** Where the city ends you can keep flying: a blue desert in the east, a long coast in the south, a labyrinth in the west and black water in the north. Beyond it all is the sea, and the sea leads back (`planet.ts`). */
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export const CITY_RECT: Rect = { x0: -LIMIT, x1: LIMIT, z0: -LIMIT, z1: LIMIT };
export const DESERT: Rect = { x0: LIMIT, x1: 2150, z0: -330, z1: LIMIT };
/** The wall stands on the east side, the sea lies to the west. */
export const SHORE: Rect = { x0: -620, x1: 118, z0: LIMIT, z1: 2700 };
/** The endless library: an eight-sided hall that runs west from the edge of the city. `r` is the distance from its middle to each side. Fly past `deep` and you are set back one `step`, which looks the same, so it never ends and the door is never far. */
export const LIBRARY = { z: -144, y: 15, r: 13, deep: 72, step: 24 };
/** The block of stone round the hall, solid from outside. `hole` is half the width of the way in. */
export const BLOCK_OF_BOOKS = { half: 46, tall: 104, long: LIBRARY.deep + 74, hole: 13.5 };
/** Inside the hall. The block around it keeps everyone else out. */
export const inLibrary = (p: V3) => p.x < -LIMIT && p.x > -LIMIT - LIBRARY.deep - 40 && Math.abs(p.z - LIBRARY.z) < BLOCK_OF_BOOKS.hole && p.y < LIBRARY.y + BLOCK_OF_BOOKS.hole;
/** How far the car has to be moved to stay in the part of the hall that repeats. */
export const pageBack = (p: V3) => (inLibrary(p) && p.x < -LIMIT - LIBRARY.deep ? LIBRARY.step : 0);
/** Keeps a ball inside the eight sides. */
function shelve(p: V3, r: number): boolean {
  if (!inLibrary(p)) return false; const L = LIBRARY; let out = false;
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a), d = (p.z - L.z) * c + (p.y - L.y) * s - (L.r - r); if (d > 0.001) { p.z -= c * d; p.y -= s * d; out = true; } }
  return out;
}

/** A Menger sponge over the sea: a cube with holes, whose cubes have holes. Two levels are solid, the finer ones are drawn on. */
export const SPONGE = { x: -300, y: 150, z: 2250, r: 58, yaw: 0.5 };
/** Distance to it from a point, negative inside. */
export function spongeAt(p: V3, levels = 2): number {
  const o = SPONGE, c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = p.x - o.x, dz = p.z - o.z, q = [(dx * c - dz * s) / o.r, (p.y - o.y) / o.r, (dx * s + dz * c) / o.r], b = q.map((v) => Math.abs(v) - 1);
  let d = Math.min(Math.max(...b), 0) + Math.hypot(...b.map((v) => Math.max(v, 0))), k = 1;
  for (let i = 0; i < levels; i++) { const h = q.map((v) => { const a = ((((v + 1) * k) / 2) % 1 + 1) % 1; return Math.abs(a - 0.5) * 2; }), w = 2 / k; k *= 3;
    // Bars along each axis, a third wide, are cut out
    const bar = Math.min(Math.max(h[0], h[1]), Math.max(h[1], h[2]), Math.max(h[2], h[0])); d = Math.max(d, ((1 / 3 - bar) * w) / 2); }
  return d * o.r;
}
/** Pushes a ball out of the sponge. Returns the way it was pushed, or null. */
function wring(p: V3, r: number): V3 | null {
  const o = SPONGE; if (Math.abs(p.z - o.z) > o.r * 1.5 + r || Math.abs(p.x - o.x) > o.r * 1.5 + r || Math.abs(p.y - o.y) > o.r + r) return null; let hit: V3 | null = null;
  for (let t = 0; t < 6; t++) {
    const d = spongeAt(p); if (d >= r - 0.01) break; const e = 0.05, g = { x: spongeAt({ ...p, x: p.x + e }) - spongeAt({ ...p, x: p.x - e }), y: spongeAt({ ...p, y: p.y + e }) - spongeAt({ ...p, y: p.y - e }), z: spongeAt({ ...p, z: p.z + e }) - spongeAt({ ...p, z: p.z - e }) }, n = Math.hypot(g.x, g.y, g.z);
    hit = n < 1e-6 ? { x: 0, y: 1, z: 0 } : { x: g.x / n, y: g.y / n, z: g.z / n }; p.x += hit.x * (r - d); p.y += hit.y * (r - d); p.z += hit.z * (r - d);
  }
  return hit;
}
/** A machine of light in the sand that opens and closes like a flower. Nothing solid. */
export const BLOOM = { x: 1945, z: -120, r: 104 };
export type Region = 'city' | 'desert' | 'shore' | 'maze' | 'sea';
export const REGION_NAMES = { desert: 'Blue Desert', shore: 'The Long Shore', maze: 'The Labyrinth', sea: 'The Far Sea' } as const;

export const regionAt = (x: number, z: number): Region => (fromCentre(x, z) > SAND[1] ? 'sea' : x > LIMIT ? 'desert' : z > LIMIT && x < STACK.x1 + 60 ? 'shore' : inMaze(x, z, 60) ? 'maze' : 'city');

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
/** The wall of houses on houses along the coast: a slope the car can ride up, sheer at the back and at its end. */
export const STACK = { x0: 126, x1: 486, z0: 766, z1: 3880, top: 640 };
export const stackAt = (x: number, z: number) => (z < STACK.z0 || z > STACK.z1 || x < STACK.x0 || x > STACK.x1 ? 0 : Math.min((x - STACK.x0) * 6, (x - 135) * 1.905 + 48, STACK.top));
/** Two pyramids tip to tip in the air, covered in scales. */
export const DIAMOND = { x: 985, y: 150, z: -40, r: 46, h: 58 };
export const SPHINX = { x: 905, z: 236, yaw: -0.55 };

/** The sea, parted: a dry road runs west from the beach between two walls of water. `half` is half its width. */
export const PARTING = { z: 1190, half: 58, top: 46, lip: 12, hill: 170, x0: -96, x1: -1050 };
/** Pyramids on the dry sea bed, and some that never left the water. Only those with x > -620 can be reached. */
export const DROWNED: { x: number; z: number; r: number; h: number }[] = [
  { x: -178, z: 1224, r: 13, h: 21 }, { x: -262, z: 1155, r: 17, h: 31 }, { x: -352, z: 1226, r: 15, h: 27 }, { x: -436, z: 1153, r: 19, h: 38 }, { x: -530, z: 1228, r: 17, h: 34 },
  { x: -470, z: 940, r: 62, h: 92 }, { x: -905, z: 1190, r: 105, h: 176 }, { x: -760, z: 850, r: 74, h: 118 }, { x: -1240, z: 1010, r: 170, h: 262 }, { x: -1080, z: 1520, r: 130, h: 205 }, { x: -760, z: 1790, r: 84, h: 128 }, { x: -1700, z: 1420, r: 230, h: 350 },
];
/** A stone hall in the sand, open at both ends, with an old painted sky for a ceiling. `long` runs along x; the wall with the sky goddess stands behind it. */
export const CHAMBER = { x: 900, z: -195, long: 50, half: 20, h: 34, wall: 5, roof: 6 }, NUT = { x: 1010, z: -195, w: 44, h: 71.4, deep: 4 };
type Slab = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
const SLABS: Slab[] = (() => { const c = CHAMBER, a = c.x - c.long / 2, b = c.x + c.long / 2, o = c.half + c.wall, n = NUT; return [
  [a, b, -9, c.h, c.z - o, c.z - c.half], [a, b, -9, c.h, c.z + c.half, c.z + o], [a, b, c.h, c.h + c.roof, c.z - o, c.z + o], [n.x, n.x + n.deep, -9, n.h, n.z - n.w / 2, n.z + n.w / 2],
]; })();
/** Pushes a ball out of the old stones and the sponge the shortest way. Returns that way, or null. */
export function stones(p: V3, r: number): V3 | null {
  let hit: V3 | null = null;
  if (p.z > LIMIT - r && p.x < LIMIT) {
    // Deep under the slope means it came in from the back or the end
    if (p.x > STACK.x0 && p.x < STACK.x1 + r && p.z > STACK.z0 - r && p.z < STACK.z1 + r && p.y < stackAt(Math.min(p.x, STACK.x1), clamp(p.z, STACK.z0, STACK.z1)) - 10) {
      const back = STACK.x1 + r - p.x, end = p.z - STACK.z0 + r, south = STACK.z1 + r - p.z;
      if (back < 14 && back <= end) { p.x += back; hit = { x: 1, y: 0, z: 0 }; } else if (end < 14) { p.z -= end; hit = { x: 0, y: 0, z: -1 }; } else if (south < 14) { p.z += south; hit = { x: 0, y: 0, z: 1 }; }
    }
    return wring(p, r) ?? hit;
  }
  const g = DIAMOND, dy = p.y - g.y, dx = p.x - g.x, dz = p.z - g.z, n = Math.hypot(dx, dz), high = g.h + r - Math.abs(dy), wide = g.r * 1.2 * Math.min(1, Math.abs(dy) / g.h) + r - n;
  if (high > 0 && wide > 0) {
    if (high < wide) { const s = dy < 0 ? -1 : 1; p.y += s * high; return { x: 0, y: s, z: 0 }; }
    const s = n > 0.01 ? 1 / n : 0, nx = s ? dx * s : 1, nz = dz * s; p.x += nx * wide; p.z += nz * wide; return { x: nx, y: 0, z: nz };
  }
  if (p.x < 800 || p.x > 1100 || p.z > -100) return null;
  for (const [x0, x1, y0, y1, z0, z1] of SLABS) {
    const d = [p.x - x0 + r, x1 + r - p.x, p.y - y0 + r, y1 + r - p.y, p.z - z0 + r, z1 + r - p.z]; if (d.some((q) => q <= 1e-6)) continue;
    const i = d.indexOf(Math.min(...d)), s = i % 2 ? 1 : -1, k = (['x', 'y', 'z'] as const)[i >> 1]; p[k] += s * d[i]; hit = { x: 0, y: 0, z: 0, [k]: s };
  }
  return hit;
}
/** Where the desert burns. */
export const FIRE = { x: 1950, z: 470, r: 135 };

/** How far outside the city a place is. */
export const outside = (x: number, z: number) => Math.max(0, x - LIMIT, z - LIMIT);
const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** Nothing but air up there, but thin air. */
export const ceilingAt = (_x: number, _z: number) => CEILING;

/** Height of the sand. Dunes with a soft side and a sharp side; flat by the city and around the pyramids. The same sum draws them. */
export function dune(x: number, z: number): number {
  const wave = (a: number, b: number, l: number, h: number) => { const t = (x * a + z * b) / l + 0.55 * Math.sin((z * a - x * b) / (l * 1.9)), f = t - Math.floor(t); return h * (f < 0.72 ? ease(f / 0.72) : 1 - ease((f - 0.72) / 0.28)); };
  let k = ease((x - 790) / 220) * smooth(x, z);
  for (const p of PYRAMIDS) k *= 0.12 + 0.88 * ease((Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) - p.r) / 130);
  k *= 0.1 + 0.9 * ease((Math.hypot(x - SPHINX.x, z - SPHINX.z) - 50) / 90);
  k *= 0.04 + 0.96 * ease((Math.max(Math.abs(x - 945) - 85, Math.abs(z - CHAMBER.z) - 34)) / 70);
  k *= 0.04 + 0.96 * ease((Math.hypot(x - BLOOM.x, z - BLOOM.z) - BLOOM.r) / 60);
  // At last the desert goes under the sea
  const under = ease((fromCentre(x, z) - SAND[0]) / (SAND[1] - SAND[0]));
  // Far out only the great dunes are left, long and high
  const far = ease((Math.hypot(Math.max(0, x - 2250), Math.max(0, -430 - z, z - 860)) - 60) / 700);
  return (1 - under) * k * (wave(0.94, 0.34, 210, 24) * (1 - far * 0.65) + (wave(0.76, -0.65, 124, 11) + wave(0.99, 0.12, 58, 3)) * (1 - far) + far * wave(0.97, 0.24, 640, 58)) - under * 9;
}

/** How high the water stands beside the dry road: sheer on the inside, a long hill on the outside. */
export function waterAt(x: number, z: number): number {
  const p = PARTING, d = Math.abs(z - p.z), out = p.x0 - x;
  if (out <= 0 || d < p.half || d > p.half + p.lip + p.hill) return 0;
  return p.top * ease(out / 120) * ease((x - p.x1) / 160) * (1 - ease((d - p.half - p.lip) / p.hill));
}
/** The walls of water push back from the inside, like any wall. Returns the way they push, or null. */
export function splash(p: V3, radius: number): V3 | null {
  const q = PARTING, dz = p.z - q.z, d = Math.abs(dz), side = dz < 0 ? 1 : -1;
  if (d <= q.half - radius || d >= q.half + q.lip * 0.75 || p.y > waterAt(p.x, q.z + (q.half + 1) * -side) - 2) return null;
  p.z = q.z - side * (q.half - radius); return { x: 0, y: 0, z: side };
}

/** The lowest a car can be: the street, the sand, the water, or the side of a pyramid, which it rides up instead of hitting. */
export function landAt(x: number, z: number): number {
  if (x <= LIMIT) {
    if (z <= LIMIT || x >= PARTING.x0) return stackAt(x, z);
    let y = waterAt(x, z); for (const p of DROWNED) y = Math.max(y, p.h * (1 - Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) / p.r) + 3 * +(Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) < p.r));
    return y;
  }
  let y = Math.max(0, dune(x, z));
  for (const p of PYRAMIDS) y = Math.max(y, p.h * (1 - Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) / p.r) + 3);
  return y;
}

/** Keeps a point inside the hall of books, and on the planet. Returns whether it had to be moved. */
export function keepIn(p: V3): boolean {
  const d = fromCentre(p.x, p.z), far = d > ROUND + 60; if (far) { const k = ROUND / d; p.x = CENTRE.x + (p.x - CENTRE.x) * k; p.z = CENTRE.z + (p.z - CENTRE.z) * k; }
  return shelve(p, 3.4) || far;
}

const within = (r: Rect, p: V3) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1;
/** Over every tower, and over the wall on the coast. */
const OVER = 560, ABOVE = 740;
/** The autopilot only knows the city: from outside it first comes home along a street, or over the roofs. `null` when it is home. */
export function wayHome(p: V3): V3 | null {
  const out = wayOut(p); if (out) return out;
  if (p.x < -LIMIT + 6 && p.x > -LIMIT - LIBRARY.deep - 40 && Math.abs(p.z - LIBRARY.z) < LIBRARY.r && p.y < LIBRARY.y + LIBRARY.r) return { x: -LIMIT + 40, y: LIBRARY.y, z: LIBRARY.z };
  const d = Math.hypot(p.x, p.z - 48);
  if (within(CITY_RECT, p)) {
    if (p.y > 300) return { x: 0, y: 240 + d * 0.5, z: 48 }; // down to the boulevard on a long slope
    if (p.x < LIMIT - 8 && p.z < LIMIT - 8) return null;
  }
  if (p.y < 300) {
    if (p.x > LIMIT - 8 && (within(DESERT, p) || p.x < DESERT.x0)) return { x: LIMIT - 40, y: Math.max(40, landAt(p.x - 60, p.z) + 24, landAt(p.x, p.z) + 12), z: 48 };
    if (p.x < -40 && p.x > PARTING.x1 && Math.abs(p.z - PARTING.z) < PARTING.half + PARTING.lip && p.y < PARTING.top + 6) return { x: 20, y: Math.max(20, landAt(p.x + 30, p.z) + 14), z: PARTING.z }; // out of the sea along its own road
    if (p.z > LIMIT - 8 && (within(SHORE, p) || p.z < LIMIT)) return { x: 0, y: 24, z: LIMIT - 60 };
    // The ring road round the city is always free
    if (p.x > -LIMIT - 11 && p.x < LIMIT && p.z > -LIMIT - 11 && p.z < LIMIT + 5) return { x: clamp(p.x, -LIMIT + 22, LIMIT - 22), y: Math.max(p.y, 12), z: clamp(p.z, -LIMIT + 22, LIMIT - 22) };
  }
  const high = p.z > LIMIT - 60 && p.x > 60 ? ABOVE : OVER;
  return p.y < high - 50 ? { x: p.x, y: high + 60, z: p.z } : { x: 0, y: high, z: 48 };
}

/** Where the far skyline may stand: not in the city, and not where there is something else to see. */
export const skylineFree = (x: number, z: number, half: number) => !taken(x, z, half + 30) && Math.max(Math.abs(x), Math.abs(z)) > LIMIT + half + 10 && !(x - half < MAZE_RECT.x1 + PITCH && x + half > MAZE_RECT.x0 - PITCH && z - half < MAZE_RECT.z1 + PITCH && z + half > MAZE_RECT.z0 - PITCH);
