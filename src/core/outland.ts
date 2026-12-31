import { CEILING, LIMIT } from './city';
import { clamp, type V3 } from './math';

/** Where the city ends you can keep flying: a blue desert in the east, a coast without an end in the south. */
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export const CITY_RECT: Rect = { x0: -LIMIT, x1: LIMIT, z0: -LIMIT, z1: LIMIT };
export const DESERT: Rect = { x0: LIMIT, x1: 2150, z0: -330, z1: LIMIT };
/** The wall stands on the east side, the sea lies to the west. */
export const SHORE: Rect = { x0: -620, x1: 118, z0: LIMIT, z1: 2700 };
/** The endless library: an eight-sided hall that runs west from the edge of the city. `r` is the distance from its middle to each side. Fly past `deep` and you are set back one `step`, which looks the same, so it never ends and the door is never far. */
export const LIBRARY = { z: -144, y: 15, r: 13, deep: 72, step: 24 };
const HALL: Rect = { x0: -LIMIT - LIBRARY.deep - 30, x1: -LIMIT, z0: LIBRARY.z - LIBRARY.r, z1: LIBRARY.z + LIBRARY.r };
const RECTS = [CITY_RECT, DESERT, SHORE, HALL];
export const inLibrary = (p: V3) => p.x < -LIMIT;
/** How far the car has to be moved to stay in the part of the hall that repeats. */
export const pageBack = (x: number) => (x < -LIMIT - LIBRARY.deep ? LIBRARY.step : 0);
/** Keeps a ball inside the eight sides. Just outside the door, only the opening lets it in. */
function shelve(p: V3, r: number): boolean {
  if (!inLibrary(p)) return false; const L = LIBRARY; let out = false;
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a), d = (p.z - L.z) * c + (p.y - L.y) * s - (L.r - r); if (d > 0.001) { if (p.x > -LIMIT - 5 && d > 0.6) { p.x = -LIMIT; return true; } p.z -= c * d; p.y -= s * d; out = true; } }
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
  if (p.z > LIMIT) return wring(p, r);
  let hit: V3 | null = null; if (p.x < 800 || p.x > 1100 || p.z > -100) return null;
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
/** There is more sky out there. */
export const ceilingAt = (x: number, z: number) => x < -LIMIT ? LIBRARY.y + LIBRARY.r : CEILING + 170 * ease(outside(x, z) / 240);

/** Height of the sand. Dunes with a soft side and a sharp side; flat by the city and around the pyramids. The same sum draws them. */
export function dune(x: number, z: number): number {
  const wave = (a: number, b: number, l: number, h: number) => { const t = (x * a + z * b) / l + 0.55 * Math.sin((z * a - x * b) / (l * 1.9)), f = t - Math.floor(t); return h * (f < 0.72 ? ease(f / 0.72) : 1 - ease((f - 0.72) / 0.28)); };
  let k = ease((x - 790) / 220);
  for (const p of PYRAMIDS) k *= 0.12 + 0.88 * ease((Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) - p.r) / 130);
  k *= 0.1 + 0.9 * ease((Math.hypot(x - SPHINX.x, z - SPHINX.z) - 50) / 90);
  k *= 0.04 + 0.96 * ease((Math.max(Math.abs(x - 945) - 85, Math.abs(z - CHAMBER.z) - 34)) / 70);
  k *= 0.04 + 0.96 * ease((Math.hypot(x - BLOOM.x, z - BLOOM.z) - BLOOM.r) / 60);
  return k * (wave(0.94, 0.34, 210, 24) + wave(0.76, -0.65, 124, 11) + wave(0.99, 0.12, 58, 3));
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
  if (x < -LIMIT) return LIBRARY.y - LIBRARY.r;
  if (x <= LIMIT) {
    if (z <= LIMIT || x >= PARTING.x0) return 0;
    let y = waterAt(x, z); for (const p of DROWNED) y = Math.max(y, p.h * (1 - Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) / p.r) + 3 * +(Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) < p.r));
    return y;
  }
  let y = dune(x, z);
  for (const p of PYRAMIDS) y = Math.max(y, p.h * (1 - Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) / p.r) + 3);
  return y;
}

