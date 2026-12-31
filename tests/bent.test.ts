import { describe, expect, it } from 'vitest';
import { BENT, FOLD, ROLL, bentAt, houses, seeThrough, toPlan, toWorld, unbend } from '../src/core/bent';
import { buildCity } from '../src/core/city';
import { RADIUS, driveTo, newCar, stepCar } from '../src/core/flight';
import { rng } from '../src/core/math';
import { dune, wayHome } from '../src/core/outland';

const away = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const b0 = (p: { x: number }) => (p.x > 0 ? ROLL : FOLD);

describe('the bent city', () => {
  it('has one map there and back', () => {
    for (const b of BENT) for (let s = -0.95; s <= 0.95; s += 0.19) for (let t = 0.02; t < 1; t += 0.07) for (const h of [0, 4, 30]) {
      const p = toWorld(b, s * b.half, t * b.long, h), q = toPlan(b, p, 1); expect(q, `${b.id} ${s} ${t} ${h}`).not.toBeNull(); const r = toWorld(b, q!.s, q!.t, q!.h); expect(away(p, r)).toBeLessThan(0.01); expect(q!.h).toBeCloseTo(h, 1);
    }
  });
  it('closes overhead, and comes back overhead', () => {
    const top = toWorld(ROLL, ROLL.half, ROLL.long * 0.8, 0); expect(top.x).toBeCloseTo(ROLL.x, 0); expect(top.y).toBeCloseTo(2 * ROLL.r, 0);
    const back = toWorld(FOLD, 0, FOLD.long, 0); expect(back.y).toBeGreaterThan(300); expect(Math.abs(back.x - FOLD.x)).toBeLessThan(500);
  });
  it('keeps the avenue free from end to end', () => {
    for (const b of BENT) for (const h of houses(b)) if (h.kind < 3) expect(Math.abs(h.s) - h.w / 2).toBeGreaterThan(RADIUS + 5);
    const e = ROLL, c = Object.assign(newCar(), { yaw: 0, speed: 40 }); Object.assign(c.pos, { x: e.x, y: 6, z: e.z + 40 }); const city = buildCity(); let hits = 0;
    for (let i = 0; i < 60 * 45; i++) if (stepCar(c, { throttle: 1, steer: 0, lift: 0, boost: false }, city, 1 / 60).hit) hits++;
    expect(hits).toBe(0); expect(c.pos.z).toBeLessThan(e.z - e.long);
  });
  it('lets nothing through a house or the ground', () => {
    for (const b of BENT) for (const h of houses(b).filter((q) => q.kind < 2 && q.h1 > 12).slice(0, 400)) {
      const p = toWorld(b, h.s, h.t, h.h1 / 2); for (let n = 0; n < 8; n++) unbend(p, RADIUS); const q = toPlan(b, p, 5); if (q) expect(Math.abs(q.s - h.s) > h.w / 2 || Math.abs(q.t - h.t) > h.d / 2 || q.h > h.h1, JSON.stringify([b.id, h, q])).toBe(true);
    }
    expect(seeThrough({ x: ROLL.x, y: 20, z: ROLL.z - 900 }, { x: ROLL.x + 300, y: 20, z: ROLL.z - 900 }, 1)).toBe(false);
    expect(seeThrough({ x: ROLL.x, y: 20, z: ROLL.z - 700 }, { x: ROLL.x, y: 20, z: ROLL.z - 1200 }, 2)).toBe(true);
  });
  it('stands on flat sand, and the autopilot finds its way out', () => {
    for (let t = 0; t < ROLL.long; t += 40) expect(Math.abs(dune(ROLL.x, ROLL.z - t))).toBeLessThan(0.1);
    for (const p of [{ x: ROLL.x + 20, y: 20, z: ROLL.z - 1000 }, { x: FOLD.x - 400, y: 40, z: FOLD.z }]) { const out = wayHome(p)!; expect(out).not.toBeNull(); expect(bentAt(p)).not.toBeNull(); }
  });
  it('lets the autopilot out from any street, wall or ceiling', () => {
    const city = buildCity(), r = rng(5), stuck: string[] = [], from = [{ x: -889, y: 478, z: -1058 }, { x: -794, y: 504, z: -1247 }, { x: 1085, y: 197, z: -827 }];
    for (const b of BENT) for (let n = 0; n < 70; n++) from.push(toWorld(b, (r() * 1.8 - 0.9) * b.half, r() * b.long, 4 + r() * 70));
    for (const p of from) {
      const c = newCar(); c.pos = { ...p }; c.yaw = r() * 6; let k = 0; for (; k < 60 * 120; k++) { const to = wayHome(c.pos); if (!to) break; stepCar(c, driveTo(c, to, 400), city, 1 / 60); }
      if (k === 60 * 120) stuck.push(`${[p.x, p.y, p.z].map(Math.round)} -> ${[c.pos.x, c.pos.y, c.pos.z].map(Math.round)} ${JSON.stringify(toPlan(b0(c.pos), c.pos, 9))} aim ${JSON.stringify(wayHome(c.pos))}`);
    }
    expect(stuck).toEqual([]);
  });
});
