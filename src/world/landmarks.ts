import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DECK, type City } from '../core/city';
import { rng } from '../core/math';
import { BAR, BOOTH, STATION } from '../core/places';
import { HAZE, NOISE, glow, shared } from './atmosphere';
import { paint, painted, parts } from './street';

type Ctx = CanvasRenderingContext2D;
type Cell = [x: number, y: number, w: number, h: number];
const SIZE = 2048, BLACK = '#070505';
const rect = (x: Ctx, c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
const blob = (x: Ctx, a: number, b: number, rx: number, ry: number, rot = 0) => { x.beginPath(); x.ellipse(a, b, rx, ry, rot, 0, 7); x.fill(); };

/** A person cut from black paper, feet at (a, b), h tall. */
function silhouette(x: Ctx, a: number, b: number, h: number, o: { hat?: boolean; sit?: boolean; hair?: boolean; lean?: number } = {}) {
  x.save(); x.translate(a, b); x.scale(h / 100, h / 100); x.rotate(o.lean ?? 0); x.fillStyle = BLACK;
  if (!o.sit) { rect(x, BLACK, -9, -46, 8, 46); rect(x, BLACK, 2, -46, 8, 46); }
  x.beginPath(); x.moveTo(-14, -40); x.quadraticCurveTo(-19, -74, -11, -80); x.lineTo(11, -80); x.quadraticCurveTo(19, -74, 14, -40); x.fill();
  rect(x, BLACK, -4, -86, 8, 8); blob(x, 0, -92, 7.5, 9.5);
  if (o.hair) { x.beginPath(); x.moveTo(-9, -96); x.quadraticCurveTo(-14, -78, -9, -70); x.lineTo(5, -80); x.lineTo(8, -98); x.fill(); blob(x, 0, -96, 9.5, 8); }
  if (o.hat) { blob(x, 0, -97, 15, 3); rect(x, BLACK, -8, -108, 16, 11); }
  x.restore();
}
function glowSpot(x: Ctx, a: number, b: number, r: number, c: string) { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); x.restore(); }

