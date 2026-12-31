import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { BLOOM as B, dune } from '../core/outland';
import { HAZE, NOISE, shared } from './atmosphere';

/**
 * A machine in the blue sand, drawn in one amber line. Six fields of round engines lie round a pit; a dome rises from
 * it, and every engine lifts a leaf until the whole of it is one open flower. Then it folds itself away again.
 */
const EVERY = 64, DOME = 25;
/** How far open it is, 0..1: closed, rising, open, folding. The same sum runs in the shader. */
const OPEN = `float ease(float x){ x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); } float phase(){ return fract(uTime / ${EVERY.toFixed(1)}); } float dome(){ float p = phase(); return ease((p - .10) / .12) * (1. - ease((p - .88) / .10)); } float leaf(float far){ float p = phase(); return ease((p - .22 - far * .16) / .13) * (1. - ease((p - .68 - (1. - far) * .10) / .11)); }`;
const FRAG = `varying vec3 vWp; varying vec4 vE; varying float vLit; uniform float uTime; ${NOISE}${HAZE}
  vec3 show(float line, float heat){ vec3 amber = vec3(1.,.36,.055); vec3 c = mix(vec3(.004,.005,.008), amber * (.42 + heat), line); float L = distance(vWp, cameraPosition); vec3 d = (vWp - cameraPosition) / L; return mix(c, hazeColor(d) * vec3(.55,.8,1.35), 1. - exp(-max(L - 120., 0.) * .0006)); }`;
const mat = (vertex: string, fragment: string) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: `varying vec3 vWp; varying vec4 vE; varying float vLit; uniform float uTime; ${OPEN} ${vertex}`, fragmentShader: FRAG + fragment });
const copies = (base: THREE.BufferGeometry, n: number, data: Record<string, number[]>, m: THREE.Material) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]); for (const [k, a] of Object.entries(data)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), a.length / n)); g.instanceCount = n; return new THREE.Mesh(g, m); };

