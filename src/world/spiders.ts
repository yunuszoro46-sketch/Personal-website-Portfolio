import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { City } from '../core/city';
import { rng } from '../core/math';
import { MASK, WEB } from '../core/places';
import { HAZE, NOISE, glow, shared } from './atmosphere';
import { wing } from './moth';

/**
 * The thing Yunus is afraid of, given an address. One keeps a web across a street in the green district,
 * small ones walk the towers round it, and over another crossing a blue butterfly turns out to have one behind it.
 * Nothing here is solid and none of it is on the tour, so nobody has to meet them who doesn't want to.
 */

/** Body along z (head at +z), y up, legs about 3.5 long. Every vertex knows its hip so the shader can walk it. */
function spider(flat: number, hairs: number, fine = true): THREE.BufferGeometry {
  const r = rng(13), parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0), v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const tag = (g: THREE.BufferGeometry, hip: number[], leg: number, hair = 0) => { const b = g.index ? g.toNonIndexed() : g, n = b.attributes.position.count; b.deleteAttribute('uv'); b.setAttribute('aHip', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [hip[0], hip[1], leg]).flat(), 3)); b.setAttribute('aHair', new THREE.Float32BufferAttribute(new Float32Array(n).fill(hair), 1)); parts.push(b); };
  const hp: number[][] = []; // where a hair grows and which way: base, direction, length, hip, leg
  const blob = (x: number, y: number, z: number, a: number, b: number, c: number, fur: number, leg = -1) => { tag(new THREE.SphereGeometry(1, fine ? 28 : 10, fine ? 20 : 7).scale(a, b, c).translate(x, y, z), [0, 0], leg); for (let i = 0; i < fur * hairs; i++) { const t = r() * 6.28, u = r() * 2 - 1, k = Math.sqrt(1 - u * u), n = v((k * Math.cos(t)) / a, u / b, (k * Math.sin(t)) / c).normalize(); hp.push([x + k * Math.cos(t) * a, y + u * b, z + k * Math.sin(t) * c, n.x, n.y, n.z - .9, .10 + r() * .13, 0, 0, leg]); } };
  blob(0, .20, -1.12, .74, .66, .98, 900); blob(0, .06, .22, .50, .34, .60, 420); blob(0, .10, .66, .30, .25, .22, 90); blob(-.12, -.14, .84, .12, .22, .12, 30); blob(.12, -.14, .84, .12, .22, .12, 30); blob(0, .12, -2.08, .10, .09, .14, 10);
  const limb = (pts: THREE.Vector3[], rad: number[], leg: number, fur: number) => {
    const hip = [pts[0].x, pts[0].z];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), c = new THREE.CylinderGeometry(rad[i + 1], rad[i], l, fine ? 9 : 4, fine ? 5 : 2); const p = c.attributes.position; for (let k = 0; k < p.count; k++) { const s = 1 + .28 * Math.sin((p.getY(k) / l + .5) * Math.PI); p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s); } tag(c.applyQuaternion(q).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), hip, leg); if (fine) tag(new THREE.SphereGeometry(rad[i + 1] * 1.12, 9, 7).translate(b.x, b.y, b.z), hip, leg);
      for (let k = 0; k < fur * l * hairs; k++) { const t = r(), an = r() * 6.28, R = rad[i] + (rad[i + 1] - rad[i]) * t, n = v(Math.cos(an), .25, Math.sin(an)).applyQuaternion(q), o = a.clone().lerp(b, t).addScaledVector(n, R); hp.push([o.x, o.y, o.z, n.x, n.y, n.z, R * (.9 + r() * 1.3) + .03, hip[0], hip[1], leg]); } }
  };
  const legs: [number, number][] = [[.62, 1.28], [1.18, 1.12], [1.86, .80], [2.56, 1.20]];
  for (const s of [-1, 1]) { legs.forEach(([a, k], i) => { const p = (R: number, y: number, bend: number) => v(s * Math.sin(a + bend) * R, y * flat, Math.cos(a + bend) * R + .15), b = i < 2 ? -.10 : .10; limb([p(.34, 0, 0), p(.34 + .95 * k, .92 * k, b * .3), p(.34 + 1.35 * k, .86 * k, b * .6), p(.34 + 2.25 * k, .0, b * 1.6), p(.34 + 2.85 * k, -.62 * k, b * 2.6)], [.10, .135, .115, .075, .028], (s > 0 ? 0 : 4) + i, 95); }); limb([v(s * .22, -.02, .74), v(s * .44, .12, 1.10), v(s * .34, -.16, 1.42), v(s * .20, -.34, 1.56)], [.06, .075, .07, .05], 8, 80); }
  const pos: number[] = [], nor: number[] = [], hip: number[] = [], hair: number[] = [];
  for (const h of hp) { const n = v(h[3], h[4], h[5]).normalize(), side = v(r() - .5, r() - .5, r() - .5).cross(n).normalize().multiplyScalar(.010), tip = v(h[0], h[1], h[2]).addScaledVector(n, h[6]); pos.push(h[0] - side.x, h[1] - side.y, h[2] - side.z, h[0] + side.x, h[1] + side.y, h[2] + side.z, tip.x, tip.y, tip.z); for (let i = 0; i < 3; i++) { nor.push(n.x, n.y, n.z); hip.push(h[7], h[8], h[9]); hair.push(i === 2 ? 1 : .35); } }
  if (!hp.length) return mergeGeometries(parts);
  const fur = new THREE.BufferGeometry(); fur.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fur.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); fur.setAttribute('aHip', new THREE.Float32BufferAttribute(hip, 3)); fur.setAttribute('aHair', new THREE.Float32BufferAttribute(hair, 1)); parts.push(fur);
  return mergeGeometries(parts);
}

