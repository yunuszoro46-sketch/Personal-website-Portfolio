import type { Levels } from '../core/soundscape';
import { baked } from './bake';

export type Bus = 'music' | 'car' | 'city' | 'touch';
export interface Strip { in: AudioNode; send: AudioNode; level: GainNode; wet: GainNode }

/**
 * The mixing desk. Four strips (music, car, city, interface) share one long room and one limiter; the master volume
 * comes last, so turning it down never changes the balance. Everything is made here, nothing is downloaded.
 */
export class Desk {
  readonly out: GainNode; readonly strips: Record<Bus, Strip>; readonly noise: AudioBuffer; readonly brown: AudioBuffer;
  /** One-off sounds playing now, for checks. */ voices = 0;
  private sent = new Map<AudioParam, number>(); private sum: GainNode; private room: ConvolverNode;

  constructor(readonly c: BaseAudioContext, light: boolean) {
    const sum = this.sum = this.gain(1), hold = c.createDynamicsCompressor(), even = this.gain(0.72), clip = c.createWaveShaper(); this.out = this.gain(0);
    hold.threshold.value = -9; hold.knee.value = 8; hold.ratio.value = 10; hold.attack.value = 0.004; hold.release.value = 0.35;
    // Straight up to 0.7, then bending: nothing can ever go past 1
    const n = 2048, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }
    clip.curve = curve; const floor = this.filter('highpass', 26, 0.7);
    sum.connect(floor).connect(hold).connect(even).connect(clip).connect(this.out).connect(c.destination);
    this.noise = baked('noise', light); this.brown = baked('brown', light);
    this.room = c.createConvolver(); this.room.buffer = baked('hall', light); const damp = this.filter('lowpass', 4200), clear = this.filter('highpass', 150); this.room.connect(damp).connect(clear).connect(sum);
    this.strips = { music: this.strip(-3.5), car: this.strip(-2), city: this.strip(-1.5), touch: this.strip(-3) }; this.strips.touch.level.gain.value = this.strips.touch.wet.gain.value = 1.7;
  }
  private strip(air: number): Strip {
    // A gentle shelf takes the edge off the top: nothing here may hurt an ear
    const shelf = this.c.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 5200; shelf.gain.value = air;
    const send = this.gain(1), level = this.gain(1), wet = this.gain(1); shelf.connect(level).connect(this.sum); send.connect(wet).connect(this.room); return { in: shelf, send, level, wet };
  }
  levels(l: Levels) { for (const k of ['music', 'car', 'city'] as const) for (const g of [this.strips[k].level, this.strips[k].wet]) this.to(g.gain, l[k] * l[k] * 1.5, 0.12); }

  // --- small tools
  get now() { return this.c.currentTime; }
  gain(v: number) { const g = this.c.createGain(); g.gain.value = v; return g; }
  filter(type: BiquadFilterType, f: number, q = 0.7) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  osc(type: OscillatorType | PeriodicWave, f: number, detune = 0) { const o = this.c.createOscillator(); if (typeof type === 'string') o.type = type as OscillatorType; else o.setPeriodicWave(type); o.frequency.value = f; o.detune.value = detune; return o; }
  pan(v: number) { const p = this.c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, v)); return p; }
  source(b: AudioBuffer, loop = true, rate = 1) { const s = this.c.createBufferSource(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; return s; }
  wave(harmonics: number[]) { const n = harmonics.length + 1, im = new Float32Array(n); harmonics.forEach((v, i) => { im[i + 1] = v; }); return this.c.createPeriodicWave(new Float32Array(n), im); }
  /** Called every frame: only schedules when the value has really moved. */
  to(p: AudioParam, v: number, tc = 0.12) {
    const last = this.sent.get(p); if (!Number.isFinite(v) || (last !== undefined && Math.abs(v - last) <= Math.abs(v) * 0.01 + 1e-5)) return;
    this.sent.set(p, v); p.setTargetAtTime(v, this.now, tc);
  }
  /** Start one-off sources and unplug everything after them when the last one ends. */
  once(srcs: AudioScheduledSourceNode[], nodes: AudioNode[], t: number, end: number) {
    let left = srcs.length; this.voices++;
    for (const s of srcs) { s.onended = () => { s.disconnect(); if (--left) return; for (const x of nodes) x.disconnect(); this.voices--; }; s.start(t); s.stop(end); }
  }
  /** Up in `a`, down over the rest: always from nothing and back to nothing, so no click. */
  swell(g: GainNode, t: number, a: number, v: number, end: number, curve: 'line' | 'fall' = 'fall') {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (curve === 'line') g.gain.linearRampToValueAtTime(0, end); else { g.gain.setTargetAtTime(0, t + a, (end - t - a) / 5); g.gain.setValueAtTime(v * Math.exp(-4.75), end - (end - t - a) * 0.05); g.gain.linearRampToValueAtTime(0, end); }
  }
}