/** The painted interiors, clocks and boards of the landmarks. */
function interiors(): { map: THREE.CanvasTexture; cells: Record<string, Cell> } {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, SIZE, SIZE);
  const cells: Record<string, Cell> = { bar: [0, 0, 2048, 620], train: [0, 1040, 2048, 170], clock: [0, 1230, 256, 256], board: [280, 1230, 900, 256], name: [0, 1500, 1180, 150], phone: [1220, 1230, 200, 300], wing: [1440, 1230, 600, 300] };
  const inside = (name: string, f: () => void) => { const [a, b, w, h] = cells[name]; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); f(); x.restore(); };
  inside('bar', () => {
    const g = x.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#2a0d06'); g.addColorStop(0.5, '#a3481a'); g.addColorStop(1, '#4a1c0b'); x.fillStyle = g; x.fillRect(0, 0, 2048, 620);
    for (let i = 0; i < 34; i++) rect(x, 'rgba(20,6,2,.35)', i * 62, 0, 4, 620);
    // Shelves of bottles behind the counter
    const r = rng(3); for (const y of [170, 270, 370]) { rect(x, '#1c0a05', 1010, y, 900, 12); for (let i = 0; i < 48; i++) { const h = 40 + r() * 36; rect(x, ['#ffb35a', '#c43a1c', '#2f8f9a', '#f0d9a8', '#6d2a10'][Math.floor(r() * 5)], 1020 + i * 18.4, y - h, 9, h); } }
    for (const a of [120, 420, 1000, 1240, 1480, 1720]) { rect(x, '#140805', a - 1, 0, 3, 110); x.fillStyle = '#ffe2ad'; blob(x, a, 122, 22, 13); glowSpot(x, a, 130, 230, 'rgba(255,150,60,.55)'); }
    // A small stage: sax, bass, piano
    x.fillStyle = 'rgba(255,190,110,.20)'; x.beginPath(); x.moveTo(330, 0); x.lineTo(120, 540); x.lineTo(560, 540); x.fill();
    rect(x, '#180a06', 40, 540, 830, 80);
    silhouette(x, 320, 542, 330, { hat: true, lean: -0.05 }); x.strokeStyle = '#f2b04c'; x.lineWidth = 13; x.lineCap = 'round'; x.beginPath(); x.moveTo(318, 262); x.quadraticCurveTo(372, 270, 380, 380); x.quadraticCurveTo(384, 440, 420, 420); x.quadraticCurveTo(436, 400, 430, 372); x.stroke();
    silhouette(x, 640, 542, 320); x.fillStyle = '#5a230d'; blob(x, 700, 450, 54, 70); blob(x, 700, 350, 38, 48); rect(x, '#140805', 694, 160, 12, 190);
    rect(x, BLACK, 60, 400, 150, 142); rect(x, '#e8d6b4', 196, 424, 26, 8); silhouette(x, 252, 560, 250, { sit: true, hair: true });
    // Counter and the regulars
    rect(x, '#2b1008', 960, 430, 1060, 190); rect(x, '#e08a3c', 960, 424, 1060, 8);
    for (const [a, h] of [[1080, 1], [1210, 0], [1560, 1], [1840, 0]] as const) { silhouette(x, a, 590, 270, { sit: true, hat: !!h, hair: !h }); rect(x, BLACK, a - 4, 500, 8, 120); rect(x, BLACK, a - 30, 482, 60, 12); }
    silhouette(x, 1400, 500, 250); x.fillStyle = '#ffd9a0'; blob(x, 1500, 412, 9, 12);
  });
  const rooms: [string, string, string, () => void][] = [
    ['w0', '#e58a35', '#7a2d10', () => { silhouette(x, 130, 400, 300, { hair: true, lean: 0.06 }); silhouette(x, 196, 400, 330, { lean: -0.06 }); }],
    ['w1', '#d96f2a', '#54200e', () => { silhouette(x, 110, 410, 310, { hair: true }); rect(x, BLACK, 200, 330, 120, 80); x.fillStyle = BLACK; blob(x, 268, 300, 22, 32); blob(x, 268, 264, 15, 13); x.beginPath(); x.moveTo(255, 258); x.lineTo(258, 240); x.lineTo(266, 254); x.lineTo(278, 240); x.lineTo(281, 258); x.fill(); }],
    ['w2', '#3f8fa0', '#0c2a34', () => { silhouette(x, 170, 430, 300, { sit: true }); rect(x, BLACK, 40, 330, 260, 80); rect(x, '#aef0f5', 60, 236, 84, 62); glowSpot(x, 102, 268, 150, 'rgba(120,230,240,.5)'); }],
    ['w3', '#f0b565', '#8a431a', () => { silhouette(x, 90, 430, 280, { sit: true, hair: true }); silhouette(x, 250, 430, 280, { sit: true, hat: true }); rect(x, BLACK, 110, 330, 120, 12); rect(x, BLACK, 164, 330, 12, 90); x.fillStyle = '#fff0cf'; blob(x, 170, 300, 12, 15); glowSpot(x, 170, 300, 120, 'rgba(255,220,150,.6)'); }],
    ['w4', '#c8552a', '#3b140c', () => { silhouette(x, 120, 400, 210); x.save(); x.translate(200, 250); x.rotate(-0.6); rect(x, BLACK, -70, -12, 150, 22); x.restore(); for (const k of [-34, 0, 34]) { x.strokeStyle = BLACK; x.lineWidth = 7; x.beginPath(); x.moveTo(200, 262); x.lineTo(200 + k, 400); x.stroke(); } }],
    ['w5', '#e9c58a', '#7d4a22', () => { rect(x, BLACK, 60, 300, 220, 110); rect(x, '#fff3d6', 80, 312, 180, 12); silhouette(x, 170, 400, 280, { sit: true }); }],
  ];
  rooms.forEach(([name, hi, lo, who], i) => { cells[name] = [i * 341, 630, 336, 400]; inside(name, () => {
    const g = x.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, hi); g.addColorStop(1, lo); x.fillStyle = g; x.fillRect(0, 0, 336, 400); glowSpot(x, 168, 60, 200, 'rgba(255,220,160,.5)'); who();
    // Half-closed blinds and a window frame
    for (let k = 0; k < 7; k++) rect(x, 'rgba(10,5,3,.75)', 0, k * 13, 336, 7); rect(x, BLACK, 0, 0, 8, 400); rect(x, BLACK, 328, 0, 8, 400); rect(x, BLACK, 164, 0, 7, 400); rect(x, BLACK, 0, 392, 336, 8);
  }); });
  inside('train', () => {
    for (let i = 0; i < 24; i++) { const a = 12 + i * 85, lit = i === 15; if (i % 8 === 0) { rect(x, '#0a0c0d', a, 6, 66, 164); continue; } rect(x, lit ? '#e09a48' : '#0c1113', a, 20, 70, 92); if (lit) { silhouette(x, a + 36, 128, 104, { sit: true, hat: true }); } else { x.fillStyle = 'rgba(110,130,130,.10)'; x.fillRect(a + 6, 24, 16, 84); } }
  });
  inside('clock', () => {
    x.fillStyle = '#d9c79c'; blob(x, 128, 128, 120, 120); x.strokeStyle = BLACK; x.lineWidth = 9; x.stroke();
    for (let i = 0; i < 12; i++) { x.save(); x.translate(128, 128); x.rotate((i * Math.PI) / 6); rect(x, BLACK, -4, -108, 8, 20); x.restore(); }
    for (const [a, l, w] of [[2.11 * Math.PI / 6, 62, 11], [7 * Math.PI / 30, 92, 7]]) { x.save(); x.translate(128, 128); x.rotate(a); rect(x, BLACK, -w / 2, -l, w, l + 12); x.restore(); }
    x.strokeStyle = 'rgba(20,10,5,.7)'; x.lineWidth = 2; x.beginPath(); x.moveTo(60, 40); x.lineTo(118, 112); x.lineTo(104, 160); x.lineTo(150, 214); x.stroke();
  });
  inside('board', () => {
    rect(x, '#0a0604', 0, 0, 900, 256); x.textBaseline = 'alphabetic'; x.font = '400 40px "B612 Mono"'; x.fillStyle = '#ff9a3c';
    for (const [i, t] of ['02:07  HOME            LATE', '02:07  HOME            LATE', '--:--  ANYWHERE        ----', 'THANK YOU FOR WAITING'].entries()) { x.globalAlpha = i === 3 ? 0.55 : 1; x.fillText(t, 26, 60 + i * 56); } x.globalAlpha = 1;
  });
  inside('name', () => { rect(x, '#e4d3a8', 0, 0, 1180, 150); rect(x, '#8c3a1c', 0, 112, 1180, 16); x.fillStyle = '#1a100a'; x.textAlign = 'center'; x.font = '400 40px "B612 Mono"'; x.fillText('~/yesterday', 590, 74); });
  inside('phone', () => { const g = x.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#fff0c8'); g.addColorStop(1, '#a35a22'); x.fillStyle = g; x.fillRect(0, 0, 200, 300); rect(x, BLACK, 66, 120, 68, 90); rect(x, BLACK, 56, 104, 88, 18); rect(x, '#fff0c8', 82, 140, 36, 36); rect(x, BLACK, 60, 122, 8, 120); });
  inside('wing', () => { rect(x, '#0b0705', 0, 0, 600, 300); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, cells };
}

/** Somebody. Standing or sitting, facing -z, feet at the origin. */
function someone(o: { sit?: boolean; coat?: string; umbrella?: string; hat?: boolean } = {}): THREE.BufferGeometry {
  const coat = o.coat ?? '#101214', low = o.sit ? -0.42 : 0, out: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: string) => { g.deleteAttribute('uv'); out.push(paint(g, c)); };
  const body = new THREE.CylinderGeometry(0.2, o.sit ? 0.27 : 0.36, o.sit ? 0.72 : 1, 10); body.translate(0, (o.sit ? 1.1 : 0.98) + low, 0); add(body, coat);
  const neck = new THREE.SphereGeometry(0.27, 10, 8); neck.scale(1.15, 0.8, 0.9); neck.translate(0, 1.42 + low, 0); add(neck, coat);
  const head = new THREE.SphereGeometry(0.135, 10, 8); head.scale(0.92, 1.15, 1); head.translate(0, 1.7 + low, 0); add(head, '#2a1c15');
  if (o.hat) { const brim = new THREE.CylinderGeometry(0.27, 0.27, 0.02, 14); brim.translate(0, 1.79 + low, 0); add(brim, '#0a0908'); const top = new THREE.CylinderGeometry(0.13, 0.15, 0.16, 12); top.translate(0, 1.87 + low, 0); add(top, '#0a0908'); }
  else { const hair = new THREE.SphereGeometry(0.155, 10, 8); hair.scale(1, 1.2, 1); hair.translate(0, 1.71 + low, 0.03); add(hair, '#080606'); }
  out.push(o.sit ? parts([[0.15, 0.15, 0.5, -0.12, 0.44, -0.28, '#0a0a0b'], [0.15, 0.15, 0.5, 0.12, 0.44, -0.28, '#0a0a0b'], [0.13, 0.42, 0.14, -0.12, 0.21, -0.48, '#070707'], [0.13, 0.42, 0.14, 0.12, 0.21, -0.48, '#070707']]) : parts([[0.14, 0.6, 0.16, -0.11, 0.3, 0, '#070707'], [0.14, 0.6, 0.16, 0.11, 0.3, 0, '#070707']]));
  if (o.umbrella) { const d = new THREE.SphereGeometry(0.78, 14, 5, 0, 6.29, 0, 1.15); d.scale(1, 0.6, 1); d.translate(0.14, 1.84 + low, 0); add(d, o.umbrella); out.push(parts([[0.03, 1.1, 0.03, 0.14, 1.75 + low, -0.05, '#333333']])); }
  return mergeGeometries(out)!;
}
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, yaw = 0, s = 1) => { g.scale(s, s, s); g.rotateY(yaw); g.translate(x, y, z); return g; };

