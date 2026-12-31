import { LEVELS, warm, type Levels, type Moment } from '../core/soundscape';
import { RATE, prepare } from './bake';
import { Band } from './band';
import { CarSound } from './car';
import { CitySound, type Ear, type Sources } from './city';
import { Desk } from './desk';
import { Touch, type Cue } from './touch';

/** One whole soundtrack on one audio context. Apart from the browser parts below, so that it can also be played into a file for checks. */
export class Show {
  readonly desk: Desk; readonly band: Band; readonly car: CarSound; readonly city: CitySound; readonly touch: Touch; heat = 0; private read = 0; private boosting = false;
  constructor(c: BaseAudioContext, src: Sources, light: boolean, seed: number) { const d = this.desk = new Desk(c, light); this.band = new Band(d, seed); this.car = new CarSound(d); this.city = new CitySound(d, src, this.band, light); this.touch = new Touch(d, this.band); }
  /** `close` is how near a billboard is to being read: 0 or 1. */
  update(m: Moment, ear: Ear, time: number, near: number, close: boolean, dt: number) {
    this.heat = warm(this.heat, m, dt); this.read += ((m.reading ? 1 : close ? 0.45 : 0) - this.read) * (1 - Math.exp(-dt * 1.1));
    if (m.boost && !this.boosting && m.throttle > 0 && m.scene !== 'trip') this.car.boost(); this.boosting = m.boost;
    this.band.update(m.scene, this.heat, this.read, m.boost, dt); this.car.update(m, dt); this.city.update(m, ear, time, near, dt);
  }
}

/**
 * All the sound there is, made in the browser from nothing: no recordings, no downloads. Silent until a click or a key
 * press, as browsers ask. If a browser cannot do it, `ok` turns false and the game goes on without sound.
 */
export class Sound {
  on = true; ok = true; show: Show | null = null; private ctx: AudioContext | null = null; private hidden = false; private nap = 0; private full = false; private ran = 0; private levels: Levels = { ...LEVELS };
  constructor(private src: Sources, private light: boolean) { if (typeof AudioContext === 'undefined') this.ok = false; else prepare(light); }

  start() {
    if (this.ctx || !this.ok) return;
    try { this.ctx = new AudioContext({ sampleRate: RATE, latencyHint: this.light ? 'balanced' : 'interactive' }); this.show = new Show(this.ctx, this.src, this.light, Math.floor(Math.random() * 1e9)); } catch { void this.ctx?.close().catch(() => {}); this.ctx = this.show = null; this.ok = false; return; }
    // A phone call or a refusal can stop the whole graph; the next touch brings it back
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (this.on && !this.hidden && this.ctx?.state !== 'running') void this.ctx?.resume().catch(() => {}); });
    this.show.desk.levels(this.levels); this.apply();
  }
  set(on: boolean) { this.on = on; this.apply(); }
  /** Quiet while the tab is hidden or the plain page is open. */
  sleep(hidden: boolean) { this.hidden = hidden; this.apply(); }
  setLevels(l: Levels) { this.levels = { ...l }; this.show?.desk.levels(l); this.apply(); }
  private apply() {
    const c = this.ctx, s = this.show; if (!c || !s) return; clearTimeout(this.nap); const silent = !this.on || this.hidden, g = s.desk.out.gain, was = this.full; this.full = !silent;
    if (!silent) void c.resume().catch(() => {});
    // First in slowly, later quickly but never at once. Going quiet: fade, then rest, so a muted city costs nothing
    g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(silent ? 0 : this.levels.master, c.currentTime, silent ? 0.12 : was ? 0.1 : 0.7);
    if (silent) this.nap = window.setTimeout(() => void c.suspend().catch(() => {}), 700);
  }
  private get awake() { return this.show && this.full && this.ctx!.state === 'running' ? this.show : null; }
  /** Every frame. A broken sound must never stop the game: after three errors it goes silent for good. */
  update(m: Moment, ear: Ear, time: number, near: number, close: boolean, dt: number) { const s = this.awake; if (!s) return; try { s.update(m, ear, time, near, close, dt); } catch (e) { if (++this.ran > 3) { this.ok = false; this.set(false); this.show = null; } console.warn('Sound:', e); } }
  cue(c: Cue, board = 0) { try { if (this.full) this.show?.touch.play(c, board); } catch { /* silence is fine */ } }
  enter() { this.show?.car.enter(); }
  crash(hard: number) { this.awake?.car.crash(hard); }
  thunder(far: number, storm: number) { this.awake?.city.thunder(far, storm); }
}
