import { Composer, MOODS, hz, nearest, type Bar, type Chord, type Note } from '../core/composer';
import { Ear, type Scene } from '../core/score';
import type { Desk } from './desk';

/** Seconds a note is handed over before it sounds: long enough to survive a slow frame. */
const AHEAD = 0.4;
type Layer = 'pad' | 'low' | 'keys' | 'lead' | 'arp' | 'code' | 'beat';

/** Plays what the composer writes. The car's motion opens and closes the layers; the notes themselves never stop. */
export class Band {
  private write: Composer; private ear = new Ear(); private bar: Bar | null = null; private start = 0; private i = 0; private heat = 0; private read = 0;
  private bus = {} as Record<Layer, GainNode>; private air: BiquadFilterNode; private breath: GainNode; private echo: DelayNode; private size: GainNode;
  private saw: PeriodicWave; private felt: PeriodicWave[]; private brass: PeriodicWave;
  /** Notes played so far, by instrument, for checks. */ played: Record<string, number> = {};

  constructor(private d: Desk, seed: number) {
    this.write = new Composer(seed); const out = d.strips.music;
    // Held together softly, the way tape does it
    const glue = d.c.createDynamicsCompressor(); glue.threshold.value = -22; glue.knee.value = 20; glue.ratio.value = 2.5; glue.attack.value = 0.03; glue.release.value = 0.5; this.size = d.gain(0.42); glue.connect(this.size).connect(out.in);
    this.air = d.filter('lowpass', 700, 0.9); this.breath = d.gain(1); const sway = d.osc('sine', 0.07), deep = d.gain(0.16), roll = d.osc('sine', 0.043), move = d.gain(420);
    sway.connect(deep).connect(this.breath.gain); roll.connect(move).connect(this.air.detune); sway.start(); roll.start();
    const wet: Record<Layer, number> = { pad: 0.5, low: 0.04, keys: 0.62, lead: 0.7, arp: 0.42, code: 0.9, beat: 0.16 };
    for (const k of Object.keys(wet) as Layer[]) { const g = this.bus[k] = d.gain(k === 'pad' ? 1 : 0), s = d.gain(wet[k]); g.connect(glue); g.connect(s).connect(out.send); }
    this.air.connect(this.breath).connect(this.bus.pad);
    // Two dotted-eighth repeats behind the keys, the line and the pattern
    this.echo = d.c.createDelay(2); this.echo.delayTime.value = 0.66; const back = d.gain(0.34), dark = d.filter('lowpass', 1700), low = d.filter('highpass', 220), side = d.pan(0.35);
    this.echo.connect(dark).connect(low).connect(back).connect(this.echo); low.connect(side).connect(glue); for (const [k, v] of [['keys', 0.2], ['lead', 0.26], ['arp', 0.3]] as const) { const g = d.gain(v); this.bus[k].connect(g).connect(this.echo); }
    this.saw = d.wave(Array.from({ length: 22 }, (_, i) => 1 / (i + 1) ** 1.15)); this.brass = d.wave(Array.from({ length: 16 }, (_, i) => Math.exp(-(((i - 3) / 5) ** 2)) / (1 + i * 0.12)));
    this.felt = [d.wave([1, 0.42]), d.wave([0, 0, 0.3, 0.2, 0.12]), d.wave([0, 0, 0, 0, 0, 0.1, 0.08, 0.05, 0.05, 0.03])];
  }
  get chord(): Chord { return this.bar?.chord ?? Composer.chordOf('boulevard', 0); }
  get scene(): Scene { return this.ear.scene; }
  get tempo() { return this.bar?.bpm ?? 68; }
  /** A note that fits what is playing now: interface sounds are in tune with the city. */
  tone(near: number) { return hz(nearest(near, this.chord.tones, near - 12, near + 12)); }

