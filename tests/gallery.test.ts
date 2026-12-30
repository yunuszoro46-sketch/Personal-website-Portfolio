import { describe, expect, it } from 'vitest';
import { buildCity, clearPath } from '../src/core/city';
import { ARTS, artNear, normalOf, onArt } from '../src/core/gallery';
import { CYCLE, KEYS, SKY, showerAt, skyOf } from '../src/core/weather';

const city = buildCity();
describe('gallery', () => {
  it.each(ARTS.filter((a) => a.wall))('$id has a wall behind it and open air before it', (a) => {
    const n = normalOf(a), at = (u: number, v: number, out: number) => ({ x: a.x + n.z * u * a.w / 2 + n.x * out, y: a.y + v * a.h / 2, z: a.z - n.x * u * a.w / 2 + n.z * out });
    const behind = [-0.7, 0, 0.7].filter((u) => { const p = at(u, -0.3, -7); return city.boxes.some((b) => b.solid && Math.abs(p.x - b.x) < b.w / 2 + 1 && Math.abs(p.z - b.z) < b.d / 2 + 1 && p.y > b.y0 && p.y < b.y1); });
    expect(behind.length).toBeGreaterThanOrEqual(2);
    for (const u of [-0.9, -0.45, 0, 0.45, 0.9]) for (const v of [-0.9, -0.45, 0, 0.45, 0.9]) expect(clearPath(city, at(u, v, 0.3), at(u, v, 14), 0.05), `${u},${v}`).toBe(true);
    expect(artNear(at(0, 0, 20))?.id).toBe(a.id);
    expect(onArt(a.x, a.y, a.z)).toBe(true);
  });
});
describe('weather', () => {
  it('is dry on the boulevard most of the time, with one gentle shower', () => {
    let wet = 0; for (let t = 0; t < CYCLE; t++) if (showerAt(t) > 0.01) wet++;
    expect(wet).toBeGreaterThan(30); expect(wet / CYCLE).toBeLessThan(0.25);
    expect(showerAt(5)).toBe(0); expect(showerAt(CYCLE + 150)).toBeCloseTo(showerAt(150));
  });
  it('gives every district its own sky', () => {
    expect(new Set(Object.values(SKY).map((s) => KEYS.map((k) => s[k]).join())).size).toBe(5);
    expect(skyOf('underground', 0).snow).toBe(1); expect(skyOf('machine', 0).storm).toBe(1); expect(skyOf('memory', 0).dusk).toBe(1);
  });
});
