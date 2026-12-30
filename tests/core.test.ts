import { describe, expect, it } from 'vitest';
import { keepIn } from '../src/core/outland';
import { PITCH, buildCity, clearPath, collide } from '../src/core/city';
import { BOOST, FLOOR, RADIUS, driveTo, idle, newCar, park, stepCar } from '../src/core/flight';
import { dist, rng } from '../src/core/math';
import { nextWaypoint } from '../src/core/nav';
import { bumpBoards, placeBoards, readSave, readable, viewSpot } from '../src/core/tour';
import { projects, stops } from '../src/data/profile';
import { existsSync } from 'node:fs';

const city = buildCity();
const ids = stops.map((s) => s.id);
const boards = placeBoards(ids);

describe('city', () => {
  it('is the same for the same seed', () => expect(buildCity(7)).toEqual(buildCity(7)));
  it('keeps the boulevard and streets free of buildings', () => {
    expect(clearPath(city, { x: 0, y: 20, z: 700 }, { x: 0, y: 20, z: -700 }, 28)).toBe(true);
    for (let i = -8; i <= 7; i++) {
      const s = (i + 0.5) * PITCH;
      expect(clearPath(city, { x: s, y: 30, z: 700 }, { x: s, y: 30, z: -700 }, 8)).toBe(true);
      expect(clearPath(city, { x: 700, y: 30, z: s }, { x: -700, y: 30, z: s }, 8)).toBe(true);
    }
  });
  it('pushes a sphere out of a building', () => {
    const b = city.boxes.find((x) => x.solid && x.y1 > 60 && x.y0 === 0)!;
    const p = { x: b.x + b.w / 2 - 1, y: 30, z: b.z };
    expect(collide(city, p, 3)).not.toBeNull();
    expect(Math.abs(p.x - b.x)).toBeGreaterThanOrEqual(b.w / 2 + 3 - 1e-6);
  });
});

describe('driving', () => {
  it('never ends inside a building or outside the world, whatever the driver does', () => {
    const r = rng(1);
    const c = newCar();
    let k = idle();
    for (let i = 0; i < 20000; i++) {
      if (i % 40 === 0) k = { steer: r() * 2 - 1, throttle: r() * 1.4 - 0.4, lift: r() * 2 - 1.1, boost: r() < 0.6 };
      stepCar(c, k, city, 1 / 30);
      const bad = !Number.isFinite(c.pos.x + c.pos.y + c.pos.z + c.yaw) || collide(city, { ...c.pos }, RADIUS - 0.6)
        || keepIn({ ...c.pos }) || c.pos.y < FLOOR;
      expect(bad, `frame ${i}`).toBeFalsy();
    }
  });
  it('hovers to a stop when you let go, and never passes boost speed', () => {
    const c = newCar();
    for (let i = 0; i < 300; i++) { stepCar(c, { ...idle(), throttle: 1, boost: true }, city, 1 / 60); expect(c.speed).toBeLessThanOrEqual(BOOST); }
    for (let i = 0; i < 300; i++) stepCar(c, idle(), city, 1 / 60);
    expect(Math.abs(c.speed)).toBeLessThan(0.5);
  });
});

