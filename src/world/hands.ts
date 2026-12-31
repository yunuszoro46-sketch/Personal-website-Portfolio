import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HAZE, NOISE, glow, shared } from './atmosphere';
import { block, limb, sculpt, smin } from './sculpt';

/** Over the build yard: a hand made of green grid leans out of an old screen and touches a real one. */
export const HANDS = { x: -470, y: 168, z: -20, yaw: 0.55, s: 2.1 };

/** Points along +x, back of the hand up. */
export const hand = (x: number, y: number, z: number) => {
  let d = limb(x, y * 1.22, z, [-34, 0, 0], [-8, 0, 0], 4.5, 3.0); d = smin(d, block(x + 2, y - 0.1 - 0.02 * (9 - z * z) , z, 5.4, 1.75, 4.1, 1.6), 3);
  const finger = (p: number[][], r: number[]) => { let e = Infinity; for (let i = 0; i < p.length - 1; i++) e = smin(e, limb(x, y, z, p[i], p[i + 1], r[i], r[i + 1]), 0.35); d = smin(d, e, 0.9); };
  finger([[2, 0.2, -2.9], [8, 0.9, -3], [11.8, 0.5, -3], [14.6, -0.3, -2.9]], [1.35, 1.12, 0.95, 0.72]);
  finger([[2, 0.2, -0.9], [7.6, -0.2, -0.9], [9.8, -3, -0.8], [8.2, -5, -0.7]], [1.35, 1.15, 1, 0.78]);
  finger([[2, 0.1, 1.1], [6.8, -0.8, 1.2], [8, -3.8, 1.2], [6, -5.2, 1.1]], [1.3, 1.1, 0.95, 0.75]);
  finger([[1.6, 0, 2.9], [5.4, -1.2, 3.1], [6, -3.6, 3], [4.4, -4.6, 2.8]], [1.15, 0.95, 0.82, 0.66]);
  finger([[-5, -0.8, -2.6], [-1, -2.4, -5], [3, -3.6, -5.6], [5.8, -4, -5.1]], [2, 1.55, 1.15, 0.85]);
  return d;
};

