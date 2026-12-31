import * as THREE from 'three';
import { clarity, type Tape } from '../core/echo';
import { clamp, dist, rng, type V3 } from '../core/math';
import { glow, HAZE, NO_REFLECT, NOISE } from './atmosphere';

const MAX = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
/** Points over the solid parts of the car: just over half on its creases, so the shape is clear, the rest spread over its skin. */
function skin(car: THREE.Object3D, n: number) {
  const tri: number[] = [], sum: number[] = [], line: number[] = [], far: number[] = []; let area = 0, long = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), r = rng(111);
  for (const o of car.children) {
    const m = o as THREE.Mesh; if (!m.isMesh || (m.material as THREE.ShaderMaterial).isShaderMaterial) continue;
    m.updateMatrix(); const e = new THREE.EdgesGeometry(m.geometry, 24), q = e.attributes.position;
    for (let i = 0; i < q.count; i += 2) { a.fromBufferAttribute(q, i).applyMatrix4(m.matrix); b.fromBufferAttribute(q, i + 1).applyMatrix4(m.matrix); const d = a.distanceTo(b); if (d < 0.22) continue; long += d; far.push(long); line.push(a.x, a.y, a.z, b.x, b.y, b.z); } e.dispose();
    const p = m.geometry.attributes.position, ix = m.geometry.index, k = ix ? ix.count : p.count, at = (i: number, v: THREE.Vector3) => v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrix);
    for (let i = 0; i + 2 < k; i += 3) { at(i, a); at(i + 1, b); at(i + 2, c); const s = b.clone().sub(a).cross(c.clone().sub(a)).length(); if (!(s > 0)) continue; area += s; sum.push(area); tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const pick = (list: number[], want: number) => { let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] < want) lo = m + 1; else hi = m; } return lo; };
  const creases = far.length ? Math.round(n * 0.55) : 0;
  for (let i = 0; i < creases; i++) { const l = pick(far, r() * long) * 6, u = r(); for (let j = 0; j < 3; j++) pos[i * 3 + j] = line[l + j] + (line[l + 3 + j] - line[l + j]) * u; }   // no normal: a crease is always at the rim
  for (let i = creases; i < n; i++) {
    const lo = pick(sum, r() * area);
    let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const t = tri.slice(lo * 9, lo * 9 + 9), e = [0, 1, 2].map((j) => t[3 + j] - t[j]), f = [0, 1, 2].map((j) => t[6 + j] - t[j]);
    for (let j = 0; j < 3; j++) pos[i * 3 + j] = t[j] + e[j] * u + f[j] * v;
    a.set(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]).normalize().toArray(nor, i * 3);
  }
  return { pos, nor };
}
const TAIL = 110, EVERY = 0.09;

