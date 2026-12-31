import * as THREE from 'three';
import { clamp, rng } from '../core/math';
import { RUIN } from '../core/places';
import { many, solid } from './forms';

/**
 * A tower that comes apart every night, from the top down, without a sound. Behind its walls there is no building, only a round
 * piece of darkness that the pieces circle. Then time runs back and it stands again. Near it, light itself gets weak.
 */
const smoothstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CYCLE = 48, CORE = 112;
/** How far apart it is at `t` seconds, 0..1. It holds in both states, and goes back faster than it fell. */
export const apart = (t: number) => { const k = ((t % CYCLE) + CYCLE) % CYCLE; return smoothstep(7, 22, k) * (1 - smoothstep(33, 44, k)); };

export function makeRuin(light: boolean) {
  const group = new THREE.Group(), r = rng(1313), cols = light ? 4 : 6, rows = light ? 22 : 34, w = RUIN.w / cols, h = RUIN.h / rows, at: number[] = [], own: number[] = [];
  for (let f = 0; f < 4; f++) for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { at.push((i + 0.5) * w - RUIN.w / 2, (j + 0.5) * h, RUIN.w / 2 - 0.8, (f * Math.PI) / 2); own.push(r(), r(), r(), r()); }
  const uK = { value: 0 }, uCar = { value: new THREE.Vector3(0, -999, 0) }, n = at.length / 4;
  const wall = many(new THREE.BoxGeometry(w, h, 1.6), n, { aAt: [4, at], aR: [4, own] }, solid(`attribute vec4 aAt, aR; uniform float uK, uTime; uniform vec3 uCar; varying vec3 vWp, vN, vL; varying vec4 vR; varying float vK, vSide;
    vec3 roll(vec3 v, vec3 ax, float a){ float c = cos(a), s = sin(a); return v * c + cross(ax, v) * s + ax * dot(ax, v) * (1. - c); }
    void main(){ float c = cos(aAt.w), s = sin(aAt.w); mat3 F = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 home = F * aAt.xyz, away = F * vec3(0., 0., 1.); float high = aAt.y / ${RUIN.h}.;
      float k = smoothstep(0., 1., clamp(uK * 2.1 - (1. - high) * .85 - aR.x * .25, 0., 1.)); float near = smoothstep(40., 13., distance(home, uCar)); k = max(k, near * .85);
      // Each piece leaves its wall and joins a slow ring round the dark
      float a0 = atan(home.z, home.x), R = length(home.xz), a = a0 + k * (.9 + aR.y * 1.6 + uTime * .05 * (.5 + aR.z)), far = mix(R, 27. + 44. * aR.w * aR.w + 9. * sin(aR.x * 40.), k); vec3 p = vec3(cos(a) * far, mix(home.y, ${CORE}. + (home.y - ${CORE}.) * (.55 + .5 * aR.z) + 26. * (aR.y - .5) + 2.5 * sin(uTime * .3 + aR.x * 50.), k), sin(a) * far) + away * near * 7. * (1. - uK);
      vec3 ax = normalize(aR.xyz - .5 + .001); float turn = k * (2.5 * aR.w + uTime * (.10 + .3 * aR.y)); float size = 1. - k * .42 * aR.z; vec3 v = roll(F * position * size, ax, turn); vN = roll(F * normal, ax, turn); vL = vec3(position.xy / vec2(${w.toFixed(3)}, ${h.toFixed(3)}), aAt.y); vSide = normal.z; vR = aR; vK = k; vec4 q = modelMatrix * vec4(p + v, 1.); vWp = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`, /* glsl */ `varying vec3 vN, vL; varying vec4 vR; varying float vK, vSide; uniform float uK; uniform vec3 uCore; void main(){ vec3 N = normalize(vN); float n = fbm(vWp.xz * .13 + vWp.y * .11), grit = vnoise(vL.xy * 23. + vR.xy * 40.); vec3 c = skin(N, vWp, vec3(.17,.155,.15) * (.45 + .75 * n) * (.7 + .5 * grit), .035);
      // A window in the outer side. Some still have a light on; it goes out as the piece leaves
      vec2 q = abs(vL.xy - vec2(0., .04)); float pane = step(.5, vSide) * smoothstep(.36, .34, q.x) * smoothstep(.33, .31, q.y), bars = smoothstep(.012, .02, abs(vL.x)) , lit = step(.70, vR.z) * (1. - smoothstep(.05, .45, vK + .10 * sin(uTime * 17. + vR.x * 60.) * step(.02, vK))); c = mix(c, vec3(.006,.008,.010) + hazeColor(reflect(normalize(vWp - cameraPosition), N)) * .22 + mix(vec3(1.15,.58,.20), vec3(.42,.80,.92), step(.93, vR.z)) * lit * bars * (.35 + .5 * grit), pane);
      // The broken edges are still warm; the side turned to the dark gets nothing at all
      float edge = max(smoothstep(.44, .5, abs(vL.x)), smoothstep(.44, .5, abs(vL.y))); c += vec3(1.3,.32,.055) * edge * smoothstep(.02, .20, vK) * smoothstep(.9, .25, vK) * (.3 + grit); vec3 to = normalize(uCore - vWp); c *= 1. - .82 * vK * max(dot(N, to), 0.); gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`, { uniforms: { uK, uCar, uCore: { value: new THREE.Vector3(RUIN.x, CORE, RUIN.z) } } }));
  const dark = new THREE.Mesh(new THREE.SphereGeometry(12.5, light ? 32 : 56, light ? 20 : 36), solid('uniform float uK; varying vec3 vWp, vN; void main(){ vN = normal; vec4 q = modelMatrix * vec4(position * (.35 + .65 * uK), 1.); vWp = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', 'varying vec3 vN; uniform float uK; void main(){ vec3 V = normalize(cameraPosition - vWp); float f = max(1. - max(dot(normalize(vN), V), 0.), 0.); vec3 c = vec3(1.5,.62,.22) * pow(f, 14.) * (.5 + .7 * vnoise(vWp.xy * .5 + uTime * .3)) * uK; gl_FragColor = vec4(c, 1.); }', { uniforms: { uK } })); dark.position.y = CORE;
  // Dust drawn into a thin flat ring round it
  const ring = new THREE.Mesh(new THREE.RingGeometry(15, 62, light ? 64 : 128, 1).rotateX(-Math.PI / 2 + 0.22), solid('uniform float uK; varying vec3 vWp, vP; void main(){ vP = position; vec4 q = modelMatrix * vec4(position, 1.); vWp = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', 'varying vec3 vP; uniform float uK; void main(){ float r = length(vP), a = atan(vP.z, vP.x) + uTime * 3.2 / sqrt(r) * .5 + 40. / r; vec2 u = vec2(cos(a), sin(a)); float n = fbm(u * 2.4 + r * .09), g = vnoise(vec2(r * 1.7, 3.)) * .6 + .4; vec3 c = mix(vec3(1.2,.50,.15), vec3(.10,.22,.27), smoothstep(16., 50., r)) * n * n * g * smoothstep(15., 18., r) * smoothstep(62., 30., r) * uK * 1.15; gl_FragColor = vec4(c, 1.); }', { uniforms: { uK }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ring.position.y = CORE;
  group.add(wall, dark, ring); group.position.set(RUIN.x, 0, RUIN.z); wall.frustumCulled = false;
  return {
    group,
    /** Returns how much light is being taken from the eye, 0..1. */
    update(time: number, eye: THREE.Vector3, car: { x: number; y: number; z: number }): number {
      const d = Math.hypot(eye.x - RUIN.x, (eye.y - CORE) * 0.6, eye.z - RUIN.z), k = apart(time); group.visible = Math.hypot(eye.x - RUIN.x, eye.z - RUIN.z) < 620; uK.value = k; dark.visible = ring.visible = k > 0.02; uCar.value.set(car.x - RUIN.x, car.y, car.z - RUIN.z);
      return clamp((RUIN.dark - d) / (RUIN.dark - 40), 0, 1) * (0.25 + 0.6 * k);
    },
  };
}
