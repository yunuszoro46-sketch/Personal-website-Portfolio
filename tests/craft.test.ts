import { describe, expect, it } from 'vitest';
import { bump, CRAFT, place } from '../src/core/craft';
import { buildCity, clearPath, collide } from '../src/core/city';
import { newCar, RADIUS, stepCar } from '../src/core/flight';
import { SPOTS } from '../src/core/places';
import { PLACE_LINES } from '../src/data/radio';
import { SUNS } from '../src/data/suns';

const city = buildCity();
describe('the three spacecraft', () => {
  it('hang in clear air, where a line is waiting', () => {
    for (const c of CRAFT) {
      expect(SPOTS[c.id]).toMatchObject({ x: c.x, y: c.y, z: c.z }); expect(PLACE_LINES[c.id].text).toBeTruthy();
      for (const [x, y, z, r] of c.solid) expect(collide(city, place(c, [x, y, z]), r * c.size), c.id).toBeNull();
      const open = [0, 1, 2, 3].filter((k) => { const a = k * Math.PI / 2 + c.yaw, p = { x: c.x + Math.cos(a) * c.size * 14, y: c.y, z: c.z + Math.sin(a) * c.size * 14 }; return !collide(city, { ...p }, RADIUS) && clearPath(city, p, c, 2.5); });
      expect(open.length, c.id).toBeGreaterThan(1);
    }
  });
  it('leave the view of the black hole free', () => { for (const c of CRAFT) if (c.z < 0) expect(Math.abs(c.x) - 11 * c.size).toBeGreaterThan(100); });
  it('stop a car that flies at them', () => {
    for (const c of CRAFT) for (const side of [-1, 1]) {
      const to = place(c, c.solid[0]), car = newCar(), yaw = c.yaw + side * Math.PI / 2; let hits = 0;
      car.yaw = yaw; car.pos = { x: to.x - Math.sin(yaw) * c.size * 14, y: to.y, z: to.z + Math.cos(yaw) * c.size * 14 };
      for (let i = 0; i < 60 * 5; i++) { if (stepCar(car, { throttle: 1, steer: 0, lift: 0, boost: true }, city, 1 / 60).hit) hits++; expect(bump({ ...car.pos }, RADIUS - 1), c.id).toBeNull(); }
      expect(hits, c.id).toBeGreaterThan(0);
    }
  });
  it('cannot be driven through, and let go of the car', () => {
    for (const c of CRAFT) for (const s of c.solid) {
      const p = place(c, s); expect(bump(p, RADIUS)).not.toBeNull(); for (let i = 0; i < 20 && bump(p, RADIUS); i++); expect(bump({ ...p }, RADIUS - 0.01), c.id).toBeNull();
    }
    expect(bump({ x: 9, y: 1.6, z: 640 }, RADIUS)).toBeNull();
  });
});
it('every star of the road says how far its light has come', () => { for (const s of SUNS) expect(s.far).toMatch(/light (years|minutes)$/); });
