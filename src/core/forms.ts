/** Buildings made of mathematics, and chess pieces as tall as towers. Each takes one block. Drawn in `world/forms.ts` and `world/chess.ts`. */
export type FormId = 'mandelbrot' | 'julia' | 'seed' | 'koch' | 'sierpinski' | 'fourth' | 'golden' | 'fern' | 'kresling' | 'miura' | 'crane';
/** `solid`: boxes for the car to bump into, as [width, from, to]. What is left out is light, or moves too much. */
export interface Form { id: FormId; x: number; z: number; h: number; solid: [number, number, number][] }
export const FORMS: Form[] = [
  { id: 'mandelbrot', x: 192, z: -192, h: 236, solid: [[44, 0, 150], [33, 0, 204], [19, 0, 236]] },
  { id: 'julia', x: -96, z: 288, h: 186, solid: [[38, 0, 60], [29, 0, 120], [18, 0, 180]] },
  { id: 'seed', x: 288, z: -96, h: 132, solid: [[42, 0, 62], [32, 0, 98], [16, 0, 130]] },
  { id: 'koch', x: -288, z: 96, h: 150, solid: [[36, 0, 150]] },
  { id: 'sierpinski', x: 192, z: -384, h: 168, solid: [[40, 0, 34], [22, 0, 84], [10, 0, 150]] },
  { id: 'fourth', x: -192, z: -384, h: 206, solid: [[16, 0, 9]] },
  { id: 'golden', x: 288, z: 288, h: 96, solid: [[52, 0, 95]] },
  { id: 'fern', x: -480, z: -192, h: 128, solid: [[20, 0, 5]] },
  // Folded paper: `core/origami.ts` and `world/origami.ts`
  { id: 'kresling', x: 192, z: 480, h: 190, solid: [[37, 0, 150]] },
  { id: 'miura', x: -288, z: 288, h: 158, solid: [[46, 0, 150]] },
  { id: 'crane', x: -192, z: 384, h: 205, solid: [[14, 0, 5]] },
];
export const formAt = (id: FormId) => FORMS.find((f) => f.id === id)!;

export type Piece = 'king' | 'queen' | 'bishop' | 'knight' | 'rook' | 'pawn' | 'wizard' | 'chameleon';
export interface Chessman { piece: Piece; x: number; z: number; h: number; yaw: number; /** 0 cyan, 1 amber, 2 green, 3 crimson */ tint: number }
export const CHESS: Chessman[] = [
  { piece: 'king', x: 96, z: 288, h: 158, yaw: 0.3, tint: 0 }, { piece: 'queen', x: 480, z: 0, h: 138, yaw: 0, tint: 1 }, { piece: 'bishop', x: 480, z: 288, h: 116, yaw: 0.9, tint: 0 },
  { piece: 'knight', x: 192, z: 96, h: 98, yaw: 2.5, tint: 1 }, { piece: 'rook', x: 288, z: 384, h: 84, yaw: 0, tint: 2 }, { piece: 'pawn', x: 576, z: 96, h: 66, yaw: 0, tint: 0 },
  { piece: 'pawn', x: 480, z: 384, h: 66, yaw: 0, tint: 3 }, { piece: 'chameleon', x: 192, z: 0, h: 92, yaw: 0.4, tint: 2 }, { piece: 'wizard', x: 576, z: 288, h: 106, yaw: 0.7, tint: 1 },
];
/** Half-width of a turned piece at each height, both as parts of its full height. */
const foot: [number, number][] = [[0.200, 0], [0.200, 0.035], [0.186, 0.05], [0.186, 0.075], [0.170, 0.1], [0.150, 0.125], [0.128, 0.14], [0.132, 0.155]];
export const TURNED: Record<Piece, [number, number][]> = {
  king: [...foot, [0.106, 0.2], [0.084, 0.3], [0.072, 0.44], [0.07, 0.56], [0.082, 0.625], [0.118, 0.635], [0.12, 0.65], [0.09, 0.66], [0.104, 0.68], [0.078, 0.695], [0.092, 0.74], [0.116, 0.83], [0.12, 0.85], [0.09, 0.862], [0.05, 0.885], [0.02, 0.895], [0, 0.896]],
  queen: [...foot, [0.108, 0.2], [0.084, 0.31], [0.07, 0.46], [0.07, 0.6], [0.084, 0.665], [0.122, 0.675], [0.124, 0.69], [0.09, 0.7], [0.104, 0.72], [0.076, 0.735], [0.086, 0.8], [0.124, 0.9], [0.112, 0.905], [0.07, 0.915], [0.04, 0.94], [0, 0.95]],
  bishop: [...foot, [0.1, 0.2], [0.076, 0.32], [0.064, 0.46], [0.066, 0.58], [0.078, 0.625], [0.118, 0.635], [0.118, 0.65], [0.084, 0.662], [0.092, 0.68], [0.064, 0.695], [0.092, 0.745], [0.102, 0.79], [0.092, 0.85], [0.062, 0.91], [0.03, 0.945], [0, 0.95]],
  rook: [...foot, [0.17, 0.2], [0.142, 0.34], [0.126, 0.5], [0.122, 0.62], [0.132, 0.7], [0.176, 0.735], [0.18, 0.76], [0.18, 0.88], [0.142, 0.88], [0.142, 0.8], [0, 0.8]],
  pawn: [...foot.map(([r, y]): [number, number] => [r * 1.18, y * 1.15]), [0.13, 0.23], [0.094, 0.36], [0.08, 0.5], [0.09, 0.585], [0.158, 0.6], [0.16, 0.622], [0.1, 0.64], [0.13, 0.69], [0.168, 0.76], [0.178, 0.82], [0.168, 0.885], [0.13, 0.95], [0.07, 0.99], [0, 1]],
  knight: [...foot, [0.12, 0.17], [0.05, 0.18], [0, 0.18]],
  chameleon: [...foot, [0.12, 0.17], [0.05, 0.18], [0, 0.18]],
  wizard: [...foot, [0.1, 0.2], [0.078, 0.32], [0.066, 0.46], [0.068, 0.6], [0.08, 0.65], [0.12, 0.66], [0.12, 0.675], [0.08, 0.69], [0.098, 0.72], [0.05, 0.742], [0, 0.745]],
};
/** Boxes for the car, from the outline: foot, body, head. */
export function bodyOf(c: Chessman): [number, number, number][] {
  if (c.piece === 'knight' || c.piece === 'chameleon') return [[c.h * 0.36, 0, c.h * 0.17], [c.h * 0.34, 0, c.h * 0.96]];
  const wide = (a: number, b: number) => 2 * c.h * Math.max(...TURNED[c.piece].filter(([, y]) => y >= a && y <= b).map(([r]) => r));
  // The body starts at the ground, so no seam can catch a car; only a head wider than its neck hangs free
  return ([[0, 0.16, 0], [0.16, 0.6, 0], [0.6, 1, 0.6]] as const).map(([a, b, from]) => [wide(a, b) * 0.94, c.h * from, c.h * b]);
}
/** Plots kept free of ordinary buildings. */
export const PLOTS = [...FORMS, ...CHESS].map(({ x, z }) => ({ x, z }));
export const SOLIDS = [...FORMS.flatMap((f) => f.solid.map((s) => ({ x: f.x, z: f.z, s }))), ...CHESS.flatMap((c) => bodyOf(c).map((s) => ({ x: c.x, z: c.z, s })))];
