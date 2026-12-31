import type { V3 } from './math';

/** Real folds. A sheet of paper cannot stretch, so every edge here keeps its length while the shape changes. */

/** Miura's fold: how far one cell reaches when it is folded by `t` (0 flat, a right angle shut). `s` across, `l` along, `v` the zigzag, `h` the depth. */
export function miura(a: number, b: number, corner: number, t: number) {
  const g = Math.sin(corner), k = Math.sqrt(1 + (Math.cos(t) * Math.tan(corner)) ** 2);
  return { s: (b * Math.cos(t) * Math.tan(corner)) / k, l: a * Math.sqrt(1 - (Math.sin(t) * g) ** 2), v: b / k, h: a * Math.sin(t) * g };
}
export const miuraAt = (i: number, j: number, m: ReturnType<typeof miura>): V3 => ({ x: i * m.s, y: j * m.l + (i & 1 ? m.v : 0), z: j & 1 ? m.h : 0 });

/** One storey of a twisting tower, with `n` sides: turned by `twist` it gets lower, because the folds up its side keep their length `side`. */
export const storey = (r: number, side: number, twist: number) => Math.sqrt(Math.max(0, side * side - 2 * r * r * (1 - Math.cos(twist))));

export const TWIST = { n: 8, r: 20.5, side: 19.2, floors: 12, least: 0.16, most: 0.8 };
/** Turn and height of every floor of the tower at time `t`. A wave of folding climbs it; neighbours turn opposite ways. */
export function twistTower(t: number): { y: number; turn: number }[] {
  const T = TWIST, out = [{ y: 0, turn: 0 }]; let y = 0, turn = 0;
  for (let i = 0; i < T.floors; i++) { const w = 0.5 + 0.5 * Math.sin(t * 0.34 - i * 0.5236 * 2), e = w * w * (3 - 2 * w), a = T.least + (T.most - T.least) * e; y += storey(T.r, T.side, a); turn += i & 1 ? -a : a; out.push({ y, turn }); }
  return out;
}

/** A crane: where each corner lies on the flat square (standing on its point), and where it is in the finished bird. */
const M = 0.5;
export const CRANE: { flat: [number, number]; bird: [number, number, number]; /** 1 at a wing's tip */ wing: number }[] = [
  { flat: [0, 0], bird: [0, 0.2, 0], wing: 0 },
  { flat: [0.4, 0], bird: [0.17, 0.1, 0], wing: 0.12 }, { flat: [0.72, 0], bird: [0.56, 0.2, -0.03], wing: 0.5 }, { flat: [1, 0], bird: [0.98, 0.26, -0.12], wing: 1 },
  { flat: [-0.4, 0], bird: [-0.17, 0.1, 0], wing: 0.12 }, { flat: [-0.72, 0], bird: [-0.56, 0.2, -0.03], wing: 0.5 }, { flat: [-1, 0], bird: [-0.98, 0.26, -0.12], wing: 1 },
  { flat: [0, 0.4], bird: [0, 0.03, 0.2], wing: 0 }, { flat: [0, 0.8], bird: [0, 0.44, 0.66], wing: 0 }, { flat: [0, 1], bird: [0, 0.33, 0.84], wing: 0 },
  { flat: [0, -0.4], bird: [0, 0.03, -0.2], wing: 0 }, { flat: [0, -0.8], bird: [0, 0.32, -0.7], wing: 0 }, { flat: [0, -1], bird: [0, 0.44, -0.9], wing: 0 },
  { flat: [M, M], bird: [0.05, -0.16, 0.2], wing: 0 }, { flat: [-M, M], bird: [-0.05, -0.16, 0.2], wing: 0 }, { flat: [-M, -M], bird: [-0.05, -0.16, -0.2], wing: 0 }, { flat: [M, -M], bird: [0.05, -0.16, -0.2], wing: 0 },
];
/** Its 24 paper triangles: each quarter of the square, from the middle out. */
export const CREASES: [number, number, number][] = ([[1, 7, 13], [7, 4, 14], [4, 10, 15], [10, 1, 16]] as const).flatMap(([a, b, m]) => [[0, a, m], [a, a + 1, m], [a + 1, a + 2, m], [0, m, b], [b, m, b + 1], [b + 1, m, b + 2]] as [number, number, number][]);
