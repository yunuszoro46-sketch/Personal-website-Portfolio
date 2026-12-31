import type { Band } from './band';
import type { Desk } from './desk';

/** What the interface can say. All of it is soft, short and in the key the city is playing in. */
export type Cue = 'start' | 'view' | 'open' | 'close' | 'near' | 'read' | 'offer' | 'go' | 'menu' | 'menuOff' | 'toggle' | 'photo' | 'portal' | 'arrive' | 'star' | 'fall';
/** Each billboard has its own three notes, so a board is known by ear. Steps over middle C, moved onto the chord of the moment. */
const NAMES = [[60, 67, 72], [64, 71, 67], [57, 64, 76], [67, 62, 74], [72, 69, 60], [62, 69, 77], [65, 60, 72], [69, 76, 74], [55, 62, 71]];

export class Touch {
  private last = new Map<Cue, number>(); /** Cues played, for checks. */ played: Record<string, number> = {};
  constructor(private d: Desk, private band: Band) {}

  play(c: Cue, board = 0) {
    const d = this.d, t = d.now + 0.01, s = d.strips.touch, b = this.band, name = NAMES[((board % NAMES.length) + NAMES.length) % NAMES.length];
    // The same sound twice in a row is a rattle, not an answer
    if (t - (this.last.get(c) ?? -9) < 0.09) return; this.last.set(c, t); this.played[c] = (this.played[c] ?? 0) + 1;
    const bell = (at: number, near: number, v: number, pan = 0, len = 1.4) => b.glass(t + at, b.tone(near), v, pan, s.in, len, s.send);
    switch (c) {
      case 'start': this.air(200, 2600, 2.2, 0.05, 1.7); [50, 57, 62, 69, 76].forEach((n, i) => bell(1.6 + i * 0.09, n, 0.5 - i * 0.05, i * 0.25 - 0.5, 4)); this.low(1.62, 62, 31, 2.4, 0.26); break;
      case 'view': this.air(900, 340, 0.26, 0.026, 0.1); this.tick(0.02, 1500, 0.022); this.tick(0.2, 980, 0.03); bell(0.2, 74, 0.16, 0, 0.7); break;
      case 'open': this.air(260, 1900, 0.5, 0.036, 0.32); name.forEach((n, i) => bell(0.1 + i * 0.11, n, 0.44, i * 0.3 - 0.3, 2.4)); this.low(0.08, 82, 48, 0.6, 0.1); break;
      case 'close': this.air(1700, 240, 0.42, 0.03, 0.06); bell(0.03, name[2], 0.22, 0.2, 0.9); bell(0.13, name[0], 0.26, -0.2, 1.4); break;
      case 'near': bell(0, name[0] + 12, 0.17, -0.2, 1.8); bell(0.16, name[1] + 12, 0.13, 0.2, 2.2); break;
      case 'read': bell(0, 79, 0.16, 0, 1.6); bell(0.12, 86, 0.12, 0, 2); break;
      case 'offer': this.air(420, 900, 0.9, 0.018, 0.5); bell(0.2, 62, 0.22, 0, 1.6); break;
      case 'go': this.tick(0, 1150, 0.03); bell(0.03, 67, 0.24, -0.1, 0.9); bell(0.13, 74, 0.24, 0.1, 1.3); break;
      case 'menu': this.tick(0, 1300, 0.024); this.air(700, 1500, 0.2, 0.02, 0.12); bell(0.04, 72, 0.16, 0, 0.8); break;
      case 'menuOff': this.tick(0, 900, 0.022); this.air(1300, 600, 0.18, 0.016, 0.03); bell(0.03, 65, 0.14, 0, 0.7); break;
      case 'toggle': this.tick(0, 1250, 0.03); this.tick(0.045, 860, 0.02); break;
      case 'photo': this.tick(0, 2100, 0.034); this.air(3200, 1500, 0.07, 0.05, 0.01); this.tick(0.085, 1400, 0.03); this.air(1900, 700, 0.12, 0.04, 0.02, 0.09); break;
      case 'portal': this.air(160, 3000, 1.1, 0.12, 0.95); this.low(0, 44, 116, 1.05, 0.16); [57, 64, 71, 78].forEach((n, i) => bell(0.12 * i, n, 0.24, i * 0.4 - 0.6, 2)); break;
      case 'arrive': this.air(2600, 180, 2.6, 0.1, 0.05); this.low(0, 74, 33, 2, 0.26); [76, 69, 62].forEach((n, i) => bell(0.25 + i * 0.22, n, 0.22, 0.4 - i * 0.4, 3)); break;
      case 'star': [84, 91, 88].forEach((n, i) => bell(i * 0.13, n, 0.13, 0.3 - i * 0.3, 2.6)); break;
      case 'fall': this.air(900, 70, 3.6, 0.14, 1.4); this.low(0, 96, 27, 4.2, 0.3); break;
    }
  }
  private air(from: number, to: number, len: number, v: number, peak: number, wait = 0) {
    const d = this.d, t = d.now + 0.01 + wait, n = d.source(d.noise), f = d.filter('bandpass', from, 0.9), g = d.gain(0); f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.max(0.006, Math.min(peak, len * 0.95))); g.gain.linearRampToValueAtTime(0, t + len); n.connect(f).connect(g); g.connect(d.strips.touch.in); const w = d.gain(0.5); g.connect(w).connect(d.strips.touch.send); d.once([n], [f, g, w], t, t + len + 0.02);
  }
  private tick(at: number, f: number, v: number) { const d = this.d, t = d.now + 0.01 + at, o = d.osc('triangle', f), g = d.gain(0); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.025); d.swell(g, t, 0.0015, v, t + 0.035); o.connect(g).connect(d.strips.touch.in); d.once([o], [g], t, t + 0.04); }
  private low(at: number, from: number, to: number, len: number, v: number) { const d = this.d, t = d.now + 0.01 + at, o = d.osc('sine', from), g = d.gain(0); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * 0.8); d.swell(g, t, Math.min(0.06, len * 0.2), v * 0.6, t + len); o.connect(g).connect(d.strips.touch.in); d.once([o], [g], t, t + len + 0.01); }
}
