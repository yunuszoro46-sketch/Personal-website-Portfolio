import { describe, expect, it } from 'vitest';
import { body } from '../src/world/chrome';
import { sphinxBody } from '../src/world/desert';
import { hand } from '../src/world/hands';
import { block, sculpt, type Sdf } from '../src/world/sculpt';

describe('sculpted bodies', () => {
  it('are the same when empty space is skipped', () => {
    const same = (f: Sdf, min: number[], max: number[], step: number) => {
      const quick = sculpt(f, min, max, step), whole = sculpt(f, min, max, step, Infinity); expect(whole.index!.count).toBeGreaterThan(3000);
      expect(Buffer.from(quick.index!.array.buffer).equals(Buffer.from(whole.index!.array.buffer))).toBe(true); expect(Buffer.from(quick.attributes.position.array.buffer).equals(Buffer.from(whole.attributes.position.array.buffer))).toBe(true);
    };
    same((x, y, z) => block(x, y, z, 9, 4, 6, 1), [-12, -8, -9], [12, 8, 9], 0.5); for (const s of [0.8, 0.52]) same(body, [-31, -33, -12], [37, 33, 17], s); for (const s of [0.5, 0.34]) same(hand, [-33, -7, -8], [17, 6, 7], s); for (const s of [1, 0.62]) same(sphinxBody, [-46, -1.5, -22], [47, 47, 22], s);
  }, 20000);
});
