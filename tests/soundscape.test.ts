import { describe, expect, it } from 'vitest';
import { LEVELS, around, carMix, cityMix, doppler, eventsBetween, heatOf, readLevels, still, warm, type Moment } from '../src/core/soundscape';
import { SCENES } from '../src/core/score';

const at = (m: Partial<Moment>): Moment => ({ ...still(), ...m });
describe('soundscape', () => {
  it('stays between silence and full, whatever happens', () => {
    for (const scene of SCENES) for (const speed of [-14, 0, 40, 260]) for (const rain of [0, 1.15]) for (const inside of [true, false]) for (const covered of [true, false]) {
      const m = at({ scene, speed, rain, inside, covered, height: speed * 3, throttle: speed > 40 ? -1 : 1, slide: 60, snow: 1, storm: 1, boost: true });
      for (const [k, v] of [...Object.entries(carMix(m)), ...Object.entries(cityMix(m))]) { expect(v, k).toBeGreaterThanOrEqual(0); expect(v, k).toBeLessThanOrEqual(1); }
    }
  });
  it('has rain only where it rains, and taps on the glass only from inside', () => {
    const dry = cityMix(at({ rain: 0 })), wet = cityMix(at({ rain: 1.15 })), roof = cityMix(at({ rain: 1.15, covered: true })), out = cityMix(at({ rain: 1.15, inside: false }));
    expect(dry.rain + dry.roof + dry.glass).toBe(0); expect(wet.glass).toBeGreaterThan(0.5); expect(roof.glass + roof.roof).toBe(0); expect(roof.rain).toBeGreaterThan(0); expect(out.glass).toBe(0); expect(out.rain).toBeGreaterThan(wet.rain);
  });
  it('gives the car tyres on the road and none in the air', () => {
    expect(carMix(at({ speed: 40 })).tyre).toBeGreaterThan(0.9); expect(carMix(at({ speed: 40, ground: 0 })).tyre).toBe(0); expect(carMix(at({ speed: 40 })).spray).toBe(0); expect(carMix(at({ speed: 40, rain: 1 })).spray).toBeGreaterThan(0.8);
    expect(carMix(at({ speed: 40, throttle: -1 })).brake).toBeGreaterThan(0.9); expect(carMix(at({ speed: 40, throttle: 1 })).brake).toBe(0); expect(carMix(at({ speed: -10, throttle: -1 })).brake).toBe(0);
    expect(carMix(at({ speed: 40, slide: 40 })).skid).toBeGreaterThan(0.9); expect(carMix(at({ speed: 40, slide: 5 })).skid).toBe(0);
  });
  it('follows the speed, rises faster than it falls, and rests while a project is read', () => {
    expect(heatOf(at({ speed: 0 }))).toBe(0); expect(heatOf(at({ speed: 100, boost: true }))).toBeCloseTo(1); expect(heatOf(at({ speed: 44 }))).toBeGreaterThan(0.3); expect(heatOf(at({ speed: 100, reading: true }))).toBe(0.1);
    const up = warm(0, at({ speed: 100, boost: true }), 1), down = 1 - warm(1, at({ speed: 0 }), 1); expect(up).toBeGreaterThan(down); expect(up).toBeLessThan(0.5);
  });
  it('sets off the same distant sounds at any frame rate', () => {
    const run = (fps: number) => { const n: Record<string, number> = {}; for (let i = 0; i < 600 * fps; i++) for (const e of eventsBetween(i / fps, (i + 1) / fps, at({}))) n[e] = (n[e] ?? 0) + 1; return n; };
    expect(run(20)).toEqual(run(60)); const n = run(30); expect(n.aircraft).toBeGreaterThan(5); expect(n.advert).toBeGreaterThan(15); expect(n.thunder).toBeGreaterThan(5); expect(n.drip).toBeUndefined();
    expect(eventsBetween(0, 600, at({ scene: 'trip', inside: false }))).toEqual([]);
  });
  it('reads volumes back, and survives a broken save', () => {
    expect(readLevels(null)).toEqual(LEVELS); expect(readLevels('{"music":0.2,"car":9,"city":"x"}')).toEqual({ ...LEVELS, music: 0.2, car: 1 }); expect(readLevels('nonsense')).toEqual(LEVELS); expect(readLevels('null')).toEqual(LEVELS);
    expect(LEVELS.master).toBe(0.4);
  });
  it('puts things on the right side of the head', () => {
    const ear = { x: 10, y: 2, z: 10, yaw: 0 };
    expect(around({ x: 20, y: 2, z: 10 }, ear).x).toBeCloseTo(10); expect(around({ x: 10, y: 2, z: 0 }, ear).z).toBeCloseTo(-10);
    const east = around({ x: 20, y: 2, z: 10 }, { ...ear, yaw: Math.PI / 2 }); expect(east.x).toBeCloseTo(0); expect(east.z).toBeCloseTo(-10); // looking at it
    expect(doppler(40)).toBeGreaterThan(1.1); expect(doppler(-40)).toBeLessThan(0.92); expect(doppler(0)).toBe(1);
  });
});
