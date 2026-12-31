import { clamp } from './math';

/** Break a line into rows no wider than `max`. A word longer than a row gets a row of its own. */
export function wrap(text: string, max: number, width: (s: string) => number): string[] {
  const rows: string[] = []; let row = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = row ? `${row} ${w}` : w;
    if (row && width(next) > max) { rows.push(row); row = w; } else row = next;
  }
  if (row) rows.push(row);
  return rows;
}

export type SignKind = 'say' | 'ask';
/** How wide the two signs are, in metres. */
export const WIDE: Record<SignKind, number> = { say: 12, ask: 7.5 };

/** Where a sign hangs in the picture (-1..1 both ways) and how far off, so that it can be read on any screen.
 *  `tall` is its height over its width; `inside` keeps it clear of the car's window post. */
export function hang(kind: SignKind, aspect: number, fov: number, tall: number, inside = false): { x: number; y: number; d: number } {
  const up = clamp((1.15 - aspect) / 0.5, 0, 1), across = Math.tan((fov * Math.PI) / 360) * aspect;
  const share = kind === 'say' ? 0.3 + up * 0.56 : 0.19 + up * 0.37; // of the picture's width
  const high = share * aspect * tall; // half of it, in half screens
  const x = (kind === 'say' ? (inside ? -0.2 : -0.4) : 0.42) * (1 - up), y = kind === 'say' ? 0.5 : 0.1 + up * 0.02;
  return { x, y: Math.min(y, 0.86 - high), d: WIDE[kind] / (2 * across * share) };
}

/** How much closer the sign has come, 1.7 (far) to 0.94, as it is read. */
export const nearer = (t: number, life: number) => 1 + 0.7 * Math.pow(1 - clamp(t / 0.9, 0, 1), 3) - 0.06 * clamp(t / life, 0, 1);
