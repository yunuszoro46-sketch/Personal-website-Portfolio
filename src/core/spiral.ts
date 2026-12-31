import type { City } from './city';
import { SOLIDS } from './forms';
import { clamp, damp, wrapAngle, type V3 } from './math';
import type { Car } from './flight';

/**
 * A golden spiral of light over the roofs. With every quarter turn it is phi times further from its eye, so each
 * quarter is as long as the two before it together, the way Fibonacci numbers grow. It starts over the sunset
 * streets, passes the coast and the start of the boulevard, and ends in the green underground.
 */
export const PHI = (1 + Math.sqrt(5)) / 2, EYE = { x: 336, z: 240 };
/** Distance at the west end of the last whole quarter; `TURNS` quarters are drawn, the last one only in part. */
const LAST = 740, FIRST = -4.4, END = 0.36, STEP = 6, OVER = 15, REACH = 13;
/** `q` counts quarter turns; 0 points west of the eye, -1 south, -2 east, -3 north. */
export const curl = (q: number) => { const a = Math.PI + (q * Math.PI) / 2, r = LAST * Math.pow(PHI, q); return { x: EYE.x + Math.cos(a) * r, z: EYE.z + Math.sin(-a) * -r }; };

/** The points of the way, `STEP` metres apart, always clear of every roof. */
export function planWay(city: City): V3[] {
  const flat: { x: number; z: number }[] = []; let last = curl(FIRST); flat.push(last);
  for (let q = FIRST; q <= END; q += 0.0004) { const p = curl(q); if (Math.hypot(p.x - last.x, p.z - last.z) >= STEP) { flat.push(p); last = p; } }
  // The strange shapes and chess pieces are solid too, but the city does not list them as boxes
  const blocks = [...city.boxes.filter((b) => b.solid), ...SOLIDS.map(({ x, z, s: [w, , y1] }) => ({ x, z, w, d: w, y1 }))];
  const roof = flat.map((p) => blocks.reduce((y, b) => (Math.abs(b.x - p.x) < b.w / 2 + OVER && Math.abs(b.z - p.z) < b.d / 2 + OVER ? Math.max(y, b.y1) : y), 26) + OVER);
  // The highest roof within reach, then the average over the same reach: smooth, and never below a roof
  const high = roof.map((_, i) => Math.max(...roof.slice(Math.max(0, i - REACH), i + REACH + 1)));
  return flat.map((p, i) => { const s = high.slice(Math.max(0, i - REACH), i + REACH + 1); return { ...p, y: s.reduce((a, b) => a + b, 0) / s.length }; });
}

/** Points where one quarter ends and the next begins. */
export const joints = () => Array.from({ length: 5 }, (_, i) => curl(-4 + i));

const WIDE = 12;
/** The nearest point of the way, and how far off it is. */
export function nearestWay(way: V3[], p: V3): { i: number; d: number } {
  let i = -1, d = Infinity; way.forEach((w, j) => { const q = Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z); if (q < d) { d = q; i = j; } }); return { i, d };
}
/** Is there light here to ride, with some of it left ahead? */
export function lightNear(way: V3[], p: V3, yaw: number): boolean {
  const { i, d } = nearestWay(way, p); if (d > WIDE) return false;
  const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)];
  return ((b.x - a.x) * Math.sin(yaw) - (b.z - a.z) * Math.cos(yaw) < 0 ? i : way.length - 1 - i) > 12;
}
/**
 * The light carries a car along once its driver has asked for it (`free`), whichever way it is facing. Steering, climbing or braking lets go of it at once.
 * Changes the car; returns how strongly it is held, 0..1.
 */
export function carry(c: Car, way: V3[], hold: number, free: boolean, dt: number): number {
  const { i, d } = nearestWay(way, c.pos), a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), yaw = Math.atan2(b.x - a.x, -(b.z - a.z)), off = wrapAngle(yaw - c.yaw), back = Math.abs(off) > Math.PI / 2, s = back ? -1 : 1, turn = wrapAngle(back ? off + Math.PI : off);
  const ends = clamp((back ? i : way.length - 1 - i) / 8, 0, 1), k = damp(hold, free && d < WIDE ? ends : 0, free ? 1.6 : 7, dt); if (k < 0.002 || d > WIDE * 2) return k < 0.002 ? 0 : k;
  const w = way[i], v = 52 * k * s * dt; c.pos.x += ((b.x - a.x) / l) * v; c.pos.y += ((b.y - a.y) / l) * v; c.pos.z += ((b.z - a.z) / l) * v;
  // Toward the middle, but only sideways, or it would tug from point to point
  const t = ((w.x - c.pos.x) * (b.x - a.x) + (w.y - c.pos.y) * (b.y - a.y) + (w.z - c.pos.z) * (b.z - a.z)) / (l * l), e = k * (1 - Math.exp(-dt * 1.7));
  c.pos.x += (w.x - c.pos.x - (b.x - a.x) * t) * e; c.pos.y += (w.y - c.pos.y - (b.y - a.y) * t) * e; c.pos.z += (w.z - c.pos.z - (b.z - a.z) * t) * e; c.yaw = wrapAngle(c.yaw + turn * k * (1 - Math.exp(-dt * 2.6)));
  return k;
}

/** The numbers 1 to `COUNT` on a line in the eye of the spiral, `GAP` metres apart. */
export const COUNT = 61, GAP = 3.5, TOP = 304;
export const isPrime = (n: number) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
