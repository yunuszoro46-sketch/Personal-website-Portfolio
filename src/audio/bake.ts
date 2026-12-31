/** The long sounds everything else is cut from: noise, the echo of the street, rain. They need no audio context, so they
 *  are made while the title is showing, one per idle moment, and the first click is not held up. */
export const RATE = 44100;
const buffer = (n: number) => new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });

/** Noise that repeats without a seam. `deep` near 1 makes it brown. */
function loop(secs: number, deep: number) {
  const n = RATE * secs, x = RATE >> 1, b = buffer(n);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), w = new Float32Array(n + x); let y = 0; for (let i = 0; i < w.length; i++) { const e = Math.random() * 2 - 1; y = deep ? y * deep + e * (1 - deep) * 5 : e; w[i] = y; } for (let i = 0; i < n; i++) { const k = Math.min(1, i / x); d[i] = w[i] * Math.sqrt(k) + (k < 1 ? w[n + i] * Math.sqrt(1 - k) : 0); } }
  return b;
}
/** A wet street between towers: a few early walls, then a long tail that grows darker as it dies. */
function hall(secs: number) {
  const n = Math.ceil(RATE * secs), b = buffer(n);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let y = 0;
    for (let i = 0; i < n; i++) { const k = i / n, a = 0.75 * (1 - k) ** 2 + 0.03; y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * Math.exp(-6.2 * k) * Math.min(1, i / (RATE * 0.03)) / Math.sqrt(a); }
    for (const [at, v] of [[0.031, 0.5], [0.053, 0.38], [0.089, 0.3], [0.137, 0.2]]) d[Math.floor((at + ch * 0.007) * RATE)] += v;
  }
  return b;
}
/** A loop of single drops: each a tiny ping with its own pitch, size and side. It closes on itself, so the seam is not heard. */
function drops(secs: number, perSec: number, lo: number, hi: number, ring: number, size: number) {
  const n = Math.floor(secs * RATE), b = buffer(n), L = b.getChannelData(0), R = b.getChannelData(1), len = Math.floor(ring * 5 * RATE);
  for (let i = 0; i < secs * perSec; i++) {
    const at = Math.floor(Math.random() * n), f = (lo * (hi / lo) ** Math.random() * 2 * Math.PI) / RATE, v = size * Math.random() ** 2.5, p = Math.random(), a = v * Math.sqrt(p), c = v * Math.sqrt(1 - p), w = 1 / (ring * (0.6 + Math.random() * 0.8) * RATE), fade = Math.exp(-w);
    for (let k = 0, e = 1; k < len; k++, e *= fade) { const y = Math.sin(f * k * (1 + k * w * 0.05)) * e * Math.min(1, k / 12), j = (at + k) % n; L[j] += y * a; R[j] += y * c; }
  }
  return b;
}
const MAKE = {
  noise: () => loop(4, 0), brown: () => loop(6, 0.985), hall: (light: boolean) => hall(light ? 2.2 : 4.4),
  rain: (light: boolean) => drops(6.1, light ? 420 : 700, 1400, 5200, 0.0035, 0.5), roof: () => drops(7.3, 42, 260, 900, 0.017, 1), glass: () => drops(5.3, 24, 1100, 2900, 0.006, 1),
};
export type Baked = keyof typeof MAKE; const made: Partial<Record<Baked, AudioBuffer>> = {};
export const baked = (k: Baked, light: boolean) => (made[k] ??= MAKE[k](light));
/** Make them ahead, one at a time, whenever the browser has nothing better to do. */
export function prepare(light: boolean) {
  const left = Object.keys(MAKE) as Baked[], later = (f: () => void) => { if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 1500 }); else setTimeout(f, 200); };
  const one = () => { const k = left.pop(); if (!k) return; try { baked(k, light); } catch { return; } later(one); }; later(one);
}
