import { Ear, MELT, edge, melt, type Scene } from '../core/score';
import type { Track } from '../data/profile';
import { comfort } from './comfort';
import { Space } from './space';

export interface Ride { speed: number /* m/s, boost max ~100 */; throttle: number /* -1..1 */; boost: boolean; inside: boolean /* cabin view */ }

const unit = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

interface Engine { songs: { in: AudioNode; out: GainNode }; master: GainNode; out: BiquadFilterNode; level: GainNode; noise: AudioBuffer; low: OscillatorNode; mid: OscillatorNode; high: OscillatorNode; high2: OscillatorNode; body: BiquadFilterNode; hum: GainNode; whine: GainNode }

/** One of the two players: the music melts from one to the other. */
interface Deck { el: HTMLAudioElement; gain: GainNode | null; track: Track | null; at: number }
/** A blink of silence. Safari only lets an element play later if it already played inside a click. */
const HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

/** All the sound there is: a song for each place, the car's engine and the faint sounds of space, both made in the browser. Each one works without the others. */
export class Audio {
  on = true; volume = 0.4;
  private decks: Deck[] = []; private live = 0;
  private ear = new Ear(); private fade = 1; private waiting = 0;
  private spot = new Map<string, number>(); /** Songs that did not come, and when to try them again. */ private broken = new Map<string, number>();
  private clock = 0; private stopped = 0; /** The music was stopped from outside. */ onQuiet: () => void = () => {};
  private ctx: AudioContext | null = null;
  private n!: Engine; private far: Space | null = null;
  private hidden = false; private nap = 0; private rising = 0; private driven = 0;
  private sent = new Map<AudioParam, number>();

  /** `songs` holds the music of every place; a place without a song keeps the one before it. */
  constructor(private songs: Track[]) {}

