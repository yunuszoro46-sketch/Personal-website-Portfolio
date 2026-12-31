import { describe, expect, it } from 'vitest';
import { LIMIT } from '../src/core/city';
import { DESERT, EDGES, LIBRARY, SHORE, SCAR, crash, edgeAway, keepIn, scar } from '../src/core/outland';

const nearest = (x: number, z: number) => Math.min(...EDGES.map((e) => edgeAway(e, x, z)));

describe('the end of the world', () => {
  it('has code on every spot where the car is stopped', () => {
    let stops = 0;
    for (let x = -900; x <= 2300; x += 13) for (let z = -900; z <= 2850; z += 13) {
      const q = { x, y: 300, z }; if (!keepIn(q) || q.x < -LIMIT) continue; // the library has walls of its own
      stops++; expect(nearest(q.x, q.z), `${x},${z}`).toBeLessThan(0.01);
    }
    expect(stops).toBeGreaterThan(5000);
  });
  it('leaves the ways into the desert, the shore and the library open', () => {
    expect(nearest(LIMIT, 200)).toBeGreaterThan(100);
    expect(nearest(-250, LIMIT)).toBeGreaterThan(100);
    expect(nearest(-LIMIT, LIBRARY.z)).toBeCloseTo(LIBRARY.r);
  });
  it('stands at the wall of the shore and beside it', () => {
    expect(nearest(SHORE.x1, 1500)).toBe(0); expect(nearest(400, LIMIT)).toBe(0); expect(nearest(DESERT.x1, 0)).toBe(0);
  });
  it('points back inside', () => {
    for (const e of EDGES) { const q = { x: (e.x0 + e.x1) / 2 + e.nx * 3, y: 300, z: (e.z0 + e.z1) / 2 + e.nz * 3 }; expect(keepIn(q)).toBe(false); }
  });
  it('knows a crash from resting, leaving and flying free', () => {
    const p = { x: 430, y: 10, z: LIMIT };
    expect(crash(p, { x: 0, y: 0, z: 20 })).toMatchObject({ x: 0, z: -1 });
    expect(crash(p, { x: 0, y: 0, z: 0 })).toBeNull(); expect(crash(p, { x: 0, y: 0, z: -20 })).toBeNull(); expect(crash({ ...p, z: LIMIT - 5 }, { x: 0, y: 0, z: 20 })).toBeNull();
    const d = { x: 985, y: 150, z: -10 }; keepIn(d); expect(crash(d, { x: 0, y: 0, z: -20 })!.z).toBeCloseTo(1);
  });
  it('shows for ten seconds, then goes very light and stays', () => {
    expect(scar(0)).toBe(1); expect(scar(10)).toBe(1); expect(scar(11.5)).toBeLessThan(0.7); expect(scar(13)).toBeCloseTo(SCAR.faint); expect(scar(500)).toBeCloseTo(SCAR.faint);
  });
});
