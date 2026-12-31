import { CELL, HEART, maze } from './maze';
import { rng, type V3 } from './math';
import { landAt } from './outland';

/**
 * Forty-eight shapes from real mathematics and real astronomy, each drawn by one line or one cloud of light.
 * One hangs at every dead end of the Labyrinth, the greatest in its middle, and twelve large ones stand alone
 * far out in the desert, the sea and the black water. `make(n)` gives about n points, at most 1 from the middle.
 */
type Q = [number, number, number];
type Ink = 'amber' | 'cyan' | 'green' | 'gold' | 'red' | 'ice';
export interface Shape { id: string; name: string; line: string; ink: [Ink, Ink]; make(n: number): number[] }
export interface Sculpture extends V3 { shape: Shape; /** Its size: nothing of it is further from the middle. */ r: number }

const { sin, cos, PI, sqrt, hypot, abs, exp, pow } = Math, TAU = PI * 2, PHI = (1 + sqrt(5)) / 2;
/** Moves a shape to the middle and makes it fit. */
function fit(p: number[]): number[] {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; let far = 1e-9;
  p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  for (let i = 0; i < p.length; i++) p[i] -= (lo[i % 3] + hi[i % 3]) / 2;
  for (let i = 0; i < p.length; i += 3) far = Math.max(far, hypot(p[i], p[i + 1], p[i + 2]));
  return p.map((v) => v / far);
}
/** One point carried along by a rule. */
const flow = (f: (p: Q) => Q, from: Q, dt: number, sub = 4, skip = 1500) => (n: number) => {
  const out: number[] = []; let p = from;
  const step = () => { const a = f(p), q: Q = [p[0] + a[0] * dt / 2, p[1] + a[1] * dt / 2, p[2] + a[2] * dt / 2], b = f(q); p = [p[0] + b[0] * dt, p[1] + b[1] * dt, p[2] + b[2] * dt]; };
  for (let i = 0; i < skip; i++) step();
  for (let i = 0; i < n; i++) { for (let k = 0; k < sub; k++) step(); out.push(p[0], p[2], p[1]); }
  return fit(out);
};
const curve = (f: (t: number) => Q) => (n: number) => fit(Array.from({ length: n }, (_, i) => f(i / n)).flat());
/** A thin rope round a curve, so that a knot can be read. */
const rope = (f: (t: number) => Q, thick: number, turns: number) => curve((t) => {
  const p = f(t), q = f(t + 1e-3), d: Q = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d) || 1, u: Q = [-d[2] / l, 0, d[0] / l], ul = hypot(...u) || 1; for (let i = 0; i < 3; i++) u[i] /= ul;
  const w: Q = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l], a = t * TAU * turns, c = cos(a) * thick, s = sin(a) * thick;
  return [p[0] + u[0] * c + w[0] * s, p[1] + u[1] * c + w[1] * s, p[2] + u[2] * c + w[2] * s];
});
/** A surface as `lu` lines one way and `lv` the other. */
const sheet = (f: (u: number, v: number) => Q | null, lu: number, lv: number) => (n: number) => {
  const out: number[] = [], each = Math.floor(n / (lu + lv));
  for (let k = 0; k < lu + lv; k++) for (let i = 0; i < each; i++) { const s = i / (each - 1), p = k < lu ? f(k / Math.max(lu - 1, 1), s) : f(s, (k - lu) / Math.max(lv - 1, 1)); if (p && p.every((v) => abs(v) < 1e4)) out.push(...p); }
  return fit(out);
};
const cloud = (seed: number, f: (r: () => number) => Q | null) => (n: number) => { const r = rng(seed), out: number[] = []; for (let i = 0; out.length < n * 3 && i < n * 400; i++) { const p = f(r); if (p) out.push(...p); } return fit(out); };
/** Every pair of corners that are as close as corners get, joined by a straight line. */
function edges(v: number[][]): [number, number][] {
  const d = (a: number[], b: number[]) => hypot(...a.map((x, i) => x - b[i])); let near = 9e9; for (let i = 1; i < v.length; i++) near = Math.min(near, d(v[0], v[i]));
  const out: [number, number][] = []; for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (d(v[i], v[j]) < near * 1.01) out.push([i, j]); return out;
}
const frame = (v: number[][], show: (p: number[]) => Q, n: number) => { const e = edges(v), each = Math.max(4, Math.floor(n / e.length)), out: number[] = []; for (const [a, b] of e) for (let i = 0; i < each; i++) { const t = i / each; out.push(...show(v[a].map((x, k) => x + (v[b][k] - x) * t))); } return out; };
/** The shadow of something in four dimensions, turned a little so that no two lines fall together. */
const shadow = (size: number) => ([x, y, z, w]: number[]): Q => { const c = cos(0.42), s = sin(0.42), a = (x * c - w * s) / size, b = (w * c + x * s) / size, d = cos(0.3), e = sin(0.3), q = y / size, k = 1 / (1.75 - (b * d + q * e)); return [a * k, (q * d - b * e) * k, (z / size) * k]; };
const signs = (v: number[]): number[][] => v.reduce<number[][]>((all, x) => all.flatMap((a) => (x ? [[...a, x], [...a, -x]] : [[...a, 0]])), [[]]);
const EVEN = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0], [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1], [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0]];
const turned = (v: number[]) => [0, 1, 2].map((k) => [v[k], v[(k + 1) % 3], v[(k + 2) % 3]]);
const CUBE = signs([1, 1, 1]), TETRA = CUBE.filter((p) => p[0] * p[1] * p[2] > 0), OCTA = [0, 1, 2].flatMap((k) => [1, -1].map((s) => [0, 1, 2].map((i) => (i === k ? s : 0)))), ICOSA = signs([0, 1, PHI]).flatMap(turned), DODECA = [...CUBE, ...signs([0, 1 / PHI, PHI]).flatMap(turned)];
const ball = (r: () => number): Q => { const y = r() * 2 - 1, a = r() * TAU, s = sqrt(1 - y * y); return [cos(a) * s, y, sin(a) * s]; };
const gauss = (r: () => number) => sqrt(-2 * Math.log(1 - r())) * cos(TAU * r());
const cdiv = (a: number, b: number, c: number, d: number) => { const m = c * c + d * d || 1e-9; return [(a * c + b * d) / m, (b * c - a * d) / m]; };
const cpow = (a: number, b: number, e: number) => { const m = pow(hypot(a, b), e), t = Math.atan2(b, a) * e; return [m * cos(t), m * sin(t)]; };

