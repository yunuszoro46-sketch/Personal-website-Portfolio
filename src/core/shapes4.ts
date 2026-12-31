/** The six regular shapes of four dimensions, as corners on a sphere of radius 1 and the edges between them. */
export type P4 = [number, number, number, number];
type Shape = { p: P4[]; e: [number, number][] };
const dot = (a: P4, b: P4) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const unit = (a: P4): P4 => { const l = Math.sqrt(dot(a, a)); return a.map((v) => v / l) as P4; };
/** Joins every pair of nearest corners. */
function join(p: P4[]): Shape {
  let best = -2; for (let i = 1; i < p.length; i++) best = Math.max(best, dot(p[0], p[i])); const e: [number, number][] = [];
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (dot(p[i], p[j]) > best - 1e-6) e.push([i, j]); return { p, e };
}
const signs = (n: number) => Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, k) => (i >> k & 1 ? 1 : -1)));
const axes = (): P4[] => [0, 1, 2, 3].flatMap((k) => [1, -1].map((s) => [0, 1, 2, 3].map((i) => (i === k ? s : 0)) as P4));
const halves = (): P4[] => signs(4).map((s) => s.map((v) => v / 2) as P4);
/** By its number of cells: 5, 8 (the tesseract), 16 or 24. */
export function polytope(cells: 5 | 8 | 16 | 24): Shape {
  const s = 1 / Math.sqrt(5); if (cells === 5) return join([[1, 1, 1, -s], [1, -1, -1, -s], [-1, 1, -1, -s], [-1, -1, 1, -s], [0, 0, 0, 4 * s]].map((v) => unit(v as P4)));
  return join(cells === 8 ? halves() : cells === 16 ? axes() : [...axes(), ...halves()]);
}
let six: Shape | null = null, twelve: Shape | null = null;
/** 120 corners, 720 edges, 600 cells. */
export function points600(): Shape {
  if (six) return six; const f = (1 + Math.sqrt(5)) / 2, base = [f / 2, 1 / 2, 1 / (2 * f), 0], even = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0], [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1], [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0]], p = [...axes(), ...halves()];
  for (const o of even) for (const s of signs(3)) { const v = [0, 0, 0, 0]; base.forEach((b, i) => { v[o[i]] = b * (i < 3 ? s[i] : 1); }); p.push(v as P4); } return (six = join(p));
}
/** 600 corners and 1200 edges: a corner in the middle of every cell of the 600-cell. */
function dual(): Shape {
  if (twelve) return twelve; const { p, e } = points600(), near = p.map(() => new Set<number>()), out: P4[] = []; for (const [a, b] of e) { near[a].add(b); near[b].add(a); }
  for (const [a, b] of e) { const both = [...near[a]].filter((c) => c > b && near[b].has(c)); for (const c of both) for (const d of both) if (d > c && near[c].has(d)) out.push(unit([0, 1, 2, 3].map((k) => p[a][k] + p[b][k] + p[c][k] + p[d][k]) as P4)); }
  return (twelve = join(out));
}
export const cells120 = () => dual().p, edges120 = () => dual().e;
