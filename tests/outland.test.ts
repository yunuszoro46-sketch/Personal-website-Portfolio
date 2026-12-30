import { describe, expect, it } from 'vitest';
import { buildCity, collide, LIMIT } from '../src/core/city';
import { driveTo, newCar, stepCar, RADIUS } from '../src/core/flight';
import { CICADAS, MESSAGE, reading, turn } from '../src/core/cipher';
import { DESERT, PYRAMIDS, SHORE, ceilingAt, keepIn, landAt, regionAt, wayHome } from '../src/core/outland';

const city = buildCity();
describe('outside the city', () => {
  it('has a desert in the east and a shore in the south', () => {
    expect(regionAt(1200, 0)).toBe('desert'); expect(regionAt(0, 1200)).toBe('shore'); expect(regionAt(0, 0)).toBe('city');
    expect(landAt(0, 0)).toBe(0); expect(landAt(PYRAMIDS[0].x, PYRAMIDS[0].z)).toBeGreaterThan(300);
    for (const p of PYRAMIDS) expect(p.h).toBeLessThan(ceilingAt(p.x, p.z) - 20);
  });
  it('puts lost points back', () => {
    for (const [x, z] of [[1500, 1500], [-900, 0], [400, 1200], [0, -900], [9999, 9999]]) { const p = { x, y: 20, z }; expect(keepIn(p)).toBe(true); expect(keepIn(p)).toBe(false); }
  });
  it('lifts the autopilot off the side of a pyramid', () => {
    for (const [x, z] of [[1420, 0], [1235, -300]]) for (const yaw of [Math.PI / 2, 0]) {
      const c = newCar(); c.pos = { x, y: landAt(x, z) + 1.6, z }; c.yaw = yaw;
      let n = 0; for (; n < 60 * 90 && wayHome(c.pos); n++) stepCar(c, driveTo(c, wayHome(c.pos)!, 400), city, 1 / 60);
      expect(wayHome(c.pos), `${x},${z},${yaw}`).toBeNull();
    }
  });
  it('brings the autopilot home from anywhere without getting stuck', () => {
    for (const r of [DESERT, SHORE]) for (const u of [0.1, 0.5, 0.95]) for (const v of [0.05, 0.5, 0.95]) {
      const c = newCar(); c.pos = { x: r.x0 + (r.x1 - r.x0) * u, y: 0, z: r.z0 + (r.z1 - r.z0) * v }; c.pos.y = landAt(c.pos.x, c.pos.z) + 6; c.yaw = 2;
      let n = 0;
      for (; n < 60 * 90 && wayHome(c.pos); n++) stepCar(c, driveTo(c, wayHome(c.pos)!, 400), city, 1 / 60);
      expect(wayHome(c.pos), `${c.pos.x},${c.pos.y},${c.pos.z}`).toBeNull();
    }
  });
});

describe('the cicada hunt', () => {
  it('locks and opens the message', () => {
    expect(turn(turn(MESSAGE, 1), -1)).toBe(MESSAGE); expect(reading(new Set())).not.toContain('city');
    expect(reading(new Set([0, 1, 2, 3, 4]))).toBe(MESSAGE); expect(reading(new Set([0])).startsWith('the city')).toBe(true);
  });
  it('hides every cicada where a car can reach it', () => {
    for (const c of CICADAS) { expect(collide(city, { ...c }, RADIUS)).toBeNull(); expect(keepIn({ ...c })).toBe(false); expect(c.y).toBeGreaterThan(landAt(c.x, c.z)); expect(Math.abs(c.x) > LIMIT || c.y < 270).toBe(true); }
  });
});