function hopf(n: number): number[] {
  const out: number[] = [], rings: [number, number][] = []; for (const [c, k] of [[-0.86, 9], [-0.55, 13], [-0.15, 17], [0.3, 15]]) for (let i = 0; i < k; i++) rings.push([c, (i / k) * TAU]);
  const each = Math.floor(n / rings.length);
  for (const [c, f] of rings) { const s = sqrt(1 - c * c), a = s * cos(f), b = s * sin(f), k = 1 / sqrt(2 * (1 + c));
    for (let i = 0; i < each; i++) { const t = (i / each) * TAU, w = k * (1 + c) * sin(t), q = 1 / (1.0001 - w); out.push(k * (a * sin(t) - b * cos(t)) * q, k * (1 + c) * cos(t) * q, k * (a * cos(t) + b * sin(t)) * q); } }
  return fit(out);
}
function hilbert(n: number): number[] {
  const c: Q[] = [], h = (p: Q, x: Q, y: Q, z: Q, d: number): void => {
    if (!d) { c.push([0, 1, 2].map((i) => p[i] + (x[i] + y[i] + z[i]) / 2) as Q); return; }
    const m = (...a: [Q, number][]) => [0, 1, 2].map((i) => p[i] + a.reduce((s, [v, k]) => s + v[i] * k, 0)) as Q, k = (v: Q, s: number) => v.map((e) => e * s) as Q, H = 0.5;
    h(p, k(y, H), k(z, H), k(x, H), d - 1); h(m([x, H]), k(z, H), k(x, H), k(y, H), d - 1); h(m([x, H], [y, H]), k(z, H), k(x, H), k(y, H), d - 1); h(m([x, H], [y, 1]), k(x, -H), k(y, -H), k(z, H), d - 1);
    h(m([x, H], [y, 1], [z, H]), k(x, -H), k(y, -H), k(z, H), d - 1); h(m([x, H], [y, 1], [z, 1]), k(z, -H), k(x, H), k(y, -H), d - 1); h(m([x, H], [y, H], [z, 1]), k(z, -H), k(x, H), k(y, -H), d - 1); h(m([x, H], [z, 1]), k(y, H), k(z, -H), k(x, -H), d - 1);
  };
  h([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 3); const each = Math.max(2, Math.floor(n / c.length)), out: number[] = [];
  for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < each; k++) for (let a = 0; a < 3; a++) out.push(c[i][a] + (c[i + 1][a] - c[i][a]) * (k / each));
  return fit(out);
}
function dragon(n: number): number[] {
  const out: number[] = [], folds = 11, many = 1 << folds, each = Math.max(1, Math.floor(n / many)); let x = 0, y = 0, d = 0;
  for (let i = 1; i <= many; i++) { const dx = [1, 0, -1, 0][d], dy = [0, 1, 0, -1][d]; for (let k = 0; k < each; k++) out.push(x + (dx * k) / each, y + (dy * k) / each, (i / many - 0.5) * 9); x += dx; y += dy; d = (d + (((i & -i) << 1) & i ? 3 : 1)) % 4; }
  return fit(out);
}
function threeBody(n: number): number[] {
  const p = [[-0.97000436, 0.24308753], [0.97000436, -0.24308753], [0, 0]], w = [0.93240737, 0.86473146], v = [[w[0] / 2, w[1] / 2], [w[0] / 2, w[1] / 2], [-w[0], -w[1]]], out: number[] = [], N = 6000, dt = 6.32591398 / 3 / N, every = Math.max(1, Math.round((N * 3) / (n * 0.92)));
  const pull = () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) { const x = p[j][0] - p[i][0], y = p[j][1] - p[i][1], r = pow(x * x + y * y, 1.5); v[i][0] += (x / r) * dt; v[i][1] += (y / r) * dt; } };
  for (let i = 0; i < N; i++) { pull(); for (let k = 0; k < 3; k++) { p[k][0] += v[k][0] * dt; p[k][1] += v[k][1] * dt; if ((i * 3 + k) % every === 0) out.push(p[k][0], p[k][1], 0); } }
  const r = rng(6); for (const q of p) for (let i = 0; i < n * 0.027; i++) { const b = ball(r); out.push(q[0] + b[0] * 0.09, q[1] + b[1] * 0.09, b[2] * 0.09); } return fit(out);
}
const galaxy = (seed: number, bar: boolean) => cloud(seed, (r) => {
  const q = r(); if (q < 0.2) return [gauss(r) * 0.11, gauss(r) * 0.07, gauss(r) * 0.11];
  if (bar && q < 0.38) return [(r() * 2 - 1) * 0.34, gauss(r) * 0.03, gauss(r) * 0.045];
  const d = (bar ? 0.34 : 0.1) + pow(r(), 0.8) * (bar ? 0.66 : 0.9), a = (r() < 0.5 ? 0 : PI) + Math.log(d / (bar ? 0.34 : 0.1)) * (bar ? 2.1 : 2.5) + gauss(r) * 0.17; return [cos(a) * d, gauss(r) * 0.022, sin(a) * d];
});

