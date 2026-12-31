import { describe, expect, it } from 'vitest';
import { festive } from '../src/core/newyear';

describe('New Year', () => {
  it('is quiet on every other day', () => { for (let d = 2; d < 365; d++) expect(festive(new Date(2026, 0, d, 23, 59))).toBe(0); });
  it('grows through the last evening and is fullest at midnight', () => {
    const at = (...a: [number, number, number, number, number]) => festive(new Date(...a)), line = [at(2026, 11, 31, 12, 0), at(2026, 11, 31, 21, 0), at(2026, 11, 31, 23, 59), at(2027, 0, 1, 0, 0)];
    expect(line[0]).toBeGreaterThan(0); for (let i = 1; i < line.length; i++) expect(line[i]).toBeGreaterThan(line[i - 1]);
    expect(line[3]).toBe(1); expect(at(2027, 0, 1, 15, 0)).toBeCloseTo(0.3); expect(at(2027, 0, 2, 0, 0)).toBe(0);
  });
});
