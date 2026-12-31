import * as THREE from 'three';
import { rng } from '../core/math';
import { FIRE, landAt } from '../core/outland';
import { HAZE, NOISE, glow, shared } from './atmosphere';

/**
 * The far end of the desert is burning. Columns of fire stand on the sand and walk slowly round each other, throwing sparks
 * up into the smoke. Nobody lit it. Fire uses max blending, or five layers of it would burn out to white.
 */
const max = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
/** Where a column stands (`o` = its numbers) and how its axis leans at height `y`, 0..1. */
const WALK = `vec3 stand(vec4 o, float t){ float a = o.x + t * .035 * (1. + o.w), r = ${FIRE.r}. * o.y * (.8 + .2 * sin(t * .07 + o.x * 3.)); return vec3(cos(a) * r, 0., sin(a) * r); }
vec2 lean(vec4 o, float y, float t){ return vec2(sin(y * 3.1 - t * .55 + o.x * 5.), cos(y * 2.6 - t * .43 + o.w * 9.)) * y * (5. + 13. * y); }
float girth(vec4 o, float y){ return (5.5 + 8. * exp(-y * 14.) + 30. * pow(y, 1.6)) * (.75 + .5 * o.w); }`;
const RAMP = 'vec3 burn(float h){ return vec3(.42,.040,.006) * smoothstep(.05,.45,h) + vec3(.95,.27,.030) * smoothstep(.36,.80,h) + vec3(1.1,.78,.30) * smoothstep(.74,1.1,h); }';

