import { clearPath, type City } from './city';
import { heading, type Car } from './flight';
import { dist, type V3 } from './math';

export interface Shot { at: V3; look: V3; fov: number; /** True on the first frame of a new shot. */ cut: boolean }
type Kind = 'kerb' | 'wheel' | 'crane' | 'front' | 'follow';
const ORDER: Kind[] = ['front', 'kerb', 'wheel', 'crane', 'kerb', 'follow'];

/** A camera crew: picks a place, holds the shot while the car goes by, then cuts to the next. */
export class FilmCrew {
  private n = -1; private kind: Kind = 'front'; private side = 1; private age = 99; private spot: V3 = { x: 0, y: 0, z: 0 };

  private pose(kind: Kind, c: Car, side: number, age: number): V3 {
    const f = heading(c.yaw), go = (ahead: number, right: number, up: number): V3 => ({ x: c.pos.x + f.x * ahead - f.z * right, y: Math.max(0.9, c.pos.y + up), z: c.pos.z + f.z * ahead + f.x * right });
    const lead = Math.max(0, c.speed);
    if (kind === 'kerb') return go(18 + lead * 1.1, side * 11, -0.6);
    if (kind === 'crane') return go(24 + lead * 0.9, side * 16, 30);
    if (kind === 'front') return go(12.5 - age * 0.35, side * (3.4 - age * 0.25), -0.5);
    if (kind === 'wheel') return go(1.5 + age * 0.35, side * 7, -0.4);
    return go(-19 + age * 0.5, side * 2, 6.5);
  }
  /** The world has been moved under the camera (once round the planet). */
  shift(d: { x: number; z: number }) { this.spot = { x: this.spot.x + d.x, y: this.spot.y, z: this.spot.z + d.z }; }
  update(dt: number, c: Car, city: City): Shot {
    this.age += dt;
    const still = this.kind === 'kerb' || this.kind === 'crane', eye = { ...c.pos, y: c.pos.y + 1 };
    let at = still ? this.spot : this.pose(this.kind, c, this.side, this.age), cut = false;
    const over = this.age > (still ? 9 : 7) || (still && dist(at, c.pos) > 130) || (this.age > 0.6 && !clearPath(city, eye, at, 0.4));
    if (over) {
      cut = true; this.age = 0;
      for (let t = 0; t < ORDER.length * 2; t++) {
        this.n = (this.n + 1) % ORDER.length; this.side = -this.side; this.kind = ORDER[this.n];
        at = this.pose(this.kind, c, this.side, 0);
        if (clearPath(city, eye, at, 0.8)) break;
      }
      this.spot = at;
    }
    const f = heading(c.yaw), ahead = this.kind === 'follow' ? 14 : this.kind === 'wheel' ? 3 : 0;
    const d = dist(at, c.pos);
    return { at, look: { x: c.pos.x + f.x * ahead, y: c.pos.y + (this.kind === 'follow' ? 2 : 0.9), z: c.pos.z + f.z * ahead }, fov: still ? Math.max(20, 52 - d * 0.3) : 44, cut };
  }
}
