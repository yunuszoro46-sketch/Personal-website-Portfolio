import { describe, expect, it } from 'vitest';
import { CLIMB, MERGE, TICKS, chirpAt, depth, soundsBetween, tickAt, whistleAt } from '../src/core/space';

describe('sounds of space', () => {
  it('ends each chirp at the moment the two black holes in the sky touch', () => {
    const starts: number[] = [];
    for (let i = 0; i < 60 * 200; i++) if (soundsBetween(i / 60, (i + 1) / 60).includes('chirp')) starts.push((i + 1) / 60);
    expect(starts.length).toBe(4);
    for (const s of starts) expect((((s + CLIMB) / MERGE.every + MERGE.phase) % 1)).toBeCloseTo(MERGE.at, 2);
  });
  it('plays the same sounds at any frame rate, each once', () => {
    const count = (fps: number) => { const n: Record<string, number> = {}; for (let i = 0; i < 300 * fps; i++) for (const s of soundsBetween(i / fps, (i + 1) / fps)) n[s] = (n[s] ?? 0) + 1; return n; };
    expect(count(20)).toEqual(count(60)); expect(count(60)).toEqual({ chirp: 7, pulsar: 4, whistler: 6 });
  });
  it('climbs, falls and swells the way the real ones do', () => {
    for (let i = 1; i < 40; i++) { expect(chirpAt(CLIMB * (1 - i / 40))).toBeGreaterThan(chirpAt(CLIMB * (1 - (i - 1) / 40))); expect(whistleAt(i / 20)).toBeLessThan(whistleAt((i - 1) / 20)); }
    expect(chirpAt(0)).toBe(520); expect(tickAt(0)).toBeLessThan(0.02); expect(tickAt(TICKS / 2)).toBeGreaterThan(0.95);
  });
  it('is faint in the street, clearer high up, and nearly gone under the slab', () => {
    expect(depth(5, 'boulevard')).toBeCloseTo(0.4); expect(depth(200, 'boulevard')).toBe(1); expect(depth(5, 'desert')).toBeGreaterThan(depth(5, 'memory'));
    expect(depth(5, 'underground', true)).toBeLessThan(0.2); expect(depth(0, 'trip')).toBe(1);
  });
});
