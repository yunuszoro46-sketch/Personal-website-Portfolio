import { describe, expect, it } from 'vitest';
import { buildCity, collide, LIMIT } from '../src/core/city';
import { around, beyond, DOORS, gatesSeen, HOME, leads, pass, driveOff, START, throughDoor, tieKnot, universe } from '../src/core/doors';
import { airAt } from '../src/core/districts';
import { newCar, RADIUS } from '../src/core/flight';
import { rng } from '../src/core/math';
import { DESERT, keepIn, landAt, regionAt, SHORE } from '../src/core/outland';

const city = buildCity();
/** Drives through gate `i` and says where it leads. */
function drive(i: number, s: number) {
  const d = DOORS[i], n = { x: Math.sin(d.yaw) * s, z: -Math.cos(d.yaw) * s }, a = { x: d.x - n.x, y: d.y, z: d.z - n.z }, b = { x: d.x + n.x, y: d.y, z: d.z + n.z };
  const out = throughDoor(a, b, d.yaw + (s < 0 ? Math.PI : 0))!; return { ...out, done: pass(out.gate, out.way) };
}
describe('gates', () => {
  it('show everything and end where the drive began, whichever way you choose', () => {
    for (let seed = 0; seed < 60; seed++) {
      tieKnot(seed); const r = rng(seed + 500), been = new Set<number>(), parts = new Set<string>();
      for (let n = 1; ; n++) {
        const i = Math.floor(r() * DOORS.length), before = been.size, out = drive(i, r() < 0.5 ? 1 : -1);
        if (out.done) { been.add(i); expect(out.door).toBe(HOME); expect(out.pos).toEqual(START); expect(universe()).toBe(0); break; }
        been.add(i).add(out.door); for (const d of [i, out.door]) parts.add(regionAt(DOORS[d].x, DOORS[d].z));
        // Turning straight round is the only way to see nothing new
        if (gatesSeen().length > before) expect(been.size).toBe(gatesSeen().length);
        expect(n).toBeLessThan(60);
      }
      expect(been.size).toBe(DOORS.length); expect([...parts].sort()).toEqual(['city', 'desert', 'shore']); expect(gatesSeen()).toEqual([]);
    }
  });
  it('lead back when you turn round, and on again when you turn once more', () => {
    for (let seed = 0; seed < 5; seed++) DOORS.forEach((_, i) => { for (const s of [1, -1]) {
      tieKnot(seed); const there = drive(i, s).door; expect(universe()).toBe(1); expect(beyond(there, -s)).toBe(0);
      expect(drive(there, -s).door).toBe(i); expect(universe()).toBe(0); expect(drive(i, s).door).toBe(there); expect(universe()).toBe(1);
    } });
  });
  it('close the way back once you have driven off', () => {
    tieKnot(3); const there = drive(0, 1).door; driveOff(DOORS[there]); expect(leads(there, -1)).toBe(0); driveOff({ x: DOORS[there].x + 120, y: 6, z: DOORS[there].z }); expect(leads(there, -1)).not.toBe(0);
  });
  it('still owe you the way home after a reload', () => { tieKnot(1, DOORS.map((_, i) => i)); const out = drive(4, 1); expect(out.door).toBe(HOME); expect(out.done).toBe(true); });
  it('bring you home onto an open road, however you entered', () => {
    for (let a = -1.4; a <= 1.4; a += 0.1) for (let s = 0; s <= 20; s++) { const p = { x: START.x + Math.sin(a) * s, y: START.y, z: START.z - Math.cos(a) * s }; expect(collide(city, { ...p }, RADIUS)).toBeNull(); }
  });
  it('put the car in open air with a clear way on, and not straight back through', () => {
    for (let to = 0; to < DOORS.length; to++) for (const s of [1, -1]) {
      const from = to ? 0 : 1; tieKnot(3, DOORS.map((_, i) => i).filter((i) => i !== to)); const out = drive(from, s); expect(out.door).toBe(to);
      const fx = Math.sin(out.yaw), fz = -Math.cos(out.yaw);
      for (let t = 0; t <= 24; t += 2) { const p = { x: out.pos.x + fx * t, y: out.pos.y, z: out.pos.z + fz * t }; expect(collide(city, { ...p }, RADIUS)).toBeNull(); if (!t || regionAt(p.x, p.z) === 'city') expect(p.y).toBeGreaterThan(landAt(p.x, p.z) + 1); expect(keepIn({ ...p })).toBe(false); }
      expect(throughDoor(out.pos, { x: out.pos.x + fx * 2, y: out.pos.y, z: out.pos.z + fz * 2 }, out.yaw)).toBeNull();
    }
  });
  it('never lead to themselves', () => { tieKnot(9); DOORS.forEach((_, i) => { expect(leads(i, 1)).not.toBe(i); expect(leads(i, -1)).not.toBe(i); }); });
  it('start where the car starts', () => { const c = newCar().pos; expect([START.x, START.z]).toEqual([c.x, c.z]); expect(START.y).toBeCloseTo(c.y, 1); });
  it('come in another order on another visit', () => { const way = (n: number) => { tieKnot(n); return DOORS.map((_, i) => leads(i, 1)).join(); }; expect(way(1)).toBe(way(1)); expect(way(1)).not.toBe(way(2)); });
  it('do nothing when passed beside', () => { const d = DOORS[0]; expect(throughDoor({ x: d.x - 1, y: d.y, z: d.z + 20 }, { x: d.x + 1, y: d.y, z: d.z + 20 }, d.yaw)).toBeNull(); });
});
describe('a world without an edge', () => {
  it('always comes in somewhere free, inside, and heading in', () => {
    const E = Math.PI / 2, tries: [number, number, number][] = [];
    for (let k = -720; k <= 720; k += 24) { tries.push([-LIMIT, k, -E], [k, -LIMIT, 0], [k, LIMIT, Math.PI], [LIMIT, k, E]); }
    for (let z = DESERT.z0 + 5; z < DESERT.z1; z += 30) tries.push([DESERT.x1, z, E]);
    for (let x = LIMIT + 5; x < DESERT.x1; x += 40) tries.push([x, DESERT.z0, 0], [x, DESERT.z1, Math.PI]);
    for (let x = SHORE.x0 + 5; x < SHORE.x1; x += 20) tries.push([x, SHORE.z1, Math.PI]);
    for (let z = LIMIT + 5; z < SHORE.z1; z += 60) tries.push([SHORE.x0, z, -E], [SHORE.x1, z, E]);
    let used = 0;
    for (const [x, z, yaw] of tries) for (const y of [3, 40, 150]) {
      const out = around({ x, y: Math.max(y, landAt(x, z) + 2), z }, yaw); if (!out) continue; used++;
      expect(collide(city, { ...out }, RADIUS)).toBeNull(); expect(keepIn({ ...out })).toBe(false); expect(around(out, yaw)).toBeNull(); expect(around(out, yaw + Math.PI)).toBeNull();
    }
    expect(used).toBeGreaterThan(600);
  });
  it('leaves you alone in the middle, or when you turn back', () => { expect(around({ x: 0, y: 20, z: 0 }, 0)).toBeNull(); expect(around({ x: -LIMIT, y: 20, z: 0 }, Math.PI / 2)).toBeNull(); });
});
describe('the air between districts', () => {
  it('always adds up, and never jumps from one block to the next', () => {
    let last: number[] | null = null;
    for (let z = -900; z <= 900; z += 60) { last = null; for (let x = -900; x <= 900; x += 4) { const a = Object.values(airAt(x, z)); expect(a.reduce((p, q) => p + q, 0)).toBeCloseTo(1, 6); if (last) a.forEach((v, i) => expect(Math.abs(v - last![i])).toBeLessThan(0.05)); last = a; } }
  });
});
