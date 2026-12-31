import { CLIMB, SPIN, TICKS, chirpAt, soundsBetween, tickAt, whistleAt } from '../core/space';
import { around, cityMix, doppler, eventsBetween, type Moment } from '../core/soundscape';
import { baked } from './bake';
import type { Band } from './band';
import type { Desk } from './desk';

export interface Ear { x: number; y: number; z: number; yaw: number }
interface P3 { x: number; y: number; z: number }
export interface Passing { x: number; z: number; dir: number; speed: number }
/** What in the city makes a sound, and where. Traffic moves, so it is read again every frame. */
export interface Sources { traffic: readonly Passing[]; signs: readonly P3[]; roofs: readonly P3[] }

/** One sound standing somewhere in the street: quieter and duller with distance, left or right of the head. */
class Spot {
  readonly in: GainNode; private p: PannerNode; private far: BiquadFilterNode; at: P3 | null = null; private was: P3 | null = null;
  constructor(private d: Desk, to: AudioNode, wet: AudioNode, near: number, fall: number) {
    this.in = d.gain(0); this.far = d.filter('lowpass', 6000, 0.4); this.p = d.c.createPanner(); this.p.panningModel = 'equalpower'; this.p.distanceModel = 'inverse'; this.p.refDistance = near; this.p.rolloffFactor = fall; this.p.maxDistance = 900;
    this.in.connect(this.far).connect(this.p).connect(to); const s = d.gain(0.4); this.p.connect(s).connect(wet);
  }
  put(e: Ear, near: number) {
    if (!this.at) return; const r = around(this.at, e), k = Math.hypot(r.x, r.y, r.z), jump = this.was !== this.at; this.was = this.at;
    for (const [q, v] of [[this.p.positionX, r.x], [this.p.positionY, r.y], [this.p.positionZ, r.z]] as const) if (jump) { q.cancelScheduledValues(this.d.now); q.setValueAtTime(v, this.d.now); } else q.setTargetAtTime(v, this.d.now, 0.05);
    this.d.to(this.far.frequency, Math.max(500, 7000 * Math.exp(-k / near)), 0.1);
  }
}

/** The city around the car: rain, traffic, signs, roofs, sky. Every sound has a place, and only sounds where that place says so. */
export class CitySound {
  private g: Record<'rain' | 'roof' | 'glass' | 'traffic' | 'mains' | 'wind' | 'sea', GainNode>; private close: BiquadFilterNode; private gust: BiquadFilterNode;
  private cars: { spot: Spot; car: Passing | null; motor: OscillatorNode; roar: AudioBufferSourceNode; hum: number; range: number }[] = []; private neon: Spot; private ads: Spot; private fans: Spot; private look = 0; private last: number | null = null; private side = 1; private void_: GainNode; private deep: GainNode;
  /** Distant things heard so far, for checks. */ heard: Record<string, number> = {};

