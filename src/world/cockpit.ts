import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Surfaces the cabin shader knows. */
export const LEATHER = 0, BRUSHED = 1, RUBBER = 2, COPPER = 3, GLOSS = 4;
/** Lamps that follow the car: give one of these as `lit` and set `uSig` in the cabin. */
export const SIG = { boost: 10, brake: 11, left: 12, right: 13, air: 14, beat: 15 };
const HIDE = '#17181a', PAD = '#101113', ALU = '#26292c', GRAPHITE = '#3a3e42', BLACK = '#08090a', BRONZE = '#8a5230', THREAD = '#a8643a', OXIDE = '#5a1c18';
export const AMBER = '#ff8a35', ICE = '#7fdcea', RED = '#ff2f1f', GREEN = '#4bdb85';
type V = [number, number, number];

/** Collects shapes into one mesh. `at` moves the frame that later shapes are placed in. */
export class Kit {
  private list: THREE.BufferGeometry[] = []; private frames = [new THREE.Matrix4()];
  at(pos: V, rot: V, f: () => void) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ')).setPosition(...pos);
    this.frames.push(this.frames.at(-1)!.clone().multiply(m)); f(); this.frames.pop();
  }
  get frame() { return this.frames.at(-1)!; }
  add(g: THREE.BufferGeometry, color: string, mat = RUBBER, lit = 0) {
    const s = g.index ? g.toNonIndexed() : g, n = s.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), k = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; k[i * 2] = mat; k[i * 2 + 1] = lit; }
    s.deleteAttribute('uv'); s.setAttribute('color', new THREE.BufferAttribute(col, 3)); s.setAttribute('kind', new THREE.BufferAttribute(k, 2)); s.applyMatrix4(this.frame); this.list.push(s);
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, mat = RUBBER, lit = 0, r = 0.18) {
    const small = Math.min(w, h, d), g = lit || small < 0.0035 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, small * r); g.translate(x, y, z); this.add(g, color, mat, lit);
  }
  /** A turned part standing out of the panel (along z), from z to z + h. */
  turn(r0: number, r1: number, h: number, x: number, y: number, z: number, color: string, mat = BRUSHED, lit = 0, sides = 24) { const g = new THREE.CylinderGeometry(r1, r0, h, sides); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); this.add(g, color, mat, lit); }
  ring(r: number, t: number, x: number, y: number, z: number, color: string, mat = BRUSHED, lit = 0) { const g = new THREE.TorusGeometry(r, t, lit ? 5 : 8, 36); g.translate(x, y, z); this.add(g, color, mat, lit); }
  tube(pts: V[], r: number, color: string, mat = RUBBER, lit = 0, seg = 20) { this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8), color, mat, lit); }
  beam(a: V, b: V, w: number, h: number, color: string, mat = LEATHER, lit = 0) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = lit ? new THREE.BoxGeometry(w, h, A.distanceTo(B)) : new RoundedBoxGeometry(w, h, A.distanceTo(B), 3, Math.min(w, h) * 0.32);
    g.applyMatrix4(new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 1, 0))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); this.add(g, color, mat, lit);
  }
  merge() { return mergeGeometries(this.list)!; }
}

