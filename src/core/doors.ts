import { collide, LIMIT, type City } from './city';
import { clamp, rng, wrapAngle, type V3 } from './math';
import { LIBRARY, DESERT, keepIn, landAt, SHORE } from './outland';

/**
 * The city is one closed knot. A gate you have not used yet always leads to a part you have not seen, whichever
 * gate you choose, and when nothing is left the next one leads back to where you were: the first gate you took. Turn round after
 * a gate and it takes you back. Every passage also moves you one universe over (see `world/cosmos.ts`).
 */
export interface Door extends V3 { yaw: number; w: number; h: number }
const E = Math.PI / 2;
const air = (x: number, y: number, z: number, yaw: number): Door => ({ x, y, z, yaw, w: 22, h: 22 });
/** A portal standing across a street, a dune or the coast road. */
const arch = (x: number, z: number, yaw: number): Door => ({ x, y: landAt(x, z) + 12, z, yaw, w: 24, h: 24 });
export const DOORS: Door[] = [
  arch(96, 528, E), // off the boulevard, near the start
  arch(240, 288, 0), // sunset streets
  arch(1010, 90, E), // the desert
  arch(-576, 48, E), // the storm
  air(24, 118, 200, 0),
  arch(-624, -384, 0), // the green underground
  arch(0, 1500, 0), // the coast road
  arch(576, -336, E), // the blue skyline
  air(-616, 128, 60, E),
  arch(-96, 336, E), // the boulevard, west side
  air(226, 214, -560, 0),
  arch(432, 384, 0),
  arch(-240, -480, 0),
  air(336, 74, 48, E),
  arch(1420, 318, E), // between the great pyramids
  arch(-240, -96, 0),
  air(432, 70, 240, 0),
  air(-432, 104, -240, 0),
  arch(-240, 576, 0), // west of the start
  arch(480, 528, E),
  arch(-480, 336, E),
  arch(192, -48, E),
  arch(528, 96, 0),
  arch(-432, -576, 0),
];
export const CLEAR = 16;
/** The end of every round: back out of the first gate you took, on the side you came from. */
export const HOME = -1;

interface Back { gate: number; way: number; to: number; u: number }
let deal = DOORS.map((_, i) => i), been = new Set<number>(), back: Back | null = null, at = 0;
/** The first gate taken this round and the side it was entered from: where the round ends. */
let first: { gate: number; side: number } | null = null;
/** As text, for the browser to keep. */
export const origin = () => (first ? `${first.gate},${first.side}` : '');
/** A new knot. The same seed always gives the same one. `seen` are gates known from earlier visits, `from` an earlier `origin()`. */
export function tieKnot(seed: number, seen: Iterable<number> = [], from = '') {
  const r = rng(seed); deal = DOORS.map((_, i) => i); back = null; at = 0; const [g, w] = from.split(',').map(Number); first = from && g in DOORS && Math.abs(w) === 1 ? { gate: g, side: w } : null; been = new Set([...seen].filter((i) => i in DOORS));
  for (let i = deal.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deal[i], deal[j]] = [deal[j], deal[i]]; }
}
export const gatesSeen = () => [...been];
/** Which universe this is: 0 at the start, one further with each passage, one back when you turn round. */
export const universe = () => at;
/** Where gate `i` leads when you go through it forward (1) or back (-1), as things stand now. */
export function leads(i: number, way: number): number {
  if (back && back.gate === i && back.way === way) return back.to;
  const left = deal.filter((d) => d !== i && !been.has(d));
  return left.length ? left[(i * 7 + (way > 0 ? 0 : 3)) % left.length] : HOME;
}
/** The universe behind a gate. */
export const beyond = (i: number, way: number) => (back && back.gate === i && back.way === way ? back.u : leads(i, way) === HOME ? 0 : at + 1);
/** The car has gone through. Returns whether that finished the round. */
export function pass(i: number, way: number): boolean {
  const to = leads(i, way), was = at; at = beyond(i, way);
  if (to === HOME) { been.clear(); back = first = null; return true; }
  first ??= { gate: i, side: -way };
  been.add(i).add(to); back = { gate: to, way: -way, to: i, u: was }; return false;
}
/** Out of the black hole: somewhere you have not been, or back where you were when there is nothing left. */
export function stray(): { pos: V3; yaw: number; done: boolean } {
  const left = deal.filter((d) => !been.has(d)); back = null;
  if (!left.length) { const out = outlet(HOME, 1); been.clear(); first = null; at = 0; return { ...out, done: true }; }
  been.add(left[0]); at++; return { ...outlet(left[0], 1), done: false };
}
/** The way back closes behind you once you have driven off. */
export function driveOff(p: V3) { if (back) { const d = DOORS[back.gate]; if (Math.hypot(p.x - d.x, p.z - d.z) > 90) back = null; } }
/** The place and heading on the far side of a gate. */
export function outlet(to: number, way: number): { pos: V3; yaw: number } {
  if (to === HOME) { to = first?.gate ?? [...been][0] ?? 0; way = first?.side ?? 1; } // only ever the black hole: its first way out
  const e = DOORS[to]; return { pos: { x: e.x + Math.sin(e.yaw) * way * CLEAR, y: e.y, z: e.z - Math.cos(e.yaw) * way * CLEAR }, yaw: wrapAngle(e.yaw + (way < 0 ? Math.PI : 0)) };
}

