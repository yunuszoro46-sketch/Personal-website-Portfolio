import { describe, expect, it } from 'vitest';
import { buildCity, collide, LIMIT } from '../src/core/city';
import { around, beyond, DOORS, gatesSeen, HOME, leads, pass, doorNear, driveOff, edgeNear, origin, outlet, stray, tieKnot, universe, wayIn } from '../src/core/doors';
import { airAt } from '../src/core/districts';
import { RADIUS } from '../src/core/flight';
import { rng } from '../src/core/math';
import { DESERT, keepIn, landAt, regionAt, SHORE } from '../src/core/outland';

const city = buildCity();
/** Goes through portal `i` and says where it leads. */
function drive(i: number, s: number) {
  const door = leads(i, s), out = outlet(door, s), done = pass(i, s); return { door, done, ...out };
}
describe('gates', () => {
  it('show everything and end where you were, whichever way you choose', () => {
    for (let seed = 0; seed < 60; seed++) {
      tieKnot(seed); const r = rng(seed + 500), been = new Set<number>(), parts = new Set<string>(); let was: ReturnType<typeof outlet> | null = null;
      for (let n = 1; ; n++) {
        const i = Math.floor(r() * DOORS.length), before = been.size, s = r() < 0.5 ? 1 : -1, out = drive(i, s); was ??= outlet(i, -s);
        if (out.done) { been.add(i); expect(out.door).toBe(HOME); expect({ pos: out.pos, yaw: out.yaw }).toEqual(was); expect(universe()).toBe(0); break; }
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
  it('let the black hole drop you somewhere new each time, and at last where you were', () => {
    tieKnot(5); const first = drive(3, 1), spots = new Set<string>(); expect(first.done).toBe(false); const back = outlet(3, -1);
    for (let n = 1; ; n++) { const o = stray(); if (o.done) { expect({ pos: o.pos, yaw: o.yaw }).toEqual(back); expect(n).toBe(DOORS.length - 1); break; } expect(spots.has(JSON.stringify(o.pos))).toBe(false); spots.add(JSON.stringify(o.pos)); expect(collide(city, { ...o.pos }, RADIUS)).toBeNull(); }
    expect(gatesSeen()).toEqual([]); expect(universe()).toBe(0);
  });
  it('remember which one you took first, through black holes and a reload', () => {
    tieKnot(6); stray(); drive(4, 1); drive(8, -1); expect(origin()).toBe('4,-1');
    tieKnot(7, DOORS.map((_, i) => i), origin()); const out = drive(9, 1); expect(out.done).toBe(true); expect({ pos: out.pos, yaw: out.yaw }).toEqual(outlet(4, -1)); expect(origin()).toBe('');
    tieKnot(7, [], 'x,9'); expect(origin()).toBe('');
  });
  it('are never offered through a building', () => {
    // Free places from which the ring itself would be offered, but with a wall in between
    let walls = 0; DOORS.forEach((d, i) => { for (let x = -80; x <= 80; x += 8) for (let z = -80; z <= 80; z += 8) for (let yaw = 0; yaw < 6.2; yaw += 0.4) { const p = { x: d.x + x, y: d.y - 6, z: d.z + z }; if (doorNear(p, yaw, 40)?.gate === i && !collide(city, { ...p }, RADIUS) && !wayIn(city, p, i)) walls++; } });
    expect(walls).toBeGreaterThan(50);
    DOORS.forEach((d, i) => { for (const s of [1, -1]) expect(wayIn(city, { x: d.x - Math.sin(d.yaw) * s * 34, y: d.y, z: d.z + Math.cos(d.yaw) * s * 34 }, i)).toBe(true); });
  });
  it('put the car in open air with a clear way on, and not straight back through', () => {
    for (let to = 0; to < DOORS.length; to++) for (const s of [1, -1]) {
      const from = to ? 0 : 1; tieKnot(3, DOORS.map((_, i) => i).filter((i) => i !== to)); const out = drive(from, s); expect(out.door).toBe(to);
      const fx = Math.sin(out.yaw), fz = -Math.cos(out.yaw);
      for (let t = 0; t <= 24; t += 2) { const p = { x: out.pos.x + fx * t, y: out.pos.y, z: out.pos.z + fz * t }; expect(collide(city, { ...p }, RADIUS)).toBeNull(); if (!t || regionAt(p.x, p.z) === 'city') expect(p.y).toBeGreaterThan(landAt(p.x, p.z) + 1); expect(keepIn({ ...p })).toBe(false); }
      expect(doorNear(out.pos, out.yaw)?.gate).not.toBe(to);
    }
  });
  it('never lead to themselves', () => { tieKnot(9); DOORS.forEach((_, i) => { expect(leads(i, 1)).not.toBe(i); expect(leads(i, -1)).not.toBe(i); }); });
  it('come in another order on another visit', () => { const way = (n: number) => { tieKnot(n); return DOORS.map((_, i) => leads(i, 1)).join(); }; expect(way(1)).toBe(way(1)); expect(way(1)).not.toBe(way(2)); });
  it('offer themselves in time, from both sides, and to nobody driving past', () => {
    DOORS.forEach((d, gate) => { for (const way of [1, -1]) {
      const f = { x: Math.sin(d.yaw) * way, z: -Math.cos(d.yaw) * way }, yaw = d.yaw + (way < 0 ? Math.PI : 0), at = (s: number, side = 0) => ({ x: d.x - f.x * s - f.z * side, y: d.y, z: d.z - f.z * s + f.x * side });
      expect(doorNear(at(30), yaw)).toEqual({ gate, way }); expect(doorNear(at(0), yaw)).toEqual({ gate, way }); expect(doorNear(at(75), yaw, 40)).toEqual({ gate, way });
      expect(doorNear(at(60), yaw)?.gate).not.toBe(gate); expect(doorNear(at(-12), yaw)?.gate).not.toBe(gate); expect(doorNear(at(20, 24), yaw)?.gate).not.toBe(gate); expect(doorNear(at(20), yaw + Math.PI / 2)?.gate).not.toBe(gate); expect(doorNear({ ...at(20), y: d.y + 40 }, yaw)?.gate).not.toBe(gate);
    } });
  });
  it('stand free, with nothing built through the ring', () => {
    for (const d of DOORS) for (let a = 0; a < Math.PI * 2; a += 0.2) { const p = { x: d.x + Math.cos(a) * Math.cos(d.yaw) * d.w / 2, y: d.y + Math.sin(a) * d.h / 2, z: d.z + Math.cos(a) * Math.sin(d.yaw) * d.w / 2 }; expect(collide(city, { ...p }, 0.5), `${d.x},${d.z}`).toBeNull(); }
  });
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
  it('says so a little before the edge, and only when you head for it', () => {
    const over = edgeNear({ x: -LIMIT + 30, y: 20, z: 200 }, -Math.PI / 2)!; expect(over.x).toBeGreaterThan(LIMIT); expect(edgeNear({ x: -LIMIT + 30, y: 20, z: 200 }, Math.PI / 2)).toBeNull(); expect(edgeNear({ x: -LIMIT + 90, y: 20, z: 200 }, -Math.PI / 2)).toBeNull();
  });
  it('leaves you alone in the middle, or when you turn back', () => { expect(around({ x: 0, y: 20, z: 0 }, 0)).toBeNull(); expect(around({ x: -LIMIT, y: 20, z: 0 }, Math.PI / 2)).toBeNull(); });
});
describe('the air between districts', () => {
  it('always adds up, and never jumps from one block to the next', () => {
    let last: number[] | null = null;
    for (let z = -900; z <= 900; z += 60) { last = null; for (let x = -900; x <= 900; x += 4) { const a = Object.values(airAt(x, z)); expect(a.reduce((p, q) => p + q, 0)).toBeCloseTo(1, 6); if (last) a.forEach((v, i) => expect(Math.abs(v - last![i])).toBeLessThan(0.05)); last = a; } }
  });
});
