import { clamp } from './math';
import type { Controls } from './flight';

/** A game controller in the W3C "standard" layout, read into the same controls as the keyboard. No DOM. */
export const DEAD = 0.16;
const TAPS: [number, string][] = [[0, 'PadA'], [2, 'KeyE'], [3, 'KeyV'], [1, 'Escape'], [9, 'KeyT'], [8, 'KeyH'], [12, 'KeyP'], [13, 'KeyM']];
type Button = { pressed: boolean; value: number };

const num = (v: number | undefined) => (Number.isFinite(v) ? clamp(v!, -1, 1) : 0);
/** Round dead zone, rescaled so it starts from nothing, with a slight curve for fine steering. */
function stick(x: number | undefined, y: number | undefined) {
  const a = num(x), b = num(y), m = Math.hypot(a, b);
  if (m <= DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) ** 1.4 / m;
  return { x: clamp(a * k, -1, 1), y: clamp(b * k, -1, 1) };
}

/** `held` remembers which buttons were down, so each press gives its key code once. */
export function readPad(axes: readonly number[], buttons: readonly Button[], held: Set<number>) {
  const down = (i: number) => !!buttons[i]?.pressed;
  // triggers rest a little above zero on worn pads
  const pull = (i: number) => { const v = buttons[i]?.value; const t = Number.isFinite(v) ? clamp(v!, 0, 1) : down(i) ? 1 : 0; return t > 0.05 ? t : 0; };
  const move = stick(axes[0], axes[1]), look = stick(axes[2], axes[3]);
  const controls: Controls = {
    steer: move.x,
    throttle: pull(7) - pull(6),
    lift: clamp((down(5) ? 1 : 0) - (down(4) ? 1 : 0) - move.y, -1, 1),
    boost: down(0),
  };
  const codes: string[] = [];
  for (const [i, code] of TAPS) {
    if (!down(i)) held.delete(i);
    else if (!held.has(i)) { held.add(i); codes.push(code); }
  }
  return { controls, look, codes, active: Math.abs(controls.steer) + Math.abs(controls.throttle) + Math.abs(controls.lift) > 0.05 };
}
