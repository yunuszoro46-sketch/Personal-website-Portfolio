import type { Car } from '../core/flight';

export interface NavState {
  car: Car; boost: boolean; time: number; district: string;
  /** where the autopilot is going */ goal: { name: string } | null; found: number; total: number; /** 0..1, how near the closest unseen thing is */ signal: number;
  /** 0 flying, 1 on the road. */ ground: number; throttle: number; rain: number; snow: number; /** 0..1, knocked down by bumps, mends itself */ hull: number; station: string;
  /** What the city is saying, and what E would do here. */ word: { from: string; text: string } | null; offer: string;
}
const AMBER = '#ff9a45', CYAN = '#4fd0e0', RED = '#ff4a35';
const DISPLAY = '"League Gothic", "Arial Narrow", sans-serif', MONO = '"B612 Mono", monospace';
export const screen = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };

/** Behind the wheel: speed, gear, height, boost. 860 x 240. */
export function drawDials(c: HTMLCanvasElement, s: NavState) {
  const x = c.getContext('2d')!, v = s.car.speed, kmh = Math.round(Math.abs(v) * 3.6), W = c.width, H = c.height, cx = W / 2;
  x.fillStyle = '#040303'; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'; x.lineCap = 'butt';
  // A shallow arc of ticks, 0 to 360
  const R = 420, cy = 446, span = 0.62, part = Math.min(1, kmh / 360), n = 72;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n - 0.5) * 2 * span, on = i / n <= part && kmh > 0, big = i % 12 === 0, r1 = R - (big ? 26 : 15);
    x.strokeStyle = on ? (i / n > 0.78 ? RED : AMBER) : big ? '#8a5a34' : '#3a2415'; x.lineWidth = big ? 4 : 3; x.beginPath(); x.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke();
    if (big && i && i < n) { x.fillStyle = '#a8764a'; x.font = `400 17px ${MONO}`; x.textAlign = 'center'; x.fillText(String(i * 5), cx + Math.cos(a) * (R - 44), cy + Math.sin(a) * (R - 44) + 6); }
  }
  x.textAlign = 'center'; x.fillStyle = '#ffd9ae'; x.font = `400 138px ${DISPLAY}`; x.fillText(String(kmh), cx, 196); x.font = `400 17px ${MONO}`; x.fillStyle = '#b07a4c'; x.fillText('KM/H', cx, 224);
  // Gear: reverse, neutral, drive, flight
  const gear = v < -0.5 ? 0 : s.ground < 0.5 ? 3 : Math.abs(v) < 0.5 && !s.throttle ? 1 : 2;
  ['R', 'N', 'D', 'F'].forEach((g, i) => { const px = 40 + i * 42, on = i === gear; x.textAlign = 'center'; if (on) { x.fillStyle = AMBER; x.fillRect(px - 17, 128, 34, 46); } x.fillStyle = on ? '#120703' : '#7d5232'; x.font = `400 40px ${DISPLAY}`; x.fillText(g, px, 166); });
  x.textAlign = 'left'; x.font = `400 21px ${MONO}`; x.fillStyle = '#d99a62'; x.fillText(`${String(Math.max(0, Math.round(s.car.pos.y - 1.6))).padStart(3, '0')} m`, 24, 216); x.fillStyle = '#8a5a34'; x.fillText('HEIGHT', 112, 216);
  // Boost: a stack of cells that burns down to red while it is on
  const ready = !s.boost; for (let i = 0; i < 9; i++) { const lit = ready || (s.time * 14 + i) % 9 < 6; x.fillStyle = lit ? (ready ? CYAN : RED) : '#2b1512'; x.fillRect(W - 176 + i * 17, 132, 12, 40); }
  x.textAlign = 'right'; x.fillStyle = ready ? '#8fdbe6' : RED; x.fillText(ready ? 'BOOST READY' : 'BOOST ON', W - 24, 216);
}

