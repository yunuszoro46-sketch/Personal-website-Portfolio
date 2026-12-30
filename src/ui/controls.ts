import { clamp } from '../core/math';
import type { Controls } from '../core/flight';

const KEYS: Record<string, string> = {
  KeyW: 'go', ArrowUp: 'go', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'up', KeyC: 'down', ShiftLeft: 'boost', ShiftRight: 'boost',
};

/** Keyboard, mouse drag and touch, merged into one set of controls. */
export class Input {
  private held = new Set<string>();
  private stick = { x: 0, y: 0 };
  private drag: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | null = null;
  enabled = false;
  /** True while the plain page is showing: its keys belong to the browser. */
  paused = false;
  onKey: (code: string) => void = () => {};
  onTap: (x: number, y: number) => void = () => {};

  constructor(view: HTMLElement, stick: HTMLElement, pads: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (this.paused || e.ctrlKey || e.metaKey || e.altKey) return;
      const onButton = (e.target as HTMLElement).closest?.('button,a,input') && (e.code === 'Space' || e.code === 'Enter');
      // A focused slider keeps its arrow keys
      if ((e.target as HTMLInputElement).type === 'range' && e.code.startsWith('Arrow')) return;
      if (!e.repeat && !onButton) this.onKey(e.code);
      if (!this.enabled || onButton || !KEYS[e.code]) return;
      this.held.add(KEYS[e.code]); e.preventDefault();
    });
    addEventListener('keyup', (e) => { if (KEYS[e.code]) this.held.delete(KEYS[e.code]); });
    addEventListener('blur', () => this.clear());

    view.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener('pointermove', (e) => {
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      if (e.pointerType === 'mouse' && !e.buttons) { this.drag = null; return; }
      d.dx = e.clientX - d.x; d.dy = e.clientY - d.y;
      if (Math.hypot(d.dx, d.dy) > 8) d.moved = true;
    });
    const end = (e: PointerEvent) => {
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      if (!d.moved && e.type === 'pointerup') this.onTap(e.clientX, e.clientY);
    };
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end); view.addEventListener('lostpointercapture', end);

    const nub = stick.firstElementChild as HTMLElement;
    const move = (e: PointerEvent) => {
      const b = stick.getBoundingClientRect(), R = b.width / 2;
      let x = (e.clientX - b.left - R) / (R * 0.75), y = (e.clientY - b.top - R) / (R * 0.75);
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      this.stick = { x, y }; nub.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`;
    };
    stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); move(e); });
    stick.addEventListener('pointermove', (e) => { if (stick.hasPointerCapture(e.pointerId)) move(e); });
    const off = () => { this.stick = { x: 0, y: 0 }; nub.style.transform = ''; };
    stick.addEventListener('pointerup', off); stick.addEventListener('pointercancel', off);
    pads.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => {
      const k = b.dataset.k!;
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); this.held.add(k); if (k === 'boost') this.held.add('go'); });
      const up = () => { this.held.delete(k); if (k === 'boost') this.held.delete('go'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  clear() { this.held.clear(); this.drag = null; this.stick = { x: 0, y: 0 }; }

  read(): Controls {
    if (!this.enabled) return { steer: 0, throttle: 0, lift: 0, boost: false };
    const h = (k: string) => (this.held.has(k) ? 1 : 0), d = this.drag?.moved ? this.drag : null;
    const curve = (v: number) => Math.sign(v) * v * v;
    return {
      steer: clamp(h('right') - h('left') + curve(this.stick.x) + (d ? clamp(d.dx / 200, -1, 1) : 0), -1, 1),
      throttle: clamp(h('go') - h('back') - (Math.abs(this.stick.y) > 0.2 ? this.stick.y : 0), -1, 1),
      lift: clamp(h('up') - h('down') - (d ? clamp(d.dy / 200, -1, 1) : 0), -1, 1),
      boost: this.held.has('boost'),
    };
  }
  get active() { const c = this.read(); return Math.abs(c.steer) + Math.abs(c.throttle) + Math.abs(c.lift) > 0.05; }
}
