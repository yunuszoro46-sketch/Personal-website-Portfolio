/** Times that look back at you: every digit the same. The big clock shows only these. */
export const MIRRORS: [number, number][] = [[1, 11], [2, 22], [3, 33], [4, 44], [5, 55], [11, 11]];
export const HOLD = 11.1;
export const label = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
/** What the big clock shows after `t` seconds, and how far into that moment it is (0..1). */
export function faceAt(t: number) { const n = Math.floor(Math.max(0, t) / HOLD), i = n % MIRRORS.length, [h, m] = MIRRORS[i]; return { i, h, m, k: Math.max(0, t) / HOLD - n }; }
/** The visitor's own clock: the label when this minute is one that repeats itself (1:11, 10:10, 15:15), or null. Works for 12 and 24 hour clocks. */
export function mirrored(hours: number, minutes: number): string | null { const h = hours % 12 || 12; if (MIRRORS.some(([a, b]) => a === h && b === minutes)) return label(h, minutes); if (hours > 9 && hours === minutes) return label(hours, minutes); return minutes === h && h > 9 ? label(h, minutes) : null; }