const S = (id: string, name: string, ink: [Ink, Ink], line: string, make: Shape['make']): Shape => ({ id, name, ink, line, make });
/** The first stands in the middle of the Labyrinth, the next 35 at its dead ends, the last twelve far away. */
export const SHAPES: Shape[] = [
  S('hopf', 'Hopf fibration', ['cyan', 'gold'], 'Circles that fill a sphere in four dimensions. Every one is linked with every other.', hopf),
  S('lorenz', 'Lorenz attractor', ['cyan', 'amber'], 'A small model of the weather, from 1963. It never repeats itself.', flow(([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z], [1, 1, 20], 0.0022)),
  S('rossler', 'Rössler attractor', ['gold', 'red'], 'One fold, over and over. It still never comes back to the same place.', flow(([x, y, z]) => [-y - z, x + 0.2 * y, 0.2 + z * (x - 5.7)], [1, 1, 0], 0.01, 4, 6000)),
  S('thomas', 'Thomas attractor', ['green', 'ice'], 'Three equal rules chase each other in a circle, and none of them catches up.', flow(([x, y, z]) => [sin(y) - 0.19 * x, sin(z) - 0.19 * y, sin(x) - 0.19 * z], [1.1, 1.1, -0.01], 0.04)),
  S('aizawa', 'Aizawa attractor', ['ice', 'amber'], 'A ball with a thread through its middle, drawn by one moving point.', flow(([x, y, z]) => [(z - 0.7) * x - 3.5 * y, 3.5 * x + (z - 0.7) * y, 0.6 + 0.95 * z - z ** 3 / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x ** 3], [0.1, 0, 0], 0.005)),
  S('halvorsen', 'Halvorsen attractor', ['red', 'gold'], 'The same rule for all three directions, so it looks the same from three sides.', flow(([x, y, z]) => [-1.89 * x - 4 * y - 4 * z - y * y, -1.89 * y - 4 * z - 4 * x - z * z, -1.89 * z - 4 * x - 4 * y - x * x], [-1.48, -1.51, 2.04], 0.002)),
  S('dadras', 'Dadras attractor', ['cyan', 'green'], 'One point, three short rules. Move the start by a hair and it takes another road.', flow(([x, y, z]) => [y - 3 * x + 2.7 * y * z, 1.7 * y - x * z + z, 2 * x * y - 9 * z], [1.1, 2.1, -2], 0.003)),
  S('chenlee', 'Chen-Lee attractor', ['amber', 'ice'], 'It comes out of the equations of a spinning body.', flow(([x, y, z]) => [5 * x - y * z, -10 * y + x * z, -0.38 * z + (x * y) / 3], [1, 0, 4.5], 0.0025)),
  S('clifford', 'Clifford attractor', ['gold', 'cyan'], 'Two sines and two cosines, asked the same question thousands of times.', (n) => { const out: number[] = []; let x = 0.1, y = 0.1; for (let i = 0; i < n + 50; i++) { const a = sin(-1.4 * y) + cos(-1.4 * x), b = sin(1.6 * x) + 0.7 * cos(1.6 * y); if (i > 50) out.push(a, b, 0.5 * sin(x * 1.5)); x = a; y = b; } return fit(out); }),
  S('trefoil', 'Trefoil', ['amber', 'red'], 'The simplest knot there is. It cannot be undone without cutting.', rope((t) => { const a = t * TAU; return [sin(a) + 2 * sin(2 * a), cos(a) - 2 * cos(2 * a), -sin(3 * a)]; }, 0.42, 161)),
  S('eight', 'Figure-eight knot', ['cyan', 'ice'], 'It can be turned into its own mirror image. The trefoil cannot.', rope((t) => { const a = t * TAU; return [(2 + cos(2 * a)) * cos(3 * a), (2 + cos(2 * a)) * sin(3 * a), sin(4 * a)]; }, 0.3, 173)),
  S('torus', 'Torus knot', ['green', 'gold'], 'One thread: three times the long way round, seven times the short way.', rope((t) => { const a = t * TAU, d = 2 + 0.85 * cos(7 * a); return [d * cos(3 * a), 0.85 * sin(7 * a), d * sin(3 * a)]; }, 0.13, 263)),
  S('borromean', 'Borromean rings', ['gold', 'cyan'], 'No two of them are linked. Together, none of them can leave.', (n) => { const each = Math.floor(n / 3), f = (k: number) => rope((t) => { const a = t * TAU, p = [cos(a) * 1.0, sin(a) * 0.58, 0]; return [p[(3 - k) % 3], p[(4 - k) % 3], p[(5 - k) % 3]] as Q; }, 0.06, 71)(each); return fit([0, 1, 2].flatMap(f)); }),
  S('mobius', 'Möbius strip', ['ice', 'cyan'], 'One side and one edge. Walk along it once and you come back upside down.', sheet((u, v) => { const a = v * TAU, w = (u - 0.5) * 0.9; return [(1 + w * cos(a / 2)) * cos(a), w * sin(a / 2), (1 + w * cos(a / 2)) * sin(a)]; }, 13, 48)),
  S('klein', 'Klein bottle', ['cyan', 'green'], 'A bottle with no inside. What you pour in is already out.', sheet((a, b) => { const u = a * PI, v = b * TAU, c = cos(u), s = sin(u), k = cos(v); return [-(2 / 15) * c * (3 * k - 30 * s + 90 * c ** 4 * s - 60 * c ** 6 * s + 5 * c * k * s), -(1 / 15) * s * (3 * k - 3 * c * c * k - 48 * c ** 4 * k + 48 * c ** 6 * k - 60 * s + 5 * c * k * s - 5 * c ** 3 * k * s - 80 * c ** 5 * k * s + 80 * c ** 7 * k * s), (2 / 15) * (3 + 5 * c * s) * sin(v)]; }, 40, 16)),
  S('boy', 'Boy’s surface', ['amber', 'gold'], 'A world in which every straight road leads home, folded up to fit into ours.', sheet((u, v) => { const r = u * 0.999, a = v * TAU, w = (k: number) => [pow(r, k) * cos(k * a), pow(r, k) * sin(k * a)], w1 = w(1), w3 = w(3), w5 = w(5), w6 = w(6), dr = w6[0] + sqrt(5) * w3[0] - 1, di = w6[1] + sqrt(5) * w3[1], g1 = -1.5 * cdiv(w1[0] - w5[0], w1[1] - w5[1], dr, di)[1], g2 = -1.5 * cdiv(w1[0] + w5[0], w1[1] + w5[1], dr, di)[0], g3 = cdiv(1 + w6[0], w6[1], dr, di)[1] - 0.5, m = g1 * g1 + g2 * g2 + g3 * g3; return [g1 / m, g3 / m, g2 / m]; }, 22, 48)),
  S('enneper', 'Enneper surface', ['red', 'ice'], 'A soap film that passes through itself.', sheet((u, v) => { const r = u * 2.05, a = v * TAU, x = r * cos(a), y = r * sin(a); return [x - x ** 3 / 3 + x * y * y, (x * x - y * y) * 0.9, y - y ** 3 / 3 + y * x * x]; }, 16, 48)),
  S('gyroid', 'Gyroid', ['green', 'cyan'], 'It splits space into two mazes that never meet. Some butterfly wings are built this way.', cloud(31, (r) => { const b = ball(r), d = pow(r(), 1 / 3) * 5.4; let [x, y, z] = b.map((v) => v * d); for (let i = 0; i < 6; i++) { const f = sin(x) * cos(y) + sin(y) * cos(z) + sin(z) * cos(x), gx = cos(x) * cos(y) - sin(z) * sin(x), gy = cos(y) * cos(z) - sin(x) * sin(y), gz = cos(z) * cos(x) - sin(y) * sin(z), m = gx * gx + gy * gy + gz * gz + 1e-6; x -= (f * gx) / m; y -= (f * gy) / m; z -= (f * gz) / m; } return hypot(x, y, z) < 5.7 ? [x, y, z] : null; })),
  S('helicoid', 'Helicoid', ['gold', 'ice'], 'A ramp without end. It can be bent into a ring-shaped soap film without stretching anywhere.', sheet((u, v) => { const a = v * TAU * 1.75, w = (u - 0.5) * 2; return [w * cos(a), (v - 0.5) * 2.4, w * sin(a)]; }, 15, 60)),
  S('villarceau', 'Villarceau circles', ['cyan', 'amber'], 'Cut a ring at the right slant and you find perfect circles.', (n) => { const out: number[] = [], r = 0.55, q = sqrt(1 - r * r), many = 22, each = Math.floor(n / many / 2); for (const s of [1, -1]) for (let k = 0; k < many; k++) { const f = (k / many) * TAU; for (let i = 0; i < each; i++) { const t = (i / each) * TAU, x = r + sin(t), y = q * cos(t); out.push(x * cos(f) - y * sin(f), s * r * cos(t), x * sin(f) + y * cos(f)); } } return fit(out); }),
  S('harmonic', 'Spherical harmonic', ['ice', 'red'], 'One of the ways a ball can ring, the way a bell rings.', sheet((u, v) => { const t = u * PI, p = v * TAU, r = abs(sin(t) ** 3 * cos(t) * cos(3 * p)) * 3 + 0.03; return [r * sin(t) * cos(p), r * cos(t), r * sin(t) * sin(p)]; }, 36, 72)),
  S('orbital', 'Hydrogen, 3d', ['cyan', 'gold'], 'Where the electron of one hydrogen atom could be found, if somebody looked.', cloud(12, (r) => { const b = ball(r), d = r() * 24, k = (3 * b[1] * b[1] - 1) ** 2 / 4; return r() < (d ** 6 * exp((-2 * d) / 3) / 1330) * k ? [b[0] * d, b[1] * d, b[2] * d] : null; })),
  S('orbital4', 'Hydrogen, 4f', ['amber', 'green'], 'The same atom with more energy. Eight rooms, and the electron is in all of them.', cloud(13, (r) => { const b = ball(r), d = r() * 38, k = (b[0] * b[1] * b[2]) ** 2 * 27; return r() < (d ** 8 * exp(-d / 2) / 1450000) * k ? [b[0] * d, b[1] * d, b[2] * d] : null; })),
  S('barred', 'Barred spiral', ['gold', 'cyan'], 'A bar of old stars turns in the middle. Our own galaxy has one.', galaxy(44, true)),
  S('venus', 'The dance of Venus', ['gold', 'red'], 'Earth and Venus, joined by a line every week for eight years. It makes five petals.', (n) => { const out: number[] = [], lines = 430, each = Math.floor(n / lines); for (let i = 0; i < lines; i++) { const t = (i / lines) * 8 * TAU, a = [cos(t), sin(t)], b = [0.7233 * cos(t * 1.62549), 0.7233 * sin(t * 1.62549)]; for (let k = 0; k < each; k++) { const q = k / each; out.push(a[0] + (b[0] - a[0]) * q, 0.1 * sin(t * 0.625), a[1] + (b[1] - a[1]) * q); } } return fit(out); }),
  S('mars', 'Mars, going back', ['red', 'amber'], 'Mars as it is seen from Earth for fifteen years. It only seems to turn round.', curve((t) => { const a = t * 15 * TAU, m = a / 1.8809; return [1.5237 * cos(m) - cos(a), t * 0.6, 1.5237 * sin(m) - sin(a)]; })),
  S('analemma', 'Analemma', ['gold', 'amber'], 'The sun at the same minute of every day, for one year. It never makes a circle.', (n) => { const out: number[] = [], days = 73, r = rng(5), each = Math.floor(n / days); for (let d = 0; d < days; d++) { const b = ((d * 5 - 81) / 365) * TAU, eot = 9.87 * sin(2 * b) - 7.53 * cos(b) - 1.5 * sin(b), dec = 23.44 * sin(b); for (let k = 0; k < each; k++) { const q = ball(r); out.push(eot / 4 + q[0] * 0.62, dec + q[1] * 0.62, q[2] * 0.62); } } return fit(out); }),
  S('dipole', 'Magnetic field', ['green', 'ice'], 'The same field that turns a compass and lights the aurora.', (n) => { const out: number[] = [], turns = 14, shells = [0.42, 0.62, 0.86, 1.15], each = Math.floor(n / turns / shells.length); for (const L of shells) for (let k = 0; k < turns; k++) { const f = (k / turns) * TAU + L; for (let i = 0; i < each; i++) { const t = 0.12 + (i / each) * (PI - 0.24), d = L * sin(t) ** 2; out.push(d * sin(t) * cos(f), d * cos(t), d * sin(t) * sin(f)); } } return fit(out); }),
  S('mercury', 'The turning orbit', ['amber', 'cyan'], 'Mercury’s orbit turns a little every time. It took Einstein to explain the last bit. Here it turns much faster.', curve((t) => { const a = t * 24 * TAU, r = 1 / (1 + 0.45 * cos(a * (1 - 1 / 24))); return [r * cos(a), 0, r * sin(a)]; })),
  S('threebody', 'Three stars, one road', ['ice', 'gold'], 'Three equal stars can chase each other along one figure of eight for ever. A computer found it in 1993.', threeBody),
  S('roche', 'Two stars pull', ['red', 'cyan'], 'The gravity of two close stars. Over the saddle between them, one can pour into the other.', sheet((u, v) => { const x = (u - 0.5) * 4.2, z = (v - 0.5) * 4.2, r = x * x + z * z; if (r > 4.3) return null; const f = -0.6 / hypot(x + 0.4, z, 0.13) - 0.4 / hypot(x - 0.6, z, 0.13) - 0.5 * r; return [x, Math.max(f, -4.2) * 0.62, z]; }, 44, 44)),
  S('cluster', 'Globular cluster', ['gold', 'ice'], 'Hundreds of thousands of stars, holding on to each other for ten billion years.', cloud(90, (r) => { const b = ball(r), m = 1 / sqrt(pow(r() * 0.93 + 1e-6, -2 / 3) - 1); return m < 4 ? [b[0] * m, b[1] * m, b[2] * m] : null; })),
  S('well', 'What mass does', ['cyan', 'red'], 'Space bends around anything heavy. What falls in is only going straight.', sheet((u, v) => { const r = 0.13 + u * 1.0, a = v * TAU; return [r * cos(a), -0.16 / r, r * sin(a)]; }, 20, 44)),
  S('rose', 'Maurer rose', ['red', 'gold'], 'Three hundred and sixty straight lines, and every curve you see is a mistake of the eye.', (n) => { const out: number[] = [], each = Math.floor(n / 360), at = (k: number): Q => { const a = (k * 71 * PI) / 180, r = sin(6 * a); return [r * cos(a), r * sin(a), 0.16 * cos(6 * a)]; }; for (let k = 0; k < 360; k++) { const a = at(k), b = at(k + 1); for (let i = 0; i < each; i++) { const t = i / each; out.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); } } return fit(out); }),
  S('sunflower', 'Golden sphere', ['gold', 'green'], 'Every point is turned 137.5 degrees from the last. Nothing ever lines up, so nothing is left empty.', (n) => { const out: number[] = [], many = Math.floor(n / 6); for (let i = 0; i < many; i++) { const y = 1 - (2 * (i + 0.5)) / many, s = sqrt(1 - y * y), a = i * PI * (3 - sqrt(5)); for (let k = 0; k < 6; k++) { const d = 0.78 + 0.044 * k; out.push(cos(a) * s * d, y * d, sin(a) * s * d); } } return fit(out); }),
  S('dragon', 'Dragon curve', ['green', 'red'], 'Fold a strip of paper in half eleven times, then open every fold to a right angle.', dragon),
  S('spiral', 'Spiral galaxy', ['gold', 'cyan'], 'The arms are not things. They are places where stars slow down, like cars on a road.', galaxy(43, false)),
  S('saturn', 'The gap in the rings', ['gold', 'ice'], 'The dark gap in Saturn’s rings is kept empty by a small moon called Mimas.', cloud(61, (r) => { if (r() < 0.22) { const b = ball(r); return [b[0] * 0.44, b[1] * 0.4, b[2] * 0.44]; } const d = 0.54 + r() * 0.46, a = r() * TAU; if ((d > 0.87 && d < 0.9) || (d < 0.67 && r() < 0.6)) return null; return [d * cos(a), gauss(r) * 0.0025, d * sin(a)]; })),
  S('tesseract', 'Tesseract', ['cyan', 'ice'], 'A cube with one more direction. This is only its shadow.', (n) => fit(frame(signs([1, 1, 1, 1]), shadow(2), n))),
  S('cell24', '24-cell', ['amber', 'cyan'], 'A shape of four dimensions that has no cousin in ours.', (n) => fit(frame([[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].flatMap(([a, b]) => signs([0, 1, 2, 3].map((i) => +(i === a || i === b)))), shadow(sqrt(2)), n))),
  S('cell600', '600-cell', ['gold', 'red'], 'Six hundred pyramids, closed up like a ball in four dimensions.', (n) => fit(frame([...[0, 1, 2, 3].flatMap((k) => [1, -1].map((s) => [0, 1, 2, 3].map((i) => (i === k ? s : 0)))), ...signs([0.5, 0.5, 0.5, 0.5]), ...signs([PHI / 2, 0.5, 1 / (2 * PHI), 0]).flatMap((v) => EVEN.map((e) => e.map((k) => v[k])))], shadow(1), n))),
  S('calabi', 'Calabi-Yau space', ['ice', 'gold'], 'String theory hides six more directions in shapes like this. Nobody has seen one.', (n) => { const out: number[] = [], each = Math.max(6, Math.floor(sqrt(n / 25))); for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let i = 0; i < each; i++) for (let j = 0; j < each; j++) { const t = (i / (each - 1)) * (PI / 2), x = (j / (each - 1)) * 2 - 1, p = cpow(cos(t) * Math.cosh(x), -sin(t) * Math.sinh(x), 0.4), q = cpow(sin(t) * Math.cosh(x), cos(t) * Math.sinh(x), 0.4), A = (TAU * a) / 5, B = (TAU * b) / 5, z1 = [p[0] * cos(A) - p[1] * sin(A), p[0] * sin(A) + p[1] * cos(A)], z2 = [q[0] * cos(B) - q[1] * sin(B), q[0] * sin(B) + q[1] * cos(B)]; out.push(z1[0], (z1[1] + z2[1]) * 0.7071, z2[0]); } return fit(out); }),
  S('kepler', 'Kepler’s mistake', ['gold', 'green'], 'In 1596 he set the planets between these five shapes. He was wrong, and it led him to the truth.', (n) => fit([CUBE, TETRA, DODECA, ICOSA, OCTA].flatMap((v, i) => { const m = [1, 0.74, 0.52, 0.38, 0.25][i] / hypot(...v[0]); return frame(v, (p) => [p[0] * m, p[1] * m, p[2] * m], n * [0.24, 0.16, 0.26, 0.22, 0.12][i]); }))),
  S('dna', 'Double helix', ['green', 'cyan'], 'Two metres of this are folded into almost every cell of your body.', (n) => { const out: number[] = [], strand = Math.floor(n * 0.3), rungs = 42, each = Math.floor((n * 0.4) / rungs), p = (t: number, s: number): Q => { const a = t * TAU * 4 + s * 2.4; return [cos(a) * 0.3, (t - 0.5) * 2.7, sin(a) * 0.3]; }; for (const s of [0, 1]) for (let i = 0; i < strand; i++) out.push(...p(i / strand, s)); for (let k = 0; k < rungs; k++) { const t = (k + 0.5) / rungs, a = p(t, 0), b = p(t, 1); for (let i = 0; i < each; i++) { const q = i / each; if (abs(q - 0.5) > 0.04) out.push(a[0] + (b[0] - a[0]) * q, a[1], a[2] + (b[2] - a[2]) * q); } } return fit(out); }),
  S('hilbert', 'Hilbert curve', ['cyan', 'red'], 'One line that passes every corner of a cube and never crosses itself.', hilbert),
  S('shell', 'Shell', ['amber', 'ice'], 'It grows and never changes its shape. The animal inside only ever builds the next bit.', sheet((u, v) => { const a = v * TAU * 3.6, g = exp(0.17 * a), b = u * TAU; return [g * cos(a) * (1 + 0.62 * cos(b)), -g * (1.75 + 0.62 * sin(b)), g * sin(a) * (1 + 0.62 * cos(b))]; }, 18, 70)),
  S('ripple', 'Gravitational wave', ['ice', 'cyan'], 'Two black holes fall into each other and space itself ripples. We first heard it in 2015.', sheet((u, v) => { const r = 0.05 + u * 1.4, a = v * TAU, f = 2 * a - 26 * pow(r, 0.8); return [r * cos(a), (0.16 * sin(f) * smooth(r / 0.35)) / (0.7 + r), r * sin(a)]; }, 46, 30)),
  S('pulsar', 'Pulsar', ['cyan', 'gold'], 'A dead star as wide as a city, sweeping the dark with two beams.', cloud(7, (r) => { const q = r(), tilt = (x: number, y: number, z: number): Q => [x * 0.88 + y * 0.48, y * 0.88 - x * 0.48, z]; if (q < 0.12) { const b = ball(r); return [b[0] * 0.07, b[1] * 0.07, b[2] * 0.07]; } if (q < 0.5) { const d = pow(r(), 0.7), a = r() * TAU, w = 0.02 + d * 0.1; return tilt(cos(a) * w * sqrt(r()), d * (r() < 0.5 ? 1 : -1), sin(a) * w); } const L = [0.3, 0.48, 0.7][Math.floor(r() * 3)], t = r() * PI, f = (Math.floor(r() * 12) / 12) * TAU, d = L * sin(t) ** 2; return tilt(d * sin(t) * cos(f), d * cos(t), d * sin(t) * sin(f)); })),
];
function smooth(t: number): number { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); }

