import { CLIMB, SPIN, TICKS, chirpAt, soundsBetween, tickAt, whistleAt } from '../core/space';

/** Loudness of the whole layer. It should be noticed only when the music leaves room. */
const LEVEL = 0.9;

/** Space, heard from far away. Everything goes through one long echo. */
export class Space {
  private bus: GainNode; private echo: ConvolverNode; private near = -1; private last: number | null = null; private side = 1;

  constructor(private c: BaseAudioContext, to: AudioNode) {
    this.bus = this.gain(0); this.bus.connect(to);
    const n = Math.ceil(c.sampleRate * 3), room = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    this.echo = c.createConvolver(); this.echo.buffer = room; this.echo.connect(this.bus);
    // The hum of the Perseus black hole is a B flat far below hearing. Here it is, many octaves up, as breath instead of a note
    const wind = c.createBufferSource(); wind.buffer = this.wind(); wind.loop = true;
    for (const [f, q, v, slow] of [[116.5, 9, 0.30, 0.043], [233, 12, 0.26, 0.031], [466, 14, 0.14, 0.057], [1400, 1.2, 0.007, 0.071]]) {
      const b = c.createBiquadFilter(), g = this.gain(v), o = c.createOscillator(), sway = this.gain(v * 0.7);
      b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; o.frequency.value = slow; o.connect(sway).connect(g.gain); o.start();
      wind.connect(b).connect(g).connect(this.bus);
    }
    wind.start();
  }

  /** Call every frame: `time` is the game's clock, `near` is `depth()`. With `quiet`, nothing new begins. */
  update(time: number, near: number, quiet = false) {
    if (Math.abs(near - this.near) > 0.01) { this.near = near; this.bus.gain.setTargetAtTime(near * LEVEL, this.c.currentTime, 0.8); }
    const from = this.last ?? time; this.last = time;
    if (quiet || time - from > 1) return;
    for (const s of soundsBetween(from, time)) this[s]();
  }

  /** Two black holes becoming one, then a low ring. */
  chirp() {
    const t = this.c.currentTime, o = this.osc('sine', chirpAt(CLIMB)), g = this.gain(0), end = t + CLIMB;
    for (let i = 1; i <= 60; i++) { const k = 1 - (1 - i / 60) ** 2; o.frequency.linearRampToValueAtTime(chirpAt(CLIMB * (1 - k)), t + CLIMB * k); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + CLIMB * 0.5); g.gain.exponentialRampToValueAtTime(0.07, end); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.3);
    this.play(o, g, t, end + 0.3, 0);
    const r = this.osc('sine', 110), h = this.gain(0); r.frequency.setValueAtTime(110, end); r.frequency.exponentialRampToValueAtTime(58, end + 2.5);
    h.gain.setValueAtTime(0, end); h.gain.linearRampToValueAtTime(0.10, end + 0.03); h.gain.exponentialRampToValueAtTime(0.0001, end + 2.8); this.play(r, h, end, end + 2.8, 0);
  }
  /** A dead star turning: soft ticks that swell and pass. */
  pulsar() {
    const t = this.c.currentTime + 0.05, side = this.turn();
    for (let i = 0; i < TICKS; i++) {
      const at = t + i * SPIN, o = this.osc('triangle', 420), g = this.gain(0); o.frequency.setValueAtTime(420, at); o.frequency.exponentialRampToValueAtTime(150, at + 0.05);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.10 * tickAt(i), at + 0.004); g.gain.exponentialRampToValueAtTime(0.00001, at + 0.09); this.play(o, g, at, at + 0.1, side * (0.7 - (1.4 * i) / TICKS));
    }
  }
  /** Three falling whistles, each further away. */
  whistler() {
    const side = this.turn();
    for (let k = 0; k < 3; k++) {
      const at = this.c.currentTime + 0.05 + k * 1.7, o = this.osc('sine', whistleAt(0)), g = this.gain(0);
      o.frequency.setValueAtTime(whistleAt(0), at); for (let i = 1; i <= 40; i++) o.frequency.linearRampToValueAtTime(whistleAt((i / 40) * 2.2), at + (i / 40) * 2.2);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.022 / (1 + k * 0.7), at + 0.35); g.gain.linearRampToValueAtTime(0, at + 2.2); this.play(o, g, at, at + 2.2, side * (0.6 - k * 0.5));
    }
  }

  private turn() { return (this.side = -this.side); }
  private gain(v: number) { const g = this.c.createGain(); g.gain.value = v; return g; }
  private osc(type: OscillatorType, f: number) { const o = this.c.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  private play(o: OscillatorNode, g: GainNode, from: number, to: number, pan: number) {
    const p = this.c.createStereoPanner(); p.pan.value = pan; o.connect(g).connect(p); p.connect(this.bus); p.connect(this.echo);
    o.onended = () => { o.disconnect(); g.disconnect(); p.disconnect(); }; o.start(from); o.stop(to);
  }
  /** Noise whose end melts into its start, so the wind never clicks. */
  private wind() {
    const r = this.c.sampleRate, n = r * 6, x = Math.floor(r / 2), b = this.c.createBuffer(1, n, r), d = b.getChannelData(0);
    const w = new Float32Array(n + x); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    for (let i = 0; i < n; i++) { const k = Math.min(1, i / x); d[i] = w[i] * Math.sqrt(k) + (k < 1 ? w[n + i] * Math.sqrt(1 - k) : 0); }
    return b;
  }
}
