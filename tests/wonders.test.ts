import { describe, expect, it } from 'vitest';
import { ROUND, streetAt, sunAt } from '../src/core/parade';
import { SUNS } from '../src/data/suns';
import { buildCity, collide } from '../src/core/city';
import { DOORS } from '../src/core/doors';
import { newCar, RADIUS, stepCar } from '../src/core/flight';
import { asTime, hourNear, placeHours, planFleets } from '../src/core/hours';
import { CHAMBER, DROWNED, FIRE, keepIn, landAt, NUT, PARTING, stones, waterAt } from '../src/core/outland';
import { PLACE_LINES } from '../src/data/radio';
import { SPOTS } from '../src/core/places';
import { ANGELS } from '../src/data/angels';
import { stops } from '../src/data/profile';

const city = buildCity(), ids = stops.map((s) => s.id), still = { steer: 0, throttle: 1, lift: 0, boost: false };
describe('the stopped clocks', () => {
  const all = placeHours(city, ids);
  it('hangs every number once, on a wall a car can reach', () => {
    expect(all.length).toBe(45); expect(new Set(all.map((h) => h.n)).size).toBe(ANGELS.length); expect(asTime(111)).toBe('1:11'); expect(asTime(2525)).toBe('25:25');
    for (const h of all) { const p = { x: h.x + Math.sin(h.yaw) * 20, y: h.y, z: h.z + Math.cos(h.yaw) * 20 }; expect(collide(city, { ...p }, RADIUS), h.says).toBeNull(); expect(hourNear([h], p, new Set())?.n).toBe(h.n); expect(hourNear([h], p, new Set([h.n]))).toBeNull(); expect(hourNear([h], { x: h.x - Math.sin(h.yaw) * 20, y: h.y, z: h.z - Math.cos(h.yaw) * 20 }, new Set())).toBeNull(); }
  });
  it('spreads them over the whole city, the same for everyone', () => {
    expect(placeHours(city, ids)).toEqual(all); for (const a of all) for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(59);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(all.filter((h) => h.x * sx > 0 && h.z * sz > 0).length).toBeGreaterThan(5);
  });
});
describe('the parted sea', () => {
  it('is dry in the middle, with water on both sides that a car cannot enter', () => {
    expect(landAt(-300, PARTING.z)).toBe(0); expect(waterAt(-300, PARTING.z + PARTING.half + 2)).toBeGreaterThan(40); expect(waterAt(-90, PARTING.z + 60)).toBe(0); expect(landAt(-300, 1600)).toBe(0);
    for (const yaw of [0.3, 2.6, -0.5, -2.7]) {
      const c = newCar(); c.pos = { x: -380, y: 8, z: PARTING.z }; c.yaw = yaw;
      for (let i = 0; i < 240; i++) { stepCar(c, still, city, 1 / 60); expect(Math.abs(c.pos.z - PARTING.z)).toBeLessThanOrEqual(PARTING.half); }
    }
  });
  it('lets a car rise out of it and ride over the water', () => {
    const c = newCar(); c.pos = { x: -350, y: 70, z: PARTING.z }; c.yaw = 0; let low = 99; for (let i = 0; i < 600; i++) { stepCar(c, still, city, 1 / 60); low = Math.min(low, c.pos.y - landAt(c.pos.x, c.pos.z)); } expect(low).toBeGreaterThan(1); expect(c.pos.z).toBeLessThan(PARTING.z - 100);
  });
  it('leaves a road between its pyramids', () => { for (const p of DROWNED) if (p.x > -620 && Math.abs(p.z - PARTING.z) < PARTING.half) expect(Math.abs(p.z - PARTING.z) - p.r).toBeGreaterThan(12); });
});
describe('new places', () => {
  it('each have a line, and can be reached', () => { for (const id of ['ruin', 'parting', 'firestorm']) { const s = SPOTS[id]; expect(PLACE_LINES[id]).toBeTruthy(); expect(collide(city, { ...s }, RADIUS)).toBeNull(); expect(keepIn({ ...s })).toBe(false); } expect(keepIn({ x: FIRE.x, y: 60, z: FIRE.z })).toBe(false); });
  it('keep the gates clear', () => { for (const d of DOORS) expect(Math.hypot(d.x - SPOTS.ruin.x, d.z - SPOTS.ruin.z)).toBeGreaterThan(90); });
  it('runs the star fleets round towers all over the city', () => { const f = planFleets(city); expect(f.length).toBeGreaterThan(8); for (const o of f) expect(o.y1).toBeGreaterThan(o.y0); });
});
describe('the parade of stars', () => {
  it('stays in the middle of the streets and never jumps', () => {
    let last = streetAt(0); for (let s = 1; s <= ROUND + 5; s++) { const p = streetAt(s); expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(1.001); expect(collide(city, { x: p.x, y: 14, z: p.z }, 5)).toBeNull(); last = p; }
  });
  it('goes from the smallest to the largest without touching', () => {
    for (let i = 1; i < SUNS.length; i++) { expect(SUNS[i].r).toBeGreaterThan(SUNS[i - 1].r); for (const t of [0, 20, 47, 90]) { const a = sunAt(i, t), b = sunAt(i - 1, t); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(SUNS[i].r + SUNS[i - 1].r); } }
  });
});
describe('the star chamber', () => {
  it('lets a car fly straight through and out past the goddess, and is solid', () => {
    for (let x = 850; x < 960; x += 2) { const p = { x, y: 14, z: CHAMBER.z }; expect(stones(p, 2.4)).toBeNull(); expect(landAt(x, CHAMBER.z)).toBeLessThan(4); }
    for (const p of [{ x: 900, y: 12, z: CHAMBER.z + 21 }, { x: 900, y: 36, z: CHAMBER.z }, { x: NUT.x - 1, y: 30, z: NUT.z }]) { expect(stones(p, 2.4)).not.toBeNull(); expect(stones(p, 2.4)).toBeNull(); }
  });
});