describe('billboards', () => {
  it('gives every stop a board that stands clear of buildings and can be read from its spot', () => {
    for (const aspect of [0.46, 1, 1.78]) for (const b of boards) {
      const spot = viewSpot(b, aspect);
      expect(collide(city, { ...spot }, 6)).toBeNull();
      expect(readable(boards, spot)?.id).toBe(b.id);
      expect(bumpBoards(boards, { ...spot }, 0.016)).toBe(false);
    }
  });
  it('is not readable from behind', () => {
    const b = boards[1];
    expect(readable([b], { x: b.pos.x - b.normal.x * 30, y: 30, z: b.pos.z - b.normal.z * 30 })).toBeNull();
  });
  it('autopilot drives from anywhere to any board, and ends up facing it', () => {
    const starts = [{ x: 0, y: 1.6, z: 640 }, { x: 624, y: 20, z: -624 }, { x: -624, y: 90, z: 48 }, { x: -20, y: 30, z: -560 }];
    for (const aspect of [0.46, 1.78]) for (const a of starts) for (const b of boards) {
      const c = newCar(); c.pos = { ...a };
      const spot = viewSpot(b, aspect);
      let way = nextWaypoint(city, boards, c.pos, spot), t = 0, parked = false;
      for (; t < 75 && !parked; t += 1 / 60) {
        if (Math.round(t * 60) % 10 === 0) way = nextWaypoint(city, boards, c.pos, spot);
        const left = dist(c.pos, spot);
        if (left < 9) parked = true;
        stepCar(c, driveTo(c, way, left), city, 1 / 60);
        bumpBoards(boards, c.pos, 1 / 60);
      }
      expect(parked, `${b.id} from ${a.x},${a.z} at ${aspect}`).toBe(true);
      for (let i = 0; i < 240; i++) stepCar(c, park(c, spot, b.pos), city, 1 / 60);
      const dx = b.pos.x - c.pos.x, dz = b.pos.z - c.pos.z;
      expect(Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz).toBeGreaterThan(Math.hypot(dx, dz) * 0.98);
    }
  });
  it('autopilot drives from any board to any other, as the tour does', () => {
    const stuck: string[] = [];
    for (const aspect of [0.46, 1.78]) for (const from of boards) for (const b of boards) if (from !== b) {
      const c = newCar(), spot = viewSpot(b, aspect); c.pos = viewSpot(from, aspect); c.yaw = -from.yaw;
      let way = c.pos, left = Infinity;
      for (let i = 0; i < 75 * 60 && left >= 9; i++) {
        if (i % 10 === 0) way = nextWaypoint(city, boards, c.pos, spot);
        left = dist(c.pos, spot);
        stepCar(c, driveTo(c, way, left), city, 1 / 60);
        bumpBoards(boards, c.pos, 1 / 60);
      }
      if (left >= 9) stuck.push(`${from.id} to ${b.id} at ${aspect}: ${c.pos.x | 0},${c.pos.y | 0},${c.pos.z | 0} aims ${way.x | 0},${way.y | 0},${way.z | 0}`);
    }
    expect(stuck).toEqual([]);
  });
  it('reaches the high Contact board from the far east side', () => {
    const spot = viewSpot(boards.find((b) => b.id === 'contact')!, 1.78), stuck: string[] = [];
    for (const [x, y, z] of [[300, 151, -520], [500, 20, -520], [500, 250, -320], [500, 151, -120], [700, 151, -320], [700, 151, 0]]) {
      const c = newCar(); c.pos = { x, y, z };
      let way = c.pos, left = Infinity;
      for (let i = 0; i < 75 * 60 && left >= 9; i++) {
        if (i % 10 === 0) way = nextWaypoint(city, boards, c.pos, spot);
        left = dist(c.pos, spot);
        stepCar(c, driveTo(c, way, left), city, 1 / 60);
        bumpBoards(boards, c.pos, 1 / 60);
      }
      if (left >= 9) stuck.push(`${x},${y},${z}`);
    }
    expect(stuck).toEqual([]);
  });
  it('ignores a broken save', () => {
    expect([...readSave('["about","nope",3]', ids)]).toEqual(['about']);
    expect(readSave('{oops', ids).size).toBe(0);
    expect(readSave('{"a":1}', ids).size).toBe(0);
  });
});

describe('content', () => {
  it('has a screenshot file and https links for every project', () => {
    for (const p of projects) {
      expect(existsSync(`public/${p.shot}`), p.shot).toBe(true);
      expect(p.links.length).toBeGreaterThan(0);
      for (const l of p.links) expect(l.url).toMatch(/^https:\/\//);
    }
  });
});
