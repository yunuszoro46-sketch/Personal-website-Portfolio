import { describe, expect, it } from 'vitest';
import { buildCity, clearPath, collide, LIMIT } from '../src/core/city';
import { CELL, ENDS, HEART, inMaze, isOpen, MAZE, maze, MAZE_RECT, MOUTHS } from '../src/core/maze';
import { ceilingAt, landAt, regionAt } from '../src/core/outland';
import { SCULPTURES, sculptureNear, SHAPES } from '../src/core/sculptures';

const m = maze(), city = buildCity(), DI = [1, 0, -1, 0], DJ = [0, 1, 0, -1], key = (i: number, j: number) => `${i},${j}`;
/** Steps from a cell to every other one. */
function walk(i: number, j: number) {
  const seen = new Map([[key(i, j), 0]]), next: [number, number][] = [[i, j]];
  for (let c; (c = next.shift());) for (let d = 0; d < 4; d++) { const a = c[0] + DI[d], b = c[1] + DJ[d]; if (isOpen(m, c[0], c[1], d) && a >= MAZE.i0 && a <= MAZE.i1 && b >= MAZE.j0 && b <= MAZE.j1 && !seen.has(key(a, b))) { seen.set(key(a, b), seen.get(key(...c))! + 1); next.push([a, b]); } }
  return seen;
}

describe('the labyrinth', () => {
  it('has one connected maze with 35 dead ends', () => {
    expect(m.ends).toHaveLength(ENDS); expect(walk(HEART.i, HEART.j).size).toBe((MAZE.i1 - MAZE.i0 + 1) * (MAZE.j1 - MAZE.j0 + 1));
    const long = Math.max(...walk(MOUTHS[0].i, MOUTHS[0].j).values()); expect(long).toBeGreaterThan(20);
  });
  it('lets a car through every open side and through no closed one', () => {
    let open = 0, shut = 0;
    for (let i = MAZE.i0; i <= MAZE.i1; i++) for (let j = MAZE.j0; j <= MAZE.j1; j++) for (let d = 0; d < 4; d++) {
      const free = clearPath(city, { x: i * CELL, y: 24, z: j * CELL }, { x: (i + DI[d]) * CELL, y: 24, z: (j + DJ[d]) * CELL }, 6);
      expect(free, `${i},${j} side ${d}`).toBe(isOpen(m, i, j, d)); if (free) open++; else shut++;
    }
    expect(open).toBeGreaterThan(300); expect(shut).toBeGreaterThan(300);
  });
  it('can be reached from the city, and is its own region', () => {
    for (const w of MOUTHS.filter((q) => q.side === 0)) expect(clearPath(city, { x: -LIMIT + 20, y: 24, z: w.j * CELL }, { x: w.i * CELL, y: 24, z: w.j * CELL }, 6), `mouth ${w.j}`).toBe(true);
    expect(regionAt(-1500, 0)).toBe('maze'); expect(regionAt(-300, 0)).toBe('city'); expect(MAZE_RECT.x1).toBeLessThan(-LIMIT - 146);
  });
});

describe('the sculptures', () => {
  it('are 48 different ones, all in free air that the car can reach', () => {
    expect(SCULPTURES).toHaveLength(48); expect(new Set(SHAPES.map((s) => s.id)).size).toBe(48); expect(new Set(SHAPES.map((s) => s.line)).size).toBe(48);
    expect(new Set(SCULPTURES.map((s) => `${s.x},${s.z}`)).size).toBe(48);
    for (const s of SCULPTURES) {
      expect(collide(city, { ...s }, 14), s.shape.id).toBeNull(); expect(s.y - landAt(s.x, s.z), s.shape.id).toBeGreaterThan(5); expect(s.y).toBeLessThan(ceilingAt(s.x, s.z));
      expect(sculptureNear(s)).toBe(s);
    }
    expect(SCULPTURES.filter((s) => inMaze(s.x, s.z))).toHaveLength(36);
  });
  it('each give enough points, spread out and never broken', () => {
    for (const s of SHAPES) {
      const p = s.make(5000); expect(p.length % 3, s.id).toBe(0); expect(p.length / 3, s.id).toBeGreaterThan(3200); expect(p.length / 3, s.id).toBeLessThan(6200); expect(p.every((v) => Number.isFinite(v) && Math.abs(v) <= 1.0001), s.id).toBe(true);
      let far = 0; const cells = new Set<string>(); for (let i = 0; i < p.length; i += 3) { if (Math.hypot(p[i], p[i + 1], p[i + 2]) > 0.5) far++; cells.add(p.slice(i, i + 3).map((v) => Math.round(v * 6)).join()); }
      expect(far, `${s.id} is only a dot`).toBeGreaterThan(150); expect(cells.size, `${s.id} fills nothing`).toBeGreaterThan(20);
    }
  });
  it('have true lines and corners', () => {
    const step = (p: number[]) => { let d = 0; for (let i = 3; i < p.length; i += 3) d = Math.max(d, Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1])); return d; };
    expect(step(SHAPES.find((s) => s.id === 'hilbert')!.make(5000)), 'hilbert jumps').toBeLessThan(0.05);
    expect(step(SHAPES.find((s) => s.id === 'dragon')!.make(5000)), 'dragon jumps').toBeLessThan(0.05);
  });
});