/** 512 x 480: the state of the car on top (512 x 352), the radio below (512 x 128). */
export function drawAux(c: HTMLCanvasElement, s: NavState) {
  const x = c.getContext('2d')!, W = 512, t = s.time; x.fillStyle = '#02070a'; x.fillRect(0, 0, W, 352); x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  x.strokeStyle = '#1c5563'; x.lineWidth = 2; x.strokeRect(9, 9, W - 18, 334); x.fillStyle = CYAN; x.font = `400 34px ${DISPLAY}`; x.textAlign = 'left'; x.fillText(s.hull > 0.96 ? 'ALL SYSTEMS WELL' : s.hull > 0.6 ? 'SCUFFED, STILL PRETTY' : 'BE GENTLE WITH HER', 26, 50);
  // The car from above; each corner glows with what it is doing
  x.save(); x.translate(142, 200); x.strokeStyle = s.hull > 0.6 ? CYAN : RED; x.lineWidth = 3; const hull = [[-18, -62], [-22, -116], [-52, -116], [-58, -20], [-54, 70], [-38, 112], [38, 112], [54, 70], [58, -20], [52, -116], [22, -116], [18, -62]];
  x.beginPath(); hull.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.stroke(); x.fillStyle = 'rgba(79,208,224,.10)'; x.fill(); x.beginPath(); x.moveTo(-30, -30); x.lineTo(30, -30); x.lineTo(36, 44); x.lineTo(-36, 44); x.closePath(); x.stroke();
  for (const [a, b, k] of [[-40, -92, 0], [40, -92, 1], [-40, 78, 2], [40, 78, 3]]) { const load = (1 - s.ground) * (0.55 + 0.25 * Math.sin(t * 3 + k)) + s.ground * 0.25 + (k > 1 ? Math.max(0, s.throttle) * 0.35 : 0); x.fillStyle = `rgba(255,154,69,${Math.min(1, load).toFixed(2)})`; x.fillRect(a - 9, b - 14, 18, 28); } x.restore();
  const rows: [string, string, number][] = [['HULL', `${Math.round(s.hull * 100)}%`, s.hull], ['LIFT', s.ground > 0.5 ? 'ROAD' : 'AIR', 1 - s.ground], s.snow > 0.3 ? ['SNOW', 'FALLING', s.snow] : ['RAIN', s.rain < 0.04 ? 'CLEAR' : s.rain < 0.35 ? 'LIGHT' : s.rain < 0.95 ? 'STEADY' : 'HEAVY', Math.min(1, s.rain / 1.3)]];
  rows.forEach(([n, v, k], i) => { const y = 100 + i * 48; x.font = `400 21px ${MONO}`; x.textAlign = 'left'; x.fillStyle = '#5fb3c0'; x.fillText(n, 262, y); x.textAlign = 'right'; x.fillStyle = '#c8f3f8'; x.fillText(v, 484, y); x.fillStyle = '#0f3640'; x.fillRect(262, y + 9, 222, 6); x.fillStyle = i ? CYAN : k > 0.6 ? CYAN : RED; x.fillRect(262, y + 9, 222 * k, 6); });
  // Engine trace
  x.strokeStyle = '#0f3640'; x.lineWidth = 1; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(262, 252 + i * 18); x.lineTo(484, 252 + i * 18); x.stroke(); }
  x.strokeStyle = '#c8f3f8'; x.lineWidth = 2.5; x.beginPath(); const p = Math.min(1, Math.abs(s.car.speed) / 90); for (let i = 0; i <= 111; i++) { const u = i / 111, y = 288 - (Math.sin(u * (18 + p * 40) + t * 9) * (4 + p * 20) + Math.sin(u * 61 - t * 13) * (2 + 7 * p)) * Math.sin(u * Math.PI); if (i) x.lineTo(262 + i * 2, y); else x.moveTo(262, y); } x.stroke();

  x.save(); x.translate(0, 352); x.fillStyle = '#070302'; x.fillRect(0, 0, W, 128); x.font = `400 46px ${DISPLAY}`; x.textAlign = 'left'; x.fillStyle = '#ffd9ae'; x.fillText(s.station.toUpperCase(), 22, 54);
  for (let i = 0; i < 16; i++) { const h = 1 + Math.floor((0.5 + 0.5 * Math.sin(t * (3 + (i % 5)) + i * 1.7)) * (0.45 + 0.55 * Math.sin(t * 1.1 + i * 0.4) ** 2) * 6); for (let j = 0; j < 6; j++) { x.fillStyle = j < h ? (j > 4 ? RED : AMBER) : '#2a150a'; x.fillRect(312 + i * 11.4, 48 - j * 7, 8, 4); } }
  for (let i = 0; i <= 40; i++) { x.fillStyle = '#8a5a34'; x.fillRect(22 + i * 11.6, i % 5 ? 88 : 78, 2, i % 5 ? 14 : 24); } let h = 0; for (const ch of s.station) h = (h * 31 + ch.charCodeAt(0)) % 997; x.fillStyle = RED; x.fillRect(40 + (h / 997) * 420, 70, 4, 44); x.restore();
}

