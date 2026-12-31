import * as THREE from 'three';
import { rng } from '../core/math';
import { SPONGE as S } from '../core/outland';
import { HAZE, NOISE, glow, shared } from './atmosphere';

/** The outside of a Menger sponge from -1 to 1: only faces with air in front of them. */
function menger(level: number): THREE.BufferGeometry {
  const n = 3 ** level, full = (x: number, y: number, z: number) => { if (x < 0 || y < 0 || z < 0 || x >= n || y >= n || z >= n) return false; for (let k = 0; k < level; k++) { if (+(x % 3 === 1) + +(y % 3 === 1) + +(z % 3 === 1) > 1) return false; x = Math.floor(x / 3); y = Math.floor(y / 3); z = Math.floor(z / 3); } return true; };
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; let v = 0;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const N = AX[a], U = AX[(a + 1) % 3], V = AX[(a + 2) % 3];
    for (let w = 0; w < n; w++) for (let j = 0; j < n; j++) { let from = -1; // neighbours in a row become one long face
      for (let i = 0; i <= n; i++) { const c = [0, 1, 2].map((k) => N[k] * w + U[k] * i + V[k] * j), open = i < n && full(c[0], c[1], c[2]) && !full(c[0] + N[0] * s, c[1] + N[1] * s, c[2] + N[2] * s); if (open && from < 0) from = i; if (open || from < 0) continue;
        for (const [e, f] of [[from, j], [i, j], [i, j + 1], [from, j + 1]]) { const o = w + (s > 0 ? 1 : 0); for (let k = 0; k < 3; k++) { pos.push(((N[k] * o + U[k] * e + V[k] * f) / n) * 2 - 1); nor.push(N[k] * s); } } if (s > 0) idx.push(v, v + 1, v + 2, v, v + 2, v + 3); else idx.push(v, v + 2, v + 1, v, v + 3, v + 2); v += 4; from = -1; } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/** The great sponge over the sea, its small copies, and the net of lines they hang in. */
export function makeSponge(light: boolean) {
  const group = new THREE.Group(), r = rng(2027), FRAG = `varying vec3 vWp, vP, vN; varying float vK; uniform float uTime; ${NOISE}${HAZE} void main(){
    vec3 N = normalize(vN), V = normalize(cameraPosition - vWp), a = abs(vP), n = abs(N); vec2 p = n.x > .5 ? vP.zy : n.y > .5 ? vP.xz : vP.xy; float depth = 1. - max(a.x, max(a.y, a.z)); vec3 axis = N;
    // The levels too fine to build are drawn on, each one fading in as you come near
    float hole = 0., line = 0., w = max(fwidth(p.x), fwidth(p.y)); for(int i = 0; i < 4; i++){ float k = i == 0 ? 27. : i == 1 ? 81. : i == 2 ? 243. : 9.; vec2 c = fract((p + 1.) * k * .5) ; float q = max(abs(c.x - .5), abs(c.y - .5)), s = w * k * .5; if(i < 3) hole = max(hole, smoothstep(.1667 + s, .1667 - s, q) * smoothstep(.55, .16, s) * (i == 0 ? 1. : .8)); line = max(line, smoothstep(.5 - .022 - s, .5, q) * smoothstep(.6, .1, s) * (i == 3 ? 1. : .35)); }
    vec3 key = normalize(vec3(-.75,.35,.35)); float sun = max(dot(N, key), 0.), up = .5 + .5 * N.y, fr = pow(max(1. - abs(dot(N, V)), 0.), 3.), in_ = exp(-depth * 1.6);
    vec3 base = mix(vec3(.008,.050,.080), vec3(.022,.120,.160), up); vec3 c = base * (.16 + 1.5 * sun + .20 * up) * in_ + vec3(1.,.30,.10) * sun * in_ * .10; c += hazeColor(reflect(-V, N)) * fr * .5;
    // Light lives in the middle and comes out through the holes, one slow breath after another
    float r = length(vP), breath = .55 + .45 * sin(uTime * .35 + vK * 6.), wave = pow(max(1. - abs(fract(r * .55 - uTime * .055) - .5) * 5., 0.), 2.); c += vec3(.10,.62,.74) * (smoothstep(.02, .75, depth) * .55 * breath + wave * .16) + vec3(.35,.85,.95) * line * (.035 + .30 * wave + .22 * smoothstep(0., .5, depth));
    c = mix(c, vec3(.002,.010,.016) + vec3(.06,.40,.50) * wave * .5, hole * .92); vec3 d = vWp - cameraPosition; float L = length(d); c = mix(c, hazeColor(vec3(d.x / L, .06, d.z / L)), (1. - exp(-max(L - 160., 0.) * .00055)) * .8); gl_FragColor = vec4(c, 1.); }`;
  const VERT = (place: string) => `${place.includes('iP') ? 'attribute vec4 iP, iQ; ' : ''}varying vec3 vWp, vP, vN; varying float vK; uniform float uTime; mat3 turn(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1. - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); } void main(){ vP = position; ${place} gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`;
  const big = new THREE.Mesh(menger(light ? 2 : 3), new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT('vK = 0.; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; vN = mat3(modelMatrix) * normal;'), fragmentShader: FRAG })); big.position.set(S.x, S.y, S.z); big.rotation.y = S.yaw; big.scale.setScalar(S.r); group.add(big);
  // Small copies on a sphere round it, turning slowly; lines join each to its nearest three
  const N = light ? 14 : 26, R = S.r * 2.5, spot: THREE.Vector3[] = [], iP: number[] = [], iQ: number[] = []; for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.39996, k = Math.sqrt(1 - y * y), p = new THREE.Vector3(Math.cos(a) * k, y * 0.62, Math.sin(a) * k).multiplyScalar(R * (0.92 + r() * 0.2)); spot.push(p); const q = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); iP.push(p.x, p.y, p.z, 4 + r() * r() * 9); iQ.push(q.x, q.y, q.z, r()); }
  const base = menger(2), many = new THREE.InstancedBufferGeometry(); many.index = base.index; many.setAttribute('position', base.attributes.position); many.setAttribute('normal', base.attributes.normal); many.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(iP), 4)); many.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(iQ), 4)); many.instanceCount = N;
  const small = new THREE.Group(); small.position.set(S.x, S.y, S.z); group.add(small);
  small.add(new THREE.Mesh(many, new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT('vK = iQ.w; mat3 m = turn(iQ.xyz, uTime * (.10 + iQ.w * .16) + iQ.w * 9.); vec4 w = modelMatrix * vec4(iP.xyz + m * position * iP.w, 1.); vWp = w.xyz; vN = mat3(modelMatrix) * m * normal;'), fragmentShader: FRAG })));
  const seg: number[] = [], run: number[] = [], bow = (a: THREE.Vector3, b: THREE.Vector3, k: number) => { const n = 14; for (let i = 0; i < n; i++) for (const e of [i, i + 1]) { const t = e / n, p = a.clone().lerp(b, t), l = a.length() + (b.length() - a.length()) * t; p.setLength(l * (1 + 0.03 * Math.sin(t * Math.PI))); seg.push(p.x, p.y, p.z); run.push(t + k); } };
  spot.forEach((p, i) => { spot.map((q, j) => [p.distanceTo(q), j] as const).sort((a, b) => a[0] - b[0]).slice(1, 5).forEach(([, j]) => { if (j > i) bow(p, spot[j], r() * 5); else if (r() < 0.4) bow(p, spot[j], r() * 5); }); });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); lg.setAttribute('aT', new THREE.Float32BufferAttribute(run, 1));
  small.add(new THREE.LineSegments(lg, glow({ vertexShader: 'attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vT; uniform float uTime; void main(){ gl_FragColor = vec4(vec3(.62,.82,.92) * (.10 + pow(max(1. - fract(vT * .5 - uTime * .09), 0.), 22.) * 1.1), 1.); }' })));
  group.traverse((o) => { o.frustumCulled = false; }); return { group, update(t: number, eye: THREE.Vector3) { group.visible = eye.z > 900; small.rotation.y = t * 0.012; } };
}