export function makeFirestorm(light: boolean) {
  const group = new THREE.Group(), r = rng(77), n = light ? 4 : 6, own: number[] = []; for (let i = 0; i < n; i++) own.push((i / n) * Math.PI * 2 + r() * 0.5, i ? 0.35 + r() * 0.5 : 0.06, i ? 105 + r() * 60 : 205, i ? r() : 1);
  const base = FIRE.x, bz = FIRE.z; group.position.set(base, landAt(base, bz), bz);

  // The ground, glowing under a skin of ash
  const seg = light ? 28 : 48, size = FIRE.r * 2.7, floor = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), p = floor.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, landAt(base + p.getX(i), bz + p.getZ(i)) - group.position.y + 0.5);
  group.add(new THREE.Mesh(floor, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...shared }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP; uniform float uTime; ${NOISE}${RAMP} void main(){ vec2 q = vP.xz; float R = length(q) / ${FIRE.r}., n = fbm(q * .045), m = fbm(q * .16 + n * 3.), edge = smoothstep(1.12, .62, R + (n - .5) * .5), crack = smoothstep(.10, .0, abs(m - .5)) * .8 + smoothstep(.52, .72, n) * .6, live = .55 + .45 * sin(uTime * .8 + n * 30.);
    vec3 c = vec3(.010,.007,.006) + burn(crack * (.45 + .6 * live) * edge * 1.15) * 1.3; c += vec3(.55,.13,.02) * exp(-max(R - .5, 0.) * 5.) * (.15 + .3 * m); gl_FragColor = vec4(c * smoothstep(1.32, .9, R), edge * .92); }` })));

  // Columns of fire
  const tube = new THREE.CylinderGeometry(1, 1, 1, light ? 18 : 28, light ? 26 : 44, true).translate(0, 0.5, 0), many = (g: THREE.BufferGeometry, data: number[], k: number) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const a of Object.keys(g.attributes)) q.setAttribute(a, g.attributes[a]); q.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(data), 4)); q.instanceCount = k; return q; };
  for (const shell of light ? [1] : [1, 0.55]) group.add(new THREE.Mesh(many(tube, own, n), new THREE.ShaderMaterial({ ...max, uniforms: { ...shared }, vertexShader: `attribute vec4 aO; varying vec2 vUv; varying vec3 vN, vWp; varying float vK; uniform float uTime; ${WALK} void main(){ float y = uv.y, t = uTime, g = girth(aO, y) * ${shell.toFixed(2)}; vUv = uv; vK = aO.w + ${shell.toFixed(2)}; vec3 q = stand(aO, t); q.xz += lean(aO, y, t) + position.xz * g * (1. + .10 * sin(uv.x * 18.85 + y * 14. - t * 2.4)); q.y = y * aO.z - 1.; vN = vec3(position.x, 0., position.z); vec4 w = modelMatrix * vec4(q, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vWp; varying float vK; uniform float uTime; ${NOISE}${RAMP} void main(){ float y = vUv.y, a = vUv.x * 6.2831853, t = uTime, spin = a + y * 9. - t * 1.5; vec2 u = vec2(cos(spin), sin(spin)); float n = fbm(u * 1.5 + vec2(y * 7. - t * 1.1, vK * 7.)), m = fbm(u * 3.6 + vec2(vK * 3., y * 17. - t * 2.2)), face = abs(dot(normalize(vN), normalize(vec3(cameraPosition.x - vWp.x, 0., cameraPosition.z - vWp.z))));
    float h = (n * .75 + m * .65) * mix(1.36, .74, pow(y, .8)) + .30 * exp(-y * 8.) - .10; h *= smoothstep(0., .55, face) * smoothstep(1., .62, y); gl_FragColor = vec4(burn(h) * 1.35, 1.); }` })));

  // The smoke they all feed: a slow dark crown that takes the stars away
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, light ? 24 : 40, light ? 12 : 20, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { ...shared }, vertexShader: `varying vec2 vUv; varying vec3 vWp, vN; uniform float uTime; void main(){ vUv = uv; vN = vec3(position.x, 0., position.z); float y = uv.y, g = ${FIRE.r}. * (.55 + 1.5 * y * y); vec4 w = modelMatrix * vec4(position.x * g + 30. * y * y, y * 330., position.z * g, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vWp, vN; uniform float uTime; ${NOISE}${HAZE} void main(){ float a = vUv.x * 6.2831853 + vUv.y * 2.4 - uTime * .07, y = vUv.y; vec2 u = vec2(cos(a), sin(a)); float n = fbm(u * 1.8 + vec2(y * 3.4 - uTime * .06, 2.)), m = fbm(u * 5. + vec2(1., y * 8. - uTime * .13)); float k = smoothstep(.38, .66, n * .7 + m * .4) * smoothstep(0., .14, y) * smoothstep(1., .55, y) * smoothstep(.04, .62, abs(dot(normalize(vN.xz), normalize(cameraPosition.xz - vWp.xz)))); vec3 c = vec3(.012,.008,.007) + vec3(.62,.13,.018) * exp(-y * 4.2) * m * 1.1; gl_FragColor = vec4(c, k * .86); }` })));

  // Sparks
  const N = light ? 700 : 2200, sp: number[] = [], so: number[] = []; for (let i = 0; i < N; i++) { const c = Math.floor(r() * n) * 4; sp.push(r(), r(), r()); so.push(...own.slice(c, c + 4)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(so, 4)); const uPx = { value: 800 };
  const points = new THREE.Points(g, glow({ uniforms: { uPx }, vertexShader: `attribute vec4 aO; uniform float uTime, uPx; varying vec3 vL; ${WALK} void main(){ float t = uTime, k = fract(position.x + t * (.045 + .05 * position.y)), y = pow(k, .8), a = position.z * 6.28 + k * 17., out_ = 1.1 + 2.6 * position.y * k; vec3 q = stand(aO, t); q.xz += lean(aO, min(y, 1.), t) + vec2(cos(a), sin(a)) * girth(aO, y) * out_; q.y = y * aO.z * (1. + .35 * position.z); vL = mix(vec3(1.9,1.1,.40), vec3(1.2,.22,.03), k) * smoothstep(0., .05, k) * smoothstep(1., .5, k) * (.55 + .45 * sin(t * 9. + position.x * 99.)); vec4 v = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * (.25 + .4 * position.y) / -v.z, 1.3, 9.); }`, fragmentShader: 'varying vec3 vL; void main(){ gl_FragColor = vec4(vL * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }' })); group.add(points);
  group.traverse((o) => { o.frustumCulled = false; }); return { group, points, update(eye: THREE.Vector3) { group.visible = Math.hypot(eye.x - FIRE.x, eye.z - FIRE.z) < 1250; } };
}