  constructor(private d: Desk, private src: Sources, private band: Band, light: boolean) {
    const out = d.strips.city, g = {} as typeof this.g; for (const k of ['rain', 'roof', 'glass', 'traffic', 'mains', 'wind', 'sea'] as const) g[k] = d.gain(0); this.g = g;
    // The cabin wall between you and the street
    this.close = d.filter('lowpass', 9000, 0.5); this.close.connect(out.in);
    const loop = (b: AudioBuffer, rate: number, from = 0) => { const s = d.source(b, true, rate); s.start(0, from); return s; };
    // Rain is counted in drops, not poured out of noise: a far wash, then single drops on the road, the roof and the glass
    const wash = loop(d.noise, 0.8), wf = d.filter('bandpass', 1500, 0.35), wv = d.gain(0.2), wh = d.filter('lowpass', 3800); wash.connect(wf).connect(wh).connect(wv).connect(g.rain); loop(baked('rain', light), 1).connect(g.rain);
    loop(baked('roof', light), 1).connect(g.roof); loop(baked('glass', light), 1).connect(g.glass);
    g.rain.connect(this.close); g.roof.connect(out.in); g.glass.connect(out.in); const rs = d.gain(0.12); g.rain.connect(rs).connect(out.send);
    // The far road never stops
    const far = loop(d.brown, 1, 1), ff = d.filter('bandpass', 210, 0.5), slow = d.osc('sine', 0.05), sv = d.gain(0.35), fl = d.gain(1); slow.connect(sv).connect(fl.gain); slow.start(); far.connect(ff).connect(fl).connect(g.traffic); g.traffic.connect(this.close);
    // The grid: fifty times a second, and what hangs above it
    for (const [f, v] of [[100, 1], [150, 0.35], [200, 0.5], [300, 0.22], [500, 0.06]]) { const o = d.osc('sine', f), a = d.gain(v); o.connect(a).connect(g.mains); o.start(); } g.mains.connect(this.close);
    const wind = loop(d.brown, 1.1, 2), swell = d.osc('sine', 0.09), sg = d.gain(300); this.gust = d.filter('bandpass', 480, 1.1); swell.connect(sg).connect(this.gust.detune); swell.start(); wind.connect(this.gust).connect(g.wind); g.wind.connect(this.close);
    const sea = loop(d.noise, 0.6, 1), sf = d.filter('lowpass', 900, 0.4), wave = d.osc('sine', 0.11), wa = d.gain(0.5), sl = d.gain(0.55), wb = d.gain(500); wave.connect(wa).connect(sl.gain); wave.connect(wb).connect(sf.frequency); wave.start(); sea.connect(sf).connect(sl).connect(g.sea); g.sea.connect(this.close);
    // Cars on the road, the nearest ones: each a motor and its tyres
    const hull = d.wave([1, 0.5, 0.7, 0.25, 0.3, 0.1, 0.12]); for (let i = 0; i < (light ? 2 : 4); i++) {
      const spot = new Spot(d, this.close, out.send, 7, 1.5), hum = 74 + i * 13, motor = d.osc(hull, hum), mv = d.gain(0.11), roar = loop(d.noise, 0.7, i * 0.8), rf = d.filter('bandpass', 620, 0.5), rv = d.gain(0.3); motor.connect(mv).connect(spot.in); motor.start(); roar.connect(rf).connect(rv).connect(spot.in); this.cars.push({ spot, car: null, motor, roar, hum, range: 999 });
    }
    // A tired neon tube behind the nearest billboard
    this.neon = new Spot(d, this.close, out.send, 14, 2.2); const tube = d.osc('sawtooth', 100), nf = d.filter('bandpass', 2300, 1.4), nl = d.filter('bandpass', 420, 1), nv = d.gain(0.22), ln = d.gain(0.4), fl2 = d.osc('sine', 7.3), fv = d.gain(0.12); tube.connect(nf).connect(nv).connect(this.neon.in); tube.connect(nl).connect(ln).connect(this.neon.in); fl2.connect(fv).connect(nv.gain); tube.start(); fl2.start();
    this.ads = new Spot(d, this.close, out.send, 45, 1.1); this.ads.in.gain.value = 1;
    // Fans on the nearest roof: air chopped eleven times a second over a low motor
    this.fans = new Spot(d, this.close, out.send, 26, 1.7); const blow = loop(d.brown, 1.4, 4), bf = d.filter('bandpass', 340, 0.6), chop = d.gain(0.7), blade = d.osc('triangle', 11), bv = d.gain(0.3), mot = d.osc('triangle', 73), mg = d.gain(0.08); blade.connect(bv).connect(chop.gain); blade.start(); blow.connect(bf).connect(chop).connect(this.fans.in); mot.connect(mg).connect(this.fans.in); mot.start();
    // Space, faint in the street and clear above the roofs. The Perseus black hole hums a B flat far below hearing; here it is many octaves up, as breath
    this.void_ = d.gain(0); this.void_.connect(out.in); const vs = d.gain(0.8); this.void_.connect(vs).connect(out.send); this.deep = d.gain(1); this.deep.connect(this.void_);
    for (const [f, v, s] of [[116.5, 0.42, 0.043], [233, 0.3, 0.031], [466, 0.12, 0.057]]) { const n = loop(d.brown, 1, f % 5), b = d.filter('bandpass', f, 24), a = d.gain(v), o = d.osc('sine', s), sw = d.gain(v * 0.7); o.connect(sw).connect(a.gain); o.start(); n.connect(b).connect(a).connect(this.deep); }
  }