  /** Every frame. `heat` is how much the car moves, `reading` that a project is open or being looked at. */
  update(scene: Scene, heat: number, reading: number, boost: boolean, dt: number) {
    const d = this.d, now = this.ear.update(scene, dt), m = MOODS[now]; this.heat = heat; this.read = reading;
    const hush = 1 - reading * 0.65, set = (k: Layer, v: number, tc = 0.9) => d.to(this.bus[k].gain, v, tc), open = (from: number, to: number) => { const k = Math.min(1, Math.max(0, (heat - from) / (to - from))); return k * k * (3 - 2 * k); };
    // Small at rest, wide at speed: the city must have room to be heard when the car stops
    d.to(this.size.gain, 0.44 + heat * 0.5, 0.9);
    set('pad', 0.95 - heat * 0.12); set('low', 0.85 + heat * 0.3); set('keys', 1 - heat * 0.35, 1.6); set('lead', 0.95 * (1 - reading * 0.4), 1.6); set('code', 0.8);
    set('arp', open(0.14, 0.6) * hush); set('beat', open(0.2, 0.7) * hush * 1.1);
    d.to(this.air.frequency, 380 + m.light * 620 + heat * 900 + (boost ? 350 : 0) + reading * 260, 1.4); d.to(this.air.Q, 0.8 + heat * 0.9, 2);
    d.to(this.echo.delayTime, 45 / this.tempo, 1.5);
    const t = d.now;
    if (!this.bar) { this.bar = this.write.next(now); this.start = t + 0.25; this.i = 0; }
    // After a pause the piece goes on from here instead of hurrying to catch up
    if (t > this.start + (240 / this.bar.bpm) + 0.5) { this.start = t + 0.1; this.i = this.bar.notes.length; }
    for (;;) {
      const beat = 60 / this.bar.bpm;
      while (this.i < this.bar.notes.length) { const n = this.bar.notes[this.i], at = this.start + n.at * beat; if (at > t + AHEAD) return; this.i++; if (at > t - 0.02) this.play(n, Math.max(at, t), beat); }
      const next = this.start + 4 * beat; if (next > t + AHEAD) return; this.start = next; this.i = 0; this.bar = this.write.next(now);
    }
  }
  private play(n: Note, t: number, beat: number) {
    if (n.need > this.heat + 0.001) return; if (this.read > 0.5 && n.need > 0.5) return;
    const len = n.len * beat, f = hz(n.midi); this.played[n.part] = (this.played[n.part] ?? 0) + 1;
    // Nobody plays exactly on time
    const at = t + (n.part === 'piano' || n.part === 'lead' ? Math.random() * 0.018 : 0);
    if (n.part === 'pad') this.pad(at, f, len, n.vel, n.pan); else if (n.part === 'bass') this.bass(at, f, len, n.vel); else if (n.part === 'throb') this.throb(at, f, len, n.vel);
    else if (n.part === 'piano') this.piano(at, f, len, n.vel, n.pan); else if (n.part === 'lead') (MOODS[this.scene].voice === 'horn' ? this.horn : this.wire).call(this, at, f, len, n.vel, n.pan);
    else if (n.part === 'arp') this.seed(at, f, len, n.vel, n.pan); else if (n.part === 'code') this.glass(at, f, n.vel, n.pan, this.bus.code, 0.5); else this.hit(n.part, at, f, n.vel, n.pan);
  }

