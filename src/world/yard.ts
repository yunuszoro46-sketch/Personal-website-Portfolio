import * as THREE from 'three';
import { rng } from '../core/math';
import { YARD } from '../core/places';
import { HAZE, NOISE, glow, shared } from './atmosphere';

/** Little machines that plan, build, test and fix a tower, over and over, while a terminal shows the work. This city was made that way. */
const LOOP = 54, PLAN = 8, BUILD = 30, TEST = 37, FIX = 46, SHIP = 51;
const SCRIPT: [at: number, line: string, tone: string][] = [
  [0, '$ claude', '#f3e9da'], [1, '> Build a city that remembers.', '#ffb36b'], [3, '● Plan   192 blocks, 12 floors', '#8fd9e6'], [5.5, '● Read   core/city.ts', '#8fd9e6'], [PLAN, '● Edit   world/yard.ts', '#8fd9e6'], [15, '  floors 1 to 4 done', '#9a948b'], [22, '  floors 5 to 9 done', '#9a948b'],
  [BUILD, '● Test   npm test', '#8fd9e6'], [33, '  ✗ 17 blocks failed', '#ff7a66'], [TEST, '● Fix    one by one', '#8fd9e6'], [FIX - 1.5, '  ✓ all blocks passed', '#74d98a'], [SHIP - 3, '● Done. Again, higher this time.', '#ffb36b'],
];

