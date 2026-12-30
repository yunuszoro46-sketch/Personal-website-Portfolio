/** Five districts of one connected city. The shader version in `atmosphere.ts` uses the same borders. */
export type DistrictId = 'boulevard' | 'memory' | 'machine' | 'underground' | 'skyline';
export const DISTRICTS: DistrictId[] = ['boulevard', 'memory', 'machine', 'underground', 'skyline'];

export const DISTRICT_NAMES: Record<DistrictId, string> = { boulevard: 'Neon Boulevard', memory: 'Memory District', machine: 'Machine District', underground: 'Digital Underground', skyline: 'Skyline' };

const ramp = (v: number, soft = 100) => { const k = Math.min(1, Math.max(0, (v + soft) / (2 * soft))); return k * k * (3 - 2 * k); };
/** How much of each district's air is here. It turns from one into the next over two blocks, never at a line. */
export function airAt(x: number, z: number): Record<DistrictId, number> {
  const out = Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - 720) / 200)), city = 1 - out * out * (3 - 2 * out);
  const w = ramp(-150 - x), n = ramp(-150 - z), east = ramp(x - 150), e = east * (1 - n), sky = Math.max(ramp(-240 - z), east);
  return { machine: w * (1 - n) * city, underground: w * n * city, memory: (1 - w) * e * city, skyline: (1 - w) * (1 - e) * sky * city + 1 - city, boulevard: (1 - w) * (1 - e) * (1 - sky) * city };
}

export function districtAt(x: number, z: number): DistrictId {
  if (x < -150) return z < -150 ? 'underground' : 'machine';
  if (x > 150 && z > -150) return 'memory';
  return z < -240 || x > 150 ? 'skyline' : 'boulevard';
}
