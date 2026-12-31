import { rng } from './math';
import type { Scene } from './score';

/**
 * The composer: original music, written bar by bar while you drive, so it never loops. No sound here, only notes.
 * Every place has its own key and its own few chords; the next chord is drawn, not listed. Each note says how much
 * motion it needs (`need`, 0 to 1) before it is played, so standing still leaves only the air of the piece.
 */
export type Part = 'pad' | 'bass' | 'throb' | 'piano' | 'lead' | 'arp' | 'code' | 'kick' | 'brush' | 'hat' | 'iron';
export interface Note { /** beats from the start of the bar */ at: number; len: number; part: Part; midi: number; vel: number; need: number; pan: number }
export interface Chord { name: string; /** pitch class of the root */ root: number; /** pitch classes that make the colour */ tones: number[]; /** pitch classes a melody may use */ scale: number[] }
export interface Bar { n: number; bpm: number; scene: Scene; chord: Chord; /** true in the bar where the harmony moves */ turn: boolean; notes: Note[] }

/** Jazz colours: which notes over the root, and which scale lies on top. */
const QUALITY = {
  m9: { tones: [0, 3, 7, 10, 14], scale: [0, 2, 3, 5, 7, 9, 10] },
  m11: { tones: [0, 3, 10, 14, 17], scale: [0, 2, 3, 5, 7, 10] },
  m69: { tones: [0, 3, 7, 9, 14], scale: [0, 2, 3, 5, 7, 9] },
  maj9: { tones: [0, 4, 7, 11, 14], scale: [0, 2, 4, 7, 9, 11] },
  lyd: { tones: [0, 4, 11, 14, 18], scale: [0, 2, 4, 6, 7, 9, 11] },
  sus: { tones: [0, 5, 10, 14, 21], scale: [0, 2, 5, 7, 9, 10] },
  phr: { tones: [0, 5, 7, 10, 13], scale: [0, 5, 7, 8, 10] },
  alt: { tones: [0, 4, 10, 13, 20], scale: [0, 1, 4, 8, 10] },
  open: { tones: [0, 7, 14, 19], scale: [0, 2, 7, 9] },
} as const;
type Quality = keyof typeof QUALITY;

