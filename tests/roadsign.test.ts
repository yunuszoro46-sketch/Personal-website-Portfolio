import { describe, expect, it } from 'vitest';
import { hang, nearer, wrap, WIDE } from '../src/core/roadsign';

const width = (s: string) => s.length;

describe('the road signs', () => {
  it('breaks a line between words and loses none', () => {
    const t = 'Every portal leads somewhere different, and a wordthatisfartoolong stays whole.';
    const rows = wrap(t, 16, width);
    expect(rows.join(' ')).toBe(t);
    for (const r of rows) expect(r.length <= 16 || !r.includes(' ')).toBe(true);
    expect(wrap('  ', 10, width)).toEqual([]);
  });
  it('stays inside the picture on every screen', () => {
    for (const kind of ['say', 'ask'] as const) for (const aspect of [0.45, 0.56, 0.75, 1, 1.33, 1.78, 2.4]) for (const fov of [30, 60, 90]) for (const tall of [0.15, 0.4, 0.6]) {
      const p = hang(kind, aspect, fov, tall), half = WIDE[kind] / (2 * Math.tan((fov * Math.PI) / 360) * aspect * p.d);
      expect(Math.abs(p.x) + half).toBeLessThan(0.99);
      expect(p.y + half * aspect * tall).toBeLessThan(0.99);
    }
  });
  it('comes closer, never backs away', () => {
    let last = 9; for (let t = 0; t < 8; t += 0.1) { const n = nearer(t, 7); expect(n).toBeLessThanOrEqual(last); last = n; }
    expect(last).toBeGreaterThan(0.9);
  });
});
