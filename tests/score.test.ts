import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Ear, melt, edge, SCENES, sceneAt, SETTLE } from '../src/core/score';
import { profile } from '../src/data/profile';

describe('music', () => {
  it('gives every place exactly one song, with a file behind it', () => {
    for (const s of SCENES) expect(profile.music.filter((t) => t.scenes.includes(s)).length, s).toBe(1);
    for (const t of profile.music) expect(existsSync(`public/${t.file.slice(2)}`), t.file).toBe(true);
  });
  it('knows where the car is', () => {
    expect(sceneAt(9, 640)).toBe('boulevard'); expect(sceneAt(1200, 0)).toBe('desert'); expect(sceneAt(0, 1500)).toBe('shore'); expect(sceneAt(9, 640, true)).toBe('trip');
  });
  it('does not change song for a corner, but does for a trip', () => {
    const e = new Ear(); for (let t = 0; t < SETTLE - 0.5; t += 0.1) e.update('memory', 0.1);
    expect(e.update('boulevard', 0.1)).toBe('boulevard');
    for (let t = 0; t < SETTLE + 0.5; t += 0.1) e.update('memory', 0.1); expect(e.scene).toBe('memory');
    expect(e.update('trip', 0.01)).toBe('trip');
  });
  it('keeps the same power through a change', () => { for (let k = 0; k <= 1; k += 0.1) { const [a, b] = melt(k); expect(a * a + b * b).toBeCloseTo(1); } });
});

describe('a song that repeats', () => {
  it('fades out at its end and in at its start, and is full in between', () => {
    expect(edge(0, 200)).toBe(0); expect(edge(200, 200)).toBeCloseTo(0); expect(edge(100, 200)).toBe(1); expect(edge(2, 200)).toBeCloseTo(edge(198, 200));
    expect(edge(3, NaN)).toBe(1);
  });
});