export interface Echo { group: THREE.Group; /** Shows the car as it was at `t` on the tape. Returns how clearly it can be seen, 0..1. */ update(tape: Tape | null, t: number, car: V3, dt: number): number; readonly at: V3 }
/** You, a little earlier: your own car drawn in points of light, with the dust of its way behind it. */
export function makeEchoes(car: THREE.Object3D, coarse: boolean): { group: THREE.Group; now: Echo; past: Echo } {
  const n = coarse ? 2600 : 5200, s = skin(car, n), g = new THREE.BufferGeometry(), group = new THREE.Group();
  g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nor, 3));
  const make = (color: [number, number, number], hot: [number, number, number]): Echo => {
    const uK = { value: 0 }, uC = { value: new THREE.Vector3(...color) }, uH = { value: new THREE.Vector3(...hot) }, one = new THREE.Group(), at = { x: 0, y: 0, z: 0 }; let k = 0;
    const body = new THREE.Points(g, glow({ ...MAX, uniforms: { uPx: { value: 1 }, uK, uC, uH },
      vertexShader: /* glsl */ `uniform float uTime, uPx, uK; uniform vec3 uC, uH; varying vec3 vL; varying float vF; ${NOISE} ${HAZE}
        void main(){ vec3 p = position; float h = hash2(p.xz * 41. + p.y * 7.), row = floor(p.y * 22.);
          p.x += step(.985, hash1(row * 3.1 + floor(uTime * 6.))) * (hash1(row + floor(uTime * 15.)) - .5) * .5;            // a line slips, like a worn tape
          float gone = step(uK, h * .96); p += normal * gone * (1. - uK) * 1.4;                                            // it gathers itself out of the air
          vec4 w = modelMatrix * vec4(p, 1.), mv = viewMatrix * w; vec3 N = mat3(modelMatrix) * normal, V = normalize(cameraPosition - w.xyz);
          float rim = pow(max(1. - abs(dot(N, V)), 0.), 1.7), scan = smoothstep(.16, 0., abs(fract(uTime * .16) * 8. - 4. - position.z)), tick = step(.72, hash1(h * 91. + floor(uTime * (2. + h * 5.))));
          float tail = smoothstep(3.0, 3.16, position.z) * step(.7, position.y), dist = length(mv.xyz);
          vL = (uC * (.10 + .95 * rim + .30 * tick * h) + uH * (scan * .9 + tail * 3.2)) * uK * (1. - gone * .7) * exp(-max(dist - 40., 0.) * .0030 * min(uDens, 1.2));
          gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * .042 / dist, 1.5, 7.); vF = smoothstep(1.2, 5., dist); }`,
      fragmentShader: 'varying vec3 vL; varying float vF; void main(){ vec2 q = gl_PointCoord - .5; gl_FragColor = vec4(vL * vF * smoothstep(.5, .12, length(q)), 1.); }' }));
    const tp = new THREE.BufferAttribute(new Float32Array(TAIL * 3), 3).setUsage(THREE.DynamicDrawUsage), ta = new THREE.BufferAttribute(new Float32Array(TAIL), 1).setUsage(THREE.DynamicDrawUsage), tg = new THREE.BufferGeometry(); tg.setAttribute('position', tp); tg.setAttribute('aA', ta);
    const tail = new THREE.Points(tg, glow({ ...MAX, uniforms: { uPx: { value: 1 }, uK, uH },
      vertexShader: `attribute float aA; uniform float uPx, uK; uniform vec3 uH; varying vec3 vL; void main(){ vec4 mv = viewMatrix * vec4(position, 1.); float d = length(mv.xyz); vL = uH * aA * aA * uK * .85 * smoothstep(3., 14., d) * exp(-max(d - 60., 0.) * .0022); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * .15 / d, 1.4, 6.); }`,
      fragmentShader: 'varying vec3 vL; void main(){ gl_FragColor = vec4(vL * smoothstep(.5, .05, length(gl_PointCoord - .5)), 1.); }' }));
    body.frustumCulled = tail.frustumCulled = false; body.scale.copy(car.scale); body.rotation.order = 'YXZ'; one.add(body, tail); one.visible = false; one.traverse((o) => o.layers.set(NO_REFLECT)); group.add(one);
    return { group: one, at, update(tape, t, me, dt) {
      const p = tape?.at(t) ?? null, want = p ? p.whole * clarity(dist(p, me)) : 0;
      k += clamp(want - k, -dt * 1.6, dt * 0.8); if (p && p.whole === 0) k = 0; k = p ? k : 0; one.visible = k > 0.004; uK.value = k; if (!p || !one.visible) return 0;
      at.x = p.x; at.y = p.y; at.z = p.z; body.position.set(p.x, p.y, p.z); body.rotation.set(p.pitch, -p.yaw, p.roll);
      // Dust stays where it fell: its marks lie on fixed moments of the tape
      const first = Math.floor(t / EVERY); let cut = false;
      for (let i = 0; i < TAIL; i++) { const when = (first - i) * EVERY, q = cut ? null : tape!.at(when); if (!q || q.whole === 0) cut = true; const age = (t - when) / (TAIL * EVERY), side = ((first - i) & 1 ? 1 : -1) * 0.95; ta.setX(i, q && !cut ? clamp(1 - age, 0, 1) * clamp((t - when) / 0.25, 0, 1) * q.whole : 0); if (q) tp.setXYZ(i, q.x + Math.cos(q.yaw) * side - Math.sin(q.yaw) * 4, q.y + 0.95, q.z + Math.sin(q.yaw) * side + Math.cos(q.yaw) * 4); }
      tp.needsUpdate = ta.needsUpdate = true; return k;
    } };
  };
  return { group, now: make([0.10, 0.62, 0.30], [0.35, 1.25, 0.62]), past: make([0.72, 0.36, 0.13], [1.35, 0.62, 0.20]) };
}
