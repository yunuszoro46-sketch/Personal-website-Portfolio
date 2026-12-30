import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** People without faces, made of simple limbs. About 1.8 tall, feet or seat at the origin, looking down -z. */
export type Limb = [ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1?: number];
export const STAND: Limb[] = [[-.11, 0, 0, -.1, .86, 0, .07, .1], [.13, 0, .05, .1, .86, 0, .07, .1], [0, .86, 0, 0, 1.42, 0, .17, .19], [-.24, 1.38, 0, -.3, .84, -.03, .06, .045], [.24, 1.38, 0, .3, .84, -.03, .06, .045], [0, 1.62, 0, 0, 1.68, 0, .125, .125]];
export const SIT: Limb[] = [[0, .1, 0, 0, .66, .04, .16, .18], [-.1, .1, 0, -.12, .12, -.46, .09, .075], [.1, .1, 0, .12, .12, -.46, .09, .075], [-.12, .12, -.46, -.12, -.36, -.42, .07, .055], [.12, .12, -.46, .13, -.36, -.5, .07, .055], [-.23, .62, .04, -.3, .12, .16, .055, .04], [0, .88, .02, 0, .94, .02, .125, .125]];

export function solid(limbs: Limb[]): THREE.BufferGeometry {
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), out: THREE.BufferGeometry[] = [];
  for (const [ax, ay, az, bx, by, bz, r0, r1 = r0] of limbs) {
    a.set(ax, ay, az); b.set(bx, by, bz); const l = a.distanceTo(b), m = a.clone().add(b).multiplyScalar(.5); q.setFromUnitVectors(up, b.clone().sub(a).normalize());
    out.push(new THREE.CylinderGeometry(r1, r0, l, 10, 1, true).applyQuaternion(q).translate(m.x, m.y, m.z), new THREE.SphereGeometry(r0, 10, 8).translate(ax, ay, az), new THREE.SphereGeometry(r1, 10, 8).translate(bx, by, bz));
  }
  return mergeGeometries(out);
}

/** The same body woven from thin wire: two sets of crossing threads around every limb. */
export function woven(limbs: Limb[], threads = 11): THREE.BufferGeometry {
  const pos: number[] = [], w = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
  for (const [ax, ay, az, bx, by, bz, r0, r1 = r0] of limbs) {
    w.set(bx - ax, by - ay, bz - az); const l = w.length(); w.normalize(); u.set(Math.abs(w.y) > .9 ? 1 : 0, Math.abs(w.y) > .9 ? 0 : 1, 0).cross(w).normalize(); v.crossVectors(w, u);
    const n = 12, end = r0, far = r1, turn = 1.1 + l * 2.4;
    const at = (k: number, i: number, dir: number) => { const s = -end + (l + end + far) * (i / n), cap = s < 0 ? Math.sqrt(Math.max(0, 1 - (s / end) ** 2)) : s > l ? Math.sqrt(Math.max(0, 1 - ((s - l) / far) ** 2)) : 1;
      const r = (r0 + (r1 - r0) * Math.min(1, Math.max(0, s / l))) * cap, a = (k / threads) * 6.2832 + dir * turn * (i / n); return p.set(ax, ay, az).addScaledVector(w, s).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r); };
    for (const dir of [-1, 1]) for (let k = 0; k < threads; k++) for (let i = 0; i < n; i++) { at(k, i, dir); pos.push(p.x, p.y, p.z); at(k, i + 1, dir); pos.push(p.x, p.y, p.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
