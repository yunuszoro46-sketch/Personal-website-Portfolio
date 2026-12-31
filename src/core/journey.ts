import { clamp, damp, type V3 } from './math';

/** The trip through the black hole: five worlds on rails, about a minute and a half. You can lean, but not get lost. No rendering here. */
export type LegId = 'fall' | 'time' | 'red' | 'world' | 'end';
export const LEGS: { id: LegId; s: number }[] = [{ id: 'fall', s: 8 }, { id: 'time', s: 24 }, { id: 'red', s: 18 }, { id: 'world', s: 25 }, { id: 'end', s: 21 }];
export const TOTAL = LEGS.reduce((a, l) => a + l.s, 0);
export const FUNNEL = { r: 160, throat: 5, slope: 2 };
export const HALL = { half: 36, length: 1950 };
export const LAND = { r: 420, length: 3200 };

export interface Moment { leg: LegId; index: number; /** 0..1 through this world */ k: number; s: number; /** 0..1 over the picture */ white: number; dark: number }
const ease = (k: number) => k * k * (3 - 2 * k);

/** Where the trip is after `t` seconds, or null when it is over. Worlds change under a white or black screen. */
export function momentAt(t: number): Moment | null {
  if (t >= TOTAL) return null;
  let i = 0, s = Math.max(0, t); while (s >= LEGS[i].s) s -= LEGS[i++].s;
  const { id: leg, s: len } = LEGS[i], into = clamp(1 - s / 1.1, 0, 1), out = clamp(1 - (len - s) / 1.3, 0, 1);
  // White between fall, time, world and end; the rest in black, the way home too
  return { leg, index: i, k: s / len, s, white: Math.max(leg === 'time' || leg === 'world' || leg === 'end' ? into : 0, leg === 'fall' || leg === 'red' || leg === 'world' ? out * out : 0), dark: Math.max(leg === 'fall' || leg === 'red' ? into : 0, leg === 'time' || leg === 'end' ? out : 0) };
}

/** The middle of the road, before leaning. Always travels toward -z. */
export function pathOf(leg: LegId, k: number): V3 {
  if (leg === 'fall') return { x: 0, y: 0, z: 20 - 312 * Math.pow(k, 1.7) };
  if (leg === 'time') return { x: 0, y: 0, z: -40 - (HALL.length - 260) * k };
  if (leg === 'red') return { x: Math.sin(k * 2.6) * 26, y: 4 + Math.sin(k * Math.PI) * 10, z: -620 * k };
  if (leg === 'end') return { x: 0, y: 0, z: -900 * k };
  const low = ease(clamp(k / 0.62, 0, 1)), rise = ease(clamp((k - 0.74) / 0.26, 0, 1));
  return { x: Math.sin(k * 7) * 9, y: -70 - 304 * low + 190 * rise, z: 1250 - 2500 * k };
}
/** How far you may lean from the middle. */
export const reachOf = (leg: LegId, k: number) => (leg === 'fall' ? 9 * (1 - k) + 0.6 : leg === 'time' ? 9 : leg === 'red' ? 15 : leg === 'end' ? 7 : 13);

/** The far future, in powers of ten years, as the last world goes by. After `FINAL` there is only one star left. */
export const FINAL = 0.72;
export function ageAt(k: number): { power: number; note: string } {
  const power = Math.round(14 + 92 * Math.min(1, k / FINAL)); return { power, note: power < 40 ? 'the last stars go out' : power < 68 ? 'matter comes apart' : power < 100 ? 'only black holes are left' : 'the last black hole is gone' };
}

export class Rider {
  x = 0; y = 0; roll = 0;
  step(dt: number, steer: number, lift: number, reach: number) {
    const l = Math.max(1, Math.hypot(steer, lift));
    this.x = damp(this.x, (steer / l) * reach, 1.9, dt); this.y = damp(this.y, (lift / l) * reach, 1.9, dt);
    this.roll = damp(this.roll, -steer * 0.42, 3, dt);
  }
}

/** Past the last deck, high over the water: here the hole takes you. */
export const MOUTH = { x: 130, y: 60, z: -690 };
export const atHole = (p: V3) => p.z < MOUTH.z && p.z > MOUTH.z - 800 && Math.abs(p.x) < MOUTH.x && p.y > MOUTH.y && p.y < 420;