/** The twelve that stand alone: where, how large, how high over what is below. */
const ALONE: [x: number, z: number, r: number, up: number][] = [
  [-1200, 3250, 150, 190], [2950, -1350, 170, 150], [2950, 1900, 90, 130], [1420, -2130, 80, 150], [-2150, -1350, 95, 130], [3500, 300, 100, 150],
  [-2750, 1250, 90, 110], [1700, 2600, 85, 150], [-2200, 2350, 80, 100], [850, -2500, 90, 110], [-900, -2150, 150, 60], [2850, 2650, 110, 160],
];
export const SCULPTURES: Sculpture[] = SHAPES.map((shape, i) => {
  if (!i) return { shape, x: HEART.i * CELL, y: 62, z: HEART.j * CELL, r: 52 };
  if (i <= 35) { const e = maze().ends, p = e[(i * 11) % e.length]; return { shape, x: p.x, y: 27, z: p.z, r: 21 }; }
  const [x, z, r, up] = ALONE[i - 36]; return { shape, x, y: Math.max(landAt(x, z), 0) + up, z, r };
});
/** The one the car is inside of, or very close to. */
export const sculptureNear = (p: V3): Sculpture | null => SCULPTURES.find((s) => hypot(p.x - s.x, p.y - s.y, p.z - s.z) < s.r * 0.9 + 14) ?? null;
