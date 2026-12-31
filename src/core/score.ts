import { DISTRICT_NAMES, districtAt, type DistrictId } from './districts';
import { regionAt, type Region } from './outland';

/** Every place that has its own music. */
export type Scene = DistrictId | Exclude<Region, 'city'> | 'trip';
export const SCENES = [...(Object.keys(DISTRICT_NAMES) as DistrictId[]), 'desert', 'shore', 'trip'] as Scene[];

export const sceneAt = (x: number, z: number, riding = false): Scene => {
  if (riding) return 'trip';
  const r = regionAt(x, z); return r === 'city' ? districtAt(x, z) : r;
};

/** Seconds in a new place before its music starts: crossing a corner should not change the song. */
export const SETTLE = 2.5;
/** Seconds for one song to melt into the next. */
export const MELT = 10;
/** Seconds a song takes to fade away at its end and to come back at its start, so it never jumps when it repeats. */
export const EDGE = 5;
export const edge = (t: number, length: number) => { if (!(length > EDGE * 3)) return 1; const k = Math.min(1, Math.max(0, Math.min(t, length - t) / EDGE)); return Math.sin((k * Math.PI) / 2); };

/** Remembers which place the ear is in; a trip starts at once. */
export class Ear {
  scene: Scene = 'boulevard'; private next: Scene = 'boulevard'; private held = 0;
  update(now: Scene, dt: number): Scene {
    if (now !== this.next) { this.next = now; this.held = 0; } else this.held += dt;
    if (this.next !== this.scene && (this.held >= SETTLE || now === 'trip')) this.scene = this.next;
    return this.scene;
  }
}

/** Loudness of the new and the old song, `k` 0 to 1 through the change. Together they always carry the same power. */
export const melt = (k: number): [number, number] => { const a = Math.min(1, Math.max(0, k)) * Math.PI / 2; return [Math.sin(a), Math.cos(a)]; };