  // --- instruments
  /** Warm analogue pad: two strings a few cents apart, slow in, slower out. */
  private pad(t: number, f: number, len: number, v: number, pan: number) {
    const d = this.d, g = d.gain(0), p = d.pan(pan), a = d.osc(this.saw, f, -6 - Math.random() * 3), b = d.osc(this.saw, f, 6 + Math.random() * 3), top = v * 0.075, end = t + len + 5.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(top * 0.7, t + 1.7); g.gain.linearRampToValueAtTime(top, t + 3.6); g.gain.setTargetAtTime(0, t + Math.max(len - 0.4, 3.7), 1.25); g.gain.setValueAtTime(top * Math.exp(-(end - 0.1 - t - Math.max(len - 0.4, 3.7)) / 1.25), end - 0.1); g.gain.linearRampToValueAtTime(0, end);
    a.connect(g); b.connect(g); g.connect(p).connect(this.air); d.once([a, b], [g, p], t, end);
  }
  /** A sub with just enough edge to be heard on a laptop. */
  private bass(t: number, f: number, len: number, v: number) {
    const d = this.d, g = d.gain(0), low = d.filter('lowpass', 190, 0.6), h = d.gain(0.22), a = d.osc('sine', f), b = d.osc(this.saw, f, 4), end = t + len + 1.2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.2, t + 0.5); g.gain.setTargetAtTime(v * 0.15, t + 0.5, 2); g.gain.setValueAtTime(v * 0.15, t + len); g.gain.linearRampToValueAtTime(0, end);
    a.connect(g); b.connect(low).connect(h).connect(g); g.connect(this.bus.low); d.once([a, b], [g, low, h], t, end);
  }
  /** A plucked low string, close to an upright bass. */
  private throb(t: number, f: number, len: number, v: number) {
    const d = this.d, g = d.gain(0), low = d.filter('lowpass', 700, 1.2), a = d.osc(this.saw, f), b = d.osc('sine', f), end = t + Math.max(0.5, len + 0.45);
    low.frequency.setValueAtTime(380 + 700 * v, t); low.frequency.exponentialRampToValueAtTime(130, t + 0.4); d.swell(g, t, 0.012, v * 0.24, end); a.connect(low).connect(g); b.connect(g); g.connect(this.bus.low); d.once([a, b], [g, low], t, end);
  }
  /** Felt piano: three groups of partials, the high ones dying first, two strings each, and the small knock of the hammer. */
  private piano(t: number, f: number, len: number, v: number, pan: number) {
    const d = this.d, ring = 2.2 + Math.min(3, len) + 220 / f, p = d.pan(pan + (f - 440) / 2400), out = d.gain(1), soft = d.filter('lowpass', 900 + 2600 * v), nodes: AudioNode[] = [p, out, soft], srcs: AudioScheduledSourceNode[] = [];
    this.felt.forEach((w, i) => { const g = d.gain(0), a = d.osc(w, f, i * 2.2 - 0.8), b = d.osc(w, f, i * 2.2 + 1.1); d.swell(g, t, 0.006 + 0.003 * (1 - v), v * [0.2, 0.2, 0.16 * v * 1.6][i], t + ring * [1, 0.55, 0.28][i]); a.connect(g); b.connect(g); g.connect(soft); nodes.push(g); srcs.push(a, b); });
    const k = d.source(d.noise, false), kf = d.filter('bandpass', 420 + f * 0.4, 1.2), kg = d.gain(0); d.swell(kg, t, 0.003, v * 0.05, t + 0.07); k.connect(kf).connect(kg).connect(soft); nodes.push(kf, kg);
    soft.connect(out).connect(p).connect(this.bus.keys); srcs.push(k); d.once(srcs, nodes, t, t + ring);
  }
  /** A horn with a mute, far down the street: breath first, then the tone, vibrato only once it has settled. */
  private horn(t: number, f: number, len: number, v: number, pan: number) {
    const d = this.d, end = t + len + 0.5, g = d.gain(0), a = d.osc(this.brass, f), mute = d.filter('bandpass', 1150, 0.8), body = d.filter('lowpass', 1500, 0.5), p = d.pan(pan), vib = d.osc('sine', 4.9), dep = d.gain(0), n = d.source(d.noise), nf = d.filter('bandpass', 1500, 0.9), ng = d.gain(0);
    a.frequency.setValueAtTime(f * 0.975, t); a.frequency.exponentialRampToValueAtTime(f, t + 0.13); dep.gain.setValueAtTime(0, t + 0.45); dep.gain.linearRampToValueAtTime(15, t + Math.max(0.9, len * 0.8)); vib.connect(dep).connect(a.detune);
    body.frequency.setValueAtTime(700, t); body.frequency.linearRampToValueAtTime(1500 + 900 * v, t + len * 0.45); body.frequency.linearRampToValueAtTime(700, end);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.1, t + 0.1); g.gain.linearRampToValueAtTime(v * 0.17, t + len * 0.5); g.gain.linearRampToValueAtTime(0, end);
    ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(v * 0.028, t + 0.06); ng.gain.linearRampToValueAtTime(v * 0.009, t + 0.35); ng.gain.linearRampToValueAtTime(0, end);
    const dry = d.gain(0.35); a.connect(mute).connect(body); a.connect(dry).connect(body); body.connect(g).connect(p); n.connect(nf).connect(ng).connect(p); p.connect(this.bus.lead); d.once([a, vib, n], [g, mute, body, p, dep, nf, ng, dry], t, end);
  }
  /** A slow analogue line: two strings sliding into the note while the filter opens and shuts. */
  private wire(t: number, f: number, len: number, v: number, pan: number) {
    const d = this.d, end = t + len + 1.4, g = d.gain(0), low = d.filter('lowpass', 300, 3.2), p = d.pan(pan), a = d.osc(this.saw, f, -7), b = d.osc(this.saw, f, 7), vib = d.osc('sine', 4.4), dep = d.gain(0);
    for (const o of [a, b]) { o.frequency.setValueAtTime(f * 0.89, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.28); vib.connect(dep).connect(o.detune); o.connect(low); }
    dep.gain.setValueAtTime(0, t + 0.6); dep.gain.linearRampToValueAtTime(11, t + len); low.frequency.setValueAtTime(280, t); low.frequency.exponentialRampToValueAtTime(1200 + 1300 * v, t + len * 0.55); low.frequency.exponentialRampToValueAtTime(260, end);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.085, t + 0.35); g.gain.setValueAtTime(v * 0.085, t + len); g.gain.linearRampToValueAtTime(0, end); low.connect(g).connect(p).connect(this.bus.lead); d.once([a, b, vib], [g, low, p, dep], t, end);
  }
  /** One seed of the running pattern. The faster the car, the more it opens. */
  private seed(t: number, f: number, len: number, v: number, pan: number) {
    const d = this.d, g = d.gain(0), low = d.filter('lowpass', 500, 4), p = d.pan(pan), a = d.osc(this.saw, f), end = t + len + 0.25;
    low.frequency.setValueAtTime(500 + this.heat * 2100 * v * 1.6, t); low.frequency.exponentialRampToValueAtTime(260, end); d.swell(g, t, 0.006, v * 0.1, end); a.connect(low).connect(g).connect(p).connect(this.bus.arp); d.once([a], [g, low, p], t, end);
  }
  /** Glass: a bell without a body. Also the voice of the interface. */
  glass(t: number, f: number, v: number, pan: number, to: AudioNode, len = 1.2, extra?: AudioNode) {
    const d = this.d, p = d.pan(pan), nodes: AudioNode[] = [p], srcs: AudioScheduledSourceNode[] = [];
    for (const [k, a, l] of [[1, 1, 1], [2.76, 0.22, 0.45], [5.4, 0.07, 0.2]]) { if (f * k > 9000) continue; const o = d.osc('sine', f * k), g = d.gain(0); d.swell(g, t, 0.004, v * a * 0.14, t + len * l + 0.05); o.connect(g).connect(p); nodes.push(g); srcs.push(o); }
    p.connect(to); if (extra) p.connect(extra); d.once(srcs, nodes, t, t + len + 0.06);
  }
  private hit(part: Note['part'], t: number, f: number, v: number, pan: number) {
    const d = this.d, g = d.gain(0), to = this.bus.beat;
    if (part === 'kick') { const o = d.osc('sine', 92); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(43, t + 0.09); d.swell(g, t, 0.004, v * 0.42, t + 0.42); o.connect(g).connect(to); d.once([o], [g], t, t + 0.43); return; }
    if (part === 'iron') { // a pipe struck somewhere behind the wall
      const p = d.pan(pan), nodes: AudioNode[] = [g, p], srcs = [1, 1.47, 2.09, 2.56].map((k, i) => { const o = d.osc('sine', f * k * 1.5), a = d.gain([1, 0.6, 0.45, 0.3][i]); o.connect(a).connect(g); nodes.push(a); return o; }); d.swell(g, t, 0.003, v * 0.07, t + 0.9); g.connect(p).connect(to); p.connect(d.strips.music.send); d.once(srcs, nodes, t, t + 0.92); return; }
    const p = d.pan(pan), n = d.source(d.noise), brush = part === 'brush', fl = d.filter(brush ? 'bandpass' : 'highpass', brush ? 2300 : 7200, brush ? 0.6 : 0.8), end = t + (brush ? 0.34 : 0.07);
    if (brush) { fl.frequency.setValueAtTime(1500, t); fl.frequency.linearRampToValueAtTime(3100, end); } d.swell(g, t, brush ? 0.035 : 0.003, v * (brush ? 0.13 : 0.06), end); n.connect(fl).connect(g).connect(p).connect(to); n.loopStart = 0; d.once([n], [g, fl, p], t, end + 0.01);
  }
}
