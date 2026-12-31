import { ARTS } from './gallery';
import { SPOTS } from './places';
import { clamp, type V3 } from './math';
import { placeBoards } from './tour';

/** Every place you find becomes a star, joined in the order you found them, so nobody else has your sky. */
export interface Star { id: string; dir: V3 }
export type Known = Map<string, { x: number; z: number }>;
/** All the places that can become a star. */
export function known(boards: string[]): Known {
  const m: Known = new Map();
  for (const b of placeBoards(boards)) m.set('b:' + b.id, b.pos);
  for (const a of ARTS) m.set('a:' + a.id, a);
  for (const [id, s] of Object.entries(SPOTS)) m.set('s:' + id, s);
  return m;
}
/** The black hole is in the north: this much of the sky on both sides of it stays free. */
export const CLEAR_NORTH = 0.42;
/** The city drawn on the sky: the middle of it high, the edges low, and a gap in the north. */
export function skyOf(p: { x: number; z: number }): V3 {
  const r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, -p.z), az = (a < 0 ? -1 : 1) * (CLEAR_NORTH + Math.abs(a) * (1 - CLEAR_NORTH / Math.PI));
  const el = 0.80 - 0.50 * Math.pow(clamp(r / 1100, 0, 1), 0.7), c = Math.cos(el);
  return { x: Math.sin(az) * c, y: Math.sin(el), z: -Math.cos(az) * c };
}
/** Points along the shortest way over the sky between two stars, the stars themselves left out. */
export function between(a: V3, b: V3, n: number): V3[] {
  const dot = clamp(a.x * b.x + a.y * b.y + a.z * b.z, -1, 1), w = Math.acos(dot), s = Math.sin(w), out: V3[] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n, p = s < 1e-4 ? 1 - t : Math.sin((1 - t) * w) / s, q = s < 1e-4 ? t : Math.sin(t * w) / s, v = { x: a.x * p + b.x * q, y: a.y * p + b.y * q, z: a.z * p + b.z * q };
    // Around the black hole, not across it
    const az = Math.atan2(v.x, -v.z), low = Math.abs(az) < CLEAR_NORTH && v.y < 0.72; if (low) continue;
    out.push(v);
  }
  return out;
}
/** The saved order: only real places, each once. */
export function readSky(raw: string | null, all: Known): string[] { return [...new Set((raw ?? '').split(','))].filter((id) => all.has(id)); }
/** The same stars as a small flat drawing, fitted into a 1 by 1 square. */
export function drawing(order: string[], all: Known): [number, number][] {
  const p = order.map((id) => all.get(id)!), xs = p.map((q) => q.x), zs = p.map((q) => q.z);
  const x0 = Math.min(...xs), z0 = Math.min(...zs), s = Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0, 1), dx = (1 - (Math.max(...xs) - x0) / s) / 2, dz = (1 - (Math.max(...zs) - z0) / s) / 2;
  return p.map((q) => [(q.x - x0) / s + dx, (q.z - z0) / s + dz]);
}