/**
 * The portal in front of the car, near enough to offer. Nothing is ever entered by touching it: the visitor
 * says yes first. `way` is the side they would come out of; a fast car is asked earlier.
 */
export function doorNear(p: V3, yaw: number, speed = 0): { gate: number; way: number } | null {
  const fx = Math.sin(yaw), fz = -Math.cos(yaw), reach = clamp(14 + Math.abs(speed) * 1.7, 38, 100);
  let best: { gate: number; way: number } | null = null, near = reach;
  DOORS.forEach((d, gate) => {
    const nx = Math.sin(d.yaw), nz = -Math.cos(d.yaw), c = fx * nx + fz * nz, way = c > 0 ? 1 : -1, face = Math.abs(c);
    if (face < 0.55 || Math.abs(p.y - d.y) > d.h / 2 + 8) return;
    const s = ((d.x - p.x) * nx + (d.z - p.z) * nz) * way; if (s < -4 || s >= near) return;
    // Where the car would cross the portal's plane if it went straight on
    const t = s / face, side = Math.abs((p.x + fx * t - d.x) * -nz + (p.z + fz * t - d.z) * nx);
    if (side < d.w / 2 + 7) { near = s; best = { gate, way }; }
  });
  return best;
}
/** Is the straight way from the car into a gate free? The car is drawn along it. */
export function wayIn(city: City, p: V3, gate: number): boolean {
  const d = DOORS[gate], n = Math.ceil(Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) / 2);
  for (let i = 1; i <= n; i++) { const t = i / n; if (collide(city, { x: p.x + (d.x - p.x) * t, y: p.y + (d.y - p.y) * t, z: p.z + (d.z - p.z) * t }, 1.2)) return false; }
  return true;
}
/** The far side of the world, when the car heads for the edge and is close to it. */
export function edgeNear(p: V3, yaw: number): V3 | null {
  const q = { x: p.x + Math.sin(yaw) * 45, y: p.y, z: p.z - Math.cos(yaw) * 45 }; keepIn(q); q.y = p.y; return around(q, yaw);
}
/**
 * The world has no edge. Cross it on one side and you come in on another, still going the same way:
 * west of the city is the far end of the desert, north of it the far end of the coast.
 */
export function around(p: V3, yaw: number): V3 | null {
  const hx = Math.sin(yaw), hz = -Math.cos(yaw), at = 1, go = 0.25, inn = 14;
  const land = (x: number, z: number): V3 => ({ x, y: Math.max(p.y, landAt(x, z) + 6), z });
  const part = (v: number, a0: number, a1: number, b0: number, b1: number) => b0 + ((v - a0) / (a1 - a0)) * (b1 - b0);
  if (p.x > LIMIT) {
    if (p.x >= DESERT.x1 - at && hx > go) return land(-LIMIT + inn, part(p.z, DESERT.z0, DESERT.z1, -LIMIT + 20, LIMIT - 20));
    if (p.z <= DESERT.z0 + at && hz < -go) return land(p.x, DESERT.z1 - inn);
    if (p.z >= DESERT.z1 - at && hz > go) return land(p.x, DESERT.z0 + inn);
    return null;
  }
  if (p.z > LIMIT) {
    if (p.z >= SHORE.z1 - at && hz > go) return land(part(p.x, SHORE.x0, SHORE.x1, -LIMIT + 20, LIMIT - 20), -LIMIT + inn);
    if (p.x <= SHORE.x0 + at && hx < -go) return land(SHORE.x1 - inn, p.z);
    if (p.x >= SHORE.x1 - at && hx > go) return land(SHORE.x0 + inn, p.z);
    return null;
  }
  if (Math.abs(p.z - LIBRARY.z) < LIBRARY.r && p.y < LIBRARY.y + LIBRARY.r && p.x < 0) return null; // the library opens here
  if (p.x <= -LIMIT + at && hx < -go) return land(DESERT.x1 - inn, part(p.z, -LIMIT, LIMIT, DESERT.z0 + 20, DESERT.z1 - 20));
  if (p.z <= -LIMIT + at && hz < -go) return land(part(p.x, -LIMIT, LIMIT, SHORE.x0 + 20, SHORE.x1 - 20), SHORE.z1 - inn);
  if (p.x >= LIMIT - at && hx > go && p.z < DESERT.z0) return land(-LIMIT + inn, p.z);
  if (p.z >= LIMIT - at && hz > go && (p.x < SHORE.x0 || p.x > SHORE.x1)) return land(p.x, -LIMIT + inn);
  return null;
}
