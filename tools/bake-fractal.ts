/**
 * Draws the endless Mandelbrot fall once, unrolled around its centre, for `src/world/fractal.ts`.
 * It is baked because drawing it live could hang a weak graphics card.
 * npx tsx tools/bake-fractal.ts <width> <part> <parts> <file>   writes raw RGB rows; join the parts in order and save as public/fractal.webp
 */
import { writeFileSync } from 'node:fs';
import { LOW, OFFSET, orbit, PERIOD, SPAN } from '../src/core/mandel';

const [W, part, parts] = process.argv.slice(2, 5).map(Number), H = Math.round((W * SPAN) / (Math.PI * 2)), O = orbit(), LIMIT = 2500;
const RAMP: [number, number[]][] = [[0, [.002, .004, .05]], [.22, [.014, .13, .5]], [.46, [.72, .82, .86]], [.66, [.95, .33, .02]], [.86, [.05, .006, .004]], [1, [.002, .004, .05]]];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function ink(t: number): number[] { t -= Math.floor(t); let i = 0; while (t > RAMP[i + 1][0]) i++; const [a, p] = RAMP[i], [b, q] = RAMP[i + 1], k = i % 2 ? smooth(a, b, t) : (t - a) / (b - a); return p.map((v, n) => v + (q[n] - v) * k); }
function colour(u: number, v: number): number[] {
  const r = Math.exp(LOW + v * SPAN), a = u * Math.PI * 2, cx = OFFSET.x + r * Math.cos(a), cy = OFFSET.y + r * Math.sin(a);
  let dx = 0, dy = 0, Dx = 0, Dy = 0, zx = 0, zy = 0, j = 0, n = 0, m = 0;
  while (n < LIMIT) {
    zx = O[j][0] + dx; zy = O[j][1] + dy; const Ex = 2 * (zx * Dx - zy * Dy) + r; Dy = 2 * (zx * Dy + zy * Dx); Dx = Ex;
    const sx = O[j][0] + zx, sy = O[j][1] + zy, nx = sx * dx - sy * dy + cx; dy = sx * dy + sy * dx + cy; dx = nx;
    j = (j + 1) % PERIOD; zx = O[j][0] + dx; zy = O[j][1] + dy; m = zx * zx + zy * zy; n++;
    if (m > 400) break;
    if (m < dx * dx + dy * dy) { dx = zx; dy = zy; j = 0; }
  }
  if (m <= 400) return [.0005, .0005, .0005];
  const s = n + 1 - Math.log2(0.5 * Math.log2(m)), edge = (Math.sqrt(m) * 0.5 * Math.log(m)) / Math.max(Math.hypot(Dx, Dy), 1e-9);
  return ink(Math.log(Math.max(s, 1)) * 0.92 + 0.2).map((c) => c * (0.1 + 0.9 * smooth(0, 0.01, edge)));
}
const y0 = Math.floor((H * part) / parts), y1 = Math.floor((H * (part + 1)) / parts), out = Buffer.alloc((y1 - y0) * W * 3);
for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
  const c = [0, 0, 0]; for (let i = 0; i < 4; i++) colour((x + 0.25 + (i % 2) * 0.5) / W, 1 - (y + 0.25 + (i >> 1) * 0.5) / H).forEach((q, k) => (c[k] += q / 4));
  for (let k = 0; k < 3; k++) out[((y - y0) * W + x) * 3 + k] = Math.round(255 * Math.pow(c[k], 1 / 2.2));
}
writeFileSync(process.argv[5], out);
if (!part) console.log(W, H);
