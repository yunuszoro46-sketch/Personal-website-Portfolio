import { DISTRICT_NAMES, districtAt, type DistrictId } from './districts';
import { regionAt, type Region } from './outland';

/** Every place that has its own music. */
export type Scene = DistrictId | Exclude<Region, 'city' | 'sea'> | 'trip';
export const SCENES = [...(Object.keys(DISTRICT_NAMES) as DistrictId[]), 'desert', 'shore', 'maze', 'trip'] as Scene[];

export const sceneAt = (x: number, z: number, riding = false): Scene => {
  if (riding) return 'trip';
  const r = regionAt(x, z); return r === 'city' ? districtAt(x, z) : r === 'sea' ? 'skyline' : r;
};

/** Seconds in a new place before its music starts: crossing a corner should not change the harmony. */
export const SETTLE = 2.5;

/** Remembers which place the ear is in; a trip starts at once. */
export class Ear {
  scene: Scene = 'boulevard'; private next: Scene = 'boulevard'; private held = 0;
  update(now: Scene, dt: number): Scene {
    if (now !== this.next) { this.next = now; this.held = 0; } else this.held += dt;
    if (this.next !== this.scene && (this.held >= SETTLE || now === 'trip')) this.scene = this.next;
    return this.scene;
  }
}
