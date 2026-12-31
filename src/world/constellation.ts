import * as THREE from 'three';
import { between, skyOf, type Known } from '../core/constellation';
import { NO_REFLECT, shared } from './atmosphere';

/** The visitor's own constellation: a star for every place found, and dust between them in the order they were found. */
export function makeConstellation(all: Known, coarse: boolean, calm: boolean) {
  const g = new THREE.BufferGeometry(), born = { value: -99 }, show = { value: 0 }, MOST = coarse ? 20 : 34;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPx: { value: 1 }, uBorn: born, uShow: show, uCalm: { value: calm ? 0 : 1 } },
    // aS: 1 for a star, below 1 how far along its line a grain lies. aN: 1 on the newest line.
    vertexShader: /* glsl */ `attribute float aS, aN, aR; uniform float uTime, uPx, uBorn, uShow, uCalm, uCloud, uStorm, uSnow, uDusk; varying vec3 vL; varying float vS;
      void main(){ float star = step(.999, aS), age = uTime - uBorn, on = mix(1., smoothstep(aS * 4.2, aS * 4.2 + .5, age), aN), fresh = aN * exp(-max(age - aS * 4.2, 0.) * mix(1.6, .35, star)) * on;
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = c.xyww;
        float air = (1. - uCloud * .6) * (1. - uStorm * .55) * (1. - uSnow * .5) * (1. - uDusk * .25), wink = 1. + uCalm * .22 * sin(uTime * (1.1 + aR * 2.) + aR * 40.);
        vS = star; vL = mix(vec3(.30,.78,.80), mix(vec3(.75,.95,1.), vec3(1.,.72,.40), step(.62, aR)), star) * on * air * mix((1.5 + aR * .5) * (1. + uShow * 1.2), 3.2 * wink * (1. + uShow * .5), star) * (1. + fresh * 2.4);
        gl_PointSize = max(uPx * mix(.0074, .105 * (1. + fresh * .8), star), mix(2.2, 18., star)); }`,
    fragmentShader: /* glsl */ `varying vec3 vL; varying float vS; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float r = length(q);
      float s = exp(-r * r * 90.) * 1.6 + exp(-r * 8.) * .28 + (exp(-abs(q.x) * 46. - abs(q.y) * 3.8) + exp(-abs(q.y) * 46. - abs(q.x) * 3.8)) * .55; s *= smoothstep(1., .55, r); s += smoothstep(.035, .0, abs(r - .52)) * .22;                       // a thin ring, the mark on a star chart
      gl_FragColor = vec4(vL * mix(smoothstep(1., .2, r), s, vS), 1.); }`,
  });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.layers.set(NO_REFLECT); mesh.visible = false;
  /** `now` is the time the newest star was found; leave it out for a sky from an earlier visit. */
  function set(order: string[], now = -99) {
    const p: number[] = [], s: number[] = [], n: number[] = [], r: number[] = [], stars = order.map((id) => skyOf(all.get(id)!)); born.value = now; mesh.visible = stars.length > 0;
    const put = (v: { x: number; y: number; z: number }, along: number, fresh: number) => { p.push(v.x, v.y, v.z); s.push(along); n.push(fresh); r.push((Math.sin(p.length * 12.9898) * 43758.5453) % 1 * 0.5 + 0.5); };
    stars.forEach((v, i) => { const fresh = i === stars.length - 1 ? 1 : 0; if (i) { const u = stars[i - 1], count = Math.max(4, Math.min(MOST * 3, Math.round(Math.acos(Math.min(1, u.x * v.x + u.y * v.y + u.z * v.z)) * MOST))); between(u, v, count).forEach((q, j, line) => put(q, (j + 1) / (line.length + 1), fresh)); } put(v, 1, fresh); });
    for (const [name, list, size] of [['position', p, 3], ['aS', s, 1], ['aN', n, 1], ['aR', r, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setDrawRange(0, s.length);
  }
  return { mesh, set, /** Rest, and your own stars come forward: 0..1. */ rest(k: number) { show.value = k; } };
}