export interface Mood {
  key: number; bpm: number; /** [semitones over the key, quality, which chords may follow] */ chords: [number, Quality, number[]][];
  piano: number; lead: number; /** a muted horn, or a slow analogue line */ voice: 'horn' | 'wire'; arp: number; code: number; iron: number; beat: number; /** how open the pads are, 0..1 */ light: number;
}
export const MOODS: Record<Scene, Mood> = {
  // D minor at night, the home key
  boulevard: { key: 2, bpm: 68, chords: [[0, 'm9', [1, 2, 4]], [8, 'lyd', [2, 3, 0]], [5, 'm9', [3, 1, 5]], [7, 'alt', [0, 0, 4]], [3, 'maj9', [2, 5, 1]], [10, 'sus', [0, 4]]], piano: 0.55, lead: 0.5, voice: 'horn', arp: 0.5, code: 0.2, iron: 0.1, beat: 1, light: 0.5 },
  // Sunset and falling leaves: the same key from its bright side
  memory: { key: 10, bpm: 62, chords: [[0, 'lyd', [1, 2]], [4, 'm9', [2, 3, 0]], [9, 'm9', [3, 4]], [2, 'm9', [4, 0]], [7, 'sus', [0, 1]]], piano: 0.85, lead: 0.4, voice: 'horn', arp: 0.2, code: 0.1, iron: 0, beat: 0.6, light: 0.6 },
  // Storm and engines
  machine: { key: 0, bpm: 72, chords: [[0, 'm11', [1, 2, 3]], [1, 'lyd', [0, 3]], [8, 'maj9', [3, 0]], [7, 'phr', [0, 0, 1]]], piano: 0.2, lead: 0.5, voice: 'wire', arp: 0.7, code: 0.3, iron: 1, beat: 1, light: 0.35 },
  // Snow, green code, far below
  underground: { key: 9, bpm: 66, chords: [[0, 'm69', [1, 2]], [5, 'm9', [2, 3]], [8, 'lyd', [0, 3]], [4, 'phr', [0]]], piano: 0.35, lead: 0.25, voice: 'wire', arp: 0.55, code: 1, iron: 0.4, beat: 0.8, light: 0.3 },
  // Open sky
  skyline: { key: 7, bpm: 64, chords: [[0, 'lyd', [1, 2, 3]], [2, 'sus', [2, 0]], [9, 'm11', [3, 0]], [4, 'm9', [1, 0]]], piano: 0.5, lead: 0.6, voice: 'wire', arp: 0.45, code: 0.25, iron: 0, beat: 0.7, light: 0.75 },
  desert: { key: 4, bpm: 58, chords: [[0, 'open', [1, 2]], [1, 'lyd', [0, 0, 2]], [10, 'm9', [0, 1]]], piano: 0.15, lead: 0.7, voice: 'wire', arp: 0.15, code: 0.05, iron: 0.15, beat: 0.4, light: 0.45 },
  shore: { key: 5, bpm: 58, chords: [[0, 'maj9', [1, 2]], [9, 'm11', [2, 3]], [2, 'm9', [3, 0]], [10, 'lyd', [0, 0, 1]]], piano: 0.8, lead: 0.35, voice: 'horn', arp: 0.2, code: 0.05, iron: 0, beat: 0.35, light: 0.65 },
  // Going round and round: every chord is a minor third from the last
  maze: { key: 6, bpm: 60, chords: [[0, 'm9', [1, 3]], [3, 'lyd', [2, 0]], [6, 'm69', [3, 1]], [9, 'lyd', [0, 2]]], piano: 0.5, lead: 0.3, voice: 'wire', arp: 0.35, code: 0.4, iron: 0.1, beat: 0.4, light: 0.4 },
  trip: { key: 2, bpm: 50, chords: [[0, 'open', [1, 2]], [8, 'lyd', [2, 3]], [3, 'maj9', [3, 0]], [10, 'open', [0, 1]]], piano: 0.3, lead: 0.8, voice: 'wire', arp: 0.3, code: 0.3, iron: 0, beat: 0, light: 0.85 },
};

const pc = (n: number) => ((n % 12) + 12) % 12;
/** The note with one of these pitch classes that is nearest to `to`, inside lo..hi. */
export function nearest(to: number, classes: readonly number[], lo: number, hi: number): number {
  let best = -1, far = 99; for (let m = lo; m <= hi; m++) if (classes.includes(pc(m))) { const d = Math.abs(m - to); if (d < far) { far = d; best = m; } }
  return best;
}
/** The one tune the city keeps humming: a rise that does not quite arrive, then a slow way down. Steps over the chord: 5, 1, 2, then 7, 5. */
const THEME: [at: number, len: number, step: number][] = [[0.5, 1.4, 7], [2, 0.9, 12], [3, 3.6, 14], [7, 0.9, 10], [8, 5, 7]];
const CELLS: number[][] = [[1.5, 0.5, 2], [1, 1, 2.5], [2 / 3, 2 / 3, 2 / 3, 2.5], [3], [0.5, 0.5, 3], [1.5, 1.5, 3], [1, 0.5, 0.5, 2]];
/** What a stretch of eight bars is about. The mood's own numbers are multiplied by these. */
const SECTIONS = { air: { piano: 0.25, lead: 0, arp: 0, beat: 0.35 }, piano: { piano: 1.3, lead: 0.15, arp: 0.3, beat: 0.8 }, line: { piano: 0.35, lead: 1.4, arp: 0.5, beat: 1 }, motion: { piano: 0.4, lead: 0.5, arp: 1.5, beat: 1 }, theme: { piano: 0.5, lead: 0, arp: 0.5, beat: 0.8 } } as const;
type Section = keyof typeof SECTIONS;
const AFTER: Record<Section, Section[]> = { air: ['piano', 'theme', 'motion'], piano: ['line', 'motion', 'air'], line: ['air', 'motion', 'piano'], motion: ['line', 'piano', 'theme'], theme: ['motion', 'air', 'line'] };

