import { describe, expect, it } from 'vitest';
import { Composer, MOODS, hz, lead, type Bar } from '../src/core/composer';
import { Ear, SCENES, sceneAt, SETTLE } from '../src/core/score';

const write = (scene: (typeof SCENES)[number], bars: number, seed = 4) => { const c = new Composer(seed), out: Bar[] = []; for (let i = 0; i < bars; i++) out.push(c.next(scene)); return out; };
const pc = (n: number) => ((n % 12) + 12) % 12;

describe('where the music is', () => {
  it('knows where the car is', () => {
    expect(sceneAt(9, 640)).toBe('boulevard'); expect(sceneAt(1200, 0)).toBe('desert'); expect(sceneAt(0, 1500)).toBe('shore'); expect(sceneAt(9, 640, true)).toBe('trip');
  });
  it('does not change for a corner, but does for a trip', () => {
    const e = new Ear(); for (let t = 0; t < SETTLE - 0.5; t += 0.1) e.update('memory', 0.1);
    expect(e.update('boulevard', 0.1)).toBe('boulevard');
    for (let t = 0; t < SETTLE + 0.5; t += 0.1) e.update('memory', 0.1); expect(e.scene).toBe('memory');
    expect(e.update('trip', 0.01)).toBe('trip');
  });
});

describe('the composer', () => {
  it('writes the same music from the same seed, and other music from another', () => {
    expect(write('boulevard', 40)).toEqual(write('boulevard', 40)); expect(write('boulevard', 40, 5)).not.toEqual(write('boulevard', 40, 6));
  });
  it('plays every tuned note inside its chord or scale, in a comfortable range', () => {
    for (const s of SCENES) for (const b of write(s, 200)) for (const n of b.notes) {
      expect(n.at, s).toBeGreaterThanOrEqual(0); expect(n.at, s).toBeLessThan(4.2); expect(n.vel).toBeGreaterThan(0); expect(n.vel).toBeLessThanOrEqual(1.05); expect(Math.abs(n.pan)).toBeLessThanOrEqual(1);
      if (['kick', 'brush', 'hat', 'iron'].includes(n.part)) continue;
      expect([...b.chord.tones, ...b.chord.scale, pc(b.chord.root + 7)], `${s} ${n.part} ${n.midi}`).toContain(pc(n.midi));
      expect(n.midi).toBeGreaterThanOrEqual(31); expect(n.midi).toBeLessThanOrEqual(103);
    }
  });
  it('leaves no beat behind when the car stands still', () => {
    for (const s of SCENES) for (const b of write(s, 60)) for (const n of b.notes) if (['kick', 'brush', 'hat', 'iron', 'throb', 'arp'].includes(n.part)) expect(n.need).toBeGreaterThan(0.12);
  });
  it('moves from chord to chord in small steps', () => {
    for (const s of SCENES) { let old: number[] | null = null; for (const b of write(s, 160)) { const now = b.notes.filter((n) => n.part === 'pad').map((n) => n.midi); if (!now.length) continue; expect(now.length, s).toBeGreaterThanOrEqual(4); expect(new Set(now).size).toBe(now.length); if (old && old.length === now.length) expect(now.reduce((a, m, i) => a + Math.abs(m - old![i]), 0) / now.length, s).toBeLessThan(5); old = now; } }
  });
  it('never repeats eight bars in an hour', () => {
    const seen = new Set<string>(), all = write('boulevard', 1000);
    for (let i = 0; i + 8 <= all.length; i += 8) { const k = JSON.stringify(all.slice(i, i + 8).map((b) => b.notes.map((n) => [n.part, n.at, n.midi]))); expect(seen.has(k)).toBe(false); seen.add(k); }
  });
  it('leaves room: melody in some bars, silence in others, everywhere', () => {
    for (const s of SCENES) { const b = write(s, 300), sung = b.filter((x) => x.notes.some((n) => n.part === 'piano' || n.part === 'lead')).length / b.length; expect(sung, s).toBeGreaterThan(0.12); expect(sung, s).toBeLessThan(0.85); }
  });
  it('leads only to chords that exist, and changes tempo gently between places', () => {
    for (const s of SCENES) for (const [, , next] of MOODS[s].chords) for (const i of next) expect(MOODS[s].chords[i]).toBeTruthy();
    const c = new Composer(2); let was = c.next('machine').bpm; for (const s of SCENES) for (let i = 0; i < 12; i++) { const b = c.next(s).bpm; expect(Math.abs(b - was)).toBeLessThanOrEqual(2); was = b; }
  });
  it('knows its pitches', () => { expect(hz(69)).toBe(440); expect(lead([50, 55, 60, 64, 69], Composer.chordOf('boulevard', 0)).every((m) => m >= 50 && m <= 74)).toBe(true); });
});
