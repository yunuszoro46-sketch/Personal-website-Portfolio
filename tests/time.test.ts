import { describe, expect, it } from 'vitest';
import { seasonAt } from '../src/core/weather';
import { FALL, NUCLEUS, PERIOD, orbit } from '../src/core/mandel';
import { HOLD, MIRRORS, faceAt, label, mirrored } from '../src/core/synchro';

describe('the clock', () => {
  it('only ever shows times made of one digit', () => {
    for (let t = 0; t < HOLD * MIRRORS.length * 2; t += 1.7) { const f = faceAt(t); expect(new Set(label(f.h, f.m).replace(':', '')).size).toBe(1); expect(f.k).toBeGreaterThanOrEqual(0); expect(f.k).toBeLessThan(1); }
  });
  it('notices the real ones, morning and night', () => {
    expect(mirrored(3, 33)).toBe('3:33'); expect(mirrored(15, 33)).toBe('3:33'); expect(mirrored(23, 11)).toBe('11:11'); expect(mirrored(22, 22)).toBe('22:22'); expect(mirrored(3, 34)).toBeNull(); expect(mirrored(0, 0)).toBeNull();
    let n = 0; for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) if (mirrored(h, m)) n++; expect(n).toBe(27); expect(mirrored(15, 15)).toBe('15:15'); expect(mirrored(22, 10)).toBe('10:10'); expect(mirrored(8, 8)).toBeNull();
  });
});
describe('the endless zoom', () => {
  it('has a centre whose path comes back to zero', () => {
    const o = orbit(), [x, y] = o[PERIOD - 1]; expect(Math.hypot(x * x - y * y + NUCLEUS.x, 2 * x * y + NUCLEUS.y)).toBeLessThan(1e-9); expect(FALL).toBeGreaterThan(10);
  });
});
describe('seasons', () => {
  it('give every part of the world its own', () => {
    expect(seasonAt(415, 96)).toMatchObject({ leaf: expect.closeTo(1, 1), bloom: 0, sand: 0 }); expect(seasonAt(0, 1500)).toEqual({ leaf: 0, bloom: 1, fly: 0, sand: 0 }); expect(seasonAt(1400, 0)).toEqual({ leaf: 0, bloom: 0, fly: 0, sand: 1 });
    expect(seasonAt(60, -480).fly).toBe(1); expect(seasonAt(0, 200)).toEqual({ leaf: expect.closeTo(0, 1), bloom: 0, fly: expect.closeTo(0, 1), sand: 0 }); expect(seasonAt(-480, -480).fly).toBe(0);
  });
});