/** Printed legends and lit key caps, packed into one picture. */
export class Legends {
  readonly canvas = document.createElement('canvas'); private x: CanvasRenderingContext2D; private px = 4; private py = 4; private row = 0;
  private pos: number[] = []; private uv: number[] = []; private gain: number[] = [];
  constructor(private kit: () => Matrix) { this.canvas.width = this.canvas.height = 1024; this.x = this.canvas.getContext('2d')!; this.x.fillStyle = '#000'; this.x.fillRect(0, 0, 1024, 1024); }
  private place(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, mw: number, mh: number, x: number, y: number, z: number, gain: number) {
    if (this.px + w > 1020) { this.px = 4; this.py += this.row + 4; this.row = 0; }
    const c = this.x; c.save(); c.translate(this.px, this.py); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c); c.restore();
    const u0 = this.px / 1024, v0 = 1 - this.py / 1024, u1 = u0 + w / 1024, v1 = v0 - h / 1024, m = this.kit(), p = new THREE.Vector3();
    for (const [a, b] of [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]]) { p.set(x + (a - 0.5) * mw, y + (0.5 - b) * mh, z).applyMatrix4(m); this.pos.push(p.x, p.y, p.z); this.uv.push(a ? u1 : u0, b ? v1 : v0); this.gain.push(gain); }
    // a quad is listed clockwise from above, so both sides are drawn
    this.px += w + 4; this.row = Math.max(this.row, h);
  }
  /** Small printed words, `h` metres tall. */
  text(t: string, h: number, x: number, y: number, z: number, color = '#c9a27c', gain = 0.35) {
    const c = this.x; c.font = '400 26px "B612 Mono", monospace'; const w = Math.ceil(c.measureText(t).width) + 6;
    this.place(w, 32, (q) => { q.font = '400 26px "B612 Mono", monospace'; q.textBaseline = 'middle'; q.fillStyle = color; q.fillText(t, 3, 17); }, (h * w) / 32, h, x, y, z, gain);
  }
  /** A backlit key: dark lettering cut out of the glow. */
  key(icon: (q: CanvasRenderingContext2D) => void, w: number, h: number, x: number, y: number, z: number, color: string, gain: number) {
    const H = 64, W = Math.round((w / h) * H);
    this.place(W, H, (q) => { const g = q.createRadialGradient(W / 2, H * 0.55, 4, W / 2, H / 2, W * 0.75); g.addColorStop(0, color); g.addColorStop(1, '#120703'); q.globalAlpha = 0.34; q.fillStyle = g; q.fillRect(0, 0, W, H); q.globalAlpha = 1; q.translate(W / 2, H / 2); q.strokeStyle = q.fillStyle = color; q.lineWidth = 4; q.lineCap = q.lineJoin = 'round'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '400 24px "B612 Mono", monospace'; icon(q); }, w, h, x, y, z, gain);
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('gain', new THREE.Float32BufferAttribute(this.gain, 1)); return g; }
}
type Matrix = THREE.Matrix4;
const line = (...p: number[]) => (q: CanvasRenderingContext2D) => { q.beginPath(); for (let i = 0; i < p.length; i += 2) q[i && !Number.isNaN(p[i - 2]) ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); q.stroke(); };
const word = (t: string) => (q: CanvasRenderingContext2D) => q.fillText(t, 0, 2);
const ICONS = {
  lamp: (q: CanvasRenderingContext2D) => { q.beginPath(); q.arc(-2, 0, 13, -1.57, 1.57); q.closePath(); q.stroke(); for (const y of [-10, 0, 10]) line(-12, y, -24, y + 4)(q); },
  wiper: (q: CanvasRenderingContext2D) => { q.beginPath(); q.arc(0, 14, 28, 3.7, 5.7); q.stroke(); line(0, 14, 14, -8)(q); },
  fan: (q: CanvasRenderingContext2D) => { for (let i = 0; i < 3; i++) { q.rotate(2.094); q.beginPath(); q.ellipse(0, -11, 6, 10, 0.5, 0, 7); q.stroke(); } },
  glass: (q: CanvasRenderingContext2D) => { line(-20, 14, -14, -14, 14, -14, 20, 14, -20, 14)(q); for (const x of [-7, 3]) line(x, 6, x + 4, -6)(q); },
  lift: (q: CanvasRenderingContext2D) => { line(-14, 2, 0, -14, 14, 2)(q); line(-14, 16, 0, 0, 14, 16)(q); },
  lock: (q: CanvasRenderingContext2D) => { q.strokeRect(-12, -2, 24, 18); q.beginPath(); q.arc(0, -3, 8, 3.14, 6.28); q.stroke(); },
};

/** The instrument panel leans to face the driver; everything on it is placed in this frame. */
export const PANEL: { pos: V; rot: V } = { pos: [0, -0.305, -0.6], rot: [-0.45, 0, 0] };
/** Where the pictures go: position and size in the panel frame. */
export const CLUSTER = { x: -0.31, y: 0.032, z: 0.006, w: 0.336, h: 0.094 };
export const STATUS = { x: -0.645, y: 0.026, z: 0.008, w: 0.16, h: 0.11 };
export const RADIO = { x: 0.13, y: -0.046, z: 0.007, w: 0.15, h: 0.0375 };
/** The navigation slab stands clear of the dash and turns to the driver. */
export const NAV = { pos: [0.135, -0.217, -0.548] as V, rot: [-0.3, -0.36, 0] as V, w: 0.186, h: 0.105 };
export const MIRROR = { pos: [0.1, 0.262, -0.52] as V, rot: [0.2, -0.42, 0] as V, w: 0.245, h: 0.052 };

/** Height and depth of the front edge of the dash: a brow over the driver's instruments, lower elsewhere. */
const brow = (x: number) => Math.exp(-Math.pow((x + 0.31) / 0.235, 6));
const lip = (x: number) => { const b = brow(x), l = Math.exp(-Math.pow((x + 0.66) / 0.12, 6)); return { y: -0.224 + b * 0.024 + l * 0.018, z: -0.600 + b * 0.026 + l * 0.012 }; };