export function makeYard() {
  const group = new THREE.Group(), T = { value: 0 }, n = 4, floors = 12, s = YARD.w / n, fh = YARD.h / floors, r = rng(77); group.position.set(YARD.x, 0, YARD.z);
  const box = new THREE.BoxGeometry(s * .94, fh * .94, s * .94), g = new THREE.InstancedBufferGeometry(); g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal); g.setAttribute('uv', box.attributes.uv);
  const at: number[] = [], id: number[] = [], order = Array.from({ length: n * n * floors }, (_, i) => i); let bad = 0;
  for (const i of order) { const f = Math.floor(i / 16), k = i % 16, fail = r() < .09 && bad < 17 ? 1 : 0; bad += fail; at.push((k % n - 1.5) * s, (f + .5) * fh, (Math.floor(k / n) - 1.5) * s); id.push((f * 16 + (k * 7 + f * 3) % 16) / order.length, r(), fail); }
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('iId', new THREE.InstancedBufferAttribute(new Float32Array(id), 3)); g.instanceCount = order.length;
  const blocks = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...shared, uT: T },
    vertexShader: `attribute vec3 iPos, iId; uniform float uT; varying vec3 vWp, vN, vI; varying vec2 vUv; varying float vIn; void main(){ float t0 = ${PLAN.toFixed(1)} + iId.x * ${(BUILD - PLAN - 1.5).toFixed(1)}; vIn = clamp((uT - t0) / 1.4, 0., 1.); float e = 1. - pow(max(1. - vIn, 0.), 3.); vec3 p = position + iPos + (vIn > 0. ? vec3((iId.y - .5) * 30., 14., (fract(iId.y * 9.) - .5) * 30.) * (1. - e) : vec3(0.));
      float gone = smoothstep(${SHIP.toFixed(1)}, ${LOOP.toFixed(1)}, uT); p.y += gone * gone * 60. * (.4 + iId.y); vec4 w = modelMatrix * vec4(p, 1.); vWp = w.xyz; vN = normal; vI = iId; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT; varying vec3 vWp, vN, vI; varying vec2 vUv; varying float vIn; ${NOISE}${HAZE} void main(){ vec2 e = min(vUv, 1. - vUv) * vec2(${s.toFixed(1)}, ${fh.toFixed(1)}); float d = min(e.x, e.y), fw = fwidth(d), line = smoothstep(.07 + fw, .05, d), y = vWp.y / ${YARD.h.toFixed(1)};
      float plan = smoothstep(0., .02, uT / ${PLAN.toFixed(1)} - y); if(vIn <= 0.){ if(line * plan < .3) discard; gl_FragColor = vec4(CYAN * .55, .8); return; }
      float up = abs(vN.y), scan = (uT - ${BUILD.toFixed(1)}) / ${(TEST - BUILD - 1).toFixed(1)}, seen = step(y, scan), healed = step(${TEST.toFixed(1)} + vI.y * ${(FIX - TEST - 2).toFixed(1)}, uT);
      vec3 c = vec3(.012,.014,.017) * (1. + up * 2.) * (.7 + .6 * vI.y); vec2 q = fract(vUv * vec2(3., 4.)); float win = step(.25, q.x) * step(q.x, .75) * step(.3, q.y) * step(q.y, .7) * (1. - up); c += win * AMBER * .30 * step(.7, hash2(floor(vUv * vec2(3.,4.)) + vI.y * 90.)) * smoothstep(.5, 1., vIn);
      c += line * mix(AMBER, vec3(1.,.8,.55), 1. - vIn) * mix(.9, .10, vIn); float red = vI.z * seen * (1. - healed); c += CRIMSON * red * (.5 + line * 1.5) * (.7 + .3 * sin(uT * 9.));
      c += GREEN * vI.z * healed * exp(-max(uT - ${TEST.toFixed(1)} - vI.y * ${(FIX - TEST - 2).toFixed(1)}, 0.) * .5) * (.3 + line); c += vec3(.4,.9,1.) * exp(-abs(y - scan) * 90.) * step(scan, 1.1) * step(0., scan) * 1.4;
      c += AMBER * line * exp(-abs(uT - ${(FIX + 1).toFixed(1)} - y * 2.) * 2.5) * 2.4; float gone = smoothstep(${SHIP.toFixed(1)}, ${LOOP.toFixed(1)}, uT); gl_FragColor = vec4(applyHaze(c, vWp) + line * AMBER * gone, 1. - gone * gone); }` })); blocks.frustumCulled = false; group.add(blocks);

  // The machines: each carries a small lamp
  const N = 26, dp = new Float32Array(N * 3), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const seed = Array.from({ length: N }, () => [r(), r(), r()]);
  const lamps = new THREE.Points(dg, glow({ uniforms: { uPx: { value: 700 } }, vertexShader: 'uniform float uPx; varying float vA; void main(){ vec4 v = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 2.6 / -v.z, 2., 90.); vA = exp(v.z * .002); }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4((vec3(1.,.62,.28) * exp(-d * 6.) + vec3(1.4,1.2,1.) * smoothstep(.16,.06,d)) * smoothstep(1.,.7,d) * vA, 1.); }' })); lamps.frustumCulled = false; group.add(lamps);
  const hull = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.62).scale(1, .45, 1), new THREE.MeshStandardMaterial({ color: '#17191c', metalness: .8, roughness: .35 }), N); hull.frustumCulled = false; group.add(hull);

  const c = document.createElement('canvas'); c.width = 1024; c.height = 720; const x = c.getContext('2d')!, map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; let shown = -1;
  const type = (t: number) => {
    const k = Math.floor(t * 6); if (k === shown) return; shown = k; x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, 1024, 720); x.fillStyle = '#1d1b1a'; x.fillRect(0, 0, 1024, 58); x.textBaseline = 'alphabetic'; x.font = '26px "B612 Mono", monospace'; x.fillStyle = '#c9bda9'; x.fillText('Claude Code', 28, 39);
    x.font = '31px "B612 Mono", monospace'; SCRIPT.forEach(([at0, line, tone], i) => { if (t < at0) return; const cut = Math.floor((t - at0) * 34), y = 112 + i * 49; x.fillStyle = tone; x.fillText(line.slice(0, cut), 30, y); const last = !SCRIPT[i + 1] || t < SCRIPT[i + 1][0]; if (last && k % 6 < 4) x.fillRect(34 + x.measureText(line.slice(0, cut)).width, y - 25, 16, 31); }); map.needsUpdate = true;
  };
  const term = new THREE.Mesh(new THREE.PlaneGeometry(25, 17.6), new THREE.ShaderMaterial({ uniforms: { ...shared, map: { value: map } }, vertexShader: 'varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vWp; ${NOISE}${HAZE} void main(){ vec3 t = texture2D(map, vUv).rgb; float s = .86 + .14 * step(.5, fract(vUv.y * 180.)); gl_FragColor = vec4(applyHaze(t * s * 1.15 + vec3(.004,.005,.006), vWp), 1.); }` }));
  term.position.set(17, 22, 17); term.rotation.y = Math.PI / 2; group.add(term);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1, 19, 26.4).translate(16.3, 22, 17), new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: .6, metalness: .6 })), legs = new THREE.Mesh(new THREE.BoxGeometry(1, 13, 1.4).translate(16.3, 6.5, 17), back.material); group.add(back, legs); type(LOOP);
  return { group, update(time: number, near: boolean) {
    const t = T.value = time % LOOP; const phase = t < PLAN ? t / PLAN : t < BUILD ? (t - PLAN) / (BUILD - PLAN) : t < TEST ? (t - BUILD) / (TEST - BUILD) : t < FIX ? .15 + .7 * (t - TEST) / (FIX - TEST) : 1, m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { const [a, b, h] = seed[i], w = time * (.35 + a * .5) * (i % 2 ? 1 : -1) + a * 40, dip = Math.sin(time * (.8 + b) + b * 20), R = 15 + 3.5 * dip + h * 4, y = Math.max(3, phase * YARD.h + (h - .5) * 14 + dip * 2); dp.set([Math.cos(w) * R, y, Math.sin(w) * R], i * 3); m.makeRotationY(-w).setPosition(dp[i * 3], dp[i * 3 + 1] + .5, dp[i * 3 + 2]); hull.setMatrixAt(i, m); }
    dg.attributes.position.needsUpdate = true; hull.instanceMatrix.needsUpdate = true; if (near) type(t);
  } };
}
