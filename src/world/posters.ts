import { projects, type Project } from '../data/profile';

/**
 * The artwork of the five project boards, 1600 by 1000. Each one is its own composition, made of what the
 * project is about, with the real screen of the project set into it. All words come from `profile.ts`.
 */
export type Ctx = CanvasRenderingContext2D;
export const W = 1600, H = 1000, DISPLAY = '"League Gothic", "Arial Narrow", sans-serif', TEXT = '"B612", sans-serif', MONO = '"B612 Mono", monospace';
const INK = '#f1e9da', AMBER = '#e0975f';
type Shot = HTMLImageElement | null | undefined;

export function wrap(x: Ctx, text: string, left: number, top: number, maxW: number, line: number): number {
  let row = '';
  for (const word of text.split(' ')) {
    if (row && x.measureText(row + ' ' + word).width > maxW) { x.fillText(row, left, top); top += line; row = word; } else row = row ? row + ' ' + word : word;
  }
  x.fillText(row, left, top); return top + line;
}
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fill = (x: Ctx, c: string | CanvasGradient, a = 0, b = 0, w = W, h = H) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
function ramp(x: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: [number, string][]) { const g = x.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) g.addColorStop(k, c); return g; }
function glowAt(x: Ctx, cx: number, cy: number, r: number, inner: string, outer: string) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, inner); g.addColorStop(1, outer); return g; }

/** Condensed capitals at a given width, so every title fills its own column. */
export function title(x: Ctx, text: string, left: number, base: number, width: number, most: number, color: string | CanvasGradient = INK): number {
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `400 100px ${DISPLAY}`;
  const size = Math.min(most, (width / x.measureText(text).width) * 100); x.font = `400 ${size}px ${DISPLAY}`; x.fillStyle = color; x.fillText(text, left, base); return size * 0.72;
}
export function words(x: Ctx, p: Project, left: number, top: number, width: number, accent: string, size = 38) {
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `400 ${size}px ${TEXT}`; x.fillStyle = INK; const y = wrap(x, p.tagline, left, top, width, size * 1.36);
  if (p.result) { x.font = `400 ${size * 0.72}px ${MONO}`; x.fillStyle = accent; wrap(x, p.result, left, y + 14, width, size); }
}
/** The project's own screen as a sheet of lit glass, leaning in space. `dim` keeps white pages from glaring at night. */
function screen(x: Ctx, img: Shot, cx: number, cy: number, w: number, lean: [number, number, number, number], dim: string, edge: string, crop?: [number, number, number, number]) {
  if (!img) return; const [sx, sy, sw, sh] = crop ?? [0, 0, img.width, img.height], h = (w * sh) / sw;
  x.save(); x.transform(lean[0], lean[1], lean[2], lean[3], cx, cy);
  x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 70; x.shadowOffsetY = 34; x.fillStyle = '#08090b'; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = 'transparent';
  x.drawImage(img, sx, sy, sw, sh, -w / 2, -h / 2, w, h); x.globalCompositeOperation = 'multiply'; x.fillStyle = dim; x.fillRect(-w / 2, -h / 2, w, h);
  x.globalCompositeOperation = 'lighter'; x.fillStyle = ramp(x, -w / 2, -h / 2, w / 2, h / 2, [0, 'rgba(255,255,255,.13)'], [0.32, 'rgba(255,255,255,.02)'], [0.33, 'rgba(255,255,255,0)']); x.fillRect(-w / 2, -h / 2, w, h);
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = edge; x.lineWidth = 3; x.strokeRect(-w / 2, -h / 2, w, h); x.restore();
}

