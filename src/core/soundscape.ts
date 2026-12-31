import { clamp, damp, rng } from './math';
import type { Scene } from './score';

/** Everything the ear needs to know about this moment. */
export interface Moment {
  speed: number; throttle: number; boost: boolean; /** 1 on the road, 0 in the air */ ground: number; /** sideways speed in a turn, m/s² */ slide: number; climb: number;
  height: number; rain: number; snow: number; storm: number; inside: boolean; /** under a roof or inside a building */ covered: boolean; /** a project is open */ reading: boolean; scene: Scene;
}
export const still = (): Moment => ({ speed: 0, throttle: 0, boost: false, ground: 1, slide: 0, climb: 0, height: 2, rain: 0, snow: 0, storm: 0, inside: true, covered: false, reading: false, scene: 'boulevard' });
const soft = (k: number) => { const v = clamp(k, 0, 1); return v * v * (3 - 2 * v); };

/** How much the music moves with the car: quick to join in, slow to let go. */
export const heatOf = (m: Moment) => (m.reading ? 0.1 : clamp(soft((Math.abs(m.speed) - 3) / 80) * 0.86 + (m.boost && Math.abs(m.speed) > 30 ? 0.14 : 0), 0, 1));
export const warm = (heat: number, m: Moment, dt: number) => { const to = heatOf(m); return damp(heat, to, to > heat ? 0.5 : 0.33, dt); };

/** Loudness of every sound the car makes, 0 to 1. */
export function carMix(m: Moment) {
  const v = Math.abs(m.speed), k = clamp(v / 100, 0, 1), against = m.throttle * m.speed < -0.5 ? Math.abs(m.throttle) : 0, push = against ? 0 : Math.abs(m.throttle), wet = clamp(m.rain, 0, 1);
  return {
    idle: 1 - soft(v / 26) * 0.75, turbine: 0.22 + 0.5 * k + 0.28 * push, pitch: k, load: push, whine: soft(v / 70) * (0.5 + 0.5 * push),
    air: k * k * (m.inside ? 0.6 : 1), tyre: m.ground * soft(v / 40), spray: m.ground * soft((v - 4) / 40) * wet,
    skid: m.ground * Math.max(soft((Math.abs(m.slide) - 14) / 26), against * soft((v - 8) / 30) * 0.7), brake: against * soft(v / 22), boost: m.boost ? soft((v - 20) / 60) : 0,
    cabin: m.inside ? 1 : 0,
  };
}
/** Loudness of the city around it, 0 to 1. Rain is heard only where it falls: under a roof only its far roar is left. */
export function cityMix(m: Moment) {
  const trip = m.scene === 'trip', rain = trip ? 0 : clamp(m.rain, 0, 1.2) / 1.2, on = m.covered ? 0 : rain, town = trip ? 0 : ({ boulevard: 1, memory: 0.6, machine: 0.95, underground: 0.5, skyline: 0.7, desert: 0.05, shore: 0.12, maze: 0.12 } as const)[m.scene as Exclude<Scene, 'trip'>], up = soft((m.height - 20) / 260);
  return {
    rain: rain * (m.reading ? 0.7 : 1) * (m.covered ? 0.3 : 1) * (m.inside ? 0.55 : 1), roof: on * (m.inside ? 1 : 0.5), glass: on * (m.reading ? 0.7 : 1) * (m.inside ? 0.85 : 0) * (0.75 + 0.25 * clamp(Math.abs(m.speed) / 50, 0, 1)),
    traffic: town * (1 - 0.6 * up) * (m.covered ? 0.45 : 1), mains: town * (1 - up) * 0.8, fans: town * (0.35 + 0.65 * soft(1 - Math.abs(m.height - 60) / 90)),
    wind: trip ? 0.25 : clamp(0.12 + 0.6 * up + (m.scene === 'desert' ? 0.5 : 0) + m.snow * 0.3 + m.storm * 0.25, 0, 1) * (m.covered ? 0.4 : 1), sea: m.scene === 'shore' ? 1 - 0.7 * up : 0,
    /** how much is cut off the top: snow and the car's walls take the edge away */ close: clamp((m.inside ? 0.5 : 0) + clamp(m.snow, 0, 1) * 0.25 + (m.reading ? 0.2 : 0), 0, 1),
  };
}

/** Things that happen now and then, by the game's clock: the same night always sounds the same. */
export type Event = 'aircraft' | 'advert' | 'grid' | 'drip' | 'thunder' | 'relay';
const PLAN: { sound: Event; every: number; spread: number; when: (m: Moment) => boolean }[] = [
  { sound: 'aircraft', every: 71, spread: 34, when: (m) => m.scene !== 'trip' && !m.covered },
  { sound: 'advert', every: 27, spread: 14, when: (m) => ['boulevard', 'memory', 'machine', 'skyline', 'underground'].includes(m.scene) },
  { sound: 'grid', every: 19, spread: 12, when: (m) => ['machine', 'underground', 'boulevard'].includes(m.scene) },
  { sound: 'drip', every: 5, spread: 3.5, when: (m) => m.covered && m.scene !== 'trip' },
  { sound: 'thunder', every: 58, spread: 30, when: (m) => m.storm < 0.3 && !m.covered && ['boulevard', 'underground', 'skyline'].includes(m.scene) },
  { sound: 'relay', every: 23, spread: 15, when: (m) => m.inside },
];
const moments = (p: (typeof PLAN)[number], i: number, k: number) => k * p.every + 6 + rng(k * 131 + i * 977 + 7)() * p.spread;
export function eventsBetween(a: number, b: number, m: Moment): Event[] {
  const out: Event[] = [];
  PLAN.forEach((p, i) => { for (let k = Math.max(0, Math.floor((a - 6 - p.spread) / p.every)); k * p.every <= b; k++) { const t = moments(p, i, k); if (t > a && t <= b && p.when(m)) out.push(p.sound); } });
  return out;
}

/** The four volumes, kept on this computer. */
export interface Levels { master: number; music: number; car: number; city: number }
export const LEVELS: Levels = { master: 0.4, music: 0.8, car: 0.7, city: 0.75 };
export function readLevels(raw: string | null): Levels {
  const out = { ...LEVELS }; if (!raw) return out;
  try { const v = JSON.parse(raw) as Partial<Levels> | null; for (const k of Object.keys(out) as (keyof Levels)[]) { const n = v?.[k]; if (typeof n === 'number' && Number.isFinite(n)) out[k] = clamp(n, 0, 1); } } catch { /* a broken save: start from the usual volumes */ }
  return out;
}

/** Turn a place in the world into a place around the head: x right, y up, z behind. `yaw` 0 looks toward -z. */
export const around = (p: { x: number; y: number; z: number }, ear: { x: number; y: number; z: number; yaw: number }) => {
  const x = p.x - ear.x, z = p.z - ear.z, c = Math.cos(ear.yaw), s = Math.sin(ear.yaw); return { x: x * c + z * s, y: p.y - ear.y, z: -x * s + z * c };
};
/** Pitch of something passing: `closing` is how fast it comes nearer, m/s. */
export const doppler = (closing: number) => clamp(343 / (343 - clamp(closing, -120, 120)), 0.7, 1.55);
