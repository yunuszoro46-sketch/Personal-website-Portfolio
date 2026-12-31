import * as THREE from 'three';

/** Shapes made of soft distances, for bodies that boxes and cones would turn into a cartoon. */
export type Sdf = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
export const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx) => { const a = x / rx, b = y / ry, c = z / rz, k = Math.sqrt(a * a + b * b + c * c), d = a / rx, e = b / ry, f = c / rz, g = Math.sqrt(d * d + e * e + f * f); return g < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / g; };
export const block = (x: number, y: number, z: number, w: number, h: number, d: number, r: number) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r, c = Math.abs(z) - d + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
export const limb = (x: number, y: number, z: number, a: number[], b: number[], r0: number, r1: number) => {
  const x0 = x - a[0], y0 = y - a[1], z0 = z - a[2], qx = b[0] - a[0], qy = b[1] - a[1], qz = b[2] - a[2], t = Math.min(1, Math.max(0, (x0 * qx + y0 * qy + z0 * qz) / (qx * qx + qy * qy + qz * qz)));
  const u = x0 - qx * t, v = y0 - qy * t, w = z0 - qz * t; return Math.sqrt(u * u + v * v + w * w) - r0 - (r1 - r0) * t;
};

/** How many steps from the skin a block's middle may be and still be measured point by point. Its corners are 3.5 away; the rest is room for distances that are not exact. */
const REACH = 6;

/** Surface nets: one vertex for every cell the surface passes through. Normals come from the distances themselves. */
export function sculpt(f: Sdf, min: number[], max: number[], step: number, reach = REACH): THREE.BufferGeometry {
  const n = min.map((m, i) => Math.ceil((max[i] - m) / step) + 1), [nx, ny, nz] = n, v = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Most of the box is far from the skin. Measure one point per block first, and fill in only the blocks the skin could reach.
  const B = 5;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const mid = f(min[0] + (I + (B - 1) / 2) * step, min[1] + (J + (B - 1) / 2) * step, min[2] + (K + (B - 1) / 2) * step), full = Math.abs(mid) < step * reach;
    for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) v[at(i, j, k)] = full ? f(min[0] + i * step, min[1] + j * step, min[2] + k * step) : mid;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], nor: number[] = [], index: number[] = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k), s0 = v[o] < 0; if (s0 === v[o + 1] < 0 && s0 === v[o + nx] < 0 && s0 === v[o + nx + 1] < 0 && s0 === v[o + nx * ny] < 0 && s0 === v[o + nx * ny + 1] < 0 && s0 === v[o + nx * ny + nx] < 0 && s0 === v[o + nx * ny + nx + 1] < 0) continue;
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => v[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]); let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    if (!m) continue;
    const X = min[0] + (i + x / m) * step, Y = min[1] + (j + y / m) * step, Z = min[2] + (k + z / m) * step, e = step * 0.35;
    id[at(i, j, k)] = pos.length / 3; pos.push(X, Y, Z);
    const g = [f(X + e, Y, Z) - f(X - e, Y, Z), f(X, Y + e, Z) - f(X, Y - e, Z), f(X, Y, Z + e) - f(X, Y, Z - e)], l = Math.hypot(g[0], g[1], g[2]) || 1; nor.push(g[0] / l, g[1] / l, g[2] / l);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
}