/** A country half under water: its name stands on the water line and is mirrored below it. */
function rokkha(x: Ctx, p: Project, img: Shot) {
  const line = 610; fill(x, ramp(x, 0, 0, 0, line, [0, '#04090d'], [1, '#12424f'])); fill(x, glowAt(x, 1180, 420, 720, 'rgba(120,190,190,.34)', 'rgba(20,60,70,0)'));
  if (img) {
    // The river map out of the real page, turned into light on dark
    const c = document.createElement('canvas'); c.width = 900; c.height = 1130; const q = c.getContext('2d')!; q.filter = 'invert(1) grayscale(1) contrast(2.4) brightness(1.7)'; q.drawImage(img, 385, 108, 440, 560, 0, 0, 900, 1130); q.filter = 'none';
    q.globalCompositeOperation = 'multiply'; q.fillStyle = '#7fd0d6'; q.fillRect(0, 0, 900, 1130); q.globalCompositeOperation = 'destination-in'; q.fillStyle = glowAt(q, 450, 540, 540, '#000', 'rgba(0,0,0,0)'); q.fillRect(0, 0, 900, 1130);
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1; x.drawImage(c, 850, -60, 760, 955); x.restore();
  }
  const r = dice(17); x.strokeStyle = 'rgba(190,225,225,.13)'; x.lineWidth = 2; for (let i = 0; i < 260; i++) { const a = r() * W, b = r() * line, l = 20 + r() * 60; x.beginPath(); x.moveTo(a, b); x.lineTo(a - l * 0.18, b + l); x.stroke(); }
  const tall = title(x, p.name.toUpperCase(), 80, line - 6, 820, 560);
  fill(x, ramp(x, 0, line, 0, H, [0, 'rgba(10,52,62,.94)'], [0.5, 'rgba(5,24,31,.97)'], [1, '#03090c']), 0, line, W, H - line);
  x.save(); x.beginPath(); x.rect(0, line, W, 170); x.clip(); for (let i = 0; i < 34; i++) { const y = line + i * 5; x.save(); x.beginPath(); x.rect(0, y, W, 4); x.clip(); x.translate(Math.sin(i * 1.7) * (2 + i * 0.7), line * 2 - 2); x.scale(1, -1); x.globalAlpha = 0.3 * (1 - i / 34); title(x, p.name.toUpperCase(), 80, line - 6, 820, 560, '#9fd7d9'); x.restore(); } x.restore(); void tall;
  x.strokeStyle = 'rgba(190,240,240,.75)'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 80; i++) x.lineTo(i * 20, line + Math.sin(i * 0.6) * 2.4 + Math.sin(i * 0.23) * 3); x.stroke();
  words(x, p, 84, 850, 1180, AMBER, 42);
}

/** An entry pass, torn from its stub. The code on it is only a pattern. */
function club(x: Ctx, p: Project, img: Shot) {
  fill(x, ramp(x, 0, 0, W, H, [0, '#0a0607'], [1, '#2a0d0c'])); fill(x, glowAt(x, 420, 200, 1000, 'rgba(190,60,44,.36)', 'rgba(60,10,10,0)'));
  x.save(); x.translate(800, 500); x.rotate(-0.035); x.translate(-800, -500);
  x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 80; x.shadowOffsetY = 30; x.fillStyle = '#8d2c25'; x.beginPath(); x.roundRect(70, 110, 1040, 780, 26); x.roundRect(1130, 110, 400, 780, 26); x.fill(); x.shadowColor = 'transparent';
  x.save(); x.beginPath(); x.roundRect(70, 110, 1040, 780, 26); x.clip(); fill(x, ramp(x, 70, 110, 1110, 890, [0, '#a5382c'], [0.55, '#6b1d1b'], [1, '#3a0f10']), 70, 110, 1040, 780);
  screen(x, img, 760, 300, 860, [1, -0.05, 0.1, 1], '#d8c8b8', 'rgba(255,220,190,.35)'); fill(x, ramp(x, 0, 330, 0, 640, [0, 'rgba(70,18,18,0)'], [0.8, 'rgba(70,18,18,.97)'], [1, '#46130f']), 70, 330, 1040, 560);
  title(x, p.name.toUpperCase(), 120, 735, 940, 330, '#fbe9cf'); x.restore();
  x.font = `400 34px ${TEXT}`; x.fillStyle = '#fbe9cf'; wrap(x, p.tagline, 124, 794, 930, 46);
  // The stub
  x.save(); x.beginPath(); x.roundRect(1130, 110, 400, 780, 26); x.clip(); fill(x, ramp(x, 1130, 110, 1530, 890, [0, '#f0dfc2'], [1, '#c9ac86']), 1130, 110, 400, 780); const r = dice(41); x.fillStyle = '#2a0e0d';
  const at = (i: number, j: number) => [1176 + i * 14.7, 170 + j * 14.7]; for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) { const corner = (i < 8 && j < 8) || (i > 12 && j < 8) || (i < 8 && j > 12); if (!corner && r() > 0.52) { const [a, b] = at(i, j); x.fillRect(a, b, 14, 14); } }
  for (const [i, j] of [[0, 0], [14, 0], [0, 14]]) { const [a, b] = at(i, j); x.fillRect(a, b, 102, 102); x.fillStyle = '#e8d4b4'; x.fillRect(a + 15, b + 15, 72, 72); x.fillStyle = '#2a0e0d'; x.fillRect(a + 29, b + 29, 44, 44); }
  if (p.result) { const [first, ...rest] = p.result.split(', '); title(x, first.toUpperCase(), 1176, 645, 310, 200, '#7d1f1a'); x.font = `400 27px ${TEXT}`; x.fillStyle = '#33120f'; wrap(x, rest.join(', '), 1178, 696, 310, 38); }
  for (let i = 0, a = 1178; a < 1470; i++) { const w = 2 + ((i * 37) % 7); x.fillRect(a, 812, w, 46); a += w + 3 + ((i * 53) % 6); } x.restore();
  x.fillStyle = '#12080a'; for (let j = 0; j < 27; j++) { x.beginPath(); x.arc(1120, 124 + j * 29, 8, 0, 7); x.fill(); } x.restore();
}

