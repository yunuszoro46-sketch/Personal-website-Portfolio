import { clamp, wrapAngle, type V3 } from './math';

/** The city remembers how you drove. A tape holds where the car was, five times a second. */
export interface Pose extends V3 { yaw: number; pitch: number; roll: number; /** 0 at a place where the car jumped, through a gate or back to zero; 1 elsewhere. */ whole: number }
/** The echo is this far behind: 1:11. */
export const BEHIND = 71;
/** Seconds between two marks on a tape. */
export const STEP = 0.2;
/** How much of a visit is kept for the next one, in seconds of driving. */
export const KEPT = 300;
/** Farther than this in one step is not driving. */
const JUMP = 90, FADE = 0.7;
const NUMBERS = 6;
type From = { pos: V3; yaw: number; pitch: number; roll: number };

const spline = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

export class Tape {
  private d: number[] = []; private first = 0; private left = 0;
  /** `most`: seconds to hold. A full tape forgets its beginning (`rolling`) or stops recording. `still`: also record a parked car. */
  constructor(private most: number, private rolling: boolean, private still: boolean) {}
  /** Seconds from the start to the last mark, counting what was forgotten. */
  get length() { return Math.max(0, this.first + this.marks - 1) * STEP; }
  private get marks() { return this.d.length / NUMBERS; }

  record(c: From, dt: number) {
    this.left -= dt; if (this.left > 0) return;
    const n = this.marks, i = (n - 1) * NUMBERS, d = this.d;
    if (!this.still && n && Math.hypot(c.pos.x - d[i], c.pos.y - d[i + 1], c.pos.z - d[i + 2]) < 0.4) { this.left = 0; return; }
    this.left = Math.max(this.left + STEP, 0);
    const most = Math.round(this.most / STEP);
    if (n >= most) { if (!this.rolling) return; if (n >= most * 1.5) { const cut = n - most; d.splice(0, cut * NUMBERS); this.first += cut; } }
    // Angles are kept unwound, so going past south does not spin the car round
    const yaw = n ? d[i + 3] + wrapAngle(c.yaw - d[i + 3]) : c.yaw;
    d.push(c.pos.x, c.pos.y, c.pos.z, yaw, c.pitch, c.roll);
  }

  private jump(k: number) {
    const d = this.d, i = k * NUMBERS, j = i + NUMBERS; if (k < 0 || j >= d.length) return false;
    return Math.hypot(d[j] - d[i], d[j + 1] - d[i + 1], d[j + 2] - d[i + 2]) > JUMP;
  }
  /** Where the car was at time `t`, or null when the tape does not reach there. */
  at(t: number): Pose | null {
    const n = this.marks, q = t / STEP - this.first; if (!(q >= 0) || n < 2 || q > n - 1) return null;
    const k = Math.min(Math.floor(q), n - 2), f = q - k, cut = this.jump(k), d = this.d;
    // On both sides of a jump the line goes straight on; in between there is nothing to see
    const lo = cut ? (f < 0.5 ? k : k + 1) : k, hi = cut ? lo : k + 1, before = k > 0 && !this.jump(k - 1) ? k - 1 : k, after = k + 2 < n && !this.jump(k + 1) ? k + 2 : k + 1;
    const v = (o: number) => (cut ? d[lo * NUMBERS + o] : spline(d[before * NUMBERS + o], d[lo * NUMBERS + o], d[hi * NUMBERS + o], d[after * NUMBERS + o], f));
    let whole = cut ? 0 : 1; const reach = Math.ceil(FADE / STEP);
    for (let s = -reach; s <= reach && !cut; s++) if (this.jump(k + s)) whole = Math.min(whole, clamp((s > 0 ? k + s - q : q - (k + s + 1)) * STEP / FADE, 0, 1));
    const ends = this.rolling ? 1 : clamp(Math.min(q, n - 1 - q) * STEP / 1.5, 0, 1);
    return { x: v(0), y: v(1), z: v(2), yaw: v(3), pitch: v(4), roll: v(5), whole: whole * ends };
  }

  /** Small enough to keep in the browser: every second mark, as whole numbers. */
  save(): string {
    const out: number[] = []; for (let k = 0; k < this.marks; k += 2) for (let o = 0; o < NUMBERS; o++) out.push(Math.round(this.d[k * NUMBERS + o] * (o < 3 ? 10 : 100)));
    return out.join();
  }
  /** A saved tape, or null when there is nothing worth playing or it was damaged. */
  static load(raw: string | null): Tape | null {
    if (!raw || raw.length > 200_000) return null;
    const v = raw.split(',').map(Number), n = v.length / NUMBERS;
    if (!Number.isInteger(n) || n < 12 || v.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e6)) return null;
    const t = new Tape(KEPT, false, false), row = (k: number) => v.slice(k * NUMBERS, (k + 1) * NUMBERS).map((x, o) => x / (o < 3 ? 10 : 100));
    for (let k = 0; k < n; k++) {
      const a = row(k); t.d.push(...a); if (k + 1 === n) break;
      const b = row(k + 1), far = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > JUMP;
      t.d.push(...a.map((x, o) => (far ? x : (x + b[o]) / 2))); // the mark that was left out; at a jump the car waits instead
    }
    return t;
  }
}
/** How clearly an echo shows: not on top of you, and not across the whole city. */
export const clarity = (d: number) => clamp((d - 6) / 12, 0, 1) * clamp((900 - d) / 300, 0, 1);
