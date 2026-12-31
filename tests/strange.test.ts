import { describe, expect, it } from 'vitest';
import { buildCity, LIMIT } from '../src/core/city';
import { DOORS } from '../src/core/doors';
import { SOLIDS } from '../src/core/forms';
import { newCar } from '../src/core/flight';
import type { V3 } from '../src/core/math';
import { CRANE, CREASES, miura, miuraAt, storey, TWIST, twistTower } from '../src/core/origami';
import { inLibrary, keepIn, LIBRARY, pageBack, SPONGE, spongeAt, stones, wayHome } from '../src/core/outland';
import { carry, curl, isPrime, nearestWay, PHI, planWay } from '../src/core/spiral';
import { apart } from '../src/world/ruin';

const city = buildCity(), way = planWay(city), far = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('the golden spiral', () => {
  it('grows by phi with every quarter turn', () => {
    const eye = curl(-60); for (const q of [-3, -2, -1, 0]) expect(Math.hypot(curl(q).x - eye.x, curl(q).z - eye.z) / Math.hypot(curl(q - 1).x - eye.x, curl(q - 1).z - eye.z)).toBeCloseTo(PHI, 6);
    expect([1, 2, 3, 4, 5, 9, 11, 49, 61].filter(isPrime)).toEqual([2, 3, 5, 11, 61]);
  });
  it('is clear of every roof and every gate, without a jump', () => {
    for (const p of way) for (const b of city.boxes) if (b.solid && Math.abs(b.x - p.x) < b.w / 2 && Math.abs(b.z - p.z) < b.d / 2) expect(p.y).toBeGreaterThan(b.y1 + 4);
    for (const { x, z, s: [w, y0, y1] } of SOLIDS) for (const p of way) if (Math.abs(x - p.x) < w / 2 + 3.4 && Math.abs(z - p.z) < w / 2 + 3.4) expect(p.y < y0 - 4 || p.y > y1 + 4).toBe(true);
    for (const d of DOORS) expect(nearestWay(way, d as unknown as V3).d).toBeGreaterThan(20);
    for (let i = 1; i < way.length; i++) expect(far(way[i], way[i - 1])).toBeLessThan(12);
  });
  const riding = (back: boolean) => { const i = 80, c = newCar(), a = way[i], b = way[i + 1]; Object.assign(c.pos, a); c.yaw = Math.atan2(b.x - a.x, -(b.z - a.z)) + (back ? Math.PI : 0); c.speed = 40; return { c, i }; };
  it('carries a car along, whichever way it faces', () => {
    for (const back of [false, true]) { const { c, i } = riding(back); let hold = 0; for (let t = 0; t < 180; t++) hold = carry(c, way, hold, true, 1 / 60); const n = nearestWay(way, c.pos); expect(hold).toBeGreaterThan(0.8); expect(n.d).toBeLessThan(6); expect((n.i - i) * (back ? -1 : 1)).toBeGreaterThan(8); }
  });
  it('lets go when the driver steers, and leaves cars elsewhere alone', () => {
    const { c } = riding(false); let hold = 1; for (let t = 0; t < 60; t++) hold = carry(c, way, hold, false, 1 / 60); expect(hold).toBeLessThan(0.02);
    const d = newCar(), was = { ...d.pos }; d.speed = 40; expect(carry(d, way, 0, true, 1 / 60)).toBe(0); expect(d.pos).toEqual(was);
  });
});

describe('the endless library', () => {
  it('has no end, and the door is never far', () => {
    const p = { x: -LIMIT - 1, y: LIBRARY.y, z: LIBRARY.z }; for (let i = 0; i < 2000; i++) { p.x -= 1; keepIn(p); p.x += pageBack(p); expect(inLibrary(p)).toBe(true); expect(p.x).toBeGreaterThan(-LIMIT - LIBRARY.deep - 2); }
  });
  it('keeps the car between the shelves', () => {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, p = { x: -LIMIT - 40, y: LIBRARY.y, z: LIBRARY.z }; for (let k = 0; k < 60; k++) { p.y += Math.sin(a) * 1.6; p.z += Math.cos(a) * 1.6; keepIn(p); expect(inLibrary(p)).toBe(true); } expect(Math.hypot(p.y - LIBRARY.y, p.z - LIBRARY.z)).toBeLessThan(LIBRARY.r); }
  });
  it('leaves the air beside its door open, and the autopilot finds the way out', () => {
    const door = { x: -LIMIT, y: LIBRARY.y, z: LIBRARY.z }; expect(inLibrary({ ...door, x: -LIMIT - 20, z: LIBRARY.z + 200 })).toBe(false); expect(pageBack({ x: -1500, y: 20, z: 0 })).toBe(0);
    const out = wayHome({ ...door, x: -LIMIT - 50 })!; expect(out.x).toBeGreaterThan(-LIMIT); expect(wayHome(out)).toBeNull();
  });
});

describe('the sponge', () => {
  const at = (u: number, side = 0): V3 => ({ x: SPONGE.x + Math.cos(SPONGE.yaw) * u + Math.sin(SPONGE.yaw) * side, y: SPONGE.y, z: SPONGE.z - Math.sin(SPONGE.yaw) * u + Math.cos(SPONGE.yaw) * side });
  it('can be flown straight through', () => { for (let u = -90; u <= 90; u += 2) { expect(spongeAt(at(u))).toBeGreaterThan(5); expect(stones(at(u), 3.4)).toBeNull(); } });
  it('is solid beside the hole', () => { const p = at(50, 27); expect(spongeAt({ ...p, y: p.y + 27 })).toBeLessThan(0); });
});

describe('paper', () => {
  it('never stretches: a folded sheet keeps every edge and corner', () => {
    const size = (t: number) => { const m = miura(5, 4, 1.1, t), o = miuraAt(0, 0, m), a = miuraAt(1, 0, m), b = miuraAt(0, 1, m); return [far(o, a), far(o, b), ((a.x - o.x) * (b.x - o.x) + (a.y - o.y) * (b.y - o.y) + (a.z - o.z) * (b.z - o.z)) / (far(o, a) * far(o, b))]; };
    const flat = size(0); for (let t = 0.1; t < 1.5; t += 0.1) size(t).forEach((v, i) => expect(v).toBeCloseTo(flat[i], 6));
  });
  it('the twisting tower keeps its sides and always stands', () => {
    for (let a = TWIST.least; a <= TWIST.most; a += 0.05) expect(Math.hypot(storey(TWIST.r, TWIST.side, a), 2 * TWIST.r * Math.sin(a / 2))).toBeCloseTo(TWIST.side, 6);
    for (let t = 0; t < 40; t += 0.5) { const f = twistTower(t); for (let i = 1; i < f.length; i++) expect(f[i].y - f[i - 1].y).toBeGreaterThan(4); }
  });
  it('the crane uses one whole square, once', () => { expect(CREASES.reduce((s, c) => { const [a, b, d] = c.map((i) => CRANE[i].flat); return s + Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) / 2; }, 0)).toBeCloseTo(2, 6); });
});

describe('the ruin', () => {
  it('stands, comes apart, and stands again, without a jump', () => { expect(apart(0)).toBe(0); expect(apart(28)).toBe(1); expect(apart(47)).toBe(0); expect(apart(48)).toBe(0); for (let t = 0; t < 96; t += 0.1) expect(Math.abs(apart(t + 0.1) - apart(t))).toBeLessThan(0.03); });
});
