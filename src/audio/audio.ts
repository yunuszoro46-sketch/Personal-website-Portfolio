import { rng } from '../core/math';

export type Zone = 'boulevard' | 'memory' | 'machine' | 'underground' | 'skyline';
export interface Ride { speed: number /* m/s signed, boost max ~100 */; throttle: number /* -1..1 */; boost: boolean; ground: number /* 0 flying..1 wheels on road */; slide: number /* 0..1 sideways tyre load */; rain: number /* 0..1.3 */; inside: boolean /* camera in the cockpit */ }

const ZONES: Zone[] = ['boulevard', 'memory', 'machine', 'underground', 'skyline'];
// one tempo and one key family (D minor) so any two zones can overlap
const BEAT = 60 / 72, STEP = BEAT / 4, BAR = BEAT * 4, VOICES = 40;
/** Per-zone loudness and reverb sends (short room, huge hall). */
const MIX: Record<Zone, [number, number, number]> = { boulevard: [1.65, 0.3, 0.05], memory: [1.25, 0.15, 0.55], machine: [1.6, 0.18, 0.12], underground: [1.3, 0.25, 0.3], skyline: [1.35, 0.1, 0.7] };

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const num = (v: number, lo: number, hi: number, or = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);

interface Rig {
  master: GainNode; music: GainNode; tone: BiquadFilterNode; warm: BiquadFilterNode; duck: GainNode;
  room: ConvolverNode; hall: ConvolverNode; out: BiquadFilterNode; outG: GainNode;
  zones: Record<Zone, GainNode>; white: AudioBuffer; brown: AudioBuffer; crackle: AudioBuffer;
  rain: GainNode[]; patter: GainNode; wind: GainNode; windF: BiquadFilterNode; tyre: GainNode; tyreF: BiquadFilterNode; spray: GainNode;
  a: OscillatorNode; b: OscillatorNode; w: OscillatorNode; w2: OscillatorNode; body: BiquadFilterNode; engine: GainNode; whine: GainNode;
}

/** Everything you hear is synthesised: five late-night music layers, rain, the city and the car. */
export class Audio {
  on = true; volume = 0.8;
  private ctx: AudioContext | null = null;
  private n!: Rig;
  private r = rng(4); private timer = 0; private next = 0; private step = 0; private live = 0;
  private hidden = false; private now: Zone = 'boulevard';
  private level: Record<Zone, number> = { boulevard: 1, memory: 0, machine: 0, underground: 0, skyline: 0 };
  private heard = new Set<Zone>(); private sent = new Map<AudioParam, number>();
  private driven = 0; private passAt = 0; private talking = 0;

  /** Must be called from a click or key press. */
  start() {
    if (this.ctx) { this.wake(); return; }
    let c: AudioContext | null = null;
    try {
      c = new AudioContext();
      this.ctx = c; this.n = this.build(c);
      this.next = c.currentTime + 0.1; this.passAt = c.currentTime + 14;
      this.timer = window.setInterval(() => this.schedule(), 90);
      this.apply(); this.wake(); this.schedule();
    } catch { this.ctx = null; window.clearInterval(this.timer); void c?.close().catch(() => {}); }
  }

  set(on: boolean) { this.on = on; this.apply(); }
  setVolume(v: number) { this.volume = num(v, 0, 1, this.volume); this.apply(); }
  sleep(hidden: boolean) { this.hidden = hidden; this.wake(); }

  zone(z: Zone) {
    if (z === this.now || !ZONES.includes(z)) return;
    this.now = z;
    const c = this.ctx; if (!c) return;
    for (const k of ZONES) this.n.zones[k].gain.setTargetAtTime(k === z ? MIX[k][0] : 0, c.currentTime, 1.3);
  }