export function makeHands(light: boolean) {
  const g = new THREE.Group(), geo = sculpt(hand, [-33, -7, -8], [17, 6, 7], light ? 0.5 : 0.34);
  const VERT = 'varying vec3 vP, vN, vWn, vWp; void main(){ vP = position; vN = normal; vWn = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const grid = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT, fragmentShader: `varying vec3 vP, vN, vWn, vWp; uniform float uTime; ${NOISE} void main(){ vec3 q = vP / .92; vec3 a = abs(vN), w = fwidth(q); vec3 l = smoothstep(vec3(.055) + w * 1.1, vec3(.02), abs(fract(q) - .5)); float n = max(l.x * step(a.x, .92), max(l.y * step(.45, max(a.z, a.x)), l.z * step(.45, a.y)));
    float fr = pow(max(1. - abs(dot(normalize(cameraPosition - vWp), vWn)), 0.), 2.), run = pow(.5 + .5 * sin(vP.x * .35 - uTime * 2.), 8.), torn = smoothstep(-33., -26., vP.x + vnoise(vP.yz * 1.4) * 8.); if(torn < .5) discard; n *= .75 + .25 * step(.12, hash2(floor(q.xz) + floor(uTime * 6.)));
    gl_FragColor = vec4(vec3(.001,.006,.003) + vec3(.16,1.,.36) * (n * (.75 + run * 1.1) + fr * .10), 1.); }` }));
  const skin = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT, fragmentShader: `varying vec3 vP, vN, vWn, vWp; uniform float uTime; ${NOISE}${HAZE} void main(){ vec3 N = normalize(vWn), V = normalize(cameraPosition - vWp); float pores = vnoise(vP.xz * 5.) * .5 + vnoise(vP.xy * 9.) * .5, line = vnoise(vec2(vP.x * 5.5, vP.z * .8)); N = normalize(N + (vec3(pores, line, vnoise(vP.zy * 6.)) - .5) * .22);
    float key = dot(N, normalize(vec3(-.35,.75,.55))), k = smoothstep(-.35, 1., key), fr = pow(max(1. - max(dot(N, V), 0.), 0.), 3.), spec = pow(max(dot(reflect(-V, N), normalize(vec3(-.35,.75,.55))), 0.), 22.);
    vec3 c = mix(vec3(.030,.008,.006), vec3(.50,.25,.150), k * k) + vec3(.20,.035,.018) * smoothstep(.0,.45,k) * smoothstep(.9,.4,k) + spec * .10 + vec3(.10,.22,.30) * fr * .35; c *= .82 + .3 * vnoise(vP.xz * .9);
    float d = length(vP - vec3(15.2,-.4,-2.9)); c += (vec3(.10,.8,.3) + vec3(.6,.3,.3)) * exp(-d * .32) * .45; gl_FragColor = vec4(applyHaze(c, vWp * .35 + cameraPosition * .65), 1.); }` }));
  // They meet at the middle of the group
  const tip = new THREE.Vector3(15.6, -0.5, -2.9), place = (m: THREE.Object3D, e: THREE.Euler, gap: number) => { m.rotation.copy(e); m.position.copy(tip.clone().applyEuler(e).negate()).add(new THREE.Vector3(1, 0, 0).applyEuler(e).multiplyScalar(-gap)); };
  place(grid, new THREE.Euler(0.5, 0.1, -0.62), 0.5); const real = new THREE.Group(); real.add(skin); place(real, new THREE.Euler(-0.35, Math.PI - 0.2, -0.66), 0.7); g.add(grid, real);
  const cuff = (r: number, l: number, x: number, c: string, rough: number) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, l, 40, 1).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: rough, emissive: c, emissiveIntensity: 0.10 })); m.scale.y = 0.9; m.position.x = x; return m; };
  real.add(cuff(4.9, 4, -27, '#d9dde0', 0.8), cuff(5.8, 22, -39.5, '#23262b', 0.95));
  // The old machine it comes out of
  const shell = new THREE.MeshStandardMaterial({ color: '#8d8672', roughness: 0.7, emissive: '#8d8672', emissiveIntensity: 0.10 }), dark = new THREE.MeshStandardMaterial({ color: '#0a0c0b', roughness: 0.4 }), box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), pc = new THREE.Group();
  const vents = Array.from({ length: 12 }, (_, i) => box(12, 0.3, 0.5, -10, 11.7, -7 + i * 1.2));
  pc.add(new THREE.Mesh(mergeGeometries([box(18, 2, 29, -8, 10.5, 1), box(18, 2, 29, -8, -10.5, 1), box(18, 23, 2, -8, 0, -13), box(18, 23, 2, -8, 0, 15.5), box(2, 23, 29, -17, 0, 1), box(2, 19, 5.5, 0, 0, 11.6)]), shell), new THREE.Mesh(mergeGeometries([box(1, 19, 21, -5, 0, -2), box(0.4, 3, 2.4, 1.1, 6, 11.6), ...vents, new THREE.CylinderGeometry(0.9, 0.9, 0.8, 20).rotateZ(Math.PI / 2).translate(1.2, -2, 11.6), new THREE.CylinderGeometry(0.9, 0.9, 0.8, 20).rotateZ(Math.PI / 2).translate(1.2, -5, 11.6)].map((q) => q)), dark));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(21, 19).rotateY(Math.PI / 2).translate(-4.3, 0, -2), glow({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; uniform float uTime; void main(){ gl_FragColor = vec4(vec3(.03,.35,.12) * (.35 + .25 * step(.5, fract(vUv.y * 60.))) * (1. - length(vUv - .5)) * (.9 + .1 * sin(uTime * 40.)), 1.); }' })); pc.add(screen);
  const back = new THREE.Vector3(1, 0, 0).applyEuler(grid.rotation); pc.position.copy(grid.position).addScaledVector(back, -28); pc.quaternion.copy(grid.quaternion); g.add(pc);
  const spark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy; vec4 v = modelViewMatrix * vec4(0,0,0,1); v.xy += position.xy * 46.; v.z += 3.; gl_Position = projectionMatrix * v; }', fragmentShader: `varying vec2 vUv; uniform float uTime; float ray(vec2 p, float a, float l){ vec2 d = vec2(cos(a), sin(a)); float s = abs(dot(p, vec2(-d.y, d.x))), t = abs(dot(p, d)); return exp(-s * (190. + t * 60.)) * smoothstep(l, 0., t); }
    void main(){ float b = .8 + .2 * sin(uTime * 3.1) * sin(uTime * 7.7); vec3 c = vec3(1.,.16,.14) * (ray(vUv, 1.34, .95) + ray(vUv, -.26, .95)) + vec3(.20,.28,1.) * ray(vUv, .69, .85) * 1.4 + vec3(.14,.9,.35) * (ray(vUv, .32, .6) + ray(vUv, 1.90, .6)); gl_FragColor = vec4(c * 1.3 * b + vec3(1.) * exp(-length(vUv) * 46.) * 5. * b + vec3(.5,.3,.5) * exp(-length(vUv) * 9.) * .22, 1.); }` })); g.add(spark);
  g.scale.setScalar(HANDS.s); g.position.set(HANDS.x, HANDS.y, HANDS.z); g.rotation.y = HANDS.yaw;
  return { group: g, update(t: number, cam: THREE.Vector3) { g.visible = cam.distanceTo(g.position) < 620; g.position.y = HANDS.y + Math.sin(t * 0.4) * 1.5; } };
}
