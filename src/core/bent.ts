import { clamp, rng, type V3 } from './math';

/**
 * Two parts of the city whose ground is not flat. In `roll` the streets curl up on both sides until they meet
 * overhead, and the road runs down the middle of the tube. In `fold` the street ahead stands up and comes back
 * over your head. Both are one flat plan (s across, t along, h up) and one map from it to the world, which the
 * shaders, the walls and the camera share. No rendering here.
 */
export const CELL = 59;
/** Thickness of the ground, seen from below. */
export const SHELL = 8;
const FLOOR = 1.6;
export interface Bent { id: 'roll' | 'fold'; x: number; z: number; /** Way along, as a unit vector on the ground. */ fx: number; fz: number; /** Half the width of the plan. */ half: number; long: number; r: number; /** Where it starts to bend, and over how far. */ from: number; over: number; /** How far it folds, in radians. */ turn: number }
export const ROLL: Bent = { id: 'roll', x: 1420, z: -620, fx: 0, fz: -1, half: 8 * CELL, long: 22 * CELL, r: (8 * CELL) / Math.PI, from: 30, over: 420, turn: 0 };
export const FOLD: Bent = { id: 'fold', x: -640, z: -1270, fx: -1, fz: 0, half: 4 * CELL, long: 20 * CELL, r: 230, from: 5 * CELL, over: 0, turn: 2.88 };
export const BENT = [ROLL, FOLD];

const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** How strongly the roll is curled at `t`: 0 flat, 1 closed. */
export const curl = (b: Bent, t: number) => ease((t - b.from) / b.over);

/** From the plan to (across, along, up) in the world, still without the place's own position. */
function lay(b: Bent, s: number, t: number, h: number): [number, number, number] {
  if (b.id === 'roll') { const k = curl(b, t) / b.r; if (k < 1e-5) return [s, t, h]; const c = 1 / k; return [(c - h) * Math.sin(s * k), t, c - (c - h) * Math.cos(s * k)]; }
  if (t <= b.from) return [s, t, h];
  const a = Math.min((t - b.from) / b.r, b.turn), rest = Math.max(0, t - b.from - b.turn * b.r), sin = Math.sin(a), cos = Math.cos(a);
  return [s, b.from + (b.r - h) * sin + rest * cos, b.r - (b.r - h) * cos + rest * sin];
}
export function toWorld(b: Bent, s: number, t: number, h: number): V3 { const [a, f, y] = lay(b, s, t, h); return { x: b.x + b.fx * f - b.fz * a, y, z: b.z + b.fz * f + b.fx * a }; }
export interface Plan { s: number; t: number; h: number }
/** Back from the world to the plan; null outside it. */
export function toPlan(b: Bent, p: V3, m = 0): Plan | null {
  const dx = p.x - b.x, dz = p.z - b.z, f = dx * b.fx + dz * b.fz, a = -dx * b.fz + dz * b.fx; let s = a, t = f, h = p.y;
  if (b.id === 'roll') {
    if (f < -m || f > b.long + m) return null;
    const k = curl(b, f) / b.r; if (k >= 1e-5) { const c = 1 / k; h = c - Math.hypot(a, c - p.y); s = Math.atan2(a, c - p.y) / k; }
  } else {
    if (Math.abs(a) > b.half + m) return null;
    // Whichever stretch it is nearest to: the flat, the bend, or the roof
    const u = f - b.from, v = b.r - p.y, along = -(u - b.r * Math.sin(b.turn)) * -Math.cos(b.turn) + (p.y - b.r * (1 - Math.cos(b.turn))) * Math.sin(b.turn);
    if (u > 0 || (along <= 0 && v < 0)) { let g = Math.atan2(u, v); if (g < 0) g += Math.PI * 2; if (g <= b.turn) { h = b.r - Math.hypot(u, v); t = b.from + g * b.r; } }
    if (t === f && along > 0 && p.y > b.r) { t = b.from + b.turn * b.r + along; h = -(u - b.r * Math.sin(b.turn)) * Math.sin(b.turn) + (p.y - b.r * (1 - Math.cos(b.turn))) * Math.cos(b.turn); }
    else if (t === f && f > b.from) return null;
  }
  return Math.abs(s) > b.half + m || t < -m || t > b.long + m ? null : { s, t, h };
}