  /** Must be called from a click or key press, or the browser will not play it. The first song downloads only now. */
  start() {
    // A phone call can stop the whole sound graph; the next touch brings it back
    if (!this.ctx) for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (this.on && !this.hidden && this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); });
    if (!this.ctx) try { this.ctx = new AudioContext(); this.n = this.build(this.ctx); try { this.far = new Space(this.ctx, this.n.master); } catch { this.far = null; } } catch { void this.ctx?.close().catch(() => {}); this.ctx = null; }
    if (!this.decks.length) {
      const first = this.songs[0]; this.decks = [this.deck(), this.deck()];
      this.load(this.decks[0], first); this.decks[0].at = 1;
      const b = this.decks[1].el; b.src = HUSH; void b.play().catch(() => {});
    }
    this.apply();
  }
  /** Call every frame with the place the car is in. */
  hear(scene: Scene, dt: number) {
    const now = this.ear.update(scene, dt), [a, b] = [this.decks[this.live], this.decks[1 - this.live]];
    if (!a || !this.on || this.hidden) return;
    this.level(); this.clock += dt;
    // Stopped from outside: a media key, a phone call, a browser that said no. Say so instead of starting again by itself
    if (a.el.paused && !a.el.error) { if ((this.stopped += dt) > 1) { this.stopped = 0; this.onQuiet(); } return; } this.stopped = 0;
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / MELT); [a.at, b.at] = melt(this.fade); this.level();
      if (this.fade >= 1) { this.keep(b); b.el.pause(); }
      return;
    }
    const want = this.songs.find((t) => t.scenes.includes(now)); if (!want || (want === a.track && !a.el.error) || (this.broken.get(want.file) ?? 0) > this.clock) { this.waiting = 0; if (!b.el.paused) b.el.pause(); return; }
    if (b.track !== want || b.el.paused) { this.load(b, want); b.at = 0; this.level(); this.waiting = 0; void b.el.play().catch(() => {}); return; }
    // The old song plays on until the new one really sounds. A song that does not come is tried again after a minute.
    if (b.el.readyState >= 3 && !b.el.seeking) { this.live = 1 - this.live; this.fade = 0; this.waiting = 0; }
    else if ((this.waiting += dt) > 25 || b.el.error) { this.broken.set(want.file, this.clock + 60); b.el.pause(); b.track = null; this.waiting = 0; }
  }
  /** What is playing, for the station line and for checks. */
  get playing() { return this.decks[this.live]?.track ?? null; }
  set(on: boolean) { this.on = on; this.apply(); }
  setVolume(v: number) { if (Number.isFinite(v)) this.volume = unit(v); this.apply(); }
  /** Pause while the tab is hidden or the plain page is open. */
  sleep(hidden: boolean) { this.hidden = hidden; this.apply(); }

  /** The engine follows the car. */
  drive(r: Ride) {
    const c = this.ctx; if (!c || this.hidden || c.currentTime - this.driven < 0.03) return;
    this.driven = c.currentTime;
    const n = this.n, k = unit(Math.abs(r.speed) / 100), th = unit(Math.abs(r.throttle)), boost = r.boost ? 1 : 0;
    this.to(n.low.frequency, 44 + k * 62 + boost * 10); this.to(n.mid.frequency, 66.5 + k * 94 + boost * 16);
    this.to(n.high.frequency, 310 + k * 900 + th * 60 + boost * 180); this.to(n.high2.frequency, 467 + k * 1350 + th * 90 + boost * 270);
    this.to(n.body.frequency, 170 + k * 600 + th * 160 + boost * 250);
    this.to(n.hum.gain, 0.04 + th * 0.022 + k * 0.022 + boost * 0.012, 0.15);
    this.to(n.whine.gain, 0.0025 + k * 0.007 + th * 0.003 + boost * 0.004, 0.2);
    this.to(n.out.frequency, r.inside ? 900 : 16000, 0.2); this.to(n.level.gain, r.inside ? 0.45 : 1, 0.2);
  }

  /** Space, by the game's clock; `near` is `depth()` from `core/space.ts`. */
  listen(time: number, near: number) { if (!this.hidden) this.far?.update(time, near, !this.audible() || this.ctx?.state !== 'running'); }

  /** The turbine spinning up. */
  ignition() {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime + 0.15;
    for (const [type, from, up, v] of [['sawtooth', 45, 420, 0.035], ['sine', 180, 1300, 0.018]] as const) {
      const o = this.osc(type, from), f = this.filter('lowpass', 250), g = this.gain(0);
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(up, t + 1.85);
      f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(1800, t + 1.85);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 1.35); g.gain.linearRampToValueAtTime(0, t + 2.35);
      o.connect(f).connect(g).connect(this.n.master); this.once(o, [f, g], t, t + 2.35);
    }
    this.thump(t + 1.6, 72, 34, 0.7, 0.2);
  }

  /** Boost kick. */
  whoosh() {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(), f = this.filter('bandpass', 250, 1.1), g = this.gain(0);
    s.buffer = this.n.noise;
    f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(2200, t + 0.35); f.frequency.exponentialRampToValueAtTime(500, t + 1.1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.25); g.gain.linearRampToValueAtTime(0, t + 1.1);
    s.connect(f).connect(g).connect(this.n.master); this.once(s, [f, g], t, t + 1.15);
    this.thump(t, 95, 45, 0.45, 0.11);
  }

  /** Thunder, some seconds after the light: low, slow to arrive and slow to leave. `far` is 0..1. */
  thunder(far: number, storm: number) {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime + 0.9 + far * 3.6, long = 4.5 + far * 2.5, s = c.createBufferSource(), f = this.filter('lowpass', 150, 0.4), g = this.gain(0), v = (0.17 - far * 0.09) * Math.min(1, storm);
    s.buffer = this.n.noise; s.loop = true; s.playbackRate.value = 0.5;
    f.frequency.setValueAtTime(170 - far * 70, t); f.frequency.exponentialRampToValueAtTime(58, t + long);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.55); g.gain.linearRampToValueAtTime(v * 0.45, t + 1.3); g.gain.linearRampToValueAtTime(v * 0.8, t + 2.1); g.gain.linearRampToValueAtTime(0, t + long);
    s.connect(f).connect(g).connect(this.n.master); this.once(s, [f, g], t, t + long + 0.05);
  }

  // --- plumbing
  private apply() {
    const c = this.ctx, a = this.decks[this.live], b = this.decks[1 - this.live];
    this.level(); clearTimeout(this.nap);
    const silent = !this.on || this.hidden, waking = !silent && !!a?.el.paused;
    // Going quiet: fade first, then stop
    if (silent) { const rest = () => { if (a) { a.el.pause(); if (b.track) b.el.pause(); } if (this.hidden) void c?.suspend().catch(() => {}); }; if (c && c.state === 'running') this.nap = window.setTimeout(rest, 450); else rest(); }
    else if (a) { if (a.el.paused) void a.el.play().catch(() => {}); if (this.fade < 1 && b.el.paused) void b.el.play().catch(() => {}); }
    if (c) { 
      const t = c.currentTime, v = silent ? 0 : this.volume, m = this.n.songs.out.gain; this.n.master.gain.setTargetAtTime(v, t, 0.12);
      if (waking) this.rising = t + 5; m.setTargetAtTime(v, t, silent ? 0.1 : t < this.rising ? 1.3 : 0.12);
      if (!this.hidden) void c.resume().catch(() => {});
    }
  }
  private deck(): Deck {
    const el = document.createElement('audio'); el.loop = true; el.preload = 'auto'; let gain: GainNode | null = null;
    // Through the sound graph where there is one: phones ignore an element's own volume, and quiet songs need lifting
    if (this.ctx) try { gain = this.gain(0); this.ctx.createMediaElementSource(el).connect(gain).connect(this.n.songs.in); } catch { gain = null; }
    return { el, gain, track: null, at: 0 };
  }
  private load(d: Deck, t: Track) {
    if (d.track === t && !d.el.error) return;
    this.keep(d); d.track = t; d.el.src = t.file;
    const from = this.spot.get(t.file); if (from) d.el.addEventListener('loadedmetadata', () => { if (d.track === t) d.el.currentTime = from; }, { once: true });
  }
  /** Coming back to a place picks its song up where it was left. */
  private keep(d: Deck) { if (d.track && d.el.readyState > 0) this.spot.set(d.track.file, d.el.currentTime); }
  private level() {
    for (const d of this.decks) {
      const v = d.at * (d.track?.gain ?? 0) * edge(d.el.currentTime, d.el.duration);
      if (d.gain) this.to(d.gain.gain, v, 0.05); else d.el.volume = unit(v * this.volume);
    }
  }
  /** The context, but only when a new sound could actually be heard. */
  private audible() { return this.ctx && this.on && this.volume > 0 && !this.hidden ? this.ctx : null; }
  /** drive() runs every frame, so only schedule when the value really moved. */
  private to(p: AudioParam, v: number, tc = 0.12) {
    const last = this.sent.get(p);
    if (last !== undefined && Math.abs(v - last) <= Math.abs(v) * 0.01 + 1e-4) return;
    this.sent.set(p, v); p.setTargetAtTime(v, this.ctx!.currentTime, tc);
  }
  private gain(v: number) { const g = this.ctx!.createGain(); g.gain.value = v; return g; }
  private filter(type: BiquadFilterType, f: number, q = 0.7) { const b = this.ctx!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  private osc(type: OscillatorType, f: number) { const o = this.ctx!.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  /** Play a one-off sound and unplug it once it has finished. */
  private once(src: AudioScheduledSourceNode, nodes: AudioNode[], t: number, end: number) {
    src.onended = () => { src.disconnect(); for (const x of nodes) x.disconnect(); };
    src.start(t); src.stop(end);
  }
  /** A soft low thump: a sine dropping in pitch. */
  private thump(t: number, from: number, down: number, len: number, v: number) {
    const o = this.osc('sine', from), g = this.gain(0);
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(down, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.n.master); this.once(o, [g], t, t + len);
  }

  private build(c: AudioContext): Engine {
    const noise = c.createBuffer(1, Math.ceil(c.sampleRate * 1.2), c.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const master = this.gain(0), out = this.filter('lowpass', 16000), level = this.gain(1);
    out.connect(level).connect(master).connect(c.destination);
    const songs = comfort(c); songs.out.gain.value = 0; songs.out.connect(c.destination);
    const low = this.osc('sawtooth', 44), mid = this.osc('triangle', 66.5), body = this.filter('lowpass', 170, 3), hum = this.gain(0);
    low.connect(body); mid.connect(body); body.connect(hum).connect(out);
    const high = this.osc('sine', 310), high2 = this.osc('sine', 467), whine = this.gain(0), soft = this.gain(0.4);
    high.connect(whine); high2.connect(soft).connect(whine); whine.connect(out);
    for (const o of [low, mid, high, high2]) o.start();
    return { songs, master, out, level, noise, low, mid, high, high2, body, hum, whine };
  }
}
