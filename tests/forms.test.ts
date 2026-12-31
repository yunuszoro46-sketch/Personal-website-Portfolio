import { describe, expect, it } from 'vitest';
import { buildCity, collide } from '../src/core/city';
import { DOORS } from '../src/core/doors';
import { RADIUS } from '../src/core/flight';
import { bodyOf, CHESS, FORMS, PLOTS } from '../src/core/forms';
import { SPOTS } from '../src/core/places';
import { cells120, edges120, points600, polytope } from '../src/core/shapes4';

const city = buildCity();
describe('buildings made of mathematics, and the chess pieces', () => {
  it('stand alone on their plots, one each', () => {
    expect(new Set(PLOTS.map((p) => `${p.x},${p.z}`)).size).toBe(PLOTS.length);
    for (const p of PLOTS) expect(city.boxes.filter((b) => b.y0 < 20 && b.w < 100 && b.d < 100 && Math.abs(b.x - p.x) < 25 && Math.abs(b.z - p.z) < 25)).toEqual([]);
  });
  it('are solid inside, clear in the street around, and keep off the gates', () => {
    for (const f of [...FORMS.map((f) => ({ ...f, w: f.solid[0][0] })), ...CHESS.map((c) => ({ ...c, w: bodyOf(c)[0][0] }))]) {
      expect(collide(city, { x: f.x, y: 4, z: f.z }, RADIUS)).not.toBeNull(); expect(f.w).toBeLessThanOrEqual(62);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(collide(city, { x: f.x + dx * 48, y: 30, z: f.z + dz * 48 }, RADIUS), `${f.x},${f.z}`).toBeNull();
      for (const d of DOORS) expect(Math.hypot(d.x - f.x, d.z - f.z)).toBeGreaterThan(40);
    }
  });
  it('can be heard about from the street', () => { for (const id of [...FORMS.map((f) => f.id), 'chess']) expect(collide(city, { ...SPOTS[id] }, RADIUS), id).toBeNull(); });
});
describe('shapes of four dimensions', () => {
  it('have the right number of corners and edges', () => {
    for (const [n, p, e] of [[5, 5, 10], [8, 16, 32], [16, 8, 24], [24, 24, 96]] as const) { const s = polytope(n); expect([s.p.length, s.e.length]).toEqual([p, e]); }
    expect([points600().p.length, points600().e.length]).toEqual([120, 720]); expect([cells120().length, edges120().length]).toEqual([600, 1200]);
  });
});