/** The padded top of the dash, as one sculpted skin from the glass to its rolled front edge. */
function crown(): THREE.BufferGeometry {
  const nx = 120, nt = 26, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const x = -0.92 + (i / nx) * 1.84, { y, z } = lip(x), b = brow(x), groove = 0.006 * Math.exp(-Math.pow((x - 0.0) / 0.006, 2));
    const c = new THREE.CatmullRomCurve3([[-1.08, -0.25], [-0.98, -0.226], [-0.84, -0.221 + b * 0.006], [-0.72, -0.219 + b * 0.022], [z - 0.05, y + 0.002], [z - 0.014, y], [z, y - 0.011], [z - 0.004, y - 0.023], [z - 0.022, y - 0.029], [-0.67, y - 0.031]].map(([a, h]) => new THREE.Vector3(x, h - groove, a)), false, 'centripetal');
    for (let k = 0; k <= nt; k++) { const p = c.getPoint(k / nt); pos.push(p.x, p.y, p.z); }
  }
  for (let i = 0; i < nx; i++) for (let k = 0; k < nt; k++) { const a = i * (nt + 1) + k, b = a + nt + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function toggle(k: Kit, x: number, y: number, up: boolean, led: string, on: number) {
  k.turn(0.0062, 0.0056, 0.004, x, y, 0.004, GRAPHITE, BRUSHED, 0, 6); k.ring(0.0062, 0.0009, x, y, 0.0045, BRONZE, COPPER);
  k.at([x, y, 0.006], [up ? -0.5 : 0.5, 0, 0], () => { k.turn(0.0017, 0.0027, 0.015, 0, 0, 0, '#5b6065', BRUSHED, 0, 10); });
  k.box(0.0045, 0.0022, 0.002, x, y + 0.0125, 0.0045, led, RUBBER, on);
}
function screw(k: Kit, x: number, y: number, z: number) { k.turn(0.0032, 0.0028, 0.0016, x, y, z, '#565b60', BRUSHED, 0, 12); k.box(0.0042, 0.0008, 0.0006, x, y, z + 0.0017, BLACK); }
/** A turbine air vent: bronze rim, turned blades, a hub, and a hair of light around it. */
function vent(k: Kit, x: number, y: number, r: number) {
  k.turn(r * 1.24, r * 1.16, 0.010, x, y, 0, ALU, BRUSHED, 0, 40); k.turn(r, r, 0.003, x, y, 0.0085, '#030303', RUBBER, 0, 32);
  k.ring(r * 1.06, r * 0.07, x, y, 0.0125, BRONZE, COPPER); k.ring(r * 0.97, 0.0007, x, y, 0.0125, AMBER, RUBBER, 0.55);
  for (let i = 0; i < 14; i++) k.at([x, y, 0.014], [0, 0, (i / 14) * Math.PI * 2], () => k.at([0, r * 0.6, 0], [0, 0.75, 0], () => k.box(r * 0.2, r * 0.66, 0.0014, 0, 0, 0, GRAPHITE, BRUSHED)));
  k.turn(r * 0.3, r * 0.24, 0.010, x, y, 0.010, ALU, BRUSHED, 0, 20); k.turn(r * 0.13, r * 0.11, 0.002, x, y, 0.020, BRONZE, COPPER, 0, 16);
}
/** A knurled knob with a pointer. */
function knob(k: Kit, x: number, y: number, r: number, turnTo: number, light: string) {
  k.turn(r * 1.35, r * 1.3, 0.003, x, y, 0.004, BLACK, GLOSS, 0, 28); k.ring(r * 1.28, 0.0007, x, y, 0.0074, light, RUBBER, 0.8); k.turn(r, r * 0.9, 0.013, x, y, 0.006, GRAPHITE, BRUSHED, 0, 28);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; k.box(0.0011, 0.0011, 0.010, x + Math.cos(a) * r * 0.97, y + Math.sin(a) * r * 0.97, 0.012, ALU, BRUSHED); }
  k.ring(r * 0.86, 0.0008, x, y, 0.019, BRONZE, COPPER); k.box(0.0014, r * 0.6, 0.001, x + Math.sin(turnTo) * r * 0.5, y + Math.cos(turnTo) * r * 0.5, 0.0195, '#ffe2bd', RUBBER, 1.1);
}
/** A framed, recessed display housing. */
function bezel(k: Kit, x: number, y: number, w: number, h: number, t = 0.009) {
  k.box(w + t * 2.6, h + t * 2.6, 0.010, x, y, -0.004, BLACK, GLOSS); for (const s of [-1, 1]) { k.box(w + t * 2.8, t, 0.014, x, y + s * (h / 2 + t * 0.62), 0.004, ALU, BRUSHED, 0, 0.3); k.box(t, h + t * 1.4, 0.014, x + s * (w / 2 + t * 0.62), y, 0.004, ALU, BRUSHED, 0, 0.3); for (const v of [-1, 1]) screw(k, x + s * (w / 2 + t * 0.6), y + v * (h / 2 + t * 0.6), 0.0108); }
}

