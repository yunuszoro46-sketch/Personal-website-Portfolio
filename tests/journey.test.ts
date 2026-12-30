import { describe, expect, it } from 'vitest';
import { LIMIT } from '../src/core/city';
import { ARTS } from '../src/core/gallery';
import { FUNNEL, HALL, LAND, LEGS, MOUTH, Rider, TOTAL, atHole, momentAt, pathOf, reachOf } from '../src/core/journey';
import { placeBoards, viewSpot } from '../src/core/tour';
import { stops } from '../src/data/profile';

describe('the trip through the black hole', () => {
  it('visits every world in order and ends', () => {
    const seen: string[] = []; for (let t = 0; t < TOTAL; t += 0.05) { const m = momentAt(t)!; if (seen.at(-1) !== m.leg) seen.push(m.leg); expect(m.k).toBeGreaterThanOrEqual(0); expect(m.k).toBeLessThan(1); }
    expect(seen).toEqual(LEGS.map((l) => l.id)); expect(momentAt(TOTAL)).toBeNull();
  });
  it('only changes worlds while the screen is covered', () => {
    let t = 0; for (const l of LEGS) { t += l.s; const a = momentAt(t - 0.01)!, b = momentAt(t + 0.01); expect(Math.max(a.white, a.dark)).toBeGreaterThan(0.95); if (b) expect(Math.max(b.white, b.dark)).toBeGreaterThan(0.95); }
  });
  it('moves forward without jumps and stays inside each world, however you lean', () => {
    for (const l of LEGS) for (let k = 0; k < 1; k += 0.005) {
      const a = pathOf(l.id, k), b = pathOf(l.id, k + 0.005), r = reachOf(l.id, k); expect(b.z).toBeLessThan(a.z); expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeLessThan(20);
      if (l.id === 'fall') expect(r).toBeLessThan(FUNNEL.r + a.z / FUNNEL.slope);
      if (l.id === 'time') { expect(r).toBeLessThan(HALL.half / 3); expect(-a.z).toBeLessThan(HALL.length); }
      if (l.id === 'world') { expect(Math.hypot(a.x, a.y) + r).toBeLessThan(LAND.r - 22); expect(Math.abs(a.z)).toBeLessThan(LAND.length / 2); }
    }
  });
  it('leans no further than allowed', () => { const q = new Rider(); for (let i = 0; i < 600; i++) q.step(1 / 60, 1, 1, 10); expect(Math.hypot(q.x, q.y)).toBeLessThanOrEqual(10.001); });
  it('starts at the edge of the city, never where you read or look at something', () => {
    expect(atHole({ x: 0, y: 150, z: -LIMIT })).toBe(true); expect(-MOUTH.z).toBeLessThan(LIMIT);
    const boards = placeBoards(stops.map((s) => s.id)); for (const b of boards) for (const a of [0.46, 1.78]) expect(atHole(viewSpot(b, a))).toBe(false);
    for (const a of ARTS) expect(atHole(a)).toBe(false);
  });
});
