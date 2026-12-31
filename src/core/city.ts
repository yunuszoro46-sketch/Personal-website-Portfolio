import { districtAt } from './districts';
import { PLOTS, SOLIDS } from './forms';
import { rng, type V3 } from './math';
import { onArt } from './gallery';
import { maze } from './maze';
import { BLOCK, HALF, LIMIT, PITCH } from './plan';
import { seeThrough } from './bent';
import { BLOCK_OF_BOOKS, LIBRARY, skylineFree } from './outland';
import { BAR, BOOTH, CALCULUS, CHROME, CLOCK, FRACTAL, ISLE, JOURNAL, NAILS, ROOF, RUIN, STATION, YARD } from './places';

export * from './plan';

export interface Box {
  x: number; z: number; w: number; d: number; y0: number; y1: number;
  seed: number;
  /** 0 = lit facade, 1 = dark metal, 2 = office glass, 3 = pyramid, 4 = concrete monolith, 5 = light strip */
  style: number;
  solid: boolean;
  /** Drawn as a cylinder; collision still uses the box around it. */
  round?: boolean;
}

/** Squares left open for the billboards away from the boulevard. */
export const SQUARES: [number, number][] = [[4, 1], [-4, 1], [-4, -1], [-4, -3], [-4, -5]];
export const isOpenBlock = (i: number, j: number) => i === 0 || SQUARES.some(([a, b]) => a === i && b === j);

export interface Prop { kind: 'cab' | 'stall'; x: number; z: number; yaw: number; seed: number }
export interface City { boxes: Box[]; /** Towers outside the city: the far skyline and the labyrinth. */ outer: Box[]; grid: Map<string, Box[]>; props: Prop[] }

export const HIGHWAY = { z: 2.5 * PITCH, y: 56 };
export const RAIL = { x: -1.5 * PITCH, y: 42 };
export const DECK = { y: 134, z: -5 * PITCH - 20, w: 100, d: 92 };

/** The far skyline, open where the desert, the coast, the canal and the labyrinth begin. */
function skyline(): Box[] {
  const r = rng(77), out: Box[] = [];
  for (let k = 0; k < 520; k++) {
    const a = r() * Math.PI * 2, rad = 850 + r() * 900, x = Math.sin(a) * rad, z = Math.cos(a) * rad;
    if ((Math.abs(x) < 330 && z < 0) || Math.abs(x) < 90 || (x > 700 && z > -420 && z < 860)) continue; // the canal, the desert
    if (z > 700 && x < 560 && (x > -760 || z > 900)) continue; // the coast and the open sea
    if (x < -700 && x > -1030 && Math.abs(z + 144) < 120) { for (let n = 0; n < 7; n++) r(); continue; } // the library
    const w = 40 + r() * 70, h = 70 + r() * r() * 420, style = r() < 0.4 ? 4 : r() < 0.5 ? 2 : 0, d = 40 + r() * 70, s1 = r(), s2 = r();
    if (!skylineFree(x, z, Math.max(w, d) / 2)) continue;
    out.push({ x, z, w, d, y0: 0, y1: h * 0.7, seed: s1, style, solid: true }, { x, z, w: w * 0.6, d: w * 0.6, y0: h * 0.7, y1: h, seed: s2, style, solid: true });
  }
  return out;
}

