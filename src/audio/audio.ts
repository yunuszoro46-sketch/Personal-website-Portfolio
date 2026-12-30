export interface Ride { speed: number /* m/s, boost max ~100 */; throttle: number /* -1..1 */; boost: boolean; inside: boolean /* cabin view */ }

const unit = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

interface Engine { master: GainNode; out: BiquadFilterNode; level: GainNode; noise: AudioBuffer; low: OscillatorNode; mid: OscillatorNode; high: OscillatorNode; high2: OscillatorNode; body: BiquadFilterNode; hum: GainNode; whine: GainNode }

/** All the sound there is: one song on repeat, and the car's engine made in the browser. Either one works without the other. */
export class Audio {
  on = true; volume = 0.8;
  private song: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private n!: Engine;
  private hidden = false; private driven = 0;
  private sent = new Map<AudioParam, number>();

  /** Must be called from a click or key press, or the browser will not play it. The song downloads only now. */
  start() {
    if (!this.song) { this.song = document.createElement('audio'); this.song.loop = true; this.song.src = './audio/resonance.mp3'; }
    if (!this.ctx) try { this.ctx = new AudioContext(); this.n = this.build(this.ctx); } catch { void this.ctx?.close().catch(() => {}); this.ctx = null; }
    this.apply();
  }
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

  // --- plumbing
  private apply() {
    const s = this.song, c = this.ctx;
    if (s) { s.volume = this.volume; if (!this.on || this.hidden) s.pause(); else if (s.paused) void s.play().catch(() => {}); }
    if (c) { this.n.master.gain.setTargetAtTime(this.on ? this.volume : 0, c.currentTime, 0.12); void (this.hidden ? c.suspend() : c.resume()).catch(() => {}); }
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
    const low = this.osc('sawtooth', 44), mid = this.osc('triangle', 66.5), body = this.filter('lowpass', 170, 3), hum = this.gain(0);
    low.connect(body); mid.connect(body); body.connect(hum).connect(out);
    const high = this.osc('sine', 310), high2 = this.osc('sine', 467), whine = this.gain(0), soft = this.gain(0.4);
    high.connect(whine); high2.connect(soft).connect(whine); whine.connect(out);
    for (const o of [low, mid, high, high2]) o.start();
    return { master, out, level, noise, low, mid, high, high2, body, hum, whine };
  }
}
