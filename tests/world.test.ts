import { describe, expect, it } from 'vitest';
import { buildCity } from '../src/core/city';
import { DISTRICTS, DISTRICT_NAMES, districtAt } from '../src/core/districts';
import { newCar, stepCar } from '../src/core/flight';
import { SPOTS, STATION } from '../src/core/places';
import { makeRoad, stepRoad } from '../src/core/roads';
import { PLACE_LINES, RADIO } from '../src/data/radio';

describe('the city that remembers', () => {
  it('has a voice for every place and every district', () => {
    expect(Object.keys(PLACE_LINES).sort()).toEqual(Object.keys(SPOTS).sort());
    for (const d of DISTRICTS) { expect(RADIO[d].length).toBeGreaterThan(0); expect(DISTRICT_NAMES[d]).toBeTruthy(); }
  });
  it('covers the whole map with districts, and all five are reachable', () => {
    const found = new Set<string>();
    for (let x = -600; x <= 600; x += 40) for (let z = -600; z <= 600; z += 40) found.add(districtAt(x, z));
    expect([...found].sort()).toEqual([...DISTRICTS].sort());
  });
  it('lets the car reach every story by flying', () => {
    const city = buildCity(), idle = { throttle: 0, steer: 0, lift: 0, boost: false };
    for (const [id, s] of Object.entries(SPOTS)) {
      // Somewhere inside the listening radius there is room for the car to hover
      let room = false;
      for (let a = 0; a < 12 && !room; a++) for (const k of [0, 0.4, 0.8]) {
        const car = newCar(); car.pos = { x: s.x + Math.cos(a / 12 * 6.283) * s.r * k, y: s.y + 3, z: s.z + Math.sin(a / 12 * 6.283) * s.r * k };
        if (!stepCar(car, idle as never, city, 1 / 60).hit) { room = true; break; }
      }
      expect(room, id).toBe(true);
    }
  });
  it('stops the car at the station', () => {
    const city = buildCity(), car = newCar(); car.pos = { x: STATION.x, y: 1.6, z: STATION.z - 30 }; car.yaw = Math.PI;
    for (let i = 0; i < 240; i++) stepCar(car, { throttle: 1, steer: 0, lift: 0, boost: false } as never, city, 1 / 60);
    expect(car.pos.z).toBeLessThan(STATION.z + 3);
  });
  it('keeps street traffic finite while the car drives through it', () => {
    const road = makeRoad(72), car = newCar(); car.pos = { x: 9, y: 1.6, z: 300 };
    for (let i = 0; i < 1200; i++) { car.pos.z -= 0.4; stepRoad(road, car, 1 / 60); }
    expect(JSON.stringify(road)).not.toMatch(/null|NaN/);
    expect(Number.isFinite(car.pos.x + car.pos.z)).toBe(true);
  });
});