  drive(r: Ride) {
    const c = this.ctx; if (!c || this.hidden) return;
    const t = c.currentTime; if (t - this.driven < 0.03) return;
    this.driven = t;
    const n = this.n, k = num(Math.abs(r.speed) / 100, 0, 1), th = num(Math.abs(r.throttle), 0, 1), ground = num(r.ground, 0, 1), slide = num(r.slide, 0, 1), rain = num(r.rain, 0, 1.3), boost = r.boost ? 1 : 0, inside = !!r.inside;
    this.to(n.a.frequency, 44 + k * 62 + boost * 10); this.to(n.b.frequency, 66.5 + k * 94 + boost * 16);
    this.to(n.w.frequency, 310 + k * 900 + th * 60 + boost * 180); this.to(n.w2.frequency, 467 + k * 1350 + th * 90 + boost * 270);
    this.to(n.body.frequency, 170 + k * 600 + th * 160 + boost * 250);
    this.to(n.engine.gain, 0.04 + th * 0.022 + k * 0.022 + boost * 0.012, 0.15);
    this.to(n.whine.gain, 0.0025 + k * 0.007 + th * 0.003 + boost * 0.004, 0.2);
    this.to(n.wind.gain, k * k * 0.14, 0.2); this.to(n.windF.frequency, 350 + k * 1300, 0.2);
    this.to(n.tyre.gain, ground * k * 0.07 * (0.6 + rain * 0.4)); this.to(n.tyreF.frequency, 1800 + k * 2200);
    this.to(n.spray.gain, ground * slide * Math.min(1, k * 3) * 0.11, 0.08);
    n.rain.forEach((g, i) => this.to(g.gain, rain * [0.075, 0.03, 0.016][i], 0.5));
    this.to(n.patter.gain, inside ? Math.min(1, rain) * 0.3 : 0, 0.25);
    this.to(n.out.frequency, inside ? 900 : 16000, 0.2); this.to(n.outG.gain, inside ? 0.45 : 1, 0.2);
    // in the cockpit the stereo is close: fuller and warmer; outside it thins a little
    this.to(n.tone.frequency, inside ? 7500 : 5200, 0.3); this.to(n.warm.gain, inside ? 3 : 0, 0.3);
  }

