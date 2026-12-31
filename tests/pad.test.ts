import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEAD, readPad } from '../src/core/pad';
import { Input } from '../src/ui/controls';

const buttons = (down: Record<number, number> = {}) => Array.from({ length: 17 }, (_, i) => ({ pressed: (down[i] ?? 0) > 0.5, value: down[i] ?? 0 }));
const read = (axes: number[], down: Record<number, number> = {}) => readPad(axes, buttons(down), new Set());

describe('readPad', () => {
  it('ignores a resting stick and starts from nothing past the dead zone', () => {
    expect(read([DEAD * 0.7, DEAD * 0.7, 0.1, -0.1])).toMatchObject({ controls: { steer: 0, lift: 0 }, look: { x: 0, y: 0 }, active: false });
    expect(read([DEAD + 0.01, 0]).controls.steer).toBeLessThan(0.01);
    expect(read([1, 0]).controls.steer).toBe(1);
    expect(read([-0.5, 0]).controls.steer).toBeGreaterThan(-0.5);
  });
  it('maps triggers, bumpers, stick and A', () => {
    expect(read([0, -1]).controls.lift).toBe(1);
    expect(read([], { 7: 0.6 }).controls.throttle).toBe(0.6);
    expect(read([], { 6: 1 }).controls.throttle).toBe(-1);
    expect(read([], { 4: 1 }).controls.lift).toBe(-1);
    expect(read([0, -1], { 5: 1 }).controls.lift).toBe(1);
    expect(read([], { 0: 1 }).controls.boost).toBe(true);
    expect(read([0, 0, 1, 0]).look.x).toBe(1);
  });
  it('gives each code once per press', () => {
    const held = new Set<number>(), all = buttons({ 0: 1, 1: 1, 2: 1, 3: 1, 8: 1, 9: 1, 12: 1, 13: 1 });
    expect(readPad([], all, held).codes).toEqual(['PadA', 'KeyE', 'KeyV', 'Escape', 'KeyT', 'KeyH', 'KeyP', 'KeyM']);
    expect(readPad([], all, held).codes).toEqual([]);
    readPad([], buttons(), held);
    expect(readPad([], buttons({ 2: 1 }), held).codes).toEqual(['KeyE']);
  });
  it('survives missing and broken input', () => {
    expect(readPad([], [], new Set())).toMatchObject({ codes: [], active: false });
    const r = readPad([NaN, Infinity, 5, NaN], [], new Set());
    expect(r.controls.steer).toBe(0); expect(r.look).toEqual({ x: 1, y: 0 });
    expect(read([], { 7: NaN }).controls.throttle).toBe(0);
  });
});

describe('Input with a controller', () => {
  afterEach(() => vi.unstubAllGlobals());
  const make = () => {
    vi.stubGlobal('addEventListener', () => {});
    const el = { addEventListener() {}, querySelectorAll: () => [], firstElementChild: null } as unknown as HTMLElement;
    const input = new Input(el, el, el), keys: string[] = [];
    input.onKey = (k) => keys.push(k); input.enabled = true;
    return { input, keys };
  };
  const plug = (...pads: unknown[]) => vi.stubGlobal('navigator', { getGamepads: () => pads });
  const pad = (down: Record<number, number>, more = {}) => ({ index: 0, connected: true, mapping: 'standard', axes: [1, 0, 0, 0], buttons: buttons(down), ...more });

  it('stops driving when the pad is pulled out', () => {
    const { input } = make(); plug(pad({ 7: 1 }));
    expect(input.read()).toMatchObject({ steer: 1, throttle: 1 });
    expect(input.active).toBe(true);
    plug(null);
    expect(input.read()).toMatchObject({ steer: 0, throttle: 0 });
    expect(input.active).toBe(false);
  });
  it('sends menu codes but does not drive while disabled', () => {
    const { input, keys } = make(); input.enabled = false; plug(pad({ 1: 1 }));
    expect(input.read().steer).toBe(0);
    input.clear(); input.poll();
    expect(keys).toEqual(['Escape']);
  });
  it('stays quiet on the plain page, odd pads and blocked or missing API', () => {
    const { input, keys } = make(); input.paused = true; plug(pad({ 1: 1 }));
    expect(input.read().steer).toBe(0); expect(keys).toEqual([]);
    input.paused = false; plug(pad({ 1: 1 }, { mapping: '' }));
    expect(input.read().steer).toBe(0);
    vi.stubGlobal('navigator', { getGamepads: () => { throw new Error('SecurityError'); } });
    expect(input.read().steer).toBe(0);
    vi.stubGlobal('navigator', {});
    expect(() => input.poll()).not.toThrow();
  });
});