export function buildCity(seed = 2099): City {
  const r = rng(seed);
  const boxes: Box[] = [];
  const grid = new Map<string, Box[]>();
  const range = (a: number, b: number) => a + r() * (b - a);

  for (let i = -HALF; i <= HALF; i++) {
    for (let j = -HALF; j <= HALF; j++) {
      if (isOpenBlock(i, j)) continue;
      const local: Box[] = [], from = boxes.length;
      const cx = i * PITCH, cz = j * PITCH;
      const add = (x: number, z: number, w: number, d: number, y0: number, y1: number, style: number, solid = true) => {
        const box: Box = { x: cx + x, z: cz + z, w, d, y0, y1, seed: r(), style, solid };
        boxes.push(box);
        if (solid) local.push(box);
        return box;
      };
      const zone = districtAt(cx, cz);
      const core = Math.exp(-(i * i + (j + 2) * (j + 2)) / 22);
      const tall = 88 + core * 165;
      const roofKit = (x: number, z: number, w: number, d: number, h: number, mast: number) => {
        for (let k = 2 + Math.floor(r() * 4); k > 0; k--) {
          const s = range(1.5, 4.5), tank = r() < 0.4;
          add(x + range(-0.3, 0.3) * w, z + range(-0.3, 0.3) * d, s, tank ? s : s * range(0.7, 1.4), h, h + range(1.5, 6), 1, false).round = tank;
        }
        if (r() < mast) add(x, z, 0.7, 0.7, h, h + range(12, 34), 1, false);
      };

      const tower = (x: number, z: number, w: number, d: number, h: number, style = r() < 0.3 ? 2 : 0) => {
        let y = 0, cw = w, cd = d;
        const tiers = h > 110 ? 3 : h > 60 ? 2 : 1;
        for (let t = 0; t < tiers; t++) {
          const top = t === tiers - 1 ? h : h * (0.45 + 0.27 * t) * range(0.9, 1.08);
          add(x, z, cw, cd, y, top, style);
          // Overhanging service deck between tiers
          add(x, z, cw + 1.6, cd + 1.6, top - 1.4, top + 0.5, 1, false);
          y = top;
          cw *= range(0.62, 0.84);
          cd *= range(0.62, 0.84);
        }
        // Vertical fins and pipes that break up the silhouette
        for (let f = 1 + Math.floor(r() * 3); f > 0; f--) {
          const side = r() < 0.5 ? -1 : 1, fh = Math.min(h * range(0.35, 0.95), h * 0.44);
          if (r() < 0.5) add(x + side * (w / 2 + 0.9), z + range(-0.35, 0.35) * d, 1.8, range(2, 5), range(7, 14), fh, 1, false);
          else add(x + range(-0.35, 0.35) * w, z + side * (d / 2 + 0.9), range(2, 5), 1.8, range(7, 14), fh, 1, false);
        }
        roofKit(x, z, cw * 0.9, cd * 0.9, h, 0.55);
      };
      /** A round glass tower on a collar. */
      const drum = (x: number, z: number, w: number, h: number) => {
        add(x, z, w, w, 0, h, 2).round = true;
        for (const t of [0.34, 0.68, 1]) add(x, z, w + 3, w + 3, h * t - 2, h * t + 0.6, 1, false).round = true;
        add(x, z, w * 0.55, w * 0.55, h, h + range(9, 20), 2).round = true;
        add(x, z, 0.8, 0.8, h + 9, h + range(30, 48), 1, false);
      };
      /** Windowless concrete with a few slits of light: small people, large thoughts. */
      const monolith = (x: number, z: number, w: number, d: number, h: number) => {
        add(x, z, w, d, 0, h, 4);
        const sx = r() < 0.5 ? -1 : 1;
        add(x + sx * w * 0.29, z, w * 0.42, d + 5, 0, h * range(0.5, 0.8), 4);
        add(x, z, w + 1.2, d + 1.2, h - 3, h - 1.6, 1, false);
        roofKit(x, z, w * 0.8, d * 0.8, h, 0.3);
      };

      const kind = r(), g = BLOCK / 4 + 1;
      if (zone === 'memory') {
        // Old quarter: a tight pack of walk-ups, no two the same height
        const n = 3, lot = BLOCK / n;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
          if (a === 1 && b === 1) continue;
          const w = lot - range(0.2, 2.6), d = lot - range(0.2, 2.6), h = range(12, 34) * (r() < 0.12 ? 1.9 : 1), x = (a - 1) * lot, z = (b - 1) * lot;
          add(x, z, w, d, 0, h, 0);
          add(x, z, w + 1, d + 1, h - 0.7, h + 0.3, 1, false);
          roofKit(x, z, w * 0.8, d * 0.8, h, 0.2);
        }
      } else if (zone === 'machine') {
        if (kind < 0.42) {
          // Refinery: halls, tanks and chimneys
          add(-g, 0, 27, BLOCK, 0, range(16, 30), 1);
          add(-g, range(-8, 8), 14, 34, 20, range(36, 58), 4);
          for (const z of [-19, 0, 19]) add(g + 3, z, 16, 16, 0, range(12, 22), 1).round = true;
          for (const z of [-24, 10]) { const h = range(80, 150); add(4, z, 6, 6, 0, h, 1).round = true; add(4, z, 7.4, 7.4, h - 5, h - 3.4, 5, false).round = true; }
          for (const z of [-12, 12]) add(0, z, 34, 1.6, 13, 14.6, 1, false);
        } else if (kind < 0.8) monolith(0, 0, range(44, 56), range(40, 54), tall * range(0.6, 1.15));
        else for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * g, sz * g, range(22, 28), range(22, 28), tall * range(0.3, 0.8));
      } else if (zone === 'underground') {
        if (kind < 0.5) monolith(0, 0, range(48, 58), range(48, 58), tall * range(0.5, 0.9));
        else for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * g, sz * g, 28, 28, tall * range(0.4, 0.9));
      } else if (zone === 'skyline' && kind < 0.55) {
        if (kind < 0.26) drum(0, 0, range(38, 50), tall * range(1.0, 1.5));
        else monolith(0, 0, range(34, 46), range(46, 58), tall * range(1.0, 1.5));
      } else if (kind < 0.36) {
        add(0, 0, BLOCK, BLOCK, 0, range(9, 20), 0);
        tower(range(-5, 5), range(-5, 5), range(34, 50), range(34, 50), tall * range(0.75, 1.35));
      } else if (kind < 0.66) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * g, sz * g, range(22, 28), range(22, 28), tall * range(0.35, 1.0));
      } else if (kind < 0.8) {
        add(0, 0, BLOCK, BLOCK, 0, range(9, 16), 0);
        drum(0, 0, range(36, 46), tall * range(0.8, 1.2));
      } else {
        const h1 = tall * range(0.7, 1.25), h2 = tall * range(0.6, 1.1);
        tower(-g, 0, 26, range(46, 58), h1);
        tower(g, 0, 26, range(46, 58), h2);
        const y = Math.min(h1, h2) * range(0.25, 0.4);
        add(0, range(-12, 12), 12, 9, y, y + 7, 2);
      }
      // These plots belong to landmarks. They are planned first, so the rest of the city stays the same
      if ([CALCULUS, YARD, JOURNAL, NAILS, CHROME, FRACTAL, RUIN, { x: 96, z: CLOCK.z }, ...PLOTS].some((q) => q.x === cx && q.z === cz)) { boxes.splice(from); local.length = 0; }
      grid.set(`${i},${j}`, local);
    }
  }

  /** Things that cross several blocks, filed under every block they come near. */
  const span = (x: number, z: number, w: number, d: number, y0: number, y1: number, style: number, solid = true) => {
    const box: Box = { x, z, w, d, y0, y1, seed: r(), style, solid };
    boxes.push(box);
    if (solid) for (let i = Math.round((x - w / 2 - 9) / PITCH); i <= Math.round((x + w / 2 + 9) / PITCH); i++) for (let j = Math.round((z - d / 2 - 9) / PITCH); j <= Math.round((z + d / 2 + 9) / PITCH); j++) {
      const key = `${i},${j}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push(box);
    }
    return box;
  };
  // Enclosed skywalks, only where a wall stands ready on both sides of the street
  for (let i = -HALF; i < HALF; i++) for (let j = -HALF; j <= HALF; j++) for (const turn of [false, true]) {
    if (r() < 0.5) continue;
    const y = range(42, 92), at = range(-20, 20);
    const [a, b] = turn ? [`${j},${i}`, `${j},${i + 1}`] : [`${i},${j}`, `${i + 1},${j}`];
    const line = j * PITCH + at;
    const wall = (key: string, side: number) => {
      let edge: number | null = null;
      for (const q of grid.get(key) ?? []) {
        const [c, w, o, d] = turn ? [q.z, q.d, q.x, q.w] : [q.x, q.w, q.z, q.d];
        if (q.round || q.y0 > y - 2 || q.y1 < y + 8 || w > BLOCK + 1 || Math.abs(o - line) > d / 2 - 3) continue;
        const e = c + (side * w) / 2;
        if (edge === null || side * e > side * edge) edge = e;
      }
      return edge;
    };
    const e0 = wall(a, 1), e1 = wall(b, -1);
    if (e0 === null || e1 === null || e1 - e0 > 52) continue;
    const mid = (e0 + e1) / 2, len = e1 - e0;
    for (const [dy, h, t, st] of [[0, 4.4, 5, 2], [-0.8, 0.9, 6, 1], [4.4, 0.7, 6, 1]]) {
      if (turn) span(line, mid, t, len, y + dy, y + dy + h, st, st === 2); else span(mid, line, len, t, y + dy, y + dy + h, st, st === 2);
    }
  }
  // Bridges over the boulevard, above the billboards
  for (const [j, y] of [[-1, 96], [-4, 92]]) for (const [dy, h, d, style] of [[0, 7, 9, 2], [-1.2, 1.4, 11, 1], [7, 1.2, 11, 1]]) span(0, j * PITCH + 20, 150, d, y + dy, y + dy + h, style, style === 2);
  // The expressway: crosses the whole city over one street
  const EDGE = HALF * PITCH + 90;
  span(0, HIGHWAY.z, EDGE * 2, 17, HIGHWAY.y - 2.4, HIGHWAY.y, 1);
  for (const s of [-1, 1]) { span(0, HIGHWAY.z + s * 8.2, EDGE * 2, 0.5, HIGHWAY.y, HIGHWAY.y + 1.3, 1, false); span(0, HIGHWAY.z + s * 8.6, EDGE * 2, 0.25, HIGHWAY.y - 1.5, HIGHWAY.y - 1.2, 5, false); }
  for (let i = -HALF; i <= HALF; i++) for (const s of [-1, 1]) {
    const xs = i === 0 ? [-62, 62] : [i * PITCH];
    for (const x of xs) span(x, HIGHWAY.z + s * 13, 2.6, 2.6, 0, HIGHWAY.y - 2.4, 4);
  }
  for (let i = -HALF; i <= HALF; i++) for (const x of i === 0 ? [-62, 62] : [i * PITCH]) span(x, HIGHWAY.z, 3, 29, HIGHWAY.y - 4.6, HIGHWAY.y - 2.4, 4);
  // The elevated railway
  span(RAIL.x, 0, 3.2, EDGE * 2, RAIL.y - 1.8, RAIL.y, 1);
  for (let j = -HALF; j <= HALF; j++) {
    for (const s of [-1, 1]) span(RAIL.x + s * 13, j * PITCH, 1.8, 1.8, 0, RAIL.y - 1.6, 4);
    span(RAIL.x, j * PITCH, 28, 2, RAIL.y - 3.6, RAIL.y - 1.7, 4);
  }
  // Skyline: a landing deck high over the water, the last stop
  span(0, DECK.z, DECK.w, DECK.d, DECK.y - 5, DECK.y, 1);
  for (const x of [-1, 1]) for (const z of [-43, 30]) span(x * 36, DECK.z + z, 7, 7, 0, DECK.y - 5, 4);
  // The undercity: a slab the size of a square shuts out the sky
  for (const [i, j] of SQUARES) if (districtAt(i * PITCH, j * PITCH) === 'underground') {
    span(i * PITCH, j * PITCH, 128, 128, 66, 78, 4);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) span(i * PITCH + sx * 27, j * PITCH + sz * 59.5, 5, 5, 0, 66, 4);
  }
  // Kerbside: parked cabs and market stalls. Solid, but low enough to ride over.
  const props: Prop[] = [];
  const prop = (kind: Prop['kind'], x: number, z: number, yaw: number) => {
    const along = Math.abs(Math.sin(yaw)) > 0.5, [w, d, h] = kind === 'cab' ? [2.6, 5.4, 2.2] : [4.4, 3.2, 3.4];
    const seed = r(); if (Math.abs(x - BAR.x) < 12 && Math.abs(z - BAR.z) < BAR.w / 2 + 4) return; // the bar keeps its front clear
    props.push({ kind, x, z, yaw, seed });
    const box = span(x, z, along ? d : w, along ? w : d, 0, h, 1); boxes.pop(); void box;
  };
  for (let i = -HALF; i <= HALF; i++) for (let j = -HALF; j <= HALF; j++) {
    const zone = districtAt(i * PITCH, j * PITCH);
    if (Math.abs(i) > 5 || Math.abs(j) > 6 || zone === 'memory') continue;
    if (i === 0) {
      if (zone !== 'boulevard') continue;
      for (const s of [-1, 1]) for (let k = 0; k < 9; k++) if (r() < 0.66) prop('stall', s * 58, j * PITCH - 30 + k * 7.4, (-s * Math.PI) / 2);
      for (const s of [-1, 1]) for (let k = 0; k < 7; k++) if (r() < 0.5) prop('cab', s * 51.5, j * PITCH - 27 + k * 8.6, s > 0 ? 0 : Math.PI);
      continue;
    }
    if (isOpenBlock(i, j)) continue;
    const busy = zone === 'boulevard' ? 0.5 : 0.22;
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
      if (r() < busy) prop(r() < 0.8 ? 'cab' : 'stall', i * PITCH + s * 37.6, j * PITCH - 24 + k * 8, r() < 0.8 ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2);
      if (r() < busy) prop('cab', i * PITCH - 24 + k * 8, j * PITCH + s * 37.6, (s * Math.PI) / 2);
    }
  }
  // Landmarks: solid here, drawn by hand in `world/landmarks.ts`
  const unseen = (x: number, z: number, w: number, d: number, h: number) => { span(x, z, w, d, 0, h, 1); boxes.pop(); };
  unseen(BAR.x, BAR.z, BAR.d, BAR.w, BAR.h); unseen(STATION.x, STATION.z, STATION.w, STATION.d, STATION.top);
  unseen(STATION.x, STATION.train.z, STATION.train.w, STATION.train.d, 5.2); unseen(BOOTH.x, BOOTH.z, 1.6, 1.6, 3);
  for (const [h, w] of CALCULUS.steps) unseen(CALCULUS.x, CALCULUS.z, w, w, h);
  unseen(JOURNAL.x, JOURNAL.z, JOURNAL.base, JOURNAL.base, JOURNAL.door); unseen(JOURNAL.x, JOURNAL.z, JOURNAL.w + 6, JOURNAL.w + 6, JOURNAL.h);
  unseen(YARD.x, YARD.z, YARD.w, YARD.w, YARD.h); unseen(NAILS.x, NAILS.z, 40, 40, NAILS.h * 0.4); unseen(NAILS.x, NAILS.z, 20, 20, NAILS.h * 0.8);
  unseen(RUIN.x, RUIN.z, RUIN.w, RUIN.w, RUIN.stump);
  for (const { x, z, s: [w, y0, y1] } of SOLIDS) { span(x, z, w, w, y0, y1, 1); boxes.pop(); }
  span(ISLE.x, ISLE.z, ISLE.r * 1.7, ISLE.r * 1.7, ISLE.y - 24, ISLE.y, 1); boxes.pop();
  span(ROOF.x, ROOF.z, ROOF.w, ROOF.w, 0, ROOF.h, 1);
  // Outside the city: everything that can be seen is solid
  const outer = [...skyline(), ...maze().boxes]; for (const b of outer) { span(b.x, b.z, b.w, b.d, b.y0, b.y1, b.style); boxes.pop(); }
  { const B = BLOCK_OF_BOOKS, L = LIBRARY, x = -LIMIT - B.long / 2 - 0.5, side = B.half - B.hole; for (const s of [-1, 1]) { span(x, L.z + s * (B.hole + side / 2), B.long, side, 0, B.tall, 1); boxes.pop(); }
    span(x, L.z, B.long, B.hole * 2, L.y + B.hole, B.tall, 1); boxes.pop(); span(-LIMIT - B.long + 10, L.z, 20, B.hole * 2, 0, B.tall, 1); boxes.pop(); }
  // Pipes and fins keep off the paintings
  return { boxes: boxes.filter((b) => b.solid || b.y1 - b.y0 > 400 || !onArt(b.x, Math.min(Math.max(b.y0, 60), b.y1), b.z, 3, 7)), outer, grid, props };
}

const near = (city: City, x: number, z: number): Box[] => {
  const i = Math.round(x / PITCH), j = Math.round(z / PITCH);
  return city.grid.get(`${i},${j}`) ?? [];
};

/** Push a sphere out of any building it touches. Mutates `p`; returns the hit normal or null. */
export function collide(city: City, p: V3, radius: number): V3 | null {
  let hit: V3 | null = null;
  for (const b of near(city, p.x, p.z)) {
    const hw = b.w / 2 + radius, hd = b.d / 2 + radius;
    const dx = p.x - b.x, dz = p.z - b.z;
    if (Math.abs(dx) >= hw || Math.abs(dz) >= hd || p.y >= b.y1 + radius || p.y <= b.y0 - radius) continue;
    const ox = hw - Math.abs(dx), oz = hd - Math.abs(dz), oy = b.y1 + radius - p.y, under = b.y0 > 0 ? p.y - b.y0 + radius : Infinity;
    if (under < ox && under < oz && under < oy) { p.y -= under; hit = { x: 0, y: -1, z: 0 }; }
    else if (oy < ox && oy < oz) { p.y += oy; hit = { x: 0, y: 1, z: 0 }; }
    else if (ox < oz) { const s = dx < 0 ? -1 : 1; p.x += ox * s; hit = { x: s, y: 0, z: 0 }; }
    else { const s = dz < 0 ? -1 : 1; p.z += oz * s; hit = { x: 0, y: 0, z: s }; }
  }
  return hit;
}

/** True when a straight flight from a to b clears every building by `radius`. */
export function clearPath(city: City, a: V3, b: V3, radius = 4): boolean {
  if (!seeThrough(a, b, radius)) return false;
  const i0 = Math.round(Math.min(a.x, b.x) / PITCH), i1 = Math.round(Math.max(a.x, b.x) / PITCH);
  const j0 = Math.round(Math.min(a.z, b.z) / PITCH), j1 = Math.round(Math.max(a.z, b.z) / PITCH);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    for (const box of city.grid.get(`${i},${j}`) ?? []) if (segmentHits(a, b, box, radius)) return false;
  }
  return true;
}

function segmentHits(a: V3, b: V3, box: Box, r: number): boolean {
  let t0 = 0, t1 = 1;
  const slab = (o: number, d: number, lo: number, hi: number) => {
    if (Math.abs(d) < 1e-9) return o > lo && o < hi;
    let u = (lo - o) / d, v = (hi - o) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    return t0 < t1;
  };
  return slab(a.x, b.x - a.x, box.x - box.w / 2 - r, box.x + box.w / 2 + r)
    && slab(a.y, b.y - a.y, box.y0 - r, box.y1 + r)
    && slab(a.z, b.z - a.z, box.z - box.d / 2 - r, box.z + box.d / 2 + r);
}