/** Twelve shop fronts at night. One generator lights only some of them, and the pharmacy never goes out. */
function stayon(x: Ctx, p: Project, img: Shot) {
  fill(x, '#090a0c'); const cw = W / 6, ch = 250, on = [1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0];
  for (let i = 0; i < 12; i++) {
    const a = (i % 6) * cw, b = Math.floor(i / 6) * ch, lit = on[i], med = i === 7, warm = med ? '120,225,190' : i % 3 ? '246,170,92' : '250,200,134';
    fill(x, '#131519', a, b, cw, ch); fill(x, '#0c0d10', a + 14, b + 58, cw - 28, ch - 72);
    if (lit) { fill(x, ramp(x, 0, b + 58, 0, b + ch, [0, `rgba(${warm},.95)`], [1, `rgba(${warm},.30)`]), a + 14, b + 58, cw - 28, ch - 72); x.fillStyle = 'rgba(20,12,8,.72)'; for (let k = 0; k < 3; k++) { x.fillRect(a + 14, b + 100 + k * 40, cw - 28, 4); for (let n = 0; n < 9; n++) x.fillRect(a + 24 + n * 26, b + 100 + k * 40 - 10 - ((n * 7 + k * 5 + i) % 4) * 5, 15, 26); } x.beginPath(); x.arc(a + 90 + (i % 4) * 30, b + 146, 19, 0, 7); x.fill(); x.fillRect(a + 64 + (i % 4) * 30, b + 164, 52, 90); }
    else { x.fillStyle = 'rgba(255,255,255,.035)'; for (let k = 0; k < 14; k++) x.fillRect(a + 14, b + 62 + k * 13, cw - 28, 5); }
    for (let k = 0; k < 10; k++) fill(x, k % 2 ? (lit ? '#7b4a26' : '#1b1c20') : lit ? '#d9b887' : '#26272b', a + 6 + (k * (cw - 12)) / 10, b + 26, (cw - 12) / 10, 34);
    if (med) { x.fillStyle = '#9ff0cf'; x.fillRect(a + cw / 2 - 7, b - 4, 14, 44); x.fillRect(a + cw / 2 - 22, b + 11, 44, 14); }
  }
  fill(x, ramp(x, 0, 280, 0, 560, [0, 'rgba(9,10,12,0)'], [1, '#0a0a0b']), 0, 280, W, 720); fill(x, glowAt(x, 380, 660, 760, 'rgba(182,109,67,.24)', 'rgba(0,0,0,0)'), 0, 300, W, 700);
  screen(x, img, 1175, 680, 700, [0.98, 0.07, -0.16, 1], '#a99a86', 'rgba(240,190,130,.5)', [0, 0, 1120, 700]);
  // The last letters have lost their current
  title(x, 'STAY', 76, 770, 420, 420, '#ffd9a0'); const w1 = x.measureText('STAY').width; x.fillStyle = 'rgba(255,190,110,.16)'; x.fillText('ON', 76 + w1, 770); x.strokeStyle = '#e8a262'; x.lineWidth = 4; x.strokeText('ON', 76 + w1, 770);
  words(x, p, 80, 838, 660, AMBER, 32);
}