const VERT = /* glsl */ `attribute vec3 aHip; attribute float aHair; attribute vec2 aWalk; varying vec3 vWp, vN, vP; varying float vHair;
  void main(){
    vec3 p = position; vHair = aHair; vP = position;
    if(aHip.z > -.5){ float ph = aWalk.x + (aHip.z < 7.5 ? mod(aHip.z, 4.) * 1.7 + step(3.5, aHip.z) * 3.14 : 0.), a = sin(ph) * .17 * aWalk.y, c = cos(a), s = sin(a); vec2 q = p.xz - aHip.xy; float reach = length(q); p.xz = aHip.xy + mat2(c, s, -s, c) * q; p.y += max(cos(ph), 0.) * .16 * reach * aWalk.y; }
    else p *= 1. + .012 * sin(aWalk.x * .7);
    vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vWp = w.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Dark fur whose edges glow like a heat camera saw it. */
const skin = (heat: { value: number }, air: boolean) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, uHeat: heat }, vertexShader: VERT, fragmentShader: /* glsl */ `uniform float uTime, uHeat; varying vec3 vWp, vN, vP; varying float vHair; ${NOISE}${HAZE}
  void main(){
    vec3 V = normalize(cameraPosition - vWp), n = normalize(vN); float f = 1. - abs(dot(n, V)), grain = vnoise(vP.xz * 34. + vP.y * 21.), spot = fbm(vP.xz * 3.1 + vP.y);
    float lit = pow(f, 2.1) * .95 + smoothstep(.52, .9, grain) * .20 * (.4 + spot) + .05; lit = mix(lit, .30 + .70 * spot, step(.01, vHair) * (.35 + .4 * vHair));
    lit *= .75 + .55 * smoothstep(-.4, 1.4, vP.z) + .10 * sin(uTime * 1.3 + vP.z);
    vec3 c = mix(vec3(.030,.001,.004), vec3(.82,.018,.030), smoothstep(.02, .55, lit)); c = mix(c, vec3(1.25,.36,.055), smoothstep(.50, .92, lit)); c = mix(c, vec3(1.5,1.0,.34), smoothstep(.95, 1.35, lit));
    // Eight small eyes
    vec2 e = vec2(abs(vP.x), vP.y); float eye = 0.; if(vP.z > .70){ eye = smoothstep(.045, .034, length(e - vec2(.055, .20))) + smoothstep(.032, .024, length(e - vec2(.15, .22))) + smoothstep(.030, .022, length(e - vec2(.075, .29))) + smoothstep(.026, .018, length(e - vec2(.19, .15))); }
    c = mix(c, vec3(1.7,1.1,.42) * (.5 + uHeat), min(eye, 1.)); c *= .62 + uHeat * .75;
    ${air ? 'float L = distance(cameraPosition, vWp); c *= exp(-L * .0022); gl_FragColor = vec4(mix(applyHaze(c, vWp), c, .55), 1.);' : 'gl_FragColor = vec4(c, 1.);'} }` });

interface Herd { mesh: THREE.InstancedMesh; walk: THREE.InstancedBufferAttribute }
function herd(geo: THREE.BufferGeometry, mat: THREE.Material, n: number): Herd { const g = geo.clone(), walk = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aWalk', walk); const mesh = new THREE.InstancedMesh(g, mat, n); mesh.frustumCulled = false; return { mesh, walk }; }

/** Threads as thin ribbons that never get thinner than a pixel. */
function silk(lines: number[][], heat: { value: number }): THREE.Mesh {
  const a: number[] = [], b: number[] = [], k: number[] = [], ix: number[] = []; lines.forEach((l, i) => { for (let q = 0; q < 4; q++) { a.push(l[0], l[1], l[2]); b.push(l[3], l[4], l[5]); k.push(q >> 1, (q & 1) * 2 - 1, l[6] ?? .05); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, glow({ side: THREE.DoubleSide, uniforms: { uHeat: heat }, vertexShader: `attribute vec3 aB, aK; uniform float uTime, uHeat; varying float vD, vK, vS; void main(){ vec3 A = position, B = aB; float t = uTime * 1.4; A.z += sin(t + A.x * .12 + A.y * .07) * .28; B.z += sin(t + B.x * .12 + B.y * .07) * .28; vec4 a = modelViewMatrix * vec4(A, 1.), b = modelViewMatrix * vec4(B, 1.), p = mix(a, b, aK.x); vec2 d = normalize(b.xy - a.xy + 1e-4); float w = max(aK.z, -p.z * .0011); vS = aK.y; vK = aK.z / w * exp(p.z * .0028); p.xy += vec2(-d.y, d.x) * aK.y * w; vD = distance(position, mix(A, B, aK.x)); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float uTime, uHeat; varying float vD, vK, vS; ${NOISE} void main(){ float bead = .45 + .55 * vnoise(vec2(vD * 3.2, 4.)), run = smoothstep(.93, 1., sin(vD * .22 - uTime * 2.6)) ; gl_FragColor = vec4((vec3(.95,.035,.045) * bead + vec3(1.2,.40,.10) * run * (.4 + uHeat)) * (1. - vS * vS * .6) * min(vK * 1.5 + .12, 1.) * (.7 + uHeat * .6), 1.); }` })); m.frustumCulled = false; return m;
}

function lair(city: City, body: THREE.BufferGeometry, flatBody: THREE.BufferGeometry, light: boolean) {
  const g = new THREE.Group(), r = rng(66), heat = { value: 0 }, small = { value: .15 };
  const web = new THREE.Group(); web.position.set(WEB.x, WEB.y, WEB.z); g.add(web);
  // An orb web: spokes run out to the walls, the spiral sags between them and has holes in it
  const N = 21, lines: number[][] = [], ends = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.2832 + (r() - .5) * .16, c = Math.cos(a), s = Math.sin(a), R = Math.min(27 / Math.max(Math.abs(c), .01), 38 / Math.max(Math.abs(s), .01)) * (.9 + r() * .2); return [c, s, R]; });
  for (const [c, s, R] of ends) { let px = 0, py = 0; for (let k = 1; k <= 8; k++) { const t = k / 8, x = c * R * t + Math.sin(k * 2.3 + c * 9) * .22, y = s * R * t - Math.sin(t * 3.14) * 1.1 * Math.abs(c); lines.push([px, py, 0, x, y, 0, .055]); px = x; py = y; } }
  for (let ring = 0; ring < 25; ring++) for (let i = 0; i < N; i++) { if (r() < .05 + ring * .008) continue; const a = ends[i], b = ends[(i + 1) % N], R = 2.4 + (ring + i / N) * .82, e = 2.4 + (ring + (i + 1) / N) * .82; if (R > a[2] || e > b[2]) continue; const ax = a[0] * R, ay = a[1] * R, bx = b[0] * e, by = b[1] * e, mx = (ax + bx) / 2 * .95, my = (ay + by) / 2 * .95 - .12; lines.push([ax, ay, 0, mx, my, 0, .028], [mx, my, 0, bx, by, 0, .028]); }
  for (let i = 0; i < 16; i++) { const [c, s, R] = ends[Math.floor(r() * N)], t = .6 + r() * .4, z = (r() < .5 ? -1 : 1) * (8 + r() * 22); lines.push([c * R * t, s * R * t, 0, c * 27, s * R * t + (r() - .3) * 16, z, .045]); }
  // Three hang from it on their own lines
  const drops = [[-9, 22, 6], [7, 26, 13], [13, 18, -9]]; for (const [x, d, z] of drops) lines.push([x, 10, z * .2, x, 10 - d - 12, z, .03]);
  web.add(silk(lines, heat));
  const queen = herd(flatBody, skin(heat, true), 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3(); g.add(queen.mesh);
  // Small ones: each has a wall, a height to walk between, and its own patience
  const walls: { x: number; z: number; nx: number; nz: number; lo: number; hi: number }[] = [];
  for (const b of city.boxes) { if (!b.solid || b.round || b.y0 > 1 || b.y1 < 36 || Math.hypot(b.x - WEB.x, b.z - WEB.z) > 135) continue; for (const [nx, nz, at] of [[1, 0, b.w / 2], [-1, 0, b.w / 2], [0, 1, b.d / 2], [0, -1, b.d / 2]]) { const x = b.x + nx * at, z = b.z + nz * at, cx = Math.abs(Math.abs(x % 96) - 48), cz = Math.abs(Math.abs(z % 96) - 48); if ((nx && cx < 24) || (nz && cz < 24)) walls.push({ x: x + (nz ? (r() - .5) * b.w * .6 : 0), z: z + (nx ? (r() - .5) * b.d * .6 : 0), nx, nz, lo: 8, hi: Math.min(b.y1 - 6, 90) }); } }
  walls.sort((a, b) => Math.hypot(a.x - WEB.x, a.z - WEB.z) - Math.hypot(b.x - WEB.x, b.z - WEB.z));
  const n = Math.min(walls.length, light ? 8 : 20), few = herd(body, skin(small, true), n + drops.length); g.add(few.mesh); const close = few.mesh.geometry, distant = spider(1, 0, false); distant.setAttribute('aWalk', few.walk); const seeds = Array.from({ length: n }, () => [r(), r(), r()]);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(); let near = 0, step = 0;
  return { group: g, update(at: THREE.Vector3, dt: number) {
    const t = shared.uTime.value, d = Math.hypot(at.x - WEB.x, at.y - WEB.y, at.z - WEB.z), want = Math.min(1, Math.max(0, (95 - d) / 60)); g.visible = d < 520; if (!g.visible) return; few.mesh.geometry = d > 270 ? distant : close; /* they live within 135 m of the web, so by then a leg is thinner than a pixel */ near += (want - near) * (1 - Math.exp(-dt * 2)); heat.value = near; small.value = .15 + near * .35;
    // It feels you in the threads: it leans, lifts its front legs and turns to face you
    step += dt * (.5 + near * 5 * (.5 + .5 * Math.sin(t * .9))); queen.walk.setXY(0, step, .22 + near * .55); queen.walk.needsUpdate = true;
    const side = Math.sign(at.z - WEB.z) || 1, turn = Math.atan2(at.x - WEB.x, -(at.y - WEB.y) + 14) * near * .55; Y.set(0, 0, side); Z.set(Math.sin(turn), -Math.cos(turn), .0).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z).scale(K.setScalar(4.4)).setPosition(WEB.x + Math.sin(t * .4) * .5, WEB.y + Math.sin(t * .31) * .4, WEB.z + side * 1.5); queen.mesh.setMatrixAt(0, M); queen.mesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < n; i++) { const w = walls[i], [a, b, c] = seeds[i], span = w.hi - w.lo, sp = .012 + a * .02, u = t * sp + b * 2, wait = u + Math.sin(u * 40) * .024, f = wait % 2, down = f > 1, y = w.lo + span * (down ? 2 - f : f), go = Math.abs(1 + Math.cos(u * 40) * .96);
      Y.set(w.nx, 0, w.nz); Z.set(-w.nz * Math.sin(u * 9) * .35, down ? -1 : 1, w.nx * Math.sin(u * 9) * .35).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z).scale(K.setScalar(.85 + c * 1.1)).setPosition(w.x + w.nx * .75, y, w.z + w.nz * .75); few.mesh.setMatrixAt(i, M); few.walk.setXY(i, y * 2.4, Math.min(1, go)); }
    drops.forEach(([x, dd, z], i) => { const y = WEB.y + 10 - dd * (.62 + .38 * Math.sin(t * .13 + i * 2)) - near * 6; E.set(Math.PI / 2, t * .2 + i * 2, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(WEB.x + x, y, WEB.z + z), Q, K.setScalar(.9 + i * .2)); few.mesh.setMatrixAt(n + i, M); few.walk.setXY(n + i, t * 3 + i, .5); }); few.mesh.instanceMatrix.needsUpdate = true; few.walk.needsUpdate = true;
  } };
}

/** From far away it is a butterfly. Come close and look at what is holding the wings. */
function mask(flatBody: THREE.BufferGeometry) {
  const g = new THREE.Group(); g.position.set(MASK.x, MASK.y, MASK.z); const near = { value: 0 }, fold = { value: 0 }, turn = new THREE.Group(); g.add(turn);
  const one = herd(flatBody, new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { ...shared, uNear: near }, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `uniform float uTime, uNear; varying vec3 vWp, vN, vP; varying float vHair; ${NOISE} void main(){ float f = 1. - abs(dot(normalize(vN), normalize(cameraPosition - vWp))), n = vnoise(vP.xz * 26. + vP.y * 9.); vec3 c = vec3(1.,.030,.028) * (.16 + .75 * pow(f, 1.5) + .35 * n * n) + vec3(1.,.30,.16) * pow(f, 5.) * .5; float row = .82 + .18 * sin(vWp.y * 9. + uTime * 3.); gl_FragColor = vec4(c * uNear * row, uNear); }` }), 1);
  one.mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).scale(new THREE.Vector3(6.6, 6.6, 6.6))); one.mesh.position.set(0, -2, -3); turn.add(one.mesh);
  const map = { value: wing('blue') }, geo = new THREE.PlaneGeometry(1, 1, 16, 8).translate(.5, 0, 0);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(geo, glow({ side: THREE.DoubleSide, depthTest: true, uniforms: { tMap: map, uFold: fold, uNear: near }, vertexShader: `uniform float uFold; varying vec2 vUv; varying float vL; void main(){ vUv = uv; float a = uFold * (.6 + .4 * position.x); vec3 p = vec3(cos(a) * position.x * ${s}. * 27., position.y * 32. - 2., 1. + sin(a) * position.x * 27.); vec4 m = modelViewMatrix * vec4(p, 1.); vL = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uTime, uNear; varying vec2 vUv; varying float vL; void main(){ vec3 c = texture2D(tMap, vUv).rgb; gl_FragColor = vec4(c * mix(1.0, .58, uNear) * (.86 + .14 * sin(vUv.y * 420. - uTime * 4.)) * exp(-vL * .0014), 1.); }` })); m.frustumCulled = false; turn.add(m); }
  return { group: g, update(at: THREE.Vector3, dt: number) { const t = shared.uTime.value, d = Math.hypot(at.x - MASK.x, at.y - MASK.y, at.z - MASK.z), want = Math.min(1, Math.max(0, (190 - d) / 110)); g.visible = d < 620; near.value += (want - near.value) * (1 - Math.exp(-dt * 1.2)); one.mesh.visible = near.value > .02; fold.value = (.18 + .30 * (.5 + .5 * Math.sin(t * .8))) * (1 - near.value * .55); one.walk.setXY(0, t * .9, .35); one.walk.needsUpdate = true; const want2 = Math.atan2(at.x - MASK.x, at.z - MASK.z), diff = Math.atan2(Math.sin(want2 - turn.rotation.y), Math.cos(want2 - turn.rotation.y)); turn.rotation.y += diff * (1 - Math.exp(-dt * .8)); g.position.y = MASK.y + Math.sin(t * .5) * 1.6; } };
}

export function makeSpiders(city: City, light: boolean) {
  const flat = spider(.42, light ? .4 : 1.6), web = lair(city, spider(1, light ? .15 : .35), flat, light), wings = mask(flat), group = new THREE.Group(); group.add(web.group, wings.group);
  return { group, update(at: THREE.Vector3, dt: number) { web.update(at, dt); wings.update(at, dt); } };
}