/** A potted plant that has been left alone for years. */
function plant(r: () => number, size: number): THREE.BufferGeometry {
  const out = [parts([[0.5 * size, 0.42 * size, 0.5 * size, 0, 0.21 * size, 0, '#4a2413']])];
  for (let i = 0; i < 11; i++) {
    const g = new THREE.PlaneGeometry(0.16 * size, (0.7 + r() * 0.7) * size, 1, 3), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) / size + 0.5; p.setZ(k, t * t * 0.34 * size); p.setY(k, p.getY(k) + 0.62 * size); p.setX(k, p.getX(k) * (1.3 - t)); }
    g.rotateY(r() * 6.28); g.deleteAttribute('uv'); g.computeVertexNormals(); out.push(paint(g, r() < 0.5 ? '#16301c' : '#24452a'));
  }
  return mergeGeometries(out)!;
}

/** The lamp by the bench on the overlook. */
const LAMP = { x: -12.4, z: -507.2 };

export interface Landmarks { group: THREE.Group; update(t: number): void }

export function makeLandmarks(city: City): Landmarks {
  const group = new THREE.Group(), r = rng(61), { map, cells } = interiors(), solid: THREE.BufferGeometry[] = [], lit: THREE.BufferGeometry[] = [];
  /** A glowing picture on a plane. `beat` 0 steady, 1 failing tube, 2 ringing, 3 dying screen. */
  const picture = (name: string, w: number, h: number, x: number, y: number, z: number, yaw: number, gain: number, beat = 0) => {
    const [a, b, cw, ch] = cells[name], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (a + 1 + uv.getX(i) * (cw - 2)) / SIZE, 1 - (b + 1 + (1 - uv.getY(i)) * (ch - 2)) / SIZE);
    g.rotateY(yaw); g.translate(x, y, z); g.setAttribute('how', new THREE.BufferAttribute(new Float32Array([gain, beat, gain, beat, gain, beat, gain, beat]), 2)); lit.push(g);
  };

  // THE LAST SET: a jazz bar, warm to the back wall
  { const { x, z, w, d, h } = BAR, f = x - d / 2, W = -Math.PI / 2;
    solid.push(parts([
      [d, 0.5, w, x, 0.25, z, '#1a0f0a'], [d + 1.6, 0.7, w + 0.8, x - 0.7, h - 0.3, z, '#17100d'], [0.4, h, 0.5, f + 0.1, h / 2, z - w / 2 + 0.2, '#241510'], [0.4, h, 0.5, f + 0.1, h / 2, z + w / 2 - 0.2, '#241510'],
      [0.3, 1.0, w * 0.68, f + 0.1, 1, z - w * 0.15, '#2b140b'], [0.24, 5.4, 0.2, f, 3.4, z + w * 0.19, '#120a07'], [0.24, 5.4, 0.2, f, 3.4, z - w * 0.12, '#120a07'], [0.24, 0.2, w, f, 5.9, z, '#120a07'],
      [d, h - 1, 0.3, x, h / 2, z - w / 2, '#140d0a'], [d, h - 1, 0.3, x, h / 2, z + w / 2, '#140d0a'],
      [0.1, 0.1, w - 1, f - 1.3, h - 0.7, z, '#ff8a3a', 3.2],
      // Crates, a bicycle rack, the back of a chair: somebody works here
      [0.8, 0.6, 0.8, f - 1, 0.3, z + 9.6, '#3b2416'], [0.8, 0.6, 0.8, f - 1.1, 0.9, z + 9.5, '#4a2a18'], [0.6, 0.6, 1.4, f - 1, 0.3, z - 10, '#1c2a2a'],
    ]));
    picture('bar', w - 0.6, 6.4, f + 2.6, 3.7, z, W, 1.5);
    for (const k of [-9, -3.4, 5.2]) solid.push(at(plant(r, 1.5), f - 0.9, 0.05, z + k));
    solid.push(at(someone({ hat: true }), f - 1.7, 0, z + 6.9, 1.9), at(someone({ umbrella: '#5a1c16', coat: '#231512' }), f - 2.8, 0, z + 1.4, -2.2), at(someone({ umbrella: '#14181b' }), f - 3.3, 0, z + 2.3, -1.2)); }

  // YESTERDAY STATION: the train never left
  { const { x, z, w, d, top, train } = STATION, n = Math.PI;
    solid.push(parts([[w, top, d, x, top / 2, z, '#26211c'], [w, 0.06, 0.5, x, top + 0.03, z + d / 2 - 0.5, '#8a6a22'], [w - 6, 0.35, d - 1, x, 7.6, z + 0.4, '#1d1915'], [w - 6, 0.14, 0.2, x, 7.34, z - 2.4, '#ffb066', 1.1],
      ...[-24, -12, 0, 12, 24].map((k) => [0.4, 6.3, 0.4, x + k, top + 3.1, z + 0.6, '#2a2119'] as Parameters<typeof parts>[0][number]),
      [5, 0.12, 0.7, x - 6, top + 0.52, z - 1, '#5a3a1f'], [5, 0.6, 0.1, x - 6, top + 0.95, z - 0.6, '#5a3a1f'], [0.12, 0.5, 0.6, x - 8.2, top + 0.25, z - 1, '#111111'], [0.12, 0.5, 0.6, x - 3.8, top + 0.25, z - 1, '#111111'],
      [0.8, 0.55, 0.34, x - 4.4, top + 0.28, z - 1.9, '#5b2a14'], [0.1, 1.6, 0.1, x + 6, 6.6, z - 1.2, '#111111'], [0.1, 1.2, 0.1, x - 17, 6.9, z - 1.4, '#111111'], [0.1, 1.2, 0.1, x - 13, 6.9, z - 1.4, '#111111'],
      // Three dead carriages under a skin of rust, one light left on
      ...[-1, 0, 1].flatMap((k) => [[train.w / 3 - 0.8, 3.5, train.d - 0.6, x + (k * train.w) / 3, 2.7, train.z, '#3a2a20'], [train.w / 3 - 1.6, 0.4, train.d - 1.6, x + (k * train.w) / 3, 4.6, train.z, '#241b16'], [train.w / 3 - 0.7, 0.3, train.d - 0.5, x + (k * train.w) / 3, 1.5, train.z, '#7a3a1c'], [train.w / 3 - 3, 0.8, 2, x + (k * train.w) / 3, 0.5, train.z, '#0d0b0a']] as Parameters<typeof parts>[0]),
    ]));
    picture('train', train.w - 1, 2.9, x, 3, train.z - train.d / 2 + 0.24, n, 1.25);
    picture('clock', 1.9, 1.9, x + 6, 5.2, z - 1.25, n, 0.75); picture('board', 7, 2, x - 15, 5.3, z - 1.45, n, 1.5, 3); picture('name', 11, 1.4, x + 17, 5.6, z - 1.3, n, 0.5);
    solid.push(at(someone({ sit: true, coat: '#6a2018', umbrella: '#8a2a1e' }), x - 5.2, top + 0.14, z - 1.05));
    for (let i = 0; i < 12; i++) solid.push(at(plant(r, 1 + r() * 1.5), x - 27 + r() * 54, top - 0.35, z + (r() < 0.6 ? 2.2 : -2.6)));
    for (let i = 0; i < 12; i++) solid.push(at(plant(r, 1.2 + r() * 1.4), x - 27 + r() * 54, 4.1, train.z + (r() - 0.5) * 3)); }

  // The booth that rings when you come near
  { const { x, z } = BOOTH;
    solid.push(parts([[1.5, 0.2, 1.5, x, 0.1, z, '#1a1412'], [1.6, 0.35, 1.6, x, 2.95, z, '#6a1d14'], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [0.12, 2.8, 0.12, x + a * 0.68, 1.5, z + b * 0.68, '#6a1d14'] as Parameters<typeof parts>[0][number]), [1.3, 0.05, 1.3, x, 2.74, z, '#ffe0a8', 3.5]]));
    for (const [dx, dz, yaw] of [[0, -0.6, Math.PI], [0, 0.6, 0], [-0.6, 0, -Math.PI / 2], [0.6, 0, Math.PI / 2]]) picture('phone', 1.25, 2.5, x + dx, 1.5, z + dz, yaw, 1.35, 2); }

  // The overlook: two people on a bench, and a telescope pointed at the dark
  { const y = DECK.y, z = DECK.z - DECK.d / 2 + 3, rail: Parameters<typeof parts>[0] = [];
    for (let i = 0; i <= 24; i++) rail.push([0.1, 1.2, 0.1, -48 + i * 4, y + 0.6, z - 2, '#1c1d1f']);
    rail.push([96, 0.1, 0.16, 0, y + 1.22, z - 2, '#3a2a1c'], [96, 0.05, 0.06, 0, y + 0.7, z - 2, '#2a2a2b'], [96, 0.05, 0.05, 0, y + 1.14, z - 1.9, '#ff9a4a', 0.9]);
    for (const [bx, bz] of [[-15, -508], [16, -508]]) rail.push([5, 0.14, 0.9, bx, y + 0.5, bz, '#4a2c18'], [5, 0.7, 0.12, bx, y + 0.95, bz + 0.45, '#4a2c18'], [0.14, 0.5, 0.8, bx - 2.1, y + 0.25, bz, '#101010'], [0.14, 0.5, 0.8, bx + 2.1, y + 0.25, bz, '#101010']);
    rail.push([0.12, 1.3, 0.12, 4, y + 0.65, -512, '#222222'], [1.2, 0.08, 1.2, 4, y + 0.04, -512, '#222222']);
    solid.push(parts(rail)); const tube = new THREE.CylinderGeometry(0.2, 0.26, 2.2, 12); tube.rotateX(-1.2); tube.translate(4, y + 1.6, -512.2); tube.deleteAttribute('uv'); solid.push(paint(tube, '#8a6a3a'));
    solid.push(at(someone({ sit: true, coat: '#46525a' }), -15.5, y + 0.12, -508.1, 0.12), at(someone({ sit: true, coat: '#8a3020' }), -14.75, y + 0.12, -508.1, -0.12), at(someone({ hat: true, coat: '#15181b' }), 24, y, z - 1.2, 0.2));
    // One lamp left on for them
    solid.push(parts([[0.1, 3, 0.1, LAMP.x, y + 1.5, LAMP.z, '#17181a'], [0.42, 0.06, 0.42, LAMP.x, y + 3.42, LAMP.z, '#17181a'], [0.3, 0.36, 0.3, LAMP.x, y + 3.2, LAMP.z, '#ffbe78', 5]]));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), glow({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vUv; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(vec3(.30, .135, .048) * pow(max(1. - d, 0.), 2.) * .85, 1.); }' }));
    pool.position.set(LAMP.x, y + 0.08, LAMP.z); group.add(pool);
    for (const [px, pz, s] of [[-19, -508, 2], [12, -508.4, 2], [20, -508, 1.6], [-40, -470, 2.6], [40, -470, 2.6], [-44, -500, 2.2], [44, -500, 2.2]]) solid.push(at(plant(r, s), px, y, pz)); }

  // Rooms with somebody in them, high in dark buildings
  { const names = ['w0', 'w3', 'w1', 'w5', 'w4', 'w2'], faces = city.boxes.filter((b) => b.solid && b.y0 === 0 && b.y1 > 46 && !b.round && b.style < 3 && Math.abs(Math.abs(b.x) - 96) < 16 && Math.abs(b.x) - b.w / 2 < 70 && b.z > -160 && b.z < 380).sort((a, b) => Math.abs(a.z - 40) - Math.abs(b.z - 40));
    faces.slice(0, 9).forEach((b, i) => { const s = Math.sign(b.x); picture(names[i % 6], 4.6, 5.5, b.x - s * (b.w / 2 + 0.5), 17 + (i * 7.3) % 18, b.z + ((i * 5.7) % 1 - 0.5) * b.d * 0.5, -s * Math.PI / 2, 1.3); });
    city.boxes.filter((b) => b.solid && b.y0 === 0 && b.y1 > 22 && !b.round && b.x > 300 && b.x < 330 && Math.abs(b.z - 96) < 190).slice(0, 5).forEach((b, i) => picture(names[(i + 2) % 6], 3.8, 4.5, b.x + b.w / 2 + 0.5, 12 + (i % 3) * 5, b.z, Math.PI / 2, 1.2)); }

  const skin = painted(0.6, 0.15), base = skin.onBeforeCompile;
  skin.onBeforeCompile = (s, gl) => { base.call(skin, s, gl); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 l = (viewMatrix * vec4(${LAMP.x.toFixed(1)}, ${(DECK.y + 3.2).toFixed(1)}, ${LAMP.z.toFixed(1)}, 1.)).xyz + vViewPosition; float d = length(l);
    if(vLit < .001) outgoingLight += diffuseColor.rgb * vec3(1., .52, .22) * (.25 + .75 * max(dot(normal, l / d), 0.)) * 9. / (1. + d * d) * smoothstep(12., 6., d); }\n#include <opaque_fragment>`); };
  skin.customProgramCacheKey = () => 'landmarks';
  const body = new THREE.Mesh(mergeGeometries(solid)!, skin); (body.material as THREE.Material).side = THREE.DoubleSide; body.frustumCulled = false; group.add(body);
  const pictures = new THREE.Mesh(mergeGeometries(lit)!, new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    uniforms: { ...shared, tMap: { value: map } },
    vertexShader: 'attribute vec2 how; varying vec2 vUv, vHow; varying vec3 vWp; void main(){ vUv = uv; vHow = how; vWp = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }',
    fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform float uTime; varying vec2 vUv, vHow; varying vec3 vWp; ${NOISE}${HAZE}
      void main(){ float k = 1.; if(vHow.y > 2.5) k = .55 + .45 * step(.22, hash1(floor(uTime * 9.))); else if(vHow.y > 1.5) k = .7 + .5 * step(.5, fract(uTime * 9.)) * step(fract(uTime * .22), .32);
        gl_FragColor = vec4(applyHaze(texture2D(tMap, vUv).rgb * vHow.x * k + .003, vWp), 1.); }`,
  })); pictures.frustumCulled = false; group.add(pictures);

  group.add(barSign(), sparks(), wrapScreens(city)); const koi = makeKoi(); group.add(koi);
  return { group, update(t) { const a = t * 0.075; koi.position.set(Math.cos(a) * 26, 34 + Math.sin(t * 0.23) * 5, -190 + Math.sin(a) * 34); koi.rotation.y = -Math.atan2(26 * -Math.sin(a) * -1, -34 * Math.cos(a)) ; } };
}

/** Neon over the bar: the name, and a saxophone bent out of one tube. */
function barSign(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const x = c.getContext('2d')!; x.lineCap = x.lineJoin = 'round';
  const tube = (draw: () => void, color: string) => { x.strokeStyle = color; x.shadowColor = color; for (const [w, b, a] of [[16, 34, 0.35], [9, 14, 0.8], [3.5, 0, 1]] as const) { x.lineWidth = w; x.shadowBlur = b; x.globalAlpha = a; if (!b) x.strokeStyle = '#fff1dc'; draw(); } x.globalAlpha = 1; };
  x.textBaseline = 'alphabetic'; tube(() => { for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(250, 110 + i * 34); x.lineTo(960, 110 + i * 34); x.stroke(); } }, '#a8371a'); tube(() => { for (const [a, b] of [[330, 178], [450, 144], [570, 195], [690, 127], [850, 212]]) { x.beginPath(); x.ellipse(a, b, 19, 14, -.35, 0, 7); x.moveTo(a + 18, b - 6); x.lineTo(a + 18, b - 92); x.stroke(); } }, '#ff5a24');
  tube(() => { x.beginPath(); x.moveTo(28, 62); x.quadraticCurveTo(74, 44, 84, 92); x.lineTo(104, 262); x.quadraticCurveTo(116, 346, 160, 300); x.quadraticCurveTo(178, 270, 172, 196); x.moveTo(146, 192); x.lineTo(198, 176); x.moveTo(84, 130); x.lineTo(62, 134); x.moveTo(90, 176); x.lineTo(68, 180); x.moveTo(96, 222); x.lineTo(74, 226); x.stroke(); }, '#ffb347');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.25), glow({ uniforms: { tMap: { value: t } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vL; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vL = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform sampler2D tMap; uniform float uTime, uDens; varying vec2 vUv; varying float vL; ${NOISE} void main(){ vec3 c = texture2D(tMap, vUv).rgb; float sick = step(.70, vUv.x) * step(vUv.x, .79); c *= 1. - sick * .75 * step(.6, hash1(floor(uTime * 10.))) * step(.5, fract(uTime * .11)); gl_FragColor = vec4(c * c * 2.6 * exp(-vL * .0015 * uDens), 1.); }` }));
  m.position.set(BAR.x - BAR.d / 2 - 1.6, BAR.h + 2.4, BAR.z); m.rotation.y = -Math.PI / 2; return m;
}

