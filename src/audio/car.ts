import { carMix, type Moment } from '../core/soundscape';
import type { Desk } from './desk';

/** The car: a turbine that hums under you, the road, the wind and the small life of the cabin. Follows the real car, frame by frame. */
export class CarSound {
  private g: Record<'idle' | 'turbine' | 'whine' | 'air' | 'tyre' | 'spray' | 'skid' | 'brake' | 'boost' | 'cabin', GainNode>; private body: BiquadFilterNode; private wall: BiquadFilterNode; private rush: BiquadFilterNode; private road: BiquadFilterNode; private squeal: BiquadFilterNode; private regen: OscillatorNode;
  private spin: [OscillatorNode, number, number][] = []; private load = 0; private was = 0; private quiet = 0;

  constructor(private d: Desk) {
    const out = d.strips.car, g = {} as typeof this.g; for (const k of ['idle', 'turbine', 'whine', 'air', 'tyre', 'spray', 'skid', 'brake', 'boost', 'cabin'] as const) g[k] = d.gain(0); this.g = g;
    // Outside sounds pass the car's walls; from behind the car the walls are open
    this.wall = d.filter('lowpass', 1400, 0.5); this.wall.connect(out.in); const send = d.gain(0.1); this.wall.connect(send).connect(out.send);
    const saw = d.wave(Array.from({ length: 14 }, (_, i) => 1 / (i + 1) ** 1.3)), turn = (w: OscillatorType | PeriodicWave, lo: number, hi: number, det = 0) => { const o = d.osc(w, lo, det); this.spin.push([o, lo, hi]); o.start(); return o; };
    // Idle: two low notes beating slowly against each other
    const i1 = turn('sine', 41, 58), i2 = turn('sine', 41.7, 58.9), i3 = turn('triangle', 82.3, 116), ig = d.gain(0.3); const ib = d.gain(0.5); i1.connect(ib); i2.connect(ib); ib.connect(g.idle); i3.connect(ig).connect(g.idle);
    // The part of it that a small speaker can play
    for (const [lo, hi, v] of [[123.2, 174, 0.34], [164.6, 233, 0.24], [246.9, 349, 0.13]]) { const a = d.gain(v); turn(saw, lo, hi).connect(a).connect(g.idle); }
    // Turbine: buzz inside a moving body, with a notch left for the music
    this.body = d.filter('lowpass', 180, 2.2); const room = d.filter('peaking', 420, 0.8); room.gain.value = -7; turn(saw, 55, 148).connect(this.body); turn(saw, 55.4, 149.6, 7).connect(this.body); turn(saw, 82.6, 222, -5).connect(this.body); this.body.connect(room).connect(g.turbine);
    const flow = d.source(d.brown), ff = d.filter('bandpass', 240, 0.8), fg = d.gain(0.5); flow.connect(ff).connect(fg).connect(this.body); flow.start(0, 1.3);
    for (const [lo, hi, v] of [[392, 1180, 0.6], [589, 1771, 0.3], [1177, 2960, 0.1]]) { const a = d.gain(v); turn('sine', lo, hi).connect(a).connect(g.whine); }
    // Air, tyres, spray: one noise each, shaped by speed
    const n = d.source(d.noise); n.start(); const low = d.source(d.brown, true, 1.2); low.start(0, 2);
    this.rush = d.filter('bandpass', 420, 0.6); n.connect(this.rush).connect(g.air);
    this.road = d.filter('lowpass', 260, 0.8); low.connect(this.road).connect(g.tyre);
    const sp = d.filter('bandpass', 3400, 0.5), sh = d.filter('highpass', 1500); n.connect(sp).connect(sh).connect(g.spray);
    this.squeal = d.filter('bandpass', 760, 7); const sq = d.filter('bandpass', 1130, 9), sb = d.gain(0.5); n.connect(this.squeal).connect(g.skid); n.connect(sq).connect(sb).connect(g.skid);
    this.regen = d.osc('triangle', 520); const hiss = d.filter('bandpass', 1900, 0.8), hv = d.gain(0.5); this.regen.connect(d.filter('lowpass', 1400)).connect(g.brake); n.connect(hiss).connect(hv).connect(g.brake); this.regen.start();
    const b1 = turn(saw, 36, 55), bf = d.filter('lowpass', 210, 3); b1.connect(bf).connect(g.boost); const roar = d.filter('bandpass', 150, 0.7), rv = d.gain(1.6); low.connect(roar).connect(rv).connect(g.boost);
    for (const k of ['idle', 'turbine', 'whine', 'air', 'tyre', 'spray', 'skid', 'brake', 'boost'] as const) g[k].connect(this.wall);
    // The cabin: vents, and a mains hum so faint that it is only missed when it stops
    const v = d.source(d.brown, true, 0.8), vf = d.filter('bandpass', 320, 0.5), vh = d.gain(0.02), hum = d.osc('sine', 100); v.connect(vf).connect(g.cabin); hum.connect(vh).connect(g.cabin); v.start(0, 3); hum.start(); g.cabin.connect(out.in);
  }
  update(m: Moment, dt: number) {
    const d = this.d, x = carMix(m), g = this.g; this.load += (x.load - this.load) * (1 - Math.exp(-dt * (x.load > this.load ? 5 : 2.2)));
    const p = Math.min(1.15, x.pitch * 0.86 + this.load * 0.1 + x.boost * 0.12);
    for (const [o, lo, hi] of this.spin) d.to(o.frequency, lo + (hi - lo) * p, 0.14);
    d.to(this.body.frequency, 150 + 620 * x.pitch + 320 * this.load + 260 * x.boost, 0.14); d.to(this.wall.frequency, m.inside ? 1300 : 9000, 0.25);
    d.to(g.idle.gain, x.idle * 0.085, 0.3); d.to(g.turbine.gain, x.turbine * 0.105 * (0.45 + 0.55 * Math.max(this.load, x.pitch)), 0.16); d.to(g.whine.gain, x.whine * 0.011, 0.2);
    d.to(this.rush.frequency, 300 + 1100 * x.pitch, 0.2); d.to(g.air.gain, x.air * 0.27, 0.2); d.to(this.road.frequency, 160 + 620 * Math.min(1, Math.abs(m.speed) / 60), 0.2); d.to(g.tyre.gain, x.tyre * 0.17, 0.16);
    d.to(g.spray.gain, x.spray * 0.2, 0.18); d.to(this.squeal.frequency, 640 + Math.min(300, Math.abs(m.speed) * 4), 0.1); d.to(g.skid.gain, x.skid * (0.42 - 0.16 * Math.min(1, m.rain)), 0.09);
    d.to(this.regen.frequency, 170 + Math.abs(m.speed) * 9, 0.1); d.to(g.brake.gain, x.brake * 0.06, 0.12); d.to(g.boost.gain, x.boost * 0.15, 0.3); d.to(g.cabin.gain, x.cabin * 0.06, 0.4);
    // Lifting the foot at speed: the pressure has to go somewhere
    const gas = m.throttle > 0.5 ? 1 : 0; this.quiet -= dt; if (this.was && !gas && m.speed > 32 && this.quiet < 0) { this.quiet = 1.2; this.puff(0.035 + 0.03 * Math.min(1, m.speed / 100)); } this.was = gas;
  }
  private puff(v: number) {
    const d = this.d, t = d.now, n = d.source(d.noise), f = d.filter('bandpass', 2400, 1.1), g = d.gain(0); f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(480, t + 0.7); d.swell(g, t, 0.03, v, t + 0.8); n.connect(f).connect(g).connect(this.wall); d.once([n], [f, g], t, t + 0.82);
  }
  /** Boost lights: the air is pulled in, then pushed. */
  boost() {
    const d = this.d, t = d.now, n = d.source(d.noise), f = d.filter('bandpass', 220, 1.2), g = d.gain(0); f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(1900, t + 0.4); f.frequency.exponentialRampToValueAtTime(380, t + 1.7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.32); g.gain.linearRampToValueAtTime(0, t + 1.7); n.connect(f).connect(g).connect(this.wall); d.once([n], [f, g], t, t + 1.72);
    this.thump(t + 0.05, 88, 34, 1.1, 0.24); const o = d.osc('triangle', 180), og = d.gain(0); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.9); d.swell(og, t, 0.35, 0.02, t + 1.4); o.connect(og).connect(this.wall); d.once([o], [og], t, t + 1.42);
  }
  /** `hard` 0..1: a deep knock, the shell ringing, and bits falling after it. */
  crash(hard: number) {
    const d = this.d, t = d.now, v = 0.35 + 0.65 * hard, ring = d.gain(0), nodes: AudioNode[] = [ring]; this.thump(t, 120, 38, 0.5, 0.42 * v);
    const srcs = [143, 227, 341, 518, 797].map((f, i) => { const o = d.osc('triangle', f * (0.97 + Math.random() * 0.06)), a = d.gain([1, 0.7, 0.55, 0.35, 0.2][i]); o.connect(a).connect(ring); nodes.push(a); return o; }); d.swell(ring, t, 0.004, 0.055 * v, t + 0.9); ring.connect(this.wall); d.once(srcs, nodes, t, t + 0.92);
    const n = d.source(d.noise), f = d.filter('lowpass', 2600, 0.6), g = d.gain(0); f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.45); d.swell(g, t, 0.004, 0.24 * v, t + 0.5); n.connect(f).connect(g).connect(this.wall); d.once([n], [f, g], t, t + 0.52);
    for (let i = 0; i < 3 + hard * 5; i++) { const at = t + 0.12 + Math.random() * 0.7, o = d.osc('triangle', 700 + Math.random() * 1500), og = d.gain(0); d.swell(og, at, 0.002, 0.014 * v * Math.random(), at + 0.09); o.connect(og).connect(this.wall); d.once([o], [og], at, at + 0.1); }
  }
  /** Getting in: the canopy comes down, the seal holds the rain out, then the turbine wakes. */
  enter() {
    const d = this.d, to = d.strips.car.in, t = d.now + 0.05, n = d.source(d.noise), f = d.filter('bandpass', 900, 0.8), g = d.gain(0); f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.55); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.4); g.gain.linearRampToValueAtTime(0, t + 0.62); n.connect(f).connect(g).connect(to); d.once([n], [f, g], t, t + 0.64);
    this.thump(t + 0.56, 98, 46, 0.32, 0.34, to); this.thump(t + 0.68, 210, 120, 0.09, 0.08, to);
    for (const [w, lo, hi, v] of [['sawtooth', 32, 196, 0.045], ['sine', 98, 784, 0.018], ['sine', 147, 1175, 0.008]] as const) {
      const o = d.osc(w, lo), lf = d.filter('lowpass', 160, 1), og = d.gain(0), a = t + 0.9, end = a + 3.4; o.frequency.setValueAtTime(lo, a); o.frequency.exponentialRampToValueAtTime(hi, a + 2.4); o.frequency.exponentialRampToValueAtTime(hi * 0.55, end); lf.frequency.setValueAtTime(140, a); lf.frequency.exponentialRampToValueAtTime(1500, a + 2.4); lf.frequency.exponentialRampToValueAtTime(260, end);
      og.gain.setValueAtTime(0, a); og.gain.linearRampToValueAtTime(v, a + 1.7); og.gain.linearRampToValueAtTime(0, end); o.connect(lf).connect(og).connect(to); d.once([o], [lf, og], a, end);
    }
  }
  /** A soft low knock: a sine dropping in pitch. */
  thump(t: number, from: number, down: number, len: number, v: number, to: AudioNode = this.wall) { const d = this.d, o = d.osc('sine', from), g = d.gain(0); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(down, t + len * 0.6); d.swell(g, t, 0.006, v, t + len); o.connect(g).connect(to); d.once([o], [g], t, t + len + 0.01); }
}
