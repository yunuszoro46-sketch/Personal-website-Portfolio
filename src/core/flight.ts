import { clearPath, collide, type City } from './city';
import { clamp, damp, lerp, wrapAngle, type V3 } from './math';
import { swift } from './planet';
import { unbend } from './bent';
import { bump } from './craft';
import { ceilingAt, keepIn, landAt, splash, stones } from './outland';

/** All inputs run from -1 to 1. Let go of everything and the car hovers in place. */
export interface Controls { steer: number; throttle: number; lift: number; boost: boolean }
export interface Car { pos: V3; yaw: number; yawRate: number; /** Pedal position after the driver's foot has caught up. */ push: number; speed: number; climb: number; pitch: number; roll: number }

export const CRUISE = 44, BOOST = 100, REVERSE = 14, CLIMB = 26;
export const RADIUS = 3.4;
/** Lowest the car's centre goes: wheels on the road. */
export const FLOOR = 1.6;
/** 1 with the wheels on the road, 0 in the air. */
export const grounded = (c: Car) => clamp(1 - (c.pos.y - landAt(c.pos.x, c.pos.z) - FLOOR) / 2.6, 0, 1);

export const newCar = (): Car => ({ pos: { x: 9, y: FLOOR, z: 640 }, yaw: 0, yawRate: 0, push: 0, speed: 0, climb: 0, pitch: 0, roll: 0 });
export const idle = (): Controls => ({ steer: 0, throttle: 0, lift: 0, boost: false });

/** Yaw 0 looks toward -z; positive yaw turns right. */
export const heading = (yaw: number): V3 => ({ x: Math.sin(yaw), y: 0, z: -Math.cos(yaw) });

export interface StepResult { hit: V3 | null; edge: boolean }

export function stepCar(c: Car, k: Controls, city: City, dt: number): StepResult {
  const top = k.throttle > 0 ? (k.boost ? BOOST * swift(c.pos) : CRUISE) : REVERSE;
  const before = c.speed, road = grounded(c);
  // The pedal eases in, so speed changes start and end softly
  c.push = damp(c.push, clamp(k.throttle, -1, 1) * top, 4.5, dt);
  const braking = c.push * c.speed <= 0 || Math.abs(c.push) < Math.abs(c.speed) * 0.5;
  c.speed = damp(c.speed, c.push, k.throttle === 0 ? 1.4 : braking ? 2.6 : k.boost ? 1.5 : 1.8, dt);
  c.climb = damp(c.climb, clamp(k.lift, -1, 1) * CLIMB, 3.2, dt);
  // Turns tighten at low speed and widen under boost, like a heavy car.
  const grip = 1.25 - 0.45 * clamp(Math.abs(c.speed) / BOOST, 0, 1);
  // On the road a standing car cannot turn on the spot
  const turning = lerp(1, clamp(c.speed / 9, -1, 1), road);
  c.yawRate = damp(c.yawRate, clamp(k.steer, -1, 1) * 1.45 * grip * turning, 4.2, dt);
  c.yaw = wrapAngle(c.yaw + c.yawRate * dt);
  const accel = (c.speed - before) / Math.max(dt, 1e-4);
  // In the air it banks into a turn; on its springs it leans out of one, squats and dives
  const lean = clamp(Math.abs(c.speed) / CRUISE, 0, 1);
  c.roll = damp(c.roll, c.yawRate * lerp(-(0.12 + 0.36 * lean), 0.075 * lean, road), 4.5, dt);
  c.pitch = damp(c.pitch, clamp(c.climb * 0.012 * (1 - road) + accel * lerp(-0.0022, 0.0016, road), -0.3, 0.3), 5, dt);

  const f = heading(c.yaw);
  const total = Math.hypot(c.speed, c.climb) * dt;
  const n = Math.max(1, Math.ceil(total / (RADIUS * 0.7)));
  let hit: V3 | null = null;
  for (let i = 0; i < n; i++) {
    const s = dt / n;
    c.pos.x += f.x * c.speed * s; c.pos.y += c.climb * s; c.pos.z += f.z * c.speed * s;
    // Where two walls meet, leaving one can mean entering the other
    for (let t = 0; t < 3; t++) { const h = collide(city, c.pos, RADIUS); if (!h) break; hit = h; }
    hit = splash(c.pos, RADIUS) ?? stones(c.pos, RADIUS) ?? unbend(c.pos, RADIUS) ?? bump(c.pos, RADIUS) ?? hit;
  }
  if (hit?.y === -1) c.climb = Math.min(c.climb, 0);
  if (hit && hit.y === 0) {
    c.speed *= Math.exp(-3 * dt);
    if (c.speed > 2) {
      // Slide along the wall instead of sticking to it.
      const wall = hit.x !== 0 ? (f.z < 0 ? 0 : Math.PI) : f.x > 0 ? Math.PI / 2 : -Math.PI / 2;
      c.yaw = wrapAngle(c.yaw + clamp(wrapAngle(wall - c.yaw), -2.4 * dt, 2.4 * dt));
    }
  }
  const edge = keepIn(c.pos), low = landAt(c.pos.x, c.pos.z) + FLOOR, high = ceilingAt(c.pos.x, c.pos.z);
  if (c.pos.y < low) { c.pos.y = low; c.climb = Math.max(c.climb, 0); }
  if (c.pos.y > high) { c.pos.y = Math.max(high, c.pos.y - 40 * dt); c.climb = Math.min(c.climb, 0); }
  return { hit, edge };
}

/** Autopilot: drive toward `aim`; `left` is the distance still to go to the final stop. */
export function driveTo(c: Car, aim: V3, left: number): Controls {
  const err = wrapAngle(Math.atan2(aim.x - c.pos.x, -(aim.z - c.pos.z)) - c.yaw);
  const straight = clamp(1 - Math.abs(err) / 0.9, 0, 1);
  const near = Math.hypot(aim.x - c.pos.x, aim.z - c.pos.z);
  const boost = left > 170 && near > 120 && Math.abs(err) < 0.12;
  const most = boost ? BOOST * swift(c.pos) : CRUISE;
  // Slow down for the next corner and for the stop; brake when the road bends away
  const want = Math.min(most, 12 + near * 0.55, 5 + left * 0.75) * straight;
  return {
    steer: clamp(err * 2.4 - c.yawRate * 0.3, -1, 1),
    throttle: want < c.speed - 6 ? -0.6 : clamp(want / most, 0, 1),
    lift: clamp((aim.y - c.pos.y) * 0.12, -1, 1),
    boost,
  };
}

/** Hover on the spot, turning to face `target`. */
export function park(c: Car, spot: V3, target: V3): Controls {
  const err = wrapAngle(Math.atan2(target.x - c.pos.x, -(target.z - c.pos.z)) - c.yaw);
  return { steer: clamp(err * 2 - c.yawRate * 0.4, -1, 1), throttle: 0, lift: clamp((spot.y - c.pos.y) * 0.12, -1, 1), boost: false };
}

/** How far back the chase camera may sit before a building gets in the way (0.2 to 1). */
export function cameraFraction(city: City, car: V3, cam: V3): number {
  for (let t = 1; t > 0.2; t -= 0.1) {
    const p = { x: car.x + (cam.x - car.x) * t, y: car.y + (cam.y - car.y) * t, z: car.z + (cam.z - car.z) * t };
    if (clearPath(city, car, p, 0.8)) return t;
  }
  return 0.2;
}