/** Not a map: a receiver. It grows restless when something you have not found is close, and never says what or where. 528 x 298. */
export function drawSignal(c: HTMLCanvasElement, s: NavState) {
  const x = c.getContext('2d')!, W = c.width, H = c.height, mid = 160, k = s.signal, t = s.time;
  x.fillStyle = '#02070a'; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
  x.strokeStyle = '#0b2a33'; x.lineWidth = 1; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * 44, 58); x.lineTo(i * 44, 250); x.stroke(); }
  if (s.word) { // The city speaks: its words take the place of the wave
    const { from, text } = s.word, end = s.offer ? H - 52 : H - 6; let px = 36, step = 0, rows: string[] = []; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    do { // as large as fits above the offer
      px -= 2; step = px * 1.26; rows = []; x.font = `400 ${px}px ${MONO}`; let row = '';
      for (const w of text.split(' ')) { const next = row ? `${row} ${w}` : w; if (x.measureText(next).width > W - 28 && row) { rows.push(row); row = w; } else row = next; } rows.push(row);
    } while (px > 18 && 62 + step * (rows.length - 0.28) + px * 0.25 > end);
    x.fillStyle = '#02070a'; x.fillRect(0, 50, W, H - 50); x.fillStyle = '#ffe2c0'; rows.forEach((r, i) => x.fillText(r, 14, 62 + step * (i + 0.72)));
    x.fillStyle = AMBER; x.font = `400 38px ${DISPLAY}`; x.fillText((from || s.district).toUpperCase(), 14, 42, W - 110);
  } else for (let n = 4; n >= 0; n--) {
    x.globalAlpha = n ? 0.28 - n * 0.05 : 1; x.strokeStyle = k > 0.55 ? AMBER : CYAN; x.lineWidth = n ? 2 : 3.5; x.beginPath();
    for (let i = 0; i <= 132; i++) { const u = i / 132, q = t - n * 0.09, env = Math.sin(u * Math.PI) ** 2, y = Math.sin(u * 21 + q * 3) * 5 + (Math.sin(u * 47 - q * 7) * 0.6 + Math.sin(u * 83 + q * 11) * 0.4) * k * 84; if (i) x.lineTo(u * W, mid + y * env); else x.moveTo(0, mid); } x.stroke();
  }
  x.globalAlpha = 1; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = CYAN; x.font = `400 38px ${DISPLAY}`; if (!s.word) x.fillText(s.district.toUpperCase(), 14, 42);
  x.textAlign = 'right'; x.font = `400 22px ${MONO}`; x.fillText(`${s.found}/${s.total}`, W - 14, 38);
  x.textAlign = 'left'; x.fillStyle = k > 0.55 || s.goal ? AMBER : '#5fb3c0';
  if (s.offer) { // A key that breathes, and what it does
    x.fillStyle = '#02070a'; x.fillRect(0, H - 48, W, 48); x.globalAlpha = 0.72 + 0.28 * Math.sin(t * 3); x.fillStyle = AMBER; x.fillRect(12, H - 44, 38, 36); x.globalAlpha = 1; x.textAlign = 'center'; x.fillStyle = '#120703'; x.font = `400 28px ${MONO}`; x.fillText('E', 31, H - 16);
    x.textAlign = 'left'; x.fillStyle = AMBER; x.font = `400 26px ${MONO}`; x.fillText(s.offer, 62, H - 17, W - 74);
  } else if (!s.word) x.fillText(s.goal ? `To ${s.goal.name}` : k > 0.8 ? 'It is right here.' : k > 0.55 ? 'Something is close.' : k > 0.2 ? 'Do you hear that?' : 'Listening.', 14, H - 14);
}
