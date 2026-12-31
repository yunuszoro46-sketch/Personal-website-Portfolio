import { describe, expect, it } from 'vitest';
import { between, CLEAR_NORTH, drawing, known, readSky, skyOf } from '../src/core/constellation';
import { BEHIND, clarity, KEPT, Tape } from '../src/core/echo';
import { stops } from '../src/data/profile';

const from = (x: number, z = 0, yaw = 0) => ({ pos: { x, y: 2, z }, yaw, pitch: 0, roll: 0 });
const DT = 1 / 60;
function fly(t: Tape, seconds: number, at: (s: number) => ReturnType<typeof from>, dt = DT) { for (let i = 0; i * dt <= seconds; i++) t.record(at(i * dt), dt); }

describe('the echo', () => {
  it('is where the car was 71 seconds ago', () => {
    const t = new Tape(BEHIND + 5, true, true); fly(t, 200, (s) => from(s * 40, Math.sin(s) * 30));
    const p = t.at(200 - BEHIND)!; expect(p.x).toBeCloseTo(129 * 40, -1); expect(Math.abs(p.z - Math.sin(129) * 30)).toBeLessThan(3); expect(p.whole).toBe(1);
  });
  it('keeps true time at any frame rate', () => { for (const dt of [1 / 144, 1 / 60, 1 / 23, 0.05]) { const t = new Tape(300, true, true); fly(t, 100, (s) => from(s), dt); expect(Math.abs(t.length - 100)).toBeLessThan(0.4); } });
  it('is not there before the time has passed, and forgets what is too old', () => {
    const t = new Tape(20, true, true); expect(t.at(0)).toBeNull(); fly(t, 100, (s) => from(s)); expect(t.at(5)).toBeNull(); expect(t.at(85)!.x).toBeCloseTo(85, 0); expect(t.at(101)).toBeNull(); expect(t.at(NaN)).toBeNull();
  });
  it('moves without steps', () => {
    const t = new Tape(60, true, true); fly(t, 50, (s) => from(Math.sin(s * 0.7) * 90, Math.cos(s * 0.5) * 90)); let last = t.at(10)!;
    for (let s = 10; s < 40; s += DT) { const p = t.at(s)!; expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(2); last = p; }
  });
  it('fades out at a gate and is never seen between the two ends', () => {
    const t = new Tape(60, true, true); fly(t, 40, (s) => from(s < 20 ? s : 900 + s)); let hidden = 0;
    for (let s = 5; s < 35; s += 0.01) { const p = t.at(s)!; if (p.whole > 0) expect(p.x < 21 || p.x > 919).toBe(true); else hidden++; }
    expect(hidden).toBeGreaterThan(0); expect(t.at(10)!.whole).toBe(1);
  });
  it('does not spin when the car turns past south', () => { const t = new Tape(60, true, true); fly(t, 20, (s) => from(s, 0, ((s + Math.PI) % (2 * Math.PI)) - Math.PI)); for (let s = 1; s < 19; s += 0.05) expect(Math.abs(t.at(s + 0.05)!.yaw - t.at(s)!.yaw)).toBeLessThan(0.12); });
  it('keeps a visit for the next one, without the waiting', () => {
    const t = new Tape(KEPT, false, false); fly(t, 60, (s) => from(s < 20 ? s * 10 : s < 50 ? 200 : 200 + (s - 50) * 10)); expect(t.length).toBeLessThan(33);
    const u = Tape.load(t.save())!; expect(u.length).toBeCloseTo(t.length, 0); for (const s of [3, 9, 18, 25]) expect(u.at(s)!.x).toBeCloseTo(t.at(s)!.x, 0);
  });
  it('stays small, however long the visit', () => { const t = new Tape(KEPT, false, false); fly(t, 1200, (s) => from(s * 30 % 900, s)); expect(t.length).toBeLessThanOrEqual(KEPT); expect(t.save().length).toBeLessThan(40_000); });
  it('keeps a jump a jump when it is saved', () => { const t = new Tape(KEPT, false, false); fly(t, 40, (s) => from(s < 20 ? s * 9 : 4000 + s * 9)); const u = Tape.load(t.save())!; for (let s = 1; s < 38; s += 0.02) { const p = u.at(s); if (p && p.whole > 0) expect(p.x < 200 || p.x > 4100).toBe(true); } });
  it('ignores a damaged tape', () => { for (const bad of [null, '', 'x', '1,2,3', 'NaN,'.repeat(90), Array(72).fill(1e9).join(), Array(71).fill(1).join()]) expect(Tape.load(bad)).toBeNull(); });
  it('never shows on top of the car', () => { expect(clarity(3)).toBe(0); expect(clarity(60)).toBe(1); expect(clarity(1000)).toBe(0); });
});

describe('the constellation', () => {
  const all = known(stops.map((s) => s.id)), ids = [...all.keys()];
  it('has a star for every place, above the roofs and beside the black hole', () => {
    expect(ids.length).toBeGreaterThan(40);
    for (const p of all.values()) { const d = skyOf(p); expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1); expect(d.y).toBeGreaterThan(0.28); expect(Math.abs(Math.atan2(d.x, -d.z))).toBeGreaterThanOrEqual(CLEAR_NORTH - 1e-9); }
  });
  it('joins stars along the sky, never across the black hole', () => { for (let i = 1; i < ids.length; i++) for (const v of between(skyOf(all.get(ids[i - 1])!), skyOf(all.get(ids[i])!), 30)) { expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1); expect(v.y < 0.72 && Math.abs(Math.atan2(v.x, -v.z)) < CLEAR_NORTH).toBe(false); } });
  it('reads back only real places, once each', () => { expect(readSky(null, all)).toEqual([]); expect(readSky(`${ids[2]},nope,${ids[0]},${ids[2]}`, all)).toEqual([ids[2], ids[0]]); });
  it('fits the drawing in a square', () => { for (const n of [1, 2, 9, ids.length]) for (const [x, y] of drawing(ids.slice(0, n), all)) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1); } });
});