/** A welder's sparks, falling and bouncing out in the yard. */
function sparks(): THREE.Points {
  const n = 110, r = rng(9), s = new Float32Array(n * 3); for (let i = 0; i < s.length; i++) s[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s, 3));
  const p = new THREE.Points(g, glow({
    vertexShader: `uniform float uTime, uDens; varying vec3 vC; void main(){ float on = step(.38, fract(uTime * .13)) * step(.25, fract(uTime * 1.7 + .3 * floor(uTime * .9))), life = fract(uTime * 1.1 + position.x), a = position.y * 6.283;
      vec3 q = vec3(cos(a) * (1.5 + position.z * 5.) * life, 5. + position.z * 5. * life - 11. * life * life, sin(a) * (1.5 + position.z * 5.) * life); q.y = abs(q.y); if(position.x > .97) q = vec3(0., 5., 0.);
      vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp((position.x > .97 ? 2600. : 130.) / -m.z, 1.4, 150.); vC = (position.x > .97 ? vec3(.5,.75,1.) * 1.3 : mix(vec3(1.,.75,.4), vec3(1.,.25,.04), life) * 3. * (1. - life)) * on * exp(m.z * .002 * uDens); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * pow(smoothstep(.5, 0., d), 2.4), 1.); }' }));
  p.position.set(-368, 0, -118); p.frustumCulled = false; return p;
}

/** Advertisements for a city that does not exist. */
function adverts(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const x = c.getContext('2d')!;
  const cell = (a: number, b: number, w: number, h: number, bg: string, f: () => void) => { x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); rect(x, bg, 0, 0, w, h); f(); x.restore(); };
  const word = (t: string, a: number, b: number, px: number, color: string, w = 2000) => { if (px > 150) return; x.font = '400 25px "B612 Mono"'; x.fillStyle = color; x.fillText(`# ${t.toLowerCase()}`, a, b, w); };
  x.textBaseline = 'alphabetic';
  // Wide ones wrap a street corner
  cell(0, 0, 2048, 512, '#16323a', () => { // an eye, closing
    x.fillStyle = '#e8c9a0'; x.beginPath(); x.moveTo(70, 270); x.quadraticCurveTo(420, 0, 800, 262); x.quadraticCurveTo(430, 480, 70, 270); x.fill(); x.fillStyle = '#b6572a'; blob(x, 430, 252, 128, 128); x.fillStyle = BLACK; blob(x, 430, 252, 62, 62); x.fillStyle = '#fff3dc'; blob(x, 392, 206, 24, 24);
    x.strokeStyle = BLACK; x.lineWidth = 26; x.beginPath(); x.moveTo(60, 262); x.quadraticCurveTo(420, -30, 820, 262); x.stroke(); word('SLEEP LATER.', 940, 270, 250, '#f0d9b0'); word('24-hour contact lenses. The city never blinks.', 946, 390, 84, '#e08a4a'); });
  cell(0, 512, 2048, 512, '#a8431c', () => { // a kettle and steam
    x.fillStyle = '#f0c27a'; blob(x, 1660, 250, 210, 210); x.fillStyle = BLACK; blob(x, 1660, 360, 180, 110); rect(x, BLACK, 1590, 220, 140, 60); x.lineWidth = 30; x.strokeStyle = BLACK; x.beginPath(); x.arc(1660, 260, 130, Math.PI, 0); x.stroke(); x.beginPath(); x.moveTo(1490, 360); x.lineTo(1400, 250); x.stroke();
    word('MOTHER’S TEA', 70, 270, 260, '#f7e3bd'); word('Tastes like someone waited up for you.', 76, 392, 92, '#1a0c06'); });
  cell(0, 1024, 2048, 512, '#0e1a20', () => { // a rowing boat on a moon
    x.fillStyle = '#d9c08a'; blob(x, 420, 250, 200, 200); x.fillStyle = '#c3a56c'; blob(x, 350, 190, 44, 36); blob(x, 480, 300, 60, 48); x.fillStyle = BLACK; x.beginPath(); x.moveTo(230, 330); x.quadraticCurveTo(420, 430, 620, 330); x.lineTo(560, 390); x.quadraticCurveTo(420, 430, 290, 390); x.fill(); silhouette(x, 400, 370, 150, { hat: true, sit: true }); for (let i = 0; i < 5; i++) rect(x, '#2b7f90', 150 + i * 26, 420 + i * 16, 560 - i * 52, 6);
    word('LEAVE EARTH QUIETLY', 760, 270, 210, '#8fd3dc'); word('One-way boats, Thursdays. Bring a coat.', 766, 392, 88, '#d98a4a'); });
  // Tall ones hang on round towers
  cell(0, 1536, 1024, 512, '#1a0a08', () => { x.save(); x.translate(0, 512); x.rotate(-Math.PI / 2);
    x.fillStyle = '#d8562a'; blob(x, 256, 330, 190, 190); x.fillStyle = BLACK; x.beginPath(); x.moveTo(60, 700); x.quadraticCurveTo(130, 480, 200, 470); x.lineTo(200, 380); x.quadraticCurveTo(150, 250, 250, 220); x.quadraticCurveTo(350, 230, 330, 330); x.lineTo(346, 372); x.lineTo(326, 384); x.quadraticCurveTo(330, 440, 284, 436); x.lineTo(290, 480); x.quadraticCurveTo(420, 500, 470, 700); x.fill(); word('CALL HER', 40, 850, 200, '#f4dcae', 430); word('Night rate. First minute free.', 44, 930, 64, '#e08a4a', 430); x.restore(); });
  cell(1024, 1536, 1024, 512, '#0d2a33', () => { x.save(); x.translate(0, 512); x.rotate(-Math.PI / 2);
    x.strokeStyle = '#8fd3dc'; x.lineWidth = 8; for (let i = 0; i < 16; i++) { const a = 30 + (i * 137) % 450, b = 40 + (i * 211) % 480; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 14, b + 80); x.stroke(); } x.fillStyle = '#c9472a'; x.beginPath(); x.arc(256, 470, 190, Math.PI, 0); x.fill(); x.fillStyle = '#0d2a33'; for (const k of [-126, 0, 126]) blob(x, 256 + k, 474, 63, 26); rect(x, '#e8d9b8', 251, 270, 10, 340); silhouette(x, 220, 740, 240, { hair: true }); silhouette(x, 300, 740, 260); word('SHARE ONE', 40, 890, 190, '#e8d9b8', 430); word('Umbrellas for two, only.', 44, 960, 62, '#e08a4a', 430); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Screens that bend round street corners, and tall ones that wrap round towers. The picture is made of rows of light. */
function wrapScreens(city: City): THREE.Mesh {
  const out: THREE.BufferGeometry[] = [];
  /** `path` is the plan of the screen from left to right as seen from outside. */
  const ribbon = (path: [number, number][], y: number, h: number, cell: number) => {
    const len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = len.at(-1)!, pos: number[] = [], uv: number[] = [], dim: number[] = [], idx: number[] = [];
    path.forEach(([x, z], i) => { const u = len[i] / total; for (const v of [0, 1]) { pos.push(x, y + (v - 0.5) * h, z); dim.push(u * total, v * h);
      if (cell < 3) uv.push(u, 1 - (cell * 512 + (1 - v) * 512) / 2048); else uv.push((cell - 3) * 0.5 + (1 - v) * 0.5, u * 0.25); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('dim', new THREE.Float32BufferAttribute(dim, 2)); g.setIndex(idx); out.push(g);
  };
  const corners = city.boxes.filter((b) => b.solid && b.y0 === 0 && !b.round && b.style < 3 && b.y1 > 58 && Math.abs(b.x) - b.w / 2 < 72 && Math.abs(b.x) < 130 && b.w > 24 && b.d > 24 && b.z > -330 && b.z < 330).sort((a, b) => b.z - a.z);
  let n = 0, last = [1e3, 1e3];
  for (const b of corners) {
    const s = Math.sign(b.x), side = s > 0 ? 1 : 0; if (Math.abs(last[side] - b.z) < 130 || n > 4) continue; last[side] = b.z;
    const fx = b.x - s * (b.w / 2 + 1.4), fz = b.z + b.d / 2 + 1.4, R = 5, path: [number, number][] = [[b.x + s * 6, fz]];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; path.push([fx + s * R - s * Math.sin(a) * R, fz - R + Math.cos(a) * R]); }
    path.push([fx, b.z - b.d / 2 + 4]); if (s > 0) path.reverse();
    const long = path.reduce((q, p, i) => (i ? q + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0), h = long / 4;
    ribbon(path, Math.min(b.y1 - h / 2 - 4, 46), h, n++ % 3);
  }
  const round = city.boxes.filter((b) => b.solid && b.round && b.y0 === 0 && b.y1 > 90 && b.style === 2 && Math.abs(b.x) < 300).sort((a, b) => Math.abs(a.x) + Math.abs(a.z) - Math.abs(b.x) - Math.abs(b.z)).slice(0, 3);
  round.forEach((b, i) => { const R = b.w / 2 + 2, mid = Math.atan2(-b.x * 0.8, 150), path: [number, number][] = []; for (let k = 0; k <= 16; k++) { const a = mid + (k / 16 - 0.5) * 1.9; path.push([b.x + Math.sin(a) * R, b.z + Math.cos(a) * R]); } const h = Math.min(R * 1.9 * 2, b.y1 - 30); ribbon(path, b.y1 - h / 2 - 8, h, 3 + (i % 2)); });
  const m = new THREE.Mesh(mergeGeometries(out)!, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, tMap: { value: adverts() } },
    vertexShader: 'attribute vec2 dim; varying vec2 vUv, vDim; varying vec3 vWp; void main(){ vUv = uv; vDim = dim; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform float uTime; varying vec2 vUv, vDim; varying vec3 vWp; ${NOISE}${HAZE}
      void main(){ if(!gl_FrontFacing){ gl_FragColor = vec4(applyHaze(vec3(.006), vWp), 1.); return; }
        vec3 c = texture2D(tMap, vUv).rgb; float row = abs(fract(vDim.y * 2.2) - .5), f = fwidth(vDim.y * 2.2);
        c *= mix(.30 + 1.5 * smoothstep(.36, .16, row), 1., smoothstep(.3, .9, f));
        float sweep_ = fract(vDim.y * .02 - uTime * .07 + vWp.z * .01); c *= .85 + .5 * smoothstep(.06, 0., abs(sweep_ - .5));
        c *= .55 + .45 * step(.02, hash1(floor(uTime * 8.) + floor(vWp.z * .02))); gl_FragColor = vec4(applyHaze(c * 1.05, vWp), 1.); }` }));
  m.frustumCulled = false; return m;
}

/** A carp the length of a bus queue, drawn in points of light. It swims where the river used to be. */
function makeKoi(): THREE.Points {
  const r = rng(77), pos: number[] = [], tint: number[] = [];
  const put = (x: number, y: number, z: number, k: number, s: number) => { pos.push(x, y, z); tint.push(k, s); };
  const girth = (t: number) => 4.6 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.93)), 0.72) * (1 - t * 0.42);
  for (let i = 0; i < 88; i++) { // rows of scales from nose (t = 0) to tail
    const t = i / 87, g = girth(t), n = Math.max(6, Math.round(g * 9.5));
    for (let k = 0; k < n; k++) { const a = ((k + (i % 2) * 0.5) / n) * 6.283, y = Math.cos(a), x = Math.sin(a) * 0.62, patch = Math.sin(t * 13 + 1) + Math.sin(a * 1.0 + t * 7) * 0.8 + y * 0.6; put(x * g, y * g, -18 + t * 36, patch > 0.55 ? 1 : 0, 0.6 + 0.4 * r()); }
  }
  const fin = (n: number, f: (u: number, v: number) => [number, number, number]) => { for (let i = 0; i < n; i++) { const u = Math.floor(r() * 13) / 12, v = Math.sqrt(r()); put(...f(u, v), 2, 0.35 + 0.4 * r()); } };
  fin(560, (u, v) => [0, (u - 0.5) * 15 * v, 17 + v * (9 + Math.abs(u - 0.5) * 9)]); // tail
  fin(300, (u, v) => [0, 3.6 + v * 4 * (1 - u * 0.6), -6 + u * 14 + v * 3]); // back
  for (const s of [-1, 1]) { fin(260, (u, v) => [s * (2.2 + v * 6.4), -1.6 - v * 2.2, -9 + u * 3.4 * v + v * 5]); for (const e of [0, 1, 2, 3, 4, 5]) put(s * (1.75 + 0.1 * e), 1.3, -15.2, 3, 1); for (let i = 0; i < 16; i++) put(s * (0.8 + i * 0.12), -1.6 - i * 0.12, -17.6 - i * 0.2, 2, 0.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 2));
  const p = new THREE.Points(g, glow({ blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec2 tint; uniform float uTime, uDens; varying vec3 vC; ${NOISE} void main(){
      vec3 q = position; float t = (q.z + 18.) / 36., w = sin(uTime * 1.5 - t * 4.2) * (.25 + t * t * 3.4); q.x += w; q.x += tint.x > 1.5 && t > .9 ? sin(uTime * 1.5 - t * 4.8) * 1.6 : 0.;
      vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(420. / -m.z, 1.5, 9.);
      vC = (tint.x > 2.5 ? vec3(.1) : tint.x > 1.5 ? vec3(1.,.42,.16) * .55 : tint.x > .5 ? vec3(1.,.22,.06) : vec3(1.,.74,.48) * .75) * tint.y;
      vC *= .75 + .45 * smoothstep(.1, 0., abs(fract(t - uTime * .16) - .5)); vC *= .8 + .2 * step(.06, hash1(floor(uTime * 12.) + floor(q.y * 2.))); vC *= exp(-max(-m.z - 60., 0.) * .0017 * uDens) * smoothstep(2., 14., -m.z); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .22, d), 1.); }' }));
  p.frustumCulled = false; return p;
}