/** Everything that does not move. */
export function shell(): { body: THREE.BufferGeometry; print: THREE.BufferGeometry; sheet: HTMLCanvasElement } {
  const k = new Kit(), t = new Legends(() => k.frame);
  k.add(crown(), HIDE, LEATHER);
  // Double row of stitching along the brow, and a defroster grille under the glass
  for (let x = -0.9; x < 0.9; x += 0.0105) for (const back of [0.034, 0.041]) { const p = lip(x), q = lip(x + 0.006); k.at([x, p.y + 0.0026, p.z - back], [0, Math.atan2(p.z - q.z, 0.006), Math.atan2(q.y - p.y, 0.006)], () => k.box(0.0062, 0.0013, 0.0013, 0, 0, 0, THREAD, LEATHER)); }
  k.box(1.5, 0.004, 0.05, 0, -0.2235, -0.925, ALU, BRUSHED); for (let i = 0; i < 74; i++) k.box(0.013, 0.003, 0.036, -0.73 + i * 0.02, -0.2212, -0.925, '#020202');
  k.at([-0.02, -0.212, -0.78], [-Math.PI / 2, 0, 0], () => { k.turn(0.017, 0.015, 0.006, 0, 0, 0, ALU, BRUSHED); k.turn(0.011, 0.006, 0.006, 0, 0, 0.006, BLACK, GLOSS); });

  k.at(PANEL.pos, PANEL.rot, () => {
    // Structure: a brushed backbone, separate slabs bolted to it, dark gaps between them
    k.box(1.78, 0.25, 0.03, 0, -0.02, -0.03, '#050506');
    k.box(0.40, 0.142, 0.02, CLUSTER.x, 0.032, -0.012, PAD, LEATHER); k.box(0.225, 0.196, 0.018, -0.655, 0.002, -0.011, ALU, BRUSHED); k.box(0.086, 0.196, 0.018, -0.052, 0.002, -0.011, ALU, BRUSHED);
    k.box(0.235, 0.196, 0.018, 0.13, 0.002, -0.011, '#1c1e20', BRUSHED); k.box(0.21, 0.196, 0.018, 0.362, 0.002, -0.011, ALU, BRUSHED); k.box(0.39, 0.196, 0.018, 0.672, 0.002, -0.011, PAD, LEATHER);
    k.box(1.76, 0.0022, 0.004, 0, -0.0985, 0.001, BRONZE, COPPER); k.box(1.76, 0.0016, 0.004, 0, -0.103, 0, AMBER, RUBBER, 0.75);
    for (const [a, b] of [[-0.76, 0.092], [-0.76, -0.09], [-0.552, 0.092], [-0.552, -0.09], [-0.088, 0.092], [-0.016, 0.092], [-0.088, -0.09], [-0.016, -0.09], [0.266, 0.092], [0.458, 0.092], [0.266, -0.09], [0.458, -0.09]] as const) screw(k, a, b, -0.002);

    // In front of the driver
    bezel(k, CLUSTER.x, CLUSTER.y, CLUSTER.w, CLUSTER.h, 0.008);
    for (const s of [-1, 1]) { k.box(0.02, 0.006, 0.003, CLUSTER.x + s * 0.15, CLUSTER.y - 0.0685, 0.001, s < 0 ? GREEN : GREEN, RUBBER, s < 0 ? SIG.left : SIG.right); }
    for (let i = 0; i < 5; i++) toggle(k, CLUSTER.x - 0.05 + i * 0.025, -0.058, i !== 3, i === 3 ? RED : AMBER, i === 3 ? 0.2 : 1.2);

    // Left: how the car is, a vent, and the switches a hand finds without looking
    bezel(k, STATUS.x, STATUS.y, STATUS.w, STATUS.h); vent(k, -0.822, 0.03, 0.034);
    const keys = [ICONS.lamp, ICONS.wiper, ICONS.glass, ICONS.lift, ICONS.lock];
    keys.forEach((icon, i) => { const x = -0.713 + i * 0.034; k.box(0.029, 0.022, 0.010, x, -0.062, 0.002, BLACK, RUBBER); t.key(icon, 0.025, 0.018, x, -0.062, 0.0076, i === 1 ? '#7fdcea' : '#ff9a4c', i % 3 === 2 ? 0.35 : 1.25); });
    t.text('OUTSIDE', 0.0075, -0.715, -0.0795, -0.001); t.text('LIFT', 0.0075, -0.612, -0.0795, -0.001);

    // Between the wheel and the map: a tower of lit keys under a guarded switch
    const names = ['A1', 'A2', 'RAD', 'NAV', 'ION', 'CAB', 'EXT', 'AUX'];
    names.forEach((n, i) => { const x = -0.07 + (i % 2) * 0.036, y = 0.032 - Math.floor(i / 2) * 0.0255; k.box(0.032, 0.0215, 0.010, x, y, 0.002, BLACK, RUBBER); t.key(word(n), 0.028, 0.0175, x, y, 0.0076, [2, 3].includes(i) ? '#7fdcea' : i === 4 ? '#ff4a30' : '#ff9a4c', [1.2, 0.3, 1.1, 1.1, 0.7, 0.35, 1.2, 0.3][i]); });
    k.box(0.05, 0.028, 0.006, -0.052, 0.07, 0.0, BLACK, GLOSS); k.at([-0.052, 0.078, 0.006], [-0.35, 0, 0], () => k.box(0.026, 0.026, 0.012, 0, -0.008, 0.004, OXIDE, RUBBER)); k.box(0.009, 0.004, 0.002, -0.052, 0.0545, 0.004, RED, RUBBER, SIG.boost); t.text('BURN', 0.0075, -0.052, 0.0895, 0.0035, '#d98a6a');
    k.box(0.07, 0.012, 0.004, -0.052, -0.076, 0.001, '#b98b2a', RUBBER); for (let i = 0; i < 5; i++) k.at([-0.078 + i * 0.013, -0.076, 0.0034], [0, 0, -0.6], () => k.box(0.005, 0.0115, 0.0006, 0, 0, 0, BLACK));

    // Radio under the map: a glass scale between two big knobs, presets below
    bezel(k, RADIO.x, RADIO.y, RADIO.w, RADIO.h, 0.006); knob(k, 0.031, -0.046, 0.0118, -0.8, AMBER); knob(k, 0.229, -0.046, 0.0118, 0.6, AMBER);
    for (let i = 0; i < 6; i++) { const x = 0.0725 + i * 0.023; k.box(0.0205, 0.013, 0.012, x, -0.0825, 0.002, i === 2 ? GRAPHITE : BLACK, i === 2 ? BRUSHED : RUBBER); k.box(0.009, 0.0014, 0.001, x, -0.0785, 0.0084, i === 2 ? AMBER : '#8a4a20', RUBBER, i === 2 ? 1.5 : 0.35); }
    t.text('VOL', 0.0075, 0.031, -0.0725, -0.001); t.text('TUNE', 0.0075, 0.229, -0.0725, -0.001);

    // Climate: a pair of dials and a vent, then the passenger's side
    vent(k, 0.41, 0.04, 0.034); knob(k, 0.305, 0.052, 0.017, -0.5, ICE); knob(k, 0.305, 0.0, 0.017, 0.9, AMBER); t.text('TEMP', 0.0075, 0.305, 0.0815, -0.001); t.text('AIR', 0.0075, 0.305, -0.0285, -0.001);
    [ICONS.fan, ICONS.glass, word('A/C'), word('SEAT')].forEach((icon, i) => { const x = 0.297 + i * 0.044; k.box(0.039, 0.023, 0.010, x, -0.06, 0.002, BLACK, RUBBER); t.key(icon, 0.034, 0.0185, x, -0.06, 0.0076, i === 2 ? '#7fdcea' : '#ff9a4c', [1.1, 0.35, 1, 0.35][i]); });
    k.box(0.34, 0.07, 0.014, 0.68, -0.05, 0, HIDE, LEATHER, 0, 0.4); k.box(0.05, 0.009, 0.006, 0.68, -0.028, 0.009, BRONZE, COPPER); vent(k, 0.80, 0.04, 0.034);
    for (let i = 0; i < 7; i++) k.ring(0.006 + i * 0.0062, 0.0014, 0.62, 0.042, 0.001, GRAPHITE, BRUSHED); k.ring(0.051, 0.0028, 0.62, 0.042, 0.002, BRONZE, COPPER); k.turn(0.052, 0.052, 0.001, 0.62, 0.042, -0.0015, '#020202');
    t.text('PASSENGER RESTRAINT', 0.0075, 0.69, -0.096, 0.001, '#8d7a68', 0.25);
  });

  // The pair of cool marker lamps set into the brow, over each screen
  for (const [x, w] of [[-0.675, 0.03], [-0.625, 0.03], [-0.052, 0.03], [0.34, 0.026]] as const) { const p = lip(x); k.at([x, p.y - 0.0115, p.z + 0.0005], [-0.15, 0, 0], () => { k.box(w + 0.006, 0.0125, 0.004, 0, 0, 0, BLACK, GLOSS); k.box(w, 0.0065, 0.002, 0, 0, 0.0022, '#a9dfe8', RUBBER, 0.5); }); }
  // Knee roll, footwell and the light under the dash
  { const g = new THREE.CylinderGeometry(0.036, 0.036, 1.76, 20, 40); g.rotateZ(Math.PI / 2); g.scale(1, 1, 1.25); g.translate(0, -0.438, -0.548); k.add(g, HIDE, LEATHER); }
  k.box(1.76, 0.24, 0.03, 0, -0.58, -0.62, PAD, LEATHER); k.box(1.6, 0.003, 0.006, 0, -0.478, -0.565, AMBER, RUBBER, 1.6); k.box(1.7, 0.02, 0.9, 0, -0.78, -0.2, BLACK);
  for (const x of [-0.38, -0.26]) k.at([x, -0.66, -0.56], [-0.7, 0, 0], () => { k.box(0.07, 0.1, 0.012, 0, 0, 0, GRAPHITE, BRUSHED); for (let i = 0; i < 5; i++) k.box(0.06, 0.006, 0.004, 0, -0.036 + i * 0.018, 0.008, BLACK); });

  // The map slab: a grey metal frame on an arm, a little scratched
  k.at(NAV.pos, NAV.rot, () => {
    k.box(NAV.w + 0.036, NAV.h + 0.034, 0.018, 0, 0, -0.013, GRAPHITE, BRUSHED, 0, 0.35); k.box(NAV.w + 0.010, NAV.h + 0.010, 0.006, 0, 0, -0.0055, BLACK, GLOSS);
    for (const a of [-1, 1]) for (const b of [-1, 1]) screw(k, a * (NAV.w / 2 + 0.0105), b * (NAV.h / 2 + 0.0095), -0.004);
    for (let i = 0; i < 4; i++) k.box(0.004, 0.015, 0.008, NAV.w / 2 + 0.019, 0.03 - i * 0.02, -0.013, BLACK, RUBBER); k.box(0.012, 0.002, 0.001, 0, -NAV.h / 2 - 0.011, -0.0035, ICE, RUBBER, 0.9);
    k.box(0.07, 0.06, 0.05, 0, -0.01, -0.045, ALU, BRUSHED); k.tube([[-0.06, -0.03, -0.02], [-0.1, -0.075, -0.03], [-0.075, -0.1, -0.07]], 0.0035, BLACK); k.tube([[-0.05, -0.03, -0.02], [-0.085, -0.08, -0.025], [-0.06, -0.105, -0.07]], 0.0025, '#3a1a10');
  });

  // Overhead: the mirror pod, its arm, a few breakers, a cable that was added later
  k.at(MIRROR.pos, MIRROR.rot, () => {
    k.box(MIRROR.w + 0.022, MIRROR.h + 0.02, 0.028, 0, 0, -0.018, BLACK, RUBBER, 0, 0.4); k.box(MIRROR.w + 0.012, MIRROR.h + 0.010, 0.004, 0, 0, -0.003, BLACK, GLOSS); for (let i = 0; i < 4; i++) k.box(0.012, 0.0045, 0.004, -0.03 + i * 0.02, -MIRROR.h / 2 - 0.0095, -0.006, GRAPHITE, BRUSHED);
    k.box(0.0035, 0.0035, 0.002, 0.07, -MIRROR.h / 2 - 0.0085, -0.002, GREEN, RUBBER, SIG.beat);
  });
  k.box(0.05, 0.11, 0.035, 0.1, 0.345, -0.52, ALU, BRUSHED); k.box(0.36, 0.055, 0.18, 0.13, 0.392, -0.45, PAD, RUBBER, 0, 0.3); k.box(0.12, 0.05, 0.09, 0.27, 0.345, -0.48, GRAPHITE, BRUSHED, 0, 0.25); k.box(0.07, 0.07, 0.06, 0.36, 0.335, -0.5, BLACK, RUBBER, 0, 0.3);
  for (let i = 0; i < 4; i++) k.box(0.012, 0.012, 0.004, 0.225 + i * 0.028, 0.342, -0.434, i === 1 ? ICE : AMBER, RUBBER, i % 2 ? 0.7 : 0.25);
  k.tube([[0.2, 0.36, -0.54], [0.24, 0.29, -0.56], [0.34, 0.285, -0.55], [0.4, 0.36, -0.52]], 0.005, BLACK); k.tube([[0.22, 0.36, -0.54], [0.27, 0.305, -0.57], [0.38, 0.31, -0.55], [0.44, 0.38, -0.5]], 0.0032, '#4a2214');

  // Frame of the windscreen: padded pillar, metal seam, rubber seal, a tweeter at its foot
  for (const s of [-1, 1]) {
    k.beam([s * 0.88, -0.25, -1.0], [s * 0.695, 0.46, -0.27], 0.046, 0.062, HIDE); k.beam([s * 0.852, -0.235, -0.995], [s * 0.668, 0.46, -0.262], 0.006, 0.02, GRAPHITE, BRUSHED); k.beam([s * 0.846, -0.235, -1.008], [s * 0.662, 0.46, -0.28], 0.009, 0.016, BLACK, RUBBER);
    k.beam([s * 0.87, -0.26, 0.36], [s * 0.7, 0.46, 0.32], 0.1, 0.09, HIDE); k.beam([s * 0.7, 0.45, -0.3], [s * 0.7, 0.45, 0.6], 0.07, 0.06, HIDE);
    k.at([s * 0.79, -0.206, -0.80], [-1.2, 0, 0], () => { k.turn(0.03, 0.026, 0.008, 0, 0, 0, ALU, BRUSHED); for (let i = 0; i < 4; i++) k.ring(0.004 + i * 0.005, 0.0012, 0, 0, 0.009, BLACK); k.ring(0.0245, 0.0014, 0, 0, 0.009, BRONZE, COPPER); });
    // Doors: padded rail, bronze inlay, grab handle, window keys
    k.box(0.09, 0.05, 1.5, s * 0.865, -0.262, 0.0, HIDE, LEATHER, 0, 0.45); k.box(0.06, 0.40, 1.5, s * 0.885, -0.47, 0.0, PAD, LEATHER); k.box(0.004, 0.005, 1.3, s * 0.8195, -0.268, 0, BRONZE, COPPER); k.box(0.003, 0.0022, 1.3, s * 0.8205, -0.276, 0, AMBER, RUBBER, 0.7);
    for (let z = -0.7; z < 0.6; z += 0.0125) k.box(0.0013, 0.0013, 0.0075, s * 0.836, -0.2385, z, THREAD, LEATHER);
    k.tube([[s * 0.835, -0.30, -0.50], [s * 0.785, -0.292, -0.46], [s * 0.785, -0.292, -0.30], [s * 0.835, -0.30, -0.26]], 0.0085, GRAPHITE, BRUSHED);
    k.at([s * 0.853, -0.2365, -0.60], [-Math.PI / 2, 0, 0], () => { k.box(0.05, 0.13, 0.006, 0, 0, 0, BLACK, GLOSS); for (let i = 0; i < 4; i++) { k.box(0.034, 0.021, 0.007, 0, 0.045 - i * 0.029, 0.005, ALU, BRUSHED, 0, 0.35); t.key([ICONS.lock, ICONS.lift, ICONS.glass, ICONS.lamp][i], 0.024, 0.0155, 0, 0.045 - i * 0.029, 0.0092, '#ff9a4c', i ? 0.7 : 1.2); } });
    k.at([s * 0.853, -0.42, -0.5], [0, -s * Math.PI / 2, 0], () => { k.turn(0.06, 0.056, 0.006, 0, 0, 0, ALU, BRUSHED, 0, 36); for (let i = 0; i < 7; i++) k.ring(0.006 + i * 0.007, 0.0016, 0, 0, 0.007, BLACK); });
  }
  k.box(1.5, 0.05, 0.10, 0, 0.45, -0.25, HIDE, LEATHER, 0, 0.4); k.box(1.42, 0.03, 1.1, 0, 0.48, 0.3, PAD, LEATHER);

  // Seats and the console between them
  k.box(0.5, 0.72, 0.15, 0.36, -0.32, 0.46, HIDE, LEATHER, 0, 0.45); for (let i = 0; i < 5; i++) k.box(0.4, 0.105, 0.05, 0.36, -0.52 + i * 0.112, 0.385, '#241d19', LEATHER, 0, 0.48); k.box(0.27, 0.17, 0.09, 0.36, 0.14, 0.45, HIDE, LEATHER, 0, 0.48); k.box(0.48, 0.12, 0.5, 0.36, -0.62, 0.1, '#241d19', LEATHER, 0, 0.45);
  k.box(0.17, 0.2, 0.7, 0.03, -0.5, -0.13, PAD, LEATHER, 0, 0.2); k.box(0.13, 0.008, 0.34, 0.03, -0.398, -0.3, ALU, BRUSHED);
  k.at([0.03, -0.392, -0.24], [-Math.PI / 2, 0, 0], () => { for (let i = 0; i < 4; i++) toggle(k, -0.036 + i * 0.024, -0.03, i % 2 === 0, AMBER, i % 2 ? 0.2 : 1); knob(k, -0.028, -0.09, 0.016, 0.3, AMBER); knob(k, 0.028, -0.09, 0.016, -0.7, ICE); });
  return { body: k.merge(), print: t.geometry(), sheet: t.canvas };
}