  /** Every frame. `near` is how close space feels (`depth` in `core/space.ts`), `time` the game's clock. */
  update(m: Moment, ear: Ear, time: number, near: number, dt: number) {
    const d = this.d, x = cityMix(m), g = this.g, on = m.scene !== 'trip';
    d.to(this.close.frequency, 9000 * Math.pow(0.1, x.close), 0.35); d.to(g.rain.gain, x.rain * 0.36, 0.8); d.to(g.roof.gain, x.roof * 0.6, 0.6); d.to(g.glass.gain, x.glass * 0.34, 0.6);
    d.to(g.traffic.gain, x.traffic * 0.24, 0.8); d.to(g.mains.gain, x.mains * 0.0075, 0.8); d.to(g.wind.gain, x.wind * 0.2, 0.8); d.to(this.gust.frequency, 330 + 420 * x.wind, 1); d.to(g.sea.gain, x.sea * 0.3, 1.2); d.to(this.void_.gain, near * 0.5, 0.9);
    // Traffic: a voice stays with its car until that car is far away
    const fx = Math.sin(ear.yaw) * m.speed, fz = -Math.cos(ear.yaw) * m.speed;
    for (const v of this.cars) {
      const away = (c: Passing) => Math.hypot(c.x - ear.x, 1.4 - ear.y, c.z - ear.z); v.range = v.car ? away(v.car) : 999;
      if (v.range > 120) { let best: Passing | null = null, r = 110; for (const c of this.src.traffic) { const k = away(c); if (k < r && !this.cars.some((o) => o.car === c)) { r = k; best = c; } } if (best !== v.car) { v.car = best; v.spot.at = best && { x: best.x, y: 1.4, z: best.z }; } }
      const c = v.car; if (!c || !on) { d.to(v.spot.in.gain, 0, 0.3); continue; }
      const a = v.spot.at!; a.x = c.x; a.z = c.z; v.spot.put(ear, 60); const k = Math.max(1, away(c)), closing = -((c.x - ear.x) * -fx + (c.z - ear.z) * (c.dir * c.speed - fz)) / k, up = doppler(closing);
      d.to(v.motor.frequency, v.hum * (0.7 + c.speed * 0.045) * up, 0.08); d.to(v.roar.playbackRate, 0.7 * up, 0.08); d.to(v.spot.in.gain, (0.25 + 0.75 * Math.min(1, c.speed / 12)) * (m.covered ? 0.4 : 1) * Math.min(1, (125 - Math.min(125, v.range)) / 40) * 0.8, 0.15);
    }
    if ((this.look -= dt) < 0) {
      this.look = 0.4; const by = (l: readonly P3[], skip = 0) => [...l].map((p) => [Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z), p] as const).sort((a, b) => a[0] - b[0])[skip]; const n = by(this.src.signs), far = by(this.src.signs, 1), r = by(this.src.roofs);
      this.neon.at = n?.[1] ?? null; if (far) this.ads.at = far[1]; if (r && r[1] !== this.fans.at) { if (this.fans.at && (this.fans.in.gain.value > 0.02)) { d.to(this.fans.in.gain, 0, 0.12); this.swap = 0.5; } else this.fans.at = r[1]; }
    }
    this.swap = Math.max(0, this.swap - dt); if (this.swap <= 0) d.to(this.fans.in.gain, on ? x.fans * 0.75 : 0, 0.5);
    d.to(this.neon.in.gain, on ? 0.3 : 0, 0.5); this.neon.put(ear, 40); this.ads.put(ear, 260); this.fans.put(ear, 120);
    const from = this.last ?? time; this.last = time; if (time <= from || time - from > 1) return;
    for (const e of eventsBetween(from, time, m)) this.happen(e, m); for (const s of soundsBetween(from, time)) this.happen(s, m);
  }
  private swap = 0;
  happen(e: string, m: Moment) { this.heard[e] = (this.heard[e] ?? 0) + 1; if (e === 'thunder') this.thunder(1, 0.6, -0.5); else if (e === 'relay') this.relay(); else (this as unknown as Record<string, () => void>)[e](); void m; }

  // --- now and then
  private turn() { return (this.side = -this.side); }
  /** A heavy ship crossing over the roofs, from one side to the other. */
  aircraft() {
    const d = this.d, t = d.now + 0.1, long = 15, s = this.turn(), p = d.pan(s * 0.9), f = d.filter('lowpass', 180, 0.8), g = d.gain(0), n = d.source(d.brown, true, 1.6), a = d.osc('triangle', 97), b = d.osc('triangle', 98.3), av = d.gain(0.16);
    p.pan.setValueAtTime(s * 0.9, t); p.pan.linearRampToValueAtTime(-s * 0.9, t + long); f.frequency.setValueAtTime(140, t); f.frequency.linearRampToValueAtTime(620, t + long * 0.45); f.frequency.linearRampToValueAtTime(120, t + long);
    for (const o of [a, b]) { const q = o.frequency.value; o.frequency.setValueAtTime(q * 1.06, t); o.frequency.setValueAtTime(q * 1.06, t + long * 0.32); o.frequency.linearRampToValueAtTime(q * 0.9, t + long * 0.62); o.connect(av); } av.connect(f);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + long * 0.25); g.gain.linearRampToValueAtTime(0.17, t + long * 0.46); g.gain.linearRampToValueAtTime(0, t + long); n.connect(f).connect(g).connect(p); p.connect(this.close); const w = d.gain(0.6); p.connect(w).connect(d.strips.city.send); d.once([n, a, b], [p, f, g, av, w], t, t + long + 0.05);
  }
  /** A billboard talking to an empty street: a voice with its words worn off, and three notes that once meant something. */
  advert() {
    const d = this.d, t = d.now + 0.1, w = d.wave(Array.from({ length: 18 }, (_, i) => 1 / (i + 1))), o = d.osc(w, 170), out = d.gain(0.3), g = d.gain(0), n = 7 + Math.floor(Math.random() * 7), base = 150 + Math.random() * 60, nodes: AudioNode[] = [out, g]; let at = t;
    const forms = [[620, 5, 1], [1180, 7, 0.6], [2450, 9, 0.22]].map(([f, q, v]) => { const b = d.filter('bandpass', f, q), a = d.gain(v); o.connect(b).connect(a).connect(g); nodes.push(b, a); return b; });
    g.gain.setValueAtTime(0, t); for (let i = 0; i < n; i++) { const l = 0.11 + Math.random() * 0.17, k = 1 - i / n; o.frequency.setTargetAtTime(base * (0.9 + 0.25 * k + Math.random() * 0.16), at, 0.04); forms[0].frequency.setTargetAtTime(330 + Math.random() * 520, at, 0.03); forms[1].frequency.setTargetAtTime(900 + Math.random() * 1200, at, 0.03); g.gain.linearRampToValueAtTime(0.5, at + l * 0.35); g.gain.linearRampToValueAtTime(0.06, at + l); at += l + (Math.random() < 0.2 ? 0.22 : 0.02); } g.gain.linearRampToValueAtTime(0, at + 0.1);
    g.connect(out).connect(this.ads.in); d.once([o], nodes, t, at + 0.12); [67, 74, 72].forEach((q, i) => this.band.glass(at + 0.35 + i * 0.24, this.band.tone(q), 0.9, 0, this.ads.in, 1.6));
  }
  /** Somewhere a transformer clears its throat. */
  grid() { const d = this.d, t = d.now + 0.05, p = d.pan(this.turn() * (0.4 + Math.random() * 0.5)), w = d.gain(0.8); p.connect(this.close); p.connect(w).connect(d.strips.city.send); const nodes: AudioNode[] = [p, w], srcs: AudioScheduledSourceNode[] = []; let end = t; for (let i = 0, at = t; i < 3 + Math.random() * 4; i++) { const o = d.osc('sawtooth', 100), f = d.filter('bandpass', 1300 + Math.random() * 1600, 2), g = d.gain(0), l = 0.03 + Math.random() * 0.09; d.swell(g, at, 0.003, 0.028, at + l); o.connect(f).connect(g).connect(p); nodes.push(f, g); srcs.push(o); at += l + Math.random() * 0.14; end = at; } d.once(srcs, nodes, t, end + 0.1); }
  /** Water finding its way down through the slab. */
  drip() { const d = this.d, t = d.now + 0.05, o = d.osc('sine', 900), g = d.gain(0), p = d.pan(this.turn() * Math.random()), f = 780 + Math.random() * 900; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.05); d.swell(g, t, 0.002, 0.03, t + 0.12); o.connect(g).connect(p); p.connect(d.strips.city.in); p.connect(d.strips.city.send); d.once([o], [g, p], t, t + 0.13); }
  /** A relay behind the dash. */
  relay() { const d = this.d, t = d.now + 0.05; for (let i = 0; i < 2 + Math.random() * 3; i++) { const at = t + i * (0.06 + Math.random() * 0.16), o = d.osc('triangle', 1300 + Math.random() * 500), g = d.gain(0), p = d.pan(0.3); d.swell(g, at, 0.001, 0.011, at + 0.022); o.connect(g).connect(p).connect(d.strips.car.in); d.once([o], [g, p], at, at + 0.03); } }
  /** Thunder some time after the light. `far` 0..1. Near: a tear first. Always: a long roll that comes and goes. */
  thunder(far: number, storm: number, pan = 0) {
    const d = this.d, t = d.now + (pan ? 0.1 : 0.9 + far * 3.6), long = 5 + far * 3.5, v = (0.55 - far * 0.33) * Math.min(1, storm), n = d.source(d.brown, true, 0.8 + Math.random() * 0.3), f = d.filter('lowpass', 420 - far * 260, 0.4), g = d.gain(0), p = d.pan(pan || this.turn() * 0.4 * Math.random()), w = d.gain(0.5);
    f.frequency.setValueAtTime(420 - far * 260, t); f.frequency.exponentialRampToValueAtTime(70, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.12 + far * 0.6); for (let i = 1; i < 7; i++) g.gain.linearRampToValueAtTime(v * (1 - i / 7) * (0.35 + 0.65 * Math.random()), t + 0.4 + far * 0.5 + (long - 1) * (i / 7)); g.gain.linearRampToValueAtTime(0, t + long);
    n.connect(f).connect(g).connect(p); p.connect(this.close); p.connect(w).connect(d.strips.city.send); d.once([n], [f, g, p, w], t, t + long + 0.05);
    if (far < 0.45) { const c = d.source(d.noise), cf = d.filter('bandpass', 1500, 0.6), cg = d.gain(0), k = (0.45 - far) * 0.2 * Math.min(1, storm); cg.gain.setValueAtTime(0, t); for (let i = 0; i < 6; i++) { cg.gain.linearRampToValueAtTime(k * Math.random(), t + 0.02 + i * 0.05); cg.gain.linearRampToValueAtTime(k * 0.15, t + 0.045 + i * 0.05); } cg.gain.linearRampToValueAtTime(0, t + 0.6); c.connect(cf).connect(cg).connect(this.close); d.once([c], [cf, cg], t, t + 0.62); }
  }
  // --- space. Each of these follows something real
  private far(o: OscillatorNode, g: GainNode, from: number, to: number, pan: number) { const p = this.d.pan(pan); o.connect(g).connect(p).connect(this.void_); this.d.once([o], [g, p], from, to); }
  /** Two black holes becoming one, then a low ring. */
  chirp() {
    const d = this.d, t = d.now, o = d.osc('sine', chirpAt(CLIMB)), g = d.gain(0), end = t + CLIMB; o.frequency.setValueAtTime(chirpAt(CLIMB), t); for (let i = 1; i <= 60; i++) { const k = 1 - (1 - i / 60) ** 2; o.frequency.linearRampToValueAtTime(chirpAt(CLIMB * (1 - k)), t + CLIMB * k); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + CLIMB * 0.5); g.gain.linearRampToValueAtTime(0.11, end); g.gain.linearRampToValueAtTime(0, end + 0.3); this.far(o, g, t, end + 0.31, 0);
    const r = d.osc('sine', 110), h = d.gain(0); r.frequency.setValueAtTime(110, end); r.frequency.exponentialRampToValueAtTime(58, end + 2.5); d.swell(h, end, 0.03, 0.17, end + 2.9); this.far(r, h, end, end + 2.91, 0);
  }
  /** A dead star turning, in the key of the moment: soft ticks that swell and pass. */
  pulsar() { const d = this.d, t = d.now + 0.05, s = this.turn(), f = this.band.tone(69); for (let i = 0; i < TICKS; i++) { const at = t + i * SPIN, o = d.osc('triangle', f), g = d.gain(0); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f / 3, at + 0.06); d.swell(g, at, 0.004, 0.13 * tickAt(i), at + 0.1); this.far(o, g, at, at + 0.11, s * (0.7 - (1.4 * i) / TICKS)); } }
  /** Lightning heard from far out in space: three falling whistles, each further away. */
  whistler() { const d = this.d, s = this.turn(); for (let k = 0; k < 3; k++) { const at = d.now + 0.05 + k * 1.7, o = d.osc('sine', whistleAt(0)), g = d.gain(0); o.frequency.setValueAtTime(whistleAt(0), at); for (let i = 1; i <= 40; i++) o.frequency.linearRampToValueAtTime(whistleAt((i / 40) * 2.2), at + (i / 40) * 2.2); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.026 / (1 + k * 0.7), at + 0.35); g.gain.linearRampToValueAtTime(0, at + 2.2); this.far(o, g, at, at + 2.21, s * (0.6 - k * 0.5)); } }

}