/** One straight piece of the end of the world. `nx`, `nz` point back inside. */
export interface Edge { x0: number; z0: number; x1: number; z1: number; nx: number; nz: number }
/** Every line where `keepIn` stops the car: the outer sides of the regions, without the ways from one into another. */
export const EDGES: Edge[] = RECTS.filter((r) => r !== HALL).flatMap((r) => {
  const out: Edge[] = [];
  for (const [axis, at, n] of [['x', r.x0, 1], ['x', r.x1, -1], ['z', r.z0, 1], ['z', r.z1, -1]] as const) {
    let left = [axis === 'x' ? [r.z0, r.z1] : [r.x0, r.x1]];
    for (const o of RECTS) {
      const past = at - n * 0.5, [a0, a1, b0, b1] = axis === 'x' ? [o.x0, o.x1, o.z0, o.z1] : [o.z0, o.z1, o.x0, o.x1];
      if (o !== r && past > a0 && past < a1) left = left.flatMap(([a, b]) => [[a, Math.min(b, b0)], [Math.max(a, b1), b]].filter(([c, d]) => d > c));
    }
    for (const [a, b] of left) out.push(axis === 'x' ? { x0: at, z0: a, x1: at, z1: b, nx: n, nz: 0 } : { x0: a, z0: at, x1: b, z1: at, nx: 0, nz: n });
  }
  return out;
});
/** How far a place is from one piece of the edge. */
export const edgeAway = (e: Edge, x: number, z: number) => Math.hypot(x - clamp(x, e.x0, e.x1), z - clamp(z, e.z0, e.z1));
/** The ball of still air round the diamond that nothing can enter. */
export const SHIELD = DIAMOND.h + 6;

/** The way the invisible wall pushes back when something at `p` moving with `v` runs into it, or null. Resting against it is not running into it. */
export function crash(p: V3, v: V3): V3 | null {
  const into = (n: V3) => (v.x * n.x + v.y * n.y + v.z * n.z < -2 ? n : null);
  for (const e of EDGES) if (edgeAway(e, p.x, p.z) < 0.05) { const n = into({ x: e.nx, y: 0, z: e.nz }); if (n) return n; }
  const d = DIAMOND, x = p.x - d.x, y = p.y - d.y, z = p.z - d.z, n = Math.hypot(x, y, z);
  return n > 1 && n < SHIELD + 0.05 ? into({ x: x / n, y: y / n, z: z / n }) : null;
}
/** How strongly the code shows, `age` seconds after the last hit: ten seconds in full, then very light, and it stays that way. */
export const SCAR = { full: 10, melt: 3, faint: 0.13 };
export const scar = (age: number) => 1 - (1 - SCAR.faint) * ease((age - SCAR.full) / SCAR.melt);

/** Puts a point back inside the world and out of the diamond. Returns whether it had to be moved. */
export function keepIn(p: V3): boolean {
  let moved = false;
  if (!RECTS.some((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1)) {
    let best = Infinity, bx = p.x, bz = p.z;
    for (const r of RECTS) { const x = clamp(p.x, r.x0, r.x1), z = clamp(p.z, r.z0, r.z1), d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; bx = x; bz = z; } }
    p.x = bx; p.z = bz; moved = true;
  }
  if (shelve(p, 3.4)) moved = true;
  const d = DIAMOND, dx = p.x - d.x, dy = p.y - d.y, dz = p.z - d.z, n = Math.hypot(dx, dy, dz), r = SHIELD;
  if (n < r - 1e-6) { const k = r / Math.max(n, 0.01); p.x = d.x + (n < 0.01 ? r : dx * k); p.y = d.y + dy * k; p.z = d.z + dz * k; moved = true; }
  return moved;
}

/** The autopilot only knows the city: from outside it first comes home along a street. `null` when it is home. */
export function wayHome(p: V3): V3 | null {
  if (p.x < -LIMIT + 6 && Math.abs(p.z - LIBRARY.z) < LIBRARY.r && p.y < LIBRARY.y + LIBRARY.r) return { x: -LIMIT + 40, y: LIBRARY.y, z: LIBRARY.z };
  if (p.x > LIMIT - 8) return { x: LIMIT - 40, y: Math.max(40, landAt(p.x - 60, p.z) + 24, landAt(p.x, p.z) + 12), z: 48 };
  if (p.x < -40 && Math.abs(p.z - PARTING.z) < PARTING.half + PARTING.lip && p.y < PARTING.top + 6) return { x: 20, y: Math.max(20, landAt(p.x + 30, p.z) + 14), z: PARTING.z }; // out of the sea along its own road
  if (p.z > LIMIT - 8) return { x: 0, y: 24, z: LIMIT - 60 };
  return null;
}