/** A weather chart with the storm in it, and the way that was found around. */
function projectx(x: Ctx, p: Project, img: Shot) {
  fill(x, ramp(x, 0, 0, W, H, [0, '#0c1416'], [1, '#040607'])); const cx = 1090, cy = 420; fill(x, glowAt(x, cx, cy, 760, 'rgba(74,120,112,.42)', 'rgba(10,20,22,0)'));
  x.strokeStyle = 'rgba(160,200,190,.09)'; x.lineWidth = 1.5; for (let i = 0; i < 27; i++) { x.beginPath(); x.moveTo(i * 62, 0); x.lineTo(i * 62, H); x.stroke(); x.beginPath(); x.moveTo(0, i * 62); x.lineTo(W, i * 62); x.stroke(); }
  // Lines of equal pressure, wound into the eye
  for (let k = 0; k < 26; k++) { const R = 46 + k * 23; x.strokeStyle = `rgba(${k % 5 ? '170,214,200' : '236,240,226'},${0.62 - k * 0.02})`; x.lineWidth = k % 5 ? 1.8 : 3.4; x.beginPath(); for (let i = 0; i <= 160; i++) { const a = (i / 160) * Math.PI * 2, r = R * (1 + 0.10 * Math.sin(a * 3 + k * 0.32) + 0.05 * Math.sin(a * 5 - k * 0.5)); x.lineTo(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 0.86); } x.stroke(); }
  for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 160; i++) { const t = i / 160, a = arm * 2.09 + t * 4.4, r = 50 + t * 470; x.fillStyle = `rgba(200,225,215,${0.055 * (1 - t)})`; x.beginPath(); x.arc(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 0.86, 20 + t * 70, 0, 7); x.fill(); }
  screen(x, img, 1250, 790, 560, [1, -0.06, 0.14, 0.98], '#e8e8e0', 'rgba(232,190,90,.5)', [0, 0, 1120, 560]);
  // The flight: out, round the storm, home
  const way = new Path2D('M 90 560 C 330 330, 520 90, 900 66 S 1540 150, 1500 420'); x.strokeStyle = 'rgba(240,184,76,.22)'; x.lineWidth = 18; x.stroke(way); x.strokeStyle = '#f0b84c'; x.lineWidth = 5; x.setLineDash([26, 14]); x.stroke(way); x.setLineDash([]);
  for (const [a, b] of [[90, 560], [900, 66], [1500, 420]]) { x.fillStyle = '#0a0f10'; x.beginPath(); x.arc(a, b, 20, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#f0b84c'; x.fillRect(a - 9, b - 2.5, 18, 5); x.fillRect(a - 2.5, b - 9, 5, 18); }
  fill(x, ramp(x, 0, 0, 1000, 0, [0, 'rgba(5,8,9,.9)'], [0.55, 'rgba(5,8,9,.6)'], [1, 'rgba(5,8,9,0)']), 0, 590, 1000, 410);
  title(x, p.name.toUpperCase(), 80, 800, 830, 330); words(x, p, 84, 862, 800, '#f0b84c', 34);
}

/** A drawing on blue paper: three critics whose circles overlap in one signed plan. */
function teammate(x: Ctx, p: Project, img: Shot) {
  fill(x, ramp(x, 0, 0, W, H, [0, '#0d2e3d'], [1, '#061721'])); for (let i = 0; i < 66; i++) { x.strokeStyle = `rgba(150,215,230,${i % 5 ? 0.055 : 0.14})`; x.lineWidth = i % 5 ? 1 : 2; x.beginPath(); x.moveTo(i * 25, 0); x.lineTo(i * 25, H); x.stroke(); x.beginPath(); x.moveTo(0, i * 25); x.lineTo(W, i * 25); x.stroke(); }
  screen(x, img, 1120, 560, 960, [0.97, 0.13, -0.24, 0.93], '#e6f4f6', 'rgba(150,220,235,.7)');
  const eyes: [number, number, string][] = [[500, 210, '#e0975f'], [760, 210, '#7fd0d6'], [630, 390, '#e9dcc0']];
  for (const [a, b, c] of eyes) { x.fillStyle = 'rgba(6,23,33,.45)'; x.beginPath(); x.arc(a, b, 178, 0, 7); x.fill(); x.strokeStyle = c; x.lineWidth = 5; x.stroke(); x.lineWidth = 1.5; x.setLineDash([10, 9]); x.beginPath(); x.arc(a, b, 196, 0, 7); x.stroke(); x.setLineDash([]); for (let k = 0; k < 60; k++) { const t = (k / 60) * 6.2832, l = k % 5 ? 8 : 18; x.beginPath(); x.moveTo(a + Math.cos(t) * 172, b + Math.sin(t) * 172); x.lineTo(a + Math.cos(t) * (172 - l), b + Math.sin(t) * (172 - l)); x.stroke(); } x.fillStyle = c; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); }
  x.strokeStyle = '#8ff0b2'; x.lineWidth = 20; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(594, 272); x.lineTo(622, 304); x.lineTo(676, 232); x.stroke(); x.lineCap = 'butt';
  fill(x, ramp(x, 0, 560, 0, 860, [0, 'rgba(5,20,28,0)'], [0.55, 'rgba(5,20,28,.93)'], [1, '#05141c']), 0, 560, W, 440); x.strokeStyle = 'rgba(150,215,230,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(80, 850); x.lineTo(80 + 700, 850); x.moveTo(80, 838); x.lineTo(80, 862); x.moveTo(780, 838); x.lineTo(780, 862); x.stroke();
  title(x, p.name.toUpperCase(), 80, 826, 700, 330); words(x, p, 84, 910, 1380, '#8fdbe6', 34);
}

const POSTERS: Record<string, (x: Ctx, p: Project, img: Shot) => void> = { rokkha, club, stayon, projectx, teammate };
/** Draws the board of a project. Returns false for a board that is not one. */
export function poster(x: Ctx, id: string, shots: Map<string, HTMLImageElement | null>): boolean {
  const p = projects.find((q) => q.id === id), draw = POSTERS[id]; if (!p || !draw) return false;
  x.save(); draw(x, p, shots.get(id)); x.restore(); return true;
}
