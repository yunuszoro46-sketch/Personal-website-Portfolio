import { describe, expect, it } from 'vitest';
import { buildCity } from '../src/core/city';
import { BOOST, driveTo, heading, newCar, stepCar } from '../src/core/flight';
import { DROWNED, keepIn, landAt, PYRAMIDS, regionAt, SPONGE, wayHome } from '../src/core/outland';
import { CEILING } from '../src/core/plan';
import { CENTRE, comeRound, CURVE, dropAt, fromCentre, hiddenFrom, LAND, openSea, ROUND, swift } from '../src/core/planet';
import { SCULPTURES } from '../src/core/sculptures';
import { bend, FLAT } from '../src/world/planet';

const city = buildCity(), at = (a: number, d: number) => ({ x: CENTRE.x + Math.cos(a) * d, z: CENTRE.z + Math.sin(a) * d });
/** Is a point `h` high and `d` away hidden behind the ground, for an eye `y` high? */
const hidden = (y: number, d: number, h: number) => { for (let s = 10; s < d; s += 10) if (-dropAt(s) > y + ((h - dropAt(d) - y) * s) / d) return true; return false; };

describe('the small planet', () => {
  it('is flat close by and round far away', () => {
    expect(dropAt(0)).toBe(0); expect(dropAt(CURVE.flat)).toBe(0); expect(dropAt(1500)).toBeGreaterThan(80); expect(dropAt(3000)).toBeGreaterThan(1000);
  });
  it('has nothing but open sea round the land', () => {
    for (const s of SCULPTURES) expect(fromCentre(s.x, s.z) + s.r, s.shape.id).toBeLessThan(LAND + 80);
    for (const p of [...PYRAMIDS, ...DROWNED, { ...SPONGE }]) expect(fromCentre(p.x, p.z) + p.r).toBeLessThan(LAND);
    for (let a = 0; a < 6.28; a += 0.05) for (const d of [3500, 5000, ROUND]) { const p = at(a, d); expect(landAt(p.x, p.z)).toBe(0); expect(regionAt(p.x, p.z)).toBe('sea'); }
    expect(openSea(0, 0)).toBe(0); expect(openSea(at(1, ROUND).x, at(1, ROUND).z)).toBe(1);
  });
  it('hides the land below the horizon before the car comes round, even from the highest point', () => {
    for (const y of [3, 60, 300, CEILING]) { expect(hidden(y, ROUND - LAND, 0)).toBe(true); expect(hidden(y, ROUND - 3000, 330), `${y}`).toBe(true); }
    expect(hidden(3, 800, 5)).toBe(false);
  });
  it('knows from where the city cannot be seen', () => {
    for (const y of [3, 60, 300, CEILING]) for (const h of [100, 640]) { const d = hiddenFrom(y, h); expect(hidden(y, d + 60, h), `${y} ${h}`).toBe(true); expect(hidden(y, d - 60, h), `${y} ${h}`).toBe(false); }
    for (const b of city.boxes) expect(b.y1 ?? 0).toBeLessThan(640);
  });
  it('puts the car on the far side of the same straight line', () => {
    for (let a = 0; a < 6.28; a += 0.3) for (let t = -1.5; t <= 1.5; t += 0.25) {
      const p = at(a, ROUND + 2), f = { x: Math.cos(a + t), z: Math.sin(a + t) }, m = comeRound(p, f.x, f.z)!; expect(m).toBeTruthy(); const q = { x: p.x + m.x, z: p.z + m.z };
      expect(fromCentre(q.x, q.z)).toBeCloseTo(ROUND + 2); expect(m.x * f.z - m.z * f.x).toBeCloseTo(0); expect(comeRound(q, f.x, f.z)).toBeNull();
    }
    expect(comeRound({ x: 0, z: 0 }, 1, 0)).toBeNull();
  });
  it('brings a car that only ever goes straight back to where it started, in about a minute and a half', () => {
    for (const yaw of [0.4, 2, -1.1, -2.7]) {
      const c = newCar(); c.pos = { x: 0, y: 820, z: 0 }; c.yaw = yaw; c.speed = BOOST; const f = heading(yaw); let t = 0, gone = 0, round = 0;
      for (; t < 200 && !(round && gone > 0); t += 1 / 60) {
        const b = { ...c.pos }; stepCar(c, { steer: 0, throttle: 1, lift: 0, boost: true }, city, 1 / 60); gone += (c.pos.x - b.x) * f.x + (c.pos.z - b.z) * f.z;
        const m = comeRound(c.pos, f.x, f.z); if (m) { c.pos.x += m.x; c.pos.z += m.z; gone += m.x * f.x + m.z * f.z; round++; }
      }
      expect(round).toBe(1); expect(c.yaw).toBeCloseTo(yaw); expect(Math.hypot(c.pos.x, c.pos.z)).toBeLessThan(8); expect(t).toBeLessThan(100); expect(t).toBeGreaterThan(30);
    }
  });
  it('is fast only over the open sea and above the roofs', () => { expect(swift({ x: 0, y: 5, z: 0 })).toBe(1); expect(swift({ x: 1500, y: 300, z: 300 })).toBe(1); expect(swift({ ...at(2, 6000), y: 5 })).toBeGreaterThan(3); });
  it('keeps every point on it', () => { const p = { x: 99999, y: 5, z: 0 }; expect(keepIn(p)).toBe(true); expect(keepIn(p)).toBe(false); expect(keepIn({ x: 6000, y: 700, z: 0 })).toBe(false); });
  it('lets the autopilot come home from the far side', () => {
    for (const a of [0, 1.6, 3.1, 4.7]) { const c = newCar(), p = at(a, ROUND - 20); c.pos = { x: p.x, y: 4, z: p.z }; c.yaw = 1; let n = 0; for (; n < 60 * 150 && wayHome(c.pos); n++) stepCar(c, driveTo(c, wayHome(c.pos)!, 400), city, 1 / 60); expect(wayHome(c.pos), `${a}`).toBeNull(); }
  });
});

describe('bending the picture', () => {
  const V = 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  it('bends what stands on the ground', () => { const s = bend(V); expect(s).toContain('void onFlat(){'); expect(s.match(/void main\(\)/g)).toHaveLength(1); });
  it('leaves the sky, flat screens, other spaces and colours alone', () => { for (const s of [V.replace('1.); }', '1.); gl_Position = gl_Position.xyww; }'), FLAT + V, 'void main(){ gl_Position = vec4(position, 1.); }', 'void main(){ gl_FragColor = vec4(1.); }']) expect(bend(s)).toBe(s); });
});
