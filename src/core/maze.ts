import type { Box } from './city';
import { rng, type V3 } from './math';

/**
 * The Labyrinth: towers in the black water west of the city, standing so close that they make a maze. It is open to
 * the sky, every way in it leads somewhere, and something hangs in the light at every dead end. No rendering here.
 */
export const CELL = 96;
/** Which cells it takes, counted in steps of 96 m from the middle of the city. */
export const MAZE = { i0: -21, i1: -11, j0: -10, j1: 7 };
export const NI = MAZE.i1 - MAZE.i0 + 1, NJ = MAZE.j1 - MAZE.j0 + 1;
export const MAZE_RECT = { x0: (MAZE.i0 - 0.5) * CELL, x1: (MAZE.i1 + 0.5) * CELL, z0: (MAZE.j0 - 0.5) * CELL, z1: (MAZE.j1 + 0.5) * CELL };
export const inMaze = (x: number, z: number, m = 0) => x > MAZE_RECT.x0 - m && x < MAZE_RECT.x1 + m && z > MAZE_RECT.z0 - m && z < MAZE_RECT.z1 + m;
/** The clearing in the middle, three cells wide. */
export const HEART = { i: -16, j: -2 };
/** Ways in from outside: cell and the side that is open. East faces the city. */
export const MOUTHS: { i: number; j: number; side: number }[] = [
  { i: MAZE.i1, j: -7, side: 0 }, { i: MAZE.i1, j: 1, side: 0 }, { i: MAZE.i1, j: 5, side: 0 },
  { i: -15, j: MAZE.j1, side: 1 }, { i: MAZE.i0, j: -4, side: 2 }, { i: -18, j: MAZE.j0, side: 3 },
];
/** East, south, west, north. */
const DI = [1, 0, -1, 0], DJ = [0, 1, 0, -1];
const at = (i: number, j: number) => (i - MAZE.i0) * NJ + (j - MAZE.j0);
const inside = (i: number, j: number) => i >= MAZE.i0 && i <= MAZE.i1 && j >= MAZE.j0 && j <= MAZE.j1;
const inHeart = (i: number, j: number) => Math.abs(i - HEART.i) < 2 && Math.abs(j - HEART.j) < 2;

export interface Maze { /** Per cell four bits: which sides are open. */ open: Uint8Array; /** Middle of every dead end. */ ends: V3[]; boxes: Box[] }
export const isOpen = (m: Maze, i: number, j: number, side: number) => inside(i, j) && !!(m.open[at(i, j)] & (1 << side));

function carve(seed: number): Uint8Array {
  const r = rng(seed), open = new Uint8Array(NI * NJ), seen = new Uint8Array(NI * NJ), live: [number, number][] = [];
  const cut = (i: number, j: number, d: number) => { open[at(i, j)] |= 1 << d; if (inside(i + DI[d], j + DJ[d])) open[at(i + DI[d], j + DJ[d])] |= 1 << ((d + 2) % 4); };
  for (let i = HEART.i - 1; i <= HEART.i + 1; i++) for (let j = HEART.j - 1; j <= HEART.j + 1; j++) { seen[at(i, j)] = 1; for (let d = 0; d < 4; d++) if (inHeart(i + DI[d], j + DJ[d])) cut(i, j, d); }
  // Two ways leave the clearing; the rest grows from them, mostly onward, sometimes from an older corner
  for (const [i, j, d] of [[HEART.i + 1, HEART.j, 0], [HEART.i - 1, HEART.j + 1, 2]]) { cut(i, j, d); seen[at(i + DI[d], j + DJ[d])] = 1; live.push([i + DI[d], j + DJ[d]]); }
  while (live.length) {
    const n = r() < 0.72 ? live.length - 1 : Math.floor(r() * live.length), [i, j] = live[n];
    const ways = [0, 1, 2, 3].filter((d) => inside(i + DI[d], j + DJ[d]) && !seen[at(i + DI[d], j + DJ[d])]);
    if (!ways.length) { live.splice(n, 1); continue; }
    const d = ways[Math.floor(r() * ways.length)]; cut(i, j, d); seen[at(i + DI[d], j + DJ[d])] = 1; live.push([i + DI[d], j + DJ[d]]);
  }
  for (const m of MOUTHS) cut(m.i, m.j, m.side);
  // A few loops, so that you meet yourself, but never through a dead end
  const single = (i: number, j: number) => [1, 2, 4, 8].includes(open[at(i, j)]);
  for (let k = 0; k < 400; k++) {
    const i = MAZE.i0 + Math.floor(r() * NI), j = MAZE.j0 + Math.floor(r() * NJ), d = Math.floor(r() * 2), a = i + DI[d], b = j + DJ[d];
    if (k > 160 || !inside(a, b) || inHeart(i, j) || inHeart(a, b) || single(i, j) || single(a, b) || open[at(i, j)] & (1 << d) || r() > 0.2) continue;
    cut(i, j, d);
  }
  return open;
}

const WALL = 30, POST = 38;
function build(seed: number): Maze {
  const open = carve(seed), r = rng(seed + 5), ends: V3[] = [], boxes: Box[] = [];
  for (let i = MAZE.i0; i <= MAZE.i1; i++) for (let j = MAZE.j0; j <= MAZE.j1; j++) if ([1, 2, 4, 8].includes(open[at(i, j)])) ends.push({ x: i * CELL, y: 0, z: j * CELL });
  const put = (x: number, z: number, w: number, d: number, h: number) => {
    const style = r() < 0.34 ? 4 : r() < 0.55 ? 2 : 0, cap = r();
    boxes.push({ x, z, w, d, y0: 0, y1: h, seed: r(), style, solid: true });
    if (cap < 0.5) { const up = h * (0.12 + r() * 0.3); boxes.push({ x, z, w: w * 0.6, d: d * 0.6, y0: h, y1: h + up, seed: r(), style, solid: true }); }
  };
  // It rises toward the middle
  const tall = (x: number, z: number) => { const d = Math.hypot(x / CELL - HEART.i, (z / CELL - HEART.j) * 0.7); return 95 + 150 * Math.exp(-d * d / 26) + r() * r() * 130; };
  const wallAt = (i: number, j: number, d: number) => { const a = inside(i, j), b = inside(i + DI[d], j + DJ[d]); return (a || b) && !(a ? open[at(i, j)] & (1 << d) : open[at(i + DI[d], j + DJ[d])] & (1 << ((d + 2) % 4))); };
  for (let i = MAZE.i0 - 1; i <= MAZE.i1; i++) for (let j = MAZE.j0 - 1; j <= MAZE.j1; j++) {
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, east = wallAt(i, j, 0), south = wallAt(i, j, 1);
    if (east) put(x, j * CELL, WALL, CELL - POST + 2, tall(x, j * CELL) * (0.7 + r() * 0.3));
    if (south) put(i * CELL, z, CELL - POST + 2, WALL, tall(i * CELL, z) * (0.7 + r() * 0.3));
    if (east || south || wallAt(i, j + 1, 0) || wallAt(i + 1, j, 1)) put(x, z, POST, POST, tall(x, z) * 1.12);
  }
  return { open, ends, boxes };
}

/** How many dead ends there are, each with its own wonder. */
export const ENDS = 35;
let made: Maze | null = null;
export function maze(): Maze {
  if (made) return made;
  for (let seed = 1111; ; seed++) { const m = build(seed); if (m.ends.length === ENDS) return (made = m); }
}