/** A house on the plan. `top` is how much of its width is left at the top. Kind: 0 stone, 1 tower, 2 roof, 3 clutter, 4 pool. */
export interface House { s: number; t: number; w: number; d: number; h0: number; h1: number; top: number; kind: number; seed: number }
export function houses(b: Bent): House[] {
  const r = rng(b.id === 'roll' ? 71 : 113), out: House[] = [], n = Math.round(b.half / CELL), m = Math.round(b.long / CELL), high = b.id === 'roll' ? 15 : 24;
  for (let i = -n; i < n; i++) for (let j = 0; j < m; j++) {
    // The avenue along the middle is wider than the other streets
    const main = i === -1 ? -1 : i === 0 ? 1 : 0, w = main ? 38 : 45, d = 45, cs = (i + 0.5) * CELL + main * 3.5, ct = (j + 0.5) * CELL, base = high + r() * high * 0.8, kind = r();
    const put = (s: number, t: number, wide: number, deep: number, h: number, k: number, h0 = 0, top = 1) => out.push({ s: cs + s, t: ct + t, w: wide, d: deep, h0, h1: h, top, kind: k, seed: r() });
    const mansard = (s: number, t: number, wide: number, deep: number, h: number) => {
      put(s, t, wide, deep, h, 0); put(s, t, wide + 0.8, deep + 0.8, h + 5.5, 2, h, 0.74);
      for (let q = 2 + Math.floor(r() * 3); q > 0; q--) put(s + (r() - 0.5) * wide * 0.6, t + (r() - 0.5) * deep * 0.6, 1.4, 2.6, h + 8 + r() * 2, 3, h + 4);
    };
    if (kind < (b.id === 'roll' ? 0.38 : 0.62)) { // houses round a yard
      const e = 12.5; mansard(0, -(d - e) / 2, w, e, base); mansard(0, (d - e) / 2, w, e, base + (r() - 0.5) * 5); mansard(-(w - e) / 2, 0, e, d - 2 * e, base - 1); mansard((w - e) / 2, 0, e, d - 2 * e, base + r() * 3);
      if (r() < 0.3) put(0, 0, w - 2 * e - 5, d - 2 * e - 8, 0.8, 4);
    } else if (kind < 0.8) { // long slabs
      const l = 11; for (const q of [-1, 1]) { const h = base * (1.15 + r() * 0.75); put(q * (w - l) * 0.5, 0, l, d - 4, h, 1); put(q * (w - l) * 0.5, (r() - 0.5) * 20, 5, 9, h + 3, 3, h); }
    } else if (kind < 0.94) { // towers
      for (const [q, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { if (r() < 0.18) continue; const h = base * (1.4 + r() * (b.id === 'roll' ? 1.5 : 0.9)), z = Math.min(15 + r() * 3, w - 25.5); put(q * (w - 18) * 0.5, k * (d - 18) * 0.5, z, z, h, 1); put(q * (w - 18) * 0.5, k * (d - 18) * 0.5, 6, 6, h + 4, 3, h); }
    } else { put(-w * 0.2, 0, w * 0.45, d * 0.6, 0.8, 4); mansard(w * 0.32, 0, w * 0.3, d, base * 0.6); } // a pool and a hotel
  }
  return out;
}

const plots = BENT.map((b) => { const m = new Map<string, House[]>(); for (const h of houses(b)) { if (h.kind > 2) continue; const k = `${Math.floor(h.s / CELL)},${Math.floor(h.t / CELL)}`; (m.get(k) ?? m.set(k, []).get(k)!).push(h); } return m; });
const about = (b: Bent, p: V3, m: number) => { const f = (p.x - b.x) * b.fx + (p.z - b.z) * b.fz, a = -(p.x - b.x) * b.fz + (p.z - b.z) * b.fx; return f > -m && f < b.long + m && Math.abs(a) < b.half + m && p.y < 2 * b.r + 60; };
function* housesAt(i: number, q: Plan) { const s = Math.floor(q.s / CELL), t = Math.floor(q.t / CELL); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) yield* plots[i].get(`${s + a},${t + c}`) ?? []; }

/** Pushes a ball out of the bent ground and its houses. Returns the wall it touched, or null: rolling over the ground is no crash. */
export function unbend(p: V3, r: number): V3 | null {
  for (const [i, b] of BENT.entries()) {
    if (!about(b, p, r)) continue; const q = toPlan(b, p, 0); if (!q || q.h > 90 || q.h < -SHELL - r) continue;
    let moved = false, wall: V3 | null = null;
    if (q.h < FLOOR) { q.h = q.h > -SHELL / 2 ? FLOOR : -SHELL - r; moved = true; }
    if (q.h > 0) for (const h of housesAt(i, q)) {
      const ds = q.s - h.s, dt = q.t - h.t, os = h.w / 2 + r - Math.abs(ds), ot = h.d / 2 + r - Math.abs(dt), oh = h.h1 + r - q.h; if (os <= 0 || ot <= 0 || oh <= 0 || q.h < h.h0 - r) continue;
      moved = true; if (oh < os && oh < ot) { q.h += oh; continue; }
      const across = os < ot; if (across) q.s += os * (ds < 0 ? -1 : 1); else q.t += ot * (dt < 0 ? -1 : 1);
      // `stepCar` slides along walls that face one of the four ways
      const side = across ? b.fx !== 0 : b.fz !== 0; wall = side ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
    }
    if (moved) Object.assign(p, toWorld(b, q.s, q.t, q.h)); return wall;
  }
  return null;
}
/** Is there nothing bent between two points? */
export function seeThrough(a: V3, c: V3, r: number): boolean {
  if (!BENT.some((b) => about(b, a, 60) || about(b, c, 60))) return true;
  const l = Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z), n = Math.min(80, Math.max(1, Math.ceil(l / 2.5)));
  for (let k = 0; k <= n; k++) {
    const t = k / n, p = { x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t, z: a.z + (c.z - a.z) * t };
    for (const [i, b] of BENT.entries()) { if (!about(b, p, r)) continue; const q = toPlan(b, p, 0); if (!q || q.h > 90 || q.h < -SHELL - r) continue; if (q.h < 0.4) return false; for (const h of housesAt(i, q)) if (Math.abs(q.s - h.s) < h.w / 2 + r && Math.abs(q.t - h.t) < h.d / 2 + r && q.h < h.h1 + r && q.h > h.h0 - r) return false; }
  }
  return true;
}
/** Which bent place this is, if any. `m` widens it. */
export function bentAt(p: V3, m = 0): Bent | null { for (const b of BENT) { if (!about(b, p, m)) continue; if (b.id === 'fold' || Math.abs(-(p.x - b.x) * b.fz + (p.z - b.z) * b.fx) < b.half) return b; } return null; }
/** The way out for the autopilot: along the middle, back through the open end. */
export function wayOut(p: V3): V3 | null {
  const b = bentAt(p, 20); if (!b) return null; const q = toPlan(b, p, 0); if (q ? q.h < 0 : b.id === 'roll' || p.y > 2 * b.r) return null;
  // Off its own street first, where that street is a wall or a ceiling
  if (q && q.h < 88 && (b.id === 'roll' ? curl(b, q.t) > 0.05 && Math.abs(q.s) > 40 : q.t > b.from)) return toWorld(b, q.s, q.t, 94);
  const f = (p.x - b.x) * b.fx + (p.z - b.z) * b.fz, a = -(p.x - b.x) * b.fz + (p.z - b.z) * b.fx, y = 96, at = (k: number) => ({ x: b.x + b.fx * k, y, z: b.z + b.fz * k });
  return Math.abs(a) > 22 || Math.abs(p.y - y) > 25 ? at(b.id === 'fold' ? Math.min(f, b.from) : f) : at(-90);
}
/** Flat sand under the roll: 0 there, 1 well away from it. */
export const smooth = (x: number, z: number) => ease((Math.max(Math.abs(x - ROLL.x) - ROLL.half, ROLL.z - ROLL.long - 20 - z, z - ROLL.z - 40)) / 110);
/** No far towers here, nor on the way in. */
export const taken = (x: number, z: number, m: number) => BENT.some((b) => { const f = (x - b.x) * b.fx + (z - b.z) * b.fz, a = -(x - b.x) * b.fz + (z - b.z) * b.fx; return f > -m - (Math.abs(a) < 200 + m ? 340 : 60) && f < (b.id === 'fold' ? 560 : b.long) + m && Math.abs(a) < b.half + m; });