  say(seconds: number) {
    const c = this.audible(); if (!c || !(seconds > 0)) return;
    const n = this.n, t = c.currentTime + 0.05; if (t < this.talking) return; // one station at a time
    const len = num(seconds, 0.8, 30), end = t + len + 0.7; this.talking = end;
    const hp = this.filter('highpass', 400), lp = this.filter('lowpass', 2800), radio = this.gain(1.35);
    hp.connect(lp).connect(radio).connect(n.master);
    // static in, a faint bed, static out
    const s = this.source(n.white, true), sg = this.gain(0);
    sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(0.05, t + 0.08); sg.gain.setTargetAtTime(0.006, t + 0.2, 0.08);
    sg.gain.setTargetAtTime(0.045, t + 0.35 + len, 0.05); sg.gain.setTargetAtTime(0, end - 0.15, 0.04);
    s.connect(sg).connect(hp);
    const cr = this.source(n.crackle, true), cg = this.gain(0.25); cr.connect(cg).connect(hp);
    // the voice: a buzzing throat through two moving mouth resonances
    const o = this.osc('sawtooth', 118), f1 = this.filter('bandpass', 600, 5), f2 = this.filter('bandpass', 1500, 8), mouth = this.gain(0), g2 = this.gain(0.7);
    o.connect(f1).connect(mouth); o.connect(f2).connect(g2).connect(mouth); mouth.connect(hp);
    const vowels = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020], [660, 1700]];
    let at = t + 0.35, left = 3 + Math.floor(this.r() * 6), pitch = 132;
    mouth.gain.setValueAtTime(0, t);
    while (at < t + len) {
      const d = 0.1 + this.r() * 0.16, [a, b] = vowels[Math.floor(this.r() * vowels.length)];
      f1.frequency.setTargetAtTime(a, at, 0.025); f2.frequency.setTargetAtTime(b, at, 0.03);
      o.frequency.setTargetAtTime(pitch * (0.92 + this.r() * 0.18), at, 0.05);
      mouth.gain.setTargetAtTime(0.3 + this.r() * 0.25, at, 0.018); mouth.gain.setTargetAtTime(0.02, at + d * 0.65, 0.025);
      at += d; pitch = Math.max(96, pitch - 4);
      if (--left <= 0) { at += 0.25 + this.r() * 0.45; left = 3 + Math.floor(this.r() * 6); pitch = 125 + this.r() * 20; }
    }
    mouth.gain.setTargetAtTime(0, t + len + 0.2, 0.05);
    this.run([s, cr, o], [sg, cg, f1, f2, g2, mouth, hp, lp, radio], t, end);
    this.to(n.duck.gain, 0.4, 0.2, t); n.duck.gain.setTargetAtTime(1, end, 0.6); this.sent.delete(n.duck.gain);
  }

  thunder(delay: number, strength: number) {
    const c = this.audible(), k = num(strength, 0, 1); if (!c || !k) return;
    const t = c.currentTime + num(delay, 0, 20), len = 4 + k * 3;
    const s = this.source(this.n.brown, true), f = this.filter('lowpass', 320), g = this.gain(0), wet = this.gain(0.4);
    f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(70, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3 * k, t + 0.35);
    for (let i = 1; i < 6; i++) g.gain.linearRampToValueAtTime(0.3 * k * (1 - i / 6.5) * (0.45 + this.r() * 0.55), t + 0.35 + (i / 6) * (len - 0.6));
    g.gain.linearRampToValueAtTime(0, t + len);
    s.connect(f).connect(g).connect(this.n.out); g.connect(wet).connect(this.n.hall);
    this.run([s], [f, g, wet], t, t + len);
  }

  /** One ring of a telephone several streets away. */
  bell() {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime + 0.02, a = this.osc('sine', 1175), b = this.osc('sine', 1397), am = this.osc('square', 21), depth = this.gain(0.5), trem = this.gain(0.5), g = this.gain(0), f = this.filter('lowpass', 2200), wet = this.gain(1.4);
    am.connect(depth).connect(trem.gain); a.connect(trem); b.connect(trem);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.034, t + 0.03); g.gain.setValueAtTime(0.034, t + 0.9); g.gain.linearRampToValueAtTime(0, t + 1.25);
    trem.connect(f).connect(g).connect(this.n.out); g.connect(wet).connect(this.n.hall);
    this.run([a, b, am], [depth, trem, f, g, wet], t, t + 1.3);
  }

  train() {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime + 0.05, far = this.gain(1), wet = this.gain(0.9);
    far.connect(this.n.out); far.connect(wet).connect(this.n.hall);
    for (const [m, at, len] of [[58, 0, 1.1], [53, 1.25, 1.8]]) for (const d of [0, 7]) this.note('sawtooth', hz(m + d), t + at, len, 0.028, far, 0.25, 650);
    for (let i = 0; i < 6; i++) for (const d of [0, 0.14]) this.burst(t + 2.2 + i * 0.62 + d, 0.11, 420, 0.13 * Math.sin((Math.PI * (i + 1)) / 7), 'bandpass', 1.2, far);
    this.run([], [far, wet], t, t + 8);
  }

  ignition() {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime + 0.02, to = this.n.master;
    this.burst(t, 0.03, 2600, 0.09, 'bandpass', 2, to); this.burst(t + 0.09, 0.02, 1500, 0.06, 'bandpass', 2, to);
    for (const [type, from, up, v] of [['sawtooth', 45, 420, 0.035], ['sine', 180, 1300, 0.018]] as const) {
      const o = this.osc(type, from), f = this.filter('lowpass', 250), g = this.gain(0);
      o.frequency.setValueAtTime(from, t + 0.15); o.frequency.exponentialRampToValueAtTime(up, t + 2);
      f.frequency.setValueAtTime(250, t + 0.15); f.frequency.exponentialRampToValueAtTime(1800, t + 2);
      g.gain.setValueAtTime(0, t + 0.15); g.gain.linearRampToValueAtTime(v, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 2.5);
      o.connect(f).connect(g).connect(to); this.run([o], [f, g], t + 0.15, t + 2.5);
    }
    this.boom(t + 1.75, 72, 34, 0.7, 0.2, to);
  }

  /** Boost kick. */
  whoosh() {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime, s = this.source(this.n.white, true), f = this.filter('bandpass', 250, 1.1), g = this.gain(0);
    f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(2200, t + 0.35); f.frequency.exponentialRampToValueAtTime(500, t + 1.1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.25); g.gain.linearRampToValueAtTime(0, t + 1.1);
    s.connect(f).connect(g).connect(this.n.master); this.run([s], [f, g], t, t + 1.15);
    this.boom(t, 95, 45, 0.45, 0.11, this.n.master);
  }

  tick() {
    const c = this.audible(); if (!c) return;
    this.burst(c.currentTime, 0.018, 3200, 0.08, 'bandpass', 2.5, this.n.master);
    this.note('sine', 1900, c.currentTime, 0.035, 0.028, this.n.master);
  }

  panel(open: boolean) {
    const c = this.audible(); if (!c) return;
    const t = c.currentTime, to = this.gain(1), wet = this.gain(0.6);
    to.connect(this.n.master); to.connect(wet).connect(this.n.room);
    (open ? [74, 81, 86, 89] : [89, 86, 81, 74]).forEach((m, i) => this.note('sine', hz(m), t + i * 0.055, 0.7, 0.022, to, 0.03, 0, open ? 1.02 : 0.98));
    this.run([], [to, wet], t, t + 3);
  }

  chime() { const c = this.audible(); if (c) [0, 7, 12, 16].forEach((m, i) => this.epiano(62 + m, c.currentTime + i * 0.09, 1.4, 0.07, this.n.master)); }
  thud() {
    const c = this.audible(); if (!c) return;
    this.burst(c.currentTime, 0.25, 170, 0.28, 'lowpass', 0.8, this.n.master); this.boom(c.currentTime, 80, 38, 0.3, 0.18, this.n.master);
  }

  // --- plumbing
  private wake() {
    const c = this.ctx; if (!c || c.state === 'closed') return;
    void (this.hidden ? c.suspend() : c.resume()).catch(() => {});
  }
  private apply() { if (this.ctx) this.n.master.gain.setTargetAtTime(this.on ? this.volume : 0, this.ctx.currentTime, 0.12); }
  /** The context, but only when a new sound could actually be heard. */
  private audible() { return this.ctx && this.on && this.volume > 0 && !this.hidden ? this.ctx : null; }
  /** drive() runs every frame, so only schedule when the value really moved. */
  private to(p: AudioParam, v: number, tc = 0.12, t = this.ctx!.currentTime) {
    const last = this.sent.get(p);
    if (last !== undefined && Math.abs(v - last) <= Math.abs(v) * 0.01 + 1e-4) return;
    this.sent.set(p, v); p.setTargetAtTime(v, t, tc);
  }
  private gain(v: number) { const g = this.ctx!.createGain(); g.gain.value = v; return g; }
  private filter(type: BiquadFilterType, f: number, q = 0.7) { const b = this.ctx!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  private osc(type: OscillatorType, f: number) { const o = this.ctx!.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  private source(buffer: AudioBuffer, loop = false) { const s = this.ctx!.createBufferSource(); s.buffer = buffer; s.loop = loop; return s; }
  /** Play a one-off voice and unplug everything once it has finished. */
  private run(src: AudioScheduledSourceNode[], nodes: AudioNode[], t: number, end: number) {
    if (!src.length) { const clock = this.osc('sine', 1); clock.onended = () => nodes.forEach((x) => x.disconnect()); clock.start(t); clock.stop(end); return; }
    this.live++;
    src[0].onended = () => { this.live--; for (const x of src) x.disconnect(); for (const x of nodes) x.disconnect(); };
    for (const s of src) { if ('loop' in s) (s as AudioBufferSourceNode).start(t, this.r() * 2); else s.start(t); s.stop(end); }
  }
  private note(type: OscillatorType, f: number, t: number, len: number, v: number, to: AudioNode, attack = 0.005, cut = 0, glide = 1) {
    if (this.live >= VOICES) return;
    const o = this.osc(type, f), g = this.gain(0), lp = cut ? this.filter('lowpass', cut) : null;
    if (glide !== 1) o.frequency.exponentialRampToValueAtTime(f * glide, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, len * 0.4), len * 0.14);
    if (lp) o.connect(lp).connect(g).connect(to); else o.connect(g).connect(to);
    this.run([o], lp ? [lp, g] : [g], t, t + len);
  }
  private burst(t: number, len: number, freq: number, v: number, type: BiquadFilterType, q: number, to: AudioNode, attack = 0.002) {
    if (this.live >= VOICES) return;
    const s = this.source(this.n.white, true), f = this.filter(type, freq, q), g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(to); this.run([s], [f, g], t, t + len);
  }
  /** A soft low thump: a sine dropping in pitch. */
  private boom(t: number, from: number, down: number, len: number, v: number, to: AudioNode) {
    const o = this.osc('sine', from), g = this.gain(0);
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(down, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(to); this.run([o], [g], t, t + len);
  }

  // --- the fixed graph
  private build(c: AudioContext): Rig {
    const rate = c.sampleRate, r = this.r;
    const buffer = (sec: number, fill: (d: Float32Array, ch: number) => void, ch = 1) => {
      const b = c.createBuffer(ch, Math.floor(rate * sec), rate);
      for (let k = 0; k < ch; k++) fill(b.getChannelData(k), k);
      return b;
    };
    const white = buffer(3, (d) => { for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; });
    const brown = buffer(5, (d) => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (r() * 2 - 1) * 0.02) / 1.004; d[i] = v * 3.5; } });
    const crackle = buffer(4, (d) => { for (let n = 0; n < 90; n++) { const at = Math.floor(r() * (d.length - 200)), a = r() ** 3; for (let i = 0; i < 60; i++) d[at + i] += (r() * 2 - 1) * a * Math.exp(-i / 9); } });
    // drops on the roof: separate little pitched taps, baked once so they cost nothing
    const drops = buffer(4, (d) => { for (let n = 0; n < 160; n++) { const at = Math.floor(r() * (d.length - 1500)), a = 0.15 + r() ** 2 * 0.6, w = (2 * Math.PI * (500 + r() * 2200)) / rate; for (let i = 0; i < 1400; i++) d[at + i] += Math.sin(w * i) * a * Math.exp(-i / 220); } });
    const reverb = (sec: number, out: AudioNode) => {
      const v = c.createConvolver();
      v.buffer = buffer(sec, (d) => { let low = 0; for (let i = 0; i < d.length; i++) { low += (r() * 2 - 1 - low) * 0.35; d[i] = low * (1 - i / d.length) ** 3.2; } }, 2);
      v.connect(out); return v;
    };

    const master = this.gain(0), comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 3; comp.knee.value = 8; comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(comp).connect(c.destination);
    const music = this.gain(0), tone = this.filter('lowpass', 5200), warm = this.filter('lowshelf', 220), duck = this.gain(1);
    warm.gain.value = 0; music.connect(tone).connect(warm).connect(duck).connect(master);
    music.gain.setValueAtTime(0, c.currentTime); music.gain.linearRampToValueAtTime(0.9, c.currentTime + 4); // intro swell
    const out = this.filter('lowpass', 16000), outG = this.gain(1); out.connect(outG).connect(master);
    const room = reverb(2.6, music), hall = reverb(6, music);
    const zones = {} as Record<Zone, GainNode>;
    for (const z of ZONES) {
      const g = (zones[z] = this.gain(z === this.now ? MIX[z][0] : 0)), a = this.gain(MIX[z][1]), b = this.gain(MIX[z][2]);
      this.level[z] = z === this.now ? 1 : 0;
      g.connect(music); g.connect(a).connect(room); g.connect(b).connect(hall);
    }

    const loop = (b: AudioBuffer, type: BiquadFilterType, f: number, q: number, v: number, to: AudioNode) => {
      const s = this.source(b, true), fl = this.filter(type, f, q), g = this.gain(v);
      s.connect(fl).connect(g).connect(to); s.start(0, r() * 2);
      return [g, fl] as const;
    };
    loop(crackle, 'highpass', 900, 0.7, 0.07, zones.memory);
    const rain = [loop(brown, 'lowpass', 600, 0.7, 0.075, out), loop(white, 'bandpass', 1500, 0.5, 0.03, out), loop(white, 'highpass', 4800, 0.7, 0.016, out)].map((x) => x[0]);
    const patter = loop(drops, 'lowpass', 3200, 0.7, 0, master)[0];
    loop(brown, 'lowpass', 170, 0.7, 0.07, out); // the city itself
    const [wind, windF] = loop(white, 'bandpass', 350, 0.6, 0, out), [tyre, tyreF] = loop(white, 'bandpass', 1800, 0.8, 0, out), spray = loop(white, 'bandpass', 850, 0.9, 0, out)[0];

    const a = this.osc('sawtooth', 44), b = this.osc('triangle', 66.5), body = this.filter('lowpass', 170, 3), engine = this.gain(0);
    a.connect(body); b.connect(body); body.connect(engine).connect(out);
    const w = this.osc('sine', 310), w2 = this.osc('sine', 467), whine = this.gain(0), w2g = this.gain(0.4);
    w.connect(whine); w2.connect(w2g).connect(whine); whine.connect(out);
    for (const o of [a, b, w, w2]) o.start();
    this.sent.clear();
    return { master, music, tone, warm, duck, room, hall, out, outG, zones, white, brown, crackle, rain, patter, wind, windF, tyre, tyreF, spray, a, b, w, w2, body, engine, whine };
  }

  // --- music
  private schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.4) {
      const t = this.next, s = this.step;
      for (const z of ZONES) {
        this.level[z] += ((z === this.now ? 1 : 0) - this.level[z]) * (1 - Math.exp(-STEP / 1.3));
        if (!this.audible() || (z !== this.now && this.level[z] < 0.04)) { this.heard.delete(z); continue; }
        // a layer just faded in: start its sustained parts now rather than at the next chord
        const fresh = !this.heard.has(z); this.heard.add(z);
        this[z](s, t, fresh, this.n.zones[z]);
      }
      if (t > this.passAt) { if (this.audible()) this.passBy(t); this.passAt = t + 16 + this.r() * 26; }
      this.next += STEP; this.step++;
    }
  }
  /** Traffic a few blocks off: a passing hum, or now and then a faint wail. */
  private passBy(t: number) {
    const pan = this.ctx!.createStereoPanner(), side = this.r() < 0.5 ? -0.8 : 0.8, len = 5 + this.r() * 3, g = this.gain(0), wail = this.r() < 0.3;
    pan.pan.setValueAtTime(side, t); pan.pan.linearRampToValueAtTime(-side, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(wail ? 0.008 : 0.05, t + len * 0.5); g.gain.linearRampToValueAtTime(0, t + len);
    g.connect(pan).connect(this.n.out);
    if (wail) {
      const o = this.osc('triangle', 660), lfo = this.osc('sine', 0.45), depth = this.gain(110), wet = this.gain(1.5);
      lfo.connect(depth).connect(o.frequency); o.connect(g); pan.connect(wet).connect(this.n.hall);
      this.run([o, lfo], [depth, wet, g, pan], t, t + len);
    } else {
      const s = this.source(this.n.brown, true), f = this.filter('bandpass', 300, 1.5);
      f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(230, t + len);
      s.connect(f).connect(g); this.run([s], [f, g, pan], t, t + len);
    }
  }

  /** Slow jazz-noir trio: a sixteen-bar form, a sax that mostly waits, brushes, a warm pad underneath. */
  private boulevard(s: number, t: number, fresh: boolean, out: GainNode) {
    const Dm = [38, 53, 57, 60, 64], Gm = [43, 53, 58, 62, 69], Bb = [46, 53, 57, 62, 65], A7 = [45, 55, 58, 61, 65];
    const form = [Dm, Dm, Gm, Gm, Bb, A7, Dm, Dm, Gm, [48, 52, 57, 58, 62], [41, 52, 55, 57, 60], Bb, [40, 55, 58, 62, 67], A7, Dm, A7];
    const bar = Math.floor(s / 16) % 16, i = s % 16, beat = i / 4, chord = form[bar], [root, ...v] = chord;
    if (i === 0 || fresh) { const len = BAR * 1.15 - i * STEP; for (const m of [v[0] - 12, v[1], v[3]]) this.note('sawtooth', hz(m) * (0.997 + this.r() * 0.006), t, len, 0.014, out, Math.min(1.4, len * 0.4), 650); }
    if (s < 32) return; // the pad swells in before the band
    const late = 0.025, swing = BEAT * (2 / 3);
    if (i % 4 === 0) {
      const walking = bar % 8 >= 4, b = beat;
      if (walking || b % 2 === 0) this.upright(walking ? root + [0, 7, 10, 12][(b + (bar % 2)) % 4] : root + (b ? 7 : 0), t + late, BEAT * (walking ? 1.1 : 1.9), out);
      this.burst(t, BEAT * 0.95, 3200, 0.022, 'bandpass', 0.6, out, BEAT * 0.4); // brush circling
      this.burst(t, 0.4, 8000, 0.012, 'highpass', 0.8, out);
      if (b % 2) { this.burst(t + late, 0.22, 2100, 0.05, 'bandpass', 0.7, out); this.burst(t + swing, 0.25, 8600, 0.008, 'highpass', 0.8, out); }
    }
    if (i === 0 || (i === 8 && this.r() < 0.3)) { const at = t + (i ? swing : this.r() < 0.4 ? swing : late); v.forEach((m, k) => this.epiano(m, at + k * 0.018, BEAT * (i ? 1.6 : 3), 0.027, out)); }
    // [beat, midi, beats] per phrase; bars without one are rests
    const lines: Record<number, [number, number, number][]> = {
      1: [[1, 69, 0.66], [1.66, 72, 0.34], [2, 74, 3]],
      4: [[0.66, 77, 1], [1.66, 76, 0.34], [2, 74, 0.66], [2.66, 72, 0.34], [3, 69, 2.6]],
      8: [[2, 70, 0.66], [2.66, 74, 0.34], [3, 81, 2]], 9: [[1.66, 79, 2.8]],
      12: [[0.66, 67, 0.66], [2, 70, 0.66], [2.66, 73, 1.3]], 13: [[0, 76, 1], [1.66, 74, 3.4]],
    };
    if (i === 0 && lines[bar]) for (const [o, m, d] of lines[bar]) this.horn(m - 12, t + o * BEAT + 0.07, d * BEAT, out);
  }
  /** Solo felt piano, very sparse. */
  private memory(s: number, t: number, _fresh: boolean, out: GainNode) {
    const bar = Math.floor(s / 16) % 8, i = s % 16;
    const low = [[50, 57], [46, 53], [43, 50], [45, 52]][Math.floor(bar / 2)];
    const tune: [number, number][][] = [[[4, 69], [8, 77], [12, 76]], [[6, 72]], [[4, 74], [10, 69]], [], [[4, 70], [8, 74], [14, 81]], [[8, 79]], [[2, 76], [8, 73]], [[4, 74]]];
    if (i === 0 && bar % 2 === 0) low.forEach((m, k) => this.felt(m, t + k * 0.14, 6, 0.075, out));
    for (const [at, m] of tune[bar]) if (at === i && this.r() < 0.9) this.felt(m, t + 0.03 + this.r() * 0.03, 4.5, 0.08 + this.r() * 0.025, out);
  }
  /** Low pulsing bass ducked on every beat, a minor drone, far-off metal. */
  private machine(s: number, t: number, fresh: boolean, out: GainNode) {
    const i = s % 16, root = [38, 38, 34, 33][Math.floor(s / 32) % 4];
    if (s % 32 === 0 || fresh) { const len = (32 - (s % 32)) * STEP + 0.6; for (const m of [50, 57, 65]) this.note('sawtooth', hz(m) * (0.996 + this.r() * 0.008), t, len, 0.009, out, Math.min(1.2, len * 0.4), 520); }
    if (i % 4 === 0) this.boom(t, 90, 42, 0.32, 0.17, out);
    else if (this.live < VOICES) {
      const o = this.osc('sawtooth', hz(root + (i % 4 === 3 ? 12 : 0))), f = this.filter('lowpass', 700, 5), g = this.gain(0), peak = [0, 0.045, 0.075, 0.09][i % 4];
      f.frequency.setValueAtTime(260 + 500 * (0.5 + 0.5 * Math.sin(s / 41)), t); f.frequency.exponentialRampToValueAtTime(130, t + STEP);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.012); g.gain.setTargetAtTime(0, t + STEP * 0.6, 0.03);
      o.connect(f).connect(g).connect(out); this.run([o], [f, g], t, t + STEP * 1.2);
    }
    if (s % 16 === 10 && this.r() < 0.5) for (const k of [1, 1.41, 2.76]) this.note('sine', (310 + this.r() * 6) * k, t, 1.8, 0.012 / k, out, 0.004);
  }
  /** Glassy arpeggio over a sub, with little digital ticks. */
  private underground(s: number, t: number, fresh: boolean, out: GainNode) {
    const i = s % 16, part = Math.floor(s / 32) % 4;
    const notes = [[62, 65, 69, 76], [62, 65, 70, 74], [62, 67, 70, 77], [61, 64, 69, 76]][part], sub = [38, 34, 31, 33][part];
    if (s % 32 === 0 || fresh) { const len = (32 - (s % 32)) * STEP + 0.5; this.note('sine', hz(sub), t, len, 0.11, out, Math.min(1, len * 0.4)); this.note('triangle', hz(sub + 12) * 1.004, t, len, 0.025, out, Math.min(1.5, len * 0.4), 300); }
    if (i % 2 === 0 && this.r() < (part % 2 ? 0.55 : 0.75)) {
      const m = notes[[0, 1, 2, 3, 2, 1, 3, 0][i / 2]] + (this.r() < 0.12 ? 12 : 0);
      this.note('sine', hz(m), t, 1.3, 0.055, out, 0.008); this.note('sine', hz(m) * 3.01, t, 0.35, 0.009, out, 0.004);
    }
    if (this.r() < 0.14) this.burst(t, 0.016, 5000 + this.r() * 4000, 0.035, 'bandpass', 6, out);
  }
  /** Wide brass-like pads with slow filter swells and a rare lonely lead. */
  private skyline(s: number, t: number, fresh: boolean, out: GainNode) {
    const part = Math.floor(s / 32) % 4, chord = [[50, 57, 65], [46, 57, 62], [43, 58, 65], [45, 55, 64]][part];
    if ((s % 32 === 0 || fresh) && this.live < VOICES - 6) {
      const len = (32 - (s % 32)) * STEP + 1.6, f = this.filter('lowpass', 220, 1.2), g = this.gain(0), o: OscillatorNode[] = [];
      f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(1500, t + len * 0.55); f.frequency.linearRampToValueAtTime(320, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.036, t + Math.min(2, len * 0.4)); g.gain.setValueAtTime(0.036, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len);
      for (const m of chord) for (const d of [-7, 8]) { const x = this.osc('sawtooth', hz(m)); x.detune.value = d; x.connect(f); o.push(x); }
      f.connect(g).connect(out); this.run(o, [f, g], t, t + len);
    }
    if (s % 64 === 24) this.note('triangle', hz([81, 77, 76, 74][Math.floor(s / 64) % 4]), t, BAR * 1.4, 0.04, out, 0.5, 1800);
  }

  // --- instruments
  private upright(m: number, t: number, len: number, out: AudioNode) {
    if (this.live >= VOICES) return;
    const o = this.osc('triangle', hz(m)), x = this.osc('sawtooth', hz(m)), xg = this.gain(0.16), f = this.filter('lowpass', 900), g = this.gain(0);
    f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(210, t + 0.25);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.19, t + 0.014); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(f); x.connect(xg).connect(f); f.connect(g).connect(out);
    this.run([o, x], [xg, f, g], t, t + len);
  }
  /** Electric piano: a sine bent by a second sine. */
  private epiano(m: number, t: number, len: number, v: number, out: AudioNode) {
    if (this.live >= VOICES) return;
    const f = hz(m), o = this.osc('sine', f), mod = this.osc('sine', f * 2), mg = this.gain(0), g = this.gain(0);
    mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0006, t + len);
    mod.connect(mg).connect(o.frequency); o.connect(g).connect(out);
    this.run([o, mod], [mg, g], t, t + len);
  }
  private felt(m: number, t: number, len: number, v: number, out: AudioNode) {
    this.note('triangle', hz(m), t, len, v, out, 0.014, 1300);
    this.note('sine', hz(m) * 2.003, t, len * 0.5, v * 0.25, out, 0.012);
    this.burst(t, 0.04, 600, v * 0.25, 'lowpass', 0.7, out);
  }
  /** Breathy tenor line. */
  private horn(m: number, t: number, len: number, out: AudioNode) {
    if (this.live >= VOICES) return;
    const h = hz(m), o = this.osc('sawtooth', h), f = this.filter('lowpass', 450, 1.4), f2 = this.filter('peaking', 620, 1), g = this.gain(0), vib = this.osc('sine', 4.9), vg = this.gain(0);
    f2.gain.value = 7;
    o.frequency.setValueAtTime(h * 0.96, t); o.frequency.exponentialRampToValueAtTime(h, t + 0.12);
    vg.gain.setValueAtTime(0, t + Math.min(len * 0.3, 0.4)); vg.gain.linearRampToValueAtTime(h * 0.01, t + Math.min(len, 1.2)); vib.connect(vg).connect(o.frequency);
    f.frequency.setValueAtTime(450, t); f.frequency.linearRampToValueAtTime(1350, t + 0.16); f.frequency.linearRampToValueAtTime(700, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.09); g.gain.linearRampToValueAtTime(0.036, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(f).connect(f2).connect(g).connect(out);
    this.run([o, vib], [vg, f, f2, g], t, t + len);
    this.burst(t, Math.min(len, 0.7), 2300, 0.016, 'bandpass', 0.8, out, 0.07); // breath
  }
}
