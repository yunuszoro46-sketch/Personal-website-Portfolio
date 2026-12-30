import type { V3 } from './math';

/** A hunt: five small cicadas made of code are hidden in the city. Each one opens a part of a locked message. */
export const CICADAS: V3[] = [
  { x: -336, y: 30, z: -384 }, // under the slab, in the green
  { x: 480, y: 12, z: 60 }, // behind the last platform
  { x: 40, y: 172, z: -545 }, // above the deck, in front of the hole
  { x: 1235, y: 168, z: -265 }, // on the tip of the tallest crystal
  { x: -90, y: 9, z: 1900 }, // far down the beach
];
export const CATCH = 26;
export const MESSAGE = 'the city was never empty. it was only waiting for someone who looks at small things.';
/** 3301 backwards is 1033. Both are prime. */
export const KEY = 1033;

const primes: number[] = [];
for (let n = 2; primes.length < MESSAGE.length; n++) if (primes.every((p) => n % p)) primes.push(n);
/** Moves every letter by its own prime number; `way` -1 undoes it. */
export function turn(text: string, way: 1 | -1): string {
  let i = 0;
  return text.replace(/[a-z]/g, (c) => { const s = (primes[i++] + KEY) * way; return String.fromCharCode(97 + ((((c.charCodeAt(0) - 97 + s) % 26) + 26) % 26)); });
}
const LOCKED = turn(MESSAGE, 1);
/** The message as it reads with some of the five parts opened. */
export function reading(found: ReadonlySet<number>): string {
  const n = CICADAS.length, size = Math.ceil(MESSAGE.length / n);
  return Array.from({ length: n }, (_, i) => (found.has(i) ? MESSAGE : LOCKED).slice(i * size, (i + 1) * size)).join('');
}