/** The control yoke: two leather grips on a forged frame. Built around its own hub, facing +z. */
export function yoke(): { body: THREE.BufferGeometry; print: THREE.BufferGeometry; sheet: HTMLCanvasElement } {
  const k = new Kit(), t = new Legends(() => k.frame);
  // Column and hub
  k.turn(0.034, 0.028, 0.13, 0, -0.012, -0.15, ALU, BRUSHED); k.ring(0.031, 0.003, 0, -0.012, -0.045, BRONZE, COPPER);
  k.box(0.118, 0.056, 0.036, 0, -0.012, 0, PAD, LEATHER, 0, 0.42); k.box(0.094, 0.036, 0.008, 0, -0.012, 0.017, ALU, BRUSHED, 0, 0.4); k.box(0.05, 0.017, 0.003, 0, -0.012, 0.0215, BLACK, GLOSS);
  // An emblem of its own: a ring falling into a line
  k.ring(0.0056, 0.0007, 0, -0.012, 0.0235, '#ffd7a0', RUBBER, 0.8); k.box(0.026, 0.0009, 0.001, 0, -0.012, 0.0235, '#ffb066', RUBBER, 0.9);
  for (const s of [-1, 1]) {
    // Forged arms: an upper blade and a lower one with daylight between
    k.tube([[s * 0.045, -0.004, 0], [s * 0.095, 0.002, 0.003], [s * 0.14, 0.012, 0.004], [s * 0.171, 0.03, 0]], 0.0078, GRAPHITE, BRUSHED); k.tube([[s * 0.045, -0.026, 0], [s * 0.1, -0.034, 0.003], [s * 0.148, -0.034, 0.003], [s * 0.176, -0.016, 0]], 0.0066, GRAPHITE, BRUSHED);
    k.tube([[s * 0.05, -0.0015, 0.0078], [s * 0.095, 0.0045, 0.011], [s * 0.138, 0.0145, 0.012]], 0.0011, BRONZE, COPPER);
    // Grip: swelling leather, ribbed at the back, metal caps, stitched seam
    k.at([s * 0.178, 0.036, 0], [0, 0, s * 0.13], () => {
      const pts = [[0, -0.066], [0.013, -0.065], [0.0165, -0.058], [0.0165, -0.045], [0.0182, -0.025], [0.0172, -0.004], [0.0185, 0.018], [0.0178, 0.04], [0.0162, 0.052], [0.010, 0.059], [0, 0.0605]].map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.LatheGeometry(pts, 26); g.scale(1, 1, 1.16); k.add(g, HIDE, LEATHER);
      for (const y of [-0.050, 0.046]) { const c = new THREE.TorusGeometry(0.0172, 0.0016, 8, 30); c.rotateX(Math.PI / 2); c.scale(1, 1, 1.16); c.translate(0, y, 0); k.add(c, BRONZE, COPPER); }
      for (let i = 0; i < 13; i++) k.at([-s * 0.0135, -0.040 + i * 0.0066, 0.0133], [0, -s * 0.7, i % 2 ? 0.5 : -0.5], () => k.box(0.0052, 0.0011, 0.0012, 0, 0, 0, THREAD, LEATHER));
      // Thumb pod with keys, and a trigger behind
      k.at([-s * 0.017, 0.034, 0.013], [-0.1, s * 0.25, 0], () => { k.box(0.028, 0.034, 0.014, 0, 0, 0, BLACK, RUBBER, 0, 0.4); k.box(0.011, 0.0085, 0.004, 0, 0.0085, 0.0075, ALU, BRUSHED); t.key(s < 0 ? word('+') : ICONS.lamp, 0.008, 0.006, 0, 0.0085, 0.0099, '#ff9a4c', 1.1); k.turn(0.0062, 0.0055, 0.004, 0, -0.0065, 0.0065, s < 0 ? OXIDE : GRAPHITE, s < 0 ? RUBBER : BRUSHED, 0, 16); k.ring(0.0068, 0.0006, 0, -0.0065, 0.0085, s < 0 ? RED : ICE, RUBBER, s < 0 ? SIG.boost : 0.9); });
      k.at([0, 0.026, -0.024], [0.3, 0, 0], () => k.box(0.012, 0.036, 0.007, 0, 0, 0, GRAPHITE, BRUSHED, 0, 0.4));
    });
  }
  return { body: k.merge(), print: t.geometry(), sheet: t.canvas };
}

/** Thrust lever beside the map: pushed by the throttle. Pivots at its foot. */
export function lever(): THREE.BufferGeometry {
  const k = new Kit(); k.box(0.012, 0.13, 0.016, 0, 0.065, 0, GRAPHITE, BRUSHED); k.box(0.004, 0.1, 0.0175, 0, 0.06, 0, BRONZE, COPPER);
  k.box(0.062, 0.026, 0.03, 0, 0.138, 0, HIDE, LEATHER, 0, 0.48); for (const s of [-1, 1]) k.box(0.005, 0.029, 0.033, s * 0.032, 0.138, 0, ALU, BRUSHED, 0, 0.4); k.box(0.03, 0.0022, 0.002, 0, 0.142, 0.0152, AMBER, RUBBER, 1.2);
  return k.merge();
}