export function makeBloom(light: boolean) {
  const group = new THREE.Group(), r = rng(606), floor = dune(B.x, B.z), at: number[] = [], kind: number[] = [], lp: number[] = [], lk: number[] = []; let n = 0, m = 0; group.position.set(B.x, floor, B.z);
  const inner = 33, rows = light ? 7 : 10, gap = (B.r * 0.866 - inner) / rows;
  for (let s = 0; s < 6; s++) { const a = (s * Math.PI) / 3 + 0.26, ux = Math.cos(a), uz = Math.sin(a);
    for (let j = 0; j < rows; j++) { const d = inner + (j + 0.5) * gap, half = d * Math.tan(Math.PI / 6) - 3.4, many = Math.floor((half * 2) / gap), leaves = Math.max(2, Math.round((half * 2) / (gap * 1.42)));
      for (let i = 0; i < many; i++) { const o = (i + 0.5 - many / 2) * gap, tall = r() < 0.09 ? 5.5 + r() * 3 : 2.2 + r() * 0.6; at.push(ux * d - uz * o, uz * d + ux * o, gap * (tall > 5 ? 0.30 : 0.42), tall); kind.push(r(), d / B.r); n++; }
      for (let i = 0; i < leaves; i++) { const o = ((i + 0.5) / leaves - 0.5) * half * 2, x = ux * d - uz * o, z = uz * d + ux * o; lp.push(x, z, Math.atan2(z, x), ((half * 2) / leaves) * 0.46); lk.push((d - inner) / (B.r - inner), gap * 0.62, r()); m++; } } }
  // An engine: a drum with a smaller one on top. `vE` carries the edges, so the lines stay sharp
  const drum = (r0: number, y0: number, y1: number) => { const g = new THREE.CylinderGeometry(r0, r0, y1 - y0, 12, 1, false).translate(0, (y0 + y1) / 2, 0); return g; };
  const engine = mergeGeometries([drum(1, 0, 0.72), drum(0.42, 0.72, 1)]);
  group.add(copies(engine, n, { iP: at, iK: kind }, mat('attribute vec4 iP; attribute vec2 iK; void main(){ vE = vec4(uv, normal.y, length(position.xz)); float hum = 1. + .10 * sin(uTime * (1.5 + iK.x * 2.) + iK.x * 40.) * step(.6, iK.x); vec3 p = vec3(position.x * iP.z, position.y * iP.w * hum, position.z * iP.z); vLit = pow(max(sin(uTime * 1.1 - iK.y * 13. + iK.x * .6), 0.), 12.); vWp = p + vec3(iP.x, 0., iP.y) + modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }',
    `void main(){ float w, line; if(abs(vE.z) > .5){ float d = vE.w, e = fwidth(d); line = max(smoothstep(.035 + e, .03, abs(d - .97)), max(smoothstep(.02 + e, .02, abs(d - .40)), smoothstep(.02 + e, .02, abs(d - .70)) * .5)); line = mix(line, .17, smoothstep(.12, .5, e)); } else { vec2 q = vec2(abs(fract(vE.x * 12.) - .5), min(vE.y, 1. - vE.y)), e = vec2(fwidth(vE.x * 12.), fwidth(vE.y)); line = max(smoothstep(.44 - e.x, .46, q.x) * .8, smoothstep(.06 + e.y, .05, q.y)); line = mix(line, .17, smoothstep(.2, .7, e.x)); } gl_FragColor = vec4(show(line, vLit * 1.2), 1.); }`)));
  // A leaf on its stalk
  const flat = new THREE.PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2);
  group.add(copies(flat, m, { iP: lp, iK: lk }, mat(`attribute vec4 iP; attribute vec3 iK; void main(){ float o = leaf(iK.x), wide = iP.w * mix(.16, 1., ease(o * 1.6 - .6)), up = 1.6 + o * (6. + 30. * pow(iK.x, 1.35)), tilt = (.20 + .42 * iK.x) * o + (1. - o) * 1.35; vE = vec4(position.x, position.z, iP.w, iK.y);
      vec2 out_ = vec2(cos(iP.z), sin(iP.z)), side = vec2(-out_.y, out_.x); float a = position.z * iK.y * 1.55; tilt += sin(uTime * .7 + iK.z * 6. + iK.x * 5.) * .03 * o; vec3 p = vec3(iP.x, up, iP.y) + vec3(out_.x, 0., out_.y) * a * cos(tilt) + vec3(0., a * sin(tilt), 0.) + vec3(side.x, 0., side.y) * position.x * wide; vLit = pow(max(sin(uTime * .8 - iK.x * 7.), 0.), 10.) * o + .25 * o; vWp = p + modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    `void main(){ vec2 s = vec2(vE.z, vE.w * 1.55), q = abs(vE.xy) * s; float cut = 1.1, d = max(max(q.x - s.x, q.y - s.y), (q.x + q.y - s.x - s.y + cut) * .707), w = fwidth(d) + .001; if(d > 0.) discard; float line = max(smoothstep(-.12 - w, -.10, d), smoothstep(.05 + w, .03, abs(d + .75)) * .4); line = mix(line, .20, smoothstep(.5, 1.8, w)); gl_FragColor = vec4(show(line + .035, vLit), 1.); }`)));
  const stalk = new THREE.BoxGeometry(0.34, 1, 0.34).translate(0, 0.5, 0);
  group.add(copies(stalk, m, { iP: lp, iK: lk }, mat('attribute vec4 iP; attribute vec3 iK; void main(){ float o = leaf(iK.x); vE = vec4(uv, 0., 0.); vLit = 0.; vWp = vec3(position.x, position.y * (1.6 + o * (6. + 30. * pow(iK.x, 1.35))), position.z) + vec3(iP.x, 0., iP.y) + modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }', 'void main(){ gl_FragColor = vec4(show(.25, 0.), 1.); }')));
  // The dome comes up through the floor, facet by facet
  const ball = new THREE.IcosahedronGeometry(1, light ? 5 : 8), bp = ball.attributes.position, keep: number[] = [], bary: number[] = []; for (let i = 0; i < bp.count; i += 3) { const y = Math.max(bp.getY(i), bp.getY(i + 1), bp.getY(i + 2)); if (y < 0.02) continue; for (let k = 0; k < 3; k++) { keep.push(bp.getX(i + k), Math.max(0, bp.getY(i + k)), bp.getZ(i + k)); bary.push(+(k === 0), +(k === 1), +(k === 2)); } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); dg.setAttribute('aB', new THREE.Float32BufferAttribute(bary, 3));
  group.add(new THREE.Mesh(dg, mat(`attribute vec3 aB; void main(){ float o = dome(); vE = vec4(aB, position.y); vec3 p = position * ${DOME.toFixed(1)} * mix(.86, 1., o); p.y = p.y * o - (1. - o) * 1.5; vLit = pow(max(sin(position.y * 6. - uTime * 1.6), 0.), 8.) * o; vWp = p + modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    'void main(){ float e = min(vE.x, min(vE.y, vE.z)), w = fwidth(e); float line = smoothstep(.028 + w, .02, e); line = mix(line, .26, smoothstep(.12, .5, w)); gl_FragColor = vec4(show(line, vLit * .9), 1.); }')));
  // The pit: six spokes and rows of slats
  const pit = new THREE.Mesh(new THREE.CircleGeometry(inner - 2, 6, 0.26 + Math.PI / 6).rotateX(-Math.PI / 2), mat('void main(){ vE = vec4(position.x, position.z, 0., 0.); vLit = 0.; vWp = position + modelMatrix[3].xyz + vec3(0., .35, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }', 'void main(){ float a = atan(vE.y, vE.x), k = 1.0471976, s = mod(-a + .26 + k * .5, k) - k * .5, d = length(vE.xy) * cos(s), o = length(vE.xy) * sin(abs(abs(s) - k * .5)); float w = fwidth(d), slat = smoothstep(.10 + w, .08, abs(fract(d / 1.5) - .5) * 1.5) * .5, spoke = smoothstep(.5 + w, .4, o); slat = mix(slat, .10, smoothstep(.4, 1.5, w)); gl_FragColor = vec4(show(max(slat * step(5., d), spoke), .3), 1.); }')); group.add(pit);
  group.traverse((o) => { o.frustumCulled = false; }); return { group, update(eye: THREE.Vector3) { group.visible = Math.hypot(eye.x - B.x, eye.z - B.z) < 1500; } };
}
