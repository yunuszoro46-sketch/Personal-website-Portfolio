/**
 * An endless zoom. Near `NUCLEUS` sits a tiny copy of the whole set, turned and shrunk by `BETA`,
 * so falling into it brings you back to where you began.
 */
export const PERIOD = 30, NUCLEUS = { x: -0.7468203632568305, y: 0.11903435765337297 }, BETA = { x: 6.237013418484108e-7, y: -0.0000018730336619302772 };
/** Log of the shrink, and the turn, of one full fall. */
export const FALL = -Math.log(Math.hypot(BETA.x, BETA.y)), TURN = Math.atan2(BETA.y, BETA.x);
/** The point that is at the same place in the copy as in the whole: c = nucleus + beta c. Given from the nucleus, to keep its digits. */
export const OFFSET = { x: BETA.x * NUCLEUS.x - BETA.y * NUCLEUS.y, y: BETA.x * NUCLEUS.y + BETA.y * NUCLEUS.x };
/** The path of the nucleus, which returns to zero. Everything near it is drawn as a small difference from this path, so 32-bit numbers are enough. */
export function orbit(): [number, number][] { const o: [number, number][] = []; let x = 0, y = 0; for (let i = 0; i < PERIOD; i++) { o.push([x, y]); const t = x * x - y * y + NUCLEUS.x; y = 2 * x * y + NUCLEUS.y; x = t; } return o; }
/** The unrolled picture covers one full fall and a little more to blend the join. Logs of the radius. */
export const MIX = 1.7, SPAN = FALL + MIX, LOW = Math.log(2.3) - FALL;