export class Composer {
  private r: () => number; private n = 0; private at = 0; private left = 0; private scene: Scene | null = null; private bpm = 68;
  private voices = [53, 57, 60, 64, 69]; private tune = 72; private low = 62; private section: Section = 'air'; private chord!: Chord; private theme = -1;
  constructor(seed = 1) { this.r = rng(seed); }

  static chordOf(scene: Scene, i: number): Chord {
    const m = MOODS[scene], [up, q] = m.chords[i], root = pc(m.key + up);
    return { name: `${root}${q}`, root, tones: QUALITY[q].tones.map((t) => pc(root + t)), scale: QUALITY[q].scale.map((t) => pc(root + t)) };
  }

  next(scene: Scene): Bar {
    const r = this.r, m = MOODS[scene], n = this.n++, notes: Note[] = [], moved = scene !== this.scene;
    const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)], some = (p: number) => r() < p;
    const put = (part: Part, at: number, len: number, midi: number, vel: number, need = 0, pan = 0) => { notes.push({ part, at, len, midi, vel, need, pan }); };
    // Tempo leans toward the new place a little each bar
    this.bpm += Math.max(-2, Math.min(2, m.bpm - this.bpm));
    if (n % 8 === 0 && n) { this.section = pick(AFTER[this.section]); this.theme = this.section === 'theme' ? 0 : -1; }
    const turn = moved || this.left <= 0;
    if (turn) {
      this.at = moved ? 0 : pick(m.chords[this.at][2]); this.scene = scene; this.left = some(0.3) ? 3 : 2; this.chord = Composer.chordOf(scene, this.at);
      this.voices = lead(this.voices, this.chord);
      const len = this.left * 4; this.voices.forEach((v, i) => put('pad', i * 0.06, len, v, 0.62 + 0.1 * (i === this.voices.length - 1 ? 1 : 0), 0, (i / (this.voices.length - 1)) * 1.2 - 0.6));
    }
    this.left--;
    const c = this.chord, s = SECTIONS[this.section], root = nearest(38, [c.root], 32, 43), fifth = c.tones.includes(pc(c.root + 7)) ? root + 7 : root + 12;

    // --- low: one long note, then plucked answers when the car moves
    if (turn) put('bass', 0, this.left * 4 + 4, root, 0.8);
    if (some(0.75)) { put('throb', 0, 1.2, root, 0.75, 0.16); if (some(0.6)) put('throb', 2.5, 0.8, some(0.5) ? root + 12 : fifth, 0.5, 0.24); if (some(0.45)) put('throb', 3.5, 0.45, nearest(root + 5, c.scale, root, root + 12), 0.45, 0.4); }
    for (let i = 0; i < 8; i++) if (i % 2) put('throb', i / 2, 0.3, root, 0.34 + 0.08 * r(), 0.62);

    // --- a little time-keeping: felt, brushes, and a cold ring where the machines are
    if (m.beat) {
      const b = m.beat * s.beat; put('kick', 0, 0.4, 34, 0.8 * b, 0.3); if (some(0.6)) put('kick', 2.5 + (some(0.3) ? 0.25 : 0), 0.4, 34, 0.55 * b, 0.42); if (some(0.25)) put('kick', 1.75, 0.3, 34, 0.35 * b, 0.68);
      put('brush', 2, 0.6, 60, 0.6 * b, 0.36, 0.12); if (some(0.35)) put('brush', 3.67, 0.3, 60, 0.26 * b, 0.5, -0.2);
      for (let i = 0; i < 4; i++) { put('hat', i + 0.67, 0.12, 80, (0.3 + 0.2 * r()) * b, 0.52, 0.3); if (some(0.4)) put('hat', i, 0.1, 80, 0.18 * b, 0.74, -0.3); }
      if (m.iron) for (const at of [1.5, 3.25]) if (some(m.iron * 0.5)) put('iron', at, 0.8, 50 + Math.floor(r() * 9), (0.3 + 0.3 * r()) * b, 0.28, r() * 1.4 - 0.7);
    }

    // --- a quiet pattern that runs with the road
    if (some(m.arp * s.arp * 1.2)) {
      const up = c.tones.map((t) => nearest(60 + ((t * 5) % 12), [t], 55, 76)).sort((a, b) => a - b), hop = pick([3, 5, 7]);
      for (let i = 0; i < 16; i++) { const k = (i * hop) % 16; if (k < 9) put('arp', i / 4, 0.22, up[(i * hop) % up.length] + (k === 0 ? 12 : 0), 0.3 + 0.25 * (i % 4 === 0 ? 1 : 0) + 0.1 * r(), 0.22 + (k / 9) * 0.5, Math.sin(i * 0.8) * 0.55); }
    }

    // --- the city's own tune, over three bars and a half, first on the piano, later in the voice of the place
    if (this.theme >= 0 && this.theme < 4) {
      const from = this.theme * 4, voice: Part = this.theme === 0 && n % 3 === 0 ? 'lead' : 'piano';
      for (const [at, len, step] of THEME) if (at >= from && at < from + 4) put(voice, at - from, len, nearest(62 + step, c.scale, 60, 84), 0.55);
      this.theme++; if (this.theme >= 4) this.theme = -1;
    } else if (some(m.piano * s.piano * 0.62)) {
      // A few notes, then silence. The last one is a note of the chord and is left to ring
      let at = pick([0, 0.5, 1, 1.5]); const cell = pick(CELLS); this.tune = nearest(this.tune + (this.tune > 74 ? -5 : 4) * r(), c.tones, 62, 82);
      cell.forEach((len, i) => {
        if (i) { const down = some(0.62) ? -1 : 1, jump = some(0.18) ? 5 : 2; this.tune = nearest(this.tune + down * jump, i === cell.length - 1 ? c.tones : c.scale, 60, 84); }
        if (at < 4) put('piano', at, len + (i === cell.length - 1 ? 2 : 0.3), this.tune, 0.4 + 0.22 * r() + (i === 0 ? 0.08 : 0), 0, -0.15); at += len;
      });
      // The left hand: only the two notes that say which chord it is
      if (some(0.45)) for (const t of [c.tones[1], c.tones[c.tones.length > 4 ? 3 : 2]]) put('piano', 0, 3, nearest(54, [t], 48, 60), 0.26, 0, -0.3);
    }

    if (some(m.lead * s.lead * 0.5) && this.theme < 0) {
      let at = pick([0, 1, 2]); this.low = nearest(this.low + 6 * (r() - 0.5), c.tones, 57, 74);
      for (let i = 0, k = 1 + Math.floor(r() * 3); i < k && at < 4; i++) { const len = pick([1.5, 2, 3]); put('lead', at, len, this.low, 0.4 + 0.15 * r(), 0, 0.22); at += len; this.low = nearest(this.low + (some(0.6) ? -2 : 3), i === k - 2 ? c.tones : c.scale, 57, 76); }
    }

    // --- code: a handful of glass seeds, falling
    if (some(m.code * 0.4)) { const k = 4 + Math.floor(r() * 6), from = r() * 2.5, side = r() * 1.6 - 0.8; for (let i = 0; i < k; i++) put('code', from + i * 0.17 + r() * 0.05, 0.3, nearest(98 - i * 2.3 + r() * 4, c.scale, 79, 103), 0.18 + 0.2 * r(), 0, side + (r() - 0.5) * 0.3); }
    return { n, bpm: this.bpm, scene, chord: c, turn, notes: notes.sort((a, b) => a.at - b.at) };
  }
}

/** Five upper voices, each moving as little as it can. No two on the same note, none too close at the bottom. */
export function lead(from: number[], c: Chord): number[] {
  const out: number[] = [], want = [...c.tones];
  for (const v of from) {
    const free = want.length ? want : c.tones; let best = -1, far = 99;
    for (let m = 50; m <= 74; m++) if (free.includes(pc(m)) && !out.includes(m) && !out.some((o) => Math.abs(o - m) < (m < 57 ? 3 : 2) && Math.abs(o - m) > 0 && m < 60)) { const d = Math.abs(m - v) + (m < 53 ? 1 : 0); if (d < far) { far = d; best = m; } }
    if (best < 0) continue; out.push(best); const i = want.indexOf(pc(best)); if (i >= 0) want.splice(i, 1);
  }
  return out.sort((a, b) => a - b);
}
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
