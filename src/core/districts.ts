/** Five districts of one connected city. The shader version in `atmosphere.ts` uses the same borders. */
export type DistrictId = 'boulevard' | 'memory' | 'machine' | 'underground' | 'skyline';
export const DISTRICTS: DistrictId[] = ['boulevard', 'memory', 'machine', 'underground', 'skyline'];

export const DISTRICT_NAMES: Record<DistrictId, string> = { boulevard: 'Neon Boulevard', memory: 'Memory District', machine: 'Machine District', underground: 'Digital Underground', skyline: 'Skyline' };

export function districtAt(x: number, z: number): DistrictId {
  if (x < -150) return z < -150 ? 'underground' : 'machine';
  if (x > 150 && z > -150) return 'memory';
  return z < -240 || x > 150 ? 'skyline' : 'boulevard';
}
