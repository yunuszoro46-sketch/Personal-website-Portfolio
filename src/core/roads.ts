import type { Car } from './flight';
import { clamp, damp, rng } from './math';

/** Ordinary cars on the boulevard. They keep their lane, keep their distance, and stop for you. */
export interface RoadCar { x: number; z: number; dir: 1 | -1; speed: number; cruise: number; seed: number }

export const ROAD_NORTH = -444, ROAD_SOUTH = 900;
const LANES = [17.2, 28.8, 40.4], LONG = 5.4, WIDE = 2.6;

export function makeRoad(count: number, seed = 5): RoadCar[] {
  const r = rng(seed), out: RoadCar[] = [];
  const per = Math.ceil(count / 6), gap = (ROAD_SOUTH - ROAD_NORTH) / per;
  for (let i = 0; i < count; i++) {
    const lane = i % 6, dir = lane < 3 ? -1 : 1;
    out.push({ x: LANES[lane % 3] * -dir, z: ROAD_NORTH + (Math.floor(i / 6) + 0.15 + r() * 0.6) * gap, dir, speed: 12, cruise: 11 + (lane % 3) * -1.5 + r() * 5, seed: r() });
  }
  return out;
}

/** Moves the traffic; pushes the player out of any car they touch and returns true on contact. */
export function stepRoad(cars: RoadCar[], me: Car, dt: number): boolean {
  let touch = false;
  const low = me.pos.y < 4.4;
  for (const c of cars) {
    let room = Infinity;
    for (const o of cars) if (o !== c && o.x === c.x) { const d = (o.z - c.z) * c.dir; if (d > 0) room = Math.min(room, d); }
    if (low && Math.abs(me.pos.x - c.x) < 3.6) { const d = (me.pos.z - c.z) * c.dir; if (d > 0) room = Math.min(room, d - 1); }
    c.speed = damp(c.speed, c.cruise * clamp((room - LONG - 3.5) / 16, 0, 1), room < 16 ? 3.5 : 0.9, dt);
    c.z += c.dir * c.speed * dt;
    if (c.z < ROAD_NORTH) c.z += ROAD_SOUTH - ROAD_NORTH; else if (c.z > ROAD_SOUTH) c.z -= ROAD_SOUTH - ROAD_NORTH;
    if (!low) continue;
    const dx = me.pos.x - c.x, dz = me.pos.z - c.z, ox = WIDE / 2 + 1.6 - Math.abs(dx), oz = LONG / 2 + 2.6 - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    touch = true;
    if (ox < oz) me.pos.x += (Math.sign(dx) || 1) * Math.min(ox, 12 * dt); else me.pos.z += (Math.sign(dz) || 1) * Math.min(oz, 60 * dt);
  }
  return touch;
}
