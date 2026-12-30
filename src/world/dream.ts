import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { HAZE, NOISE, glow, hazy, shared } from './atmosphere';
import { rock } from './monuments';

/** Where the city stops behaving: streets that fold up into the sky, stairs to nowhere, houses adrift. */

/** Two parts of the horizon rise and curl over like a wave. `BEND` maps flat ground at distance `s` past the edge onto the curl. */
const BEND = `const float RHO = 430.; vec3 bend(vec2 dir, float s, float side, float h){ float t = s / RHO; vec2 out_ = dir * (790. + RHO * sin(t) - h * sin(t)) + vec2(-dir.y, dir.x) * side; return vec3(out_.x, RHO * (1. - cos(t)) + h * cos(t), out_.y); }`;
function fold(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(4242), pos: number[] = [], size: number[] = [], dir: number[] = [], n = light ? 260 : 620;
  for (const a of [-.74, 2.42]) for (let i = 0; i < n; i++) { const s = 30 + r() * 980, side = (r() - .5) * 760, w = 18 + r() * 34; pos.push(Math.round(s / 62) * 62, Math.round(side / 62) * 62 + (r() - .5) * 14, r()); size.push(w, (24 + r() * r() * r() * 190), 18 + r() * 30); dir.push(Math.cos(a), Math.sin(a)); }
  const b = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), q = new THREE.InstancedBufferGeometry(); q.index = b.index; for (const k of ['position', 'normal']) q.setAttribute(k, b.attributes[k]);
  q.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3)); q.setAttribute('iSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 3)); q.setAttribute('iDir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 2)); q.instanceCount = n * 2;
  const towers = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: `attribute vec3 iPos, iSize; attribute vec2 iDir; varying vec3 vWp, vL, vN; varying float vSeed; ${BEND} void main(){ vL = position * iSize; vN = normal; vSeed = iPos.z; vWp = bend(iDir, iPos.x + vL.x, iPos.y + vL.z, vL.y); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    fragmentShader: `varying vec3 vWp, vL, vN; varying float vSeed; uniform float uTime; ${NOISE}${HAZE} void main(){ vec2 p = vec2(abs(vN.x) > .5 ? vL.z : vL.x, vL.y) / vec2(3.4, 4.2), id = floor(p), f = fract(p); vec2 fw = fwidth(p); float lod = smoothstep(.35, 1.1, max(fw.x, fw.y)), busy = .10 * vSeed + .02, w = step(.3, f.x) * step(f.x, .7) * step(.32, f.y) * step(f.y, .66) * step(hash2(id + vSeed * 700.), busy);
      vec3 c = vec3(.006,.008,.011) + mix(vec3(1.,.52,.2), vec3(.5,.8,1.), step(.8, vSeed)) * mix(w * .9, busy * .20, lod) * (1. - step(.5, abs(vN.y))); vec3 d = vWp - cameraPosition; float L = length(d); c = mix(c, hazeColor(d / L), .30 + .42 * smoothstep(500., 2000., L)); gl_FragColor = vec4(c, 1.); }` })); towers.frustumCulled = false; g.add(towers);
  // The ground they stand on, with its streets still lit
  for (const a of [-.74, 2.42]) { const s = new THREE.PlaneGeometry(1, 1, 1, 48), m = new THREE.Mesh(s, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, uDir: { value: new THREE.Vector2(Math.cos(a), Math.sin(a)) } }, vertexShader: `uniform vec2 uDir; varying vec3 vWp; varying vec2 vG; ${BEND} void main(){ vG = vec2((.5 - uv.y + .5) * 1060. - 10., (uv.x - .5) * 860.); vWp = bend(uDir, vG.x, vG.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    fragmentShader: `varying vec3 vWp; varying vec2 vG; uniform float uTime; ${NOISE}${HAZE} void main(){ vec2 q = abs(fract(vG / 62. + .5) - .5) * 62.; float st = max(exp(-abs(q.x - 31.) * .35), exp(-abs(q.y - 31.) * .35)), run = step(.86, vnoise(vec2((q.x > q.y ? vG.y : vG.x) * .16 - uTime * .9, floor((q.x > q.y ? vG.x : vG.y) / 62. + .5) * 9.)));
      vec3 c = vec3(.004,.005,.007) + mix(vec3(1.,.42,.12), vec3(.1,.5,.7), vnoise(vG * .006)) * st * (.12 + run * .8); vec3 d = vWp - cameraPosition; float L = length(d); c = mix(c, hazeColor(d / L), .28 + .42 * smoothstep(500., 2000., L)); gl_FragColor = vec4(c, smoothstep(430., 300., abs(vG.y))); if(gl_FragColor.a < hash2(gl_FragCoord.xy)) discard; }` })); m.frustumCulled = false; g.add(m); }
  return g;
}

/** Two hanging bundles of gold thread with a small white ship at rest between them. */
export function threadShip(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(616), p: number[] = [], s: number[] = [], n = light ? 2600 : 7000;
  for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, a = r() * 6.28, arm = Math.floor(r() * 5), k = Math.pow(r(), .7), y = (r() - .5) * 300, l = 6 + r() * r() * 70, taper = Math.pow(Math.max(0, 1 - Math.abs(y) / 165), .45), x = side * 34 + Math.cos(a) * k * (5 + arm * 2.4) * taper, z = Math.sin(a) * k * (7 + arm * 3) * taper; for (const e of [-.5, .5]) { p.push(x, y + l * e, z); s.push(r()); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lg.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const lines = new THREE.LineSegments(lg, glow({ blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute float aS; uniform float uTime; varying float vA; void main(){ vA = .25 + aS * .75; vA *= .5 + .9 * pow(.5 + .5 * sin(position.y * .05 - uTime * .7 + aS * 5.), 6.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(1.,.58,.20) * vA * .20, 1.); }' })); lines.frustumCulled = false; g.add(lines);
  const hull = mergeGeometries([new THREE.CylinderGeometry(3.2, 3.2, 26, 24), new THREE.ConeGeometry(3.2, 7, 24).translate(0, 16.5, 0), new THREE.CylinderGeometry(4.6, 4.6, 3, 24).translate(0, -4, 0), new THREE.CylinderGeometry(2, 3.8, 4, 24).translate(0, -15, 0), new THREE.BoxGeometry(22, 1, .5).translate(0, 6, 0), new THREE.BoxGeometry(22, 1, .5).translate(0, -9, 0)]);
  g.add(new THREE.Mesh(hull, new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: .5, emissive: '#3a2a18', emissiveIntensity: .9 }))); return g;
}

function adrift(): THREE.Group {
  const g = new THREE.Group(), stone = hazy(new THREE.MeshStandardMaterial({ color: '#4a4642', roughness: .95 })), wood = hazy(new THREE.MeshStandardMaterial({ color: '#15110e', roughness: .9 })), pane = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.15, .42) }), leaf = hazy(new THREE.MeshStandardMaterial({ color: '#3b2418', roughness: 1 }));
  const spots: [number, number, number, number, boolean][] = [[-250, 205, 330, 11, false], [300, 232, 420, 8, true], [560, 190, -40, 10, false], [-560, 215, -250, 9, true], [120, 252, 560, 7, false]];
  spots.forEach(([x, y, z, r, over], i) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(over ? Math.PI - .2 : .05, i * 1.7, over ? .12 : -.05); o.add(new THREE.Mesh(rock(r, r * 1.9, 20 + i), stone));
    const house = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(4.6, 3, 3.6).translate(0, 1.5, 0), new THREE.CylinderGeometry(0, 3.7, 2.2, 4).rotateY(Math.PI / 4).translate(0, 4.1, 0)]), wood), w = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.1), pane); house.position.set(-r * .25, 0, 0); w.position.set(-r * .25 + .8, 1.6, 1.82); o.add(house, w);
    const tree = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(.12, .24, 4, 7).translate(0, 2, 0), ...[0, 1, 2, 3, 4].map((k) => new THREE.IcosahedronGeometry(1.1 - k * .08, 1).translate(Math.sin(k * 2.4) * 1.1, 4.2 + k * .42, Math.cos(k * 2.4) * 1.1))].map((q) => q.index ? q.toNonIndexed() : q)), leaf); tree.position.set(r * .45, 0, r * .2); o.add(tree); o.userData.y = y; g.add(o); });
  // Stairs that wind up to an open sky
  const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(6.4, .35, 1.7), hazy(new THREE.MeshStandardMaterial({ color: '#7d7468', roughness: .8 })), 380), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let k = 0;
  for (const [x, z, y, turn] of [[-96, 672, 6, 1], [560, 330, 20, -1]] as const) for (let i = 0; i < 190; i++, k++) { const a = i * .145 * turn; q.setFromAxisAngle(up, -a); steps.setMatrixAt(k, m.compose(new THREE.Vector3(x + Math.cos(a) * 9, y + i * .92, z + Math.sin(a) * 9), q, one)); }
  steps.frustumCulled = false; g.add(steps); return g;
}

export function makeDream(light: boolean) {
  const group = new THREE.Group(), ship = threadShip(light), a = adrift(); ship.position.set(-430, 470, 700); ship.rotation.z = .1; group.add(fold(light), ship, a);
  return { group, update(t: number) { ship.rotation.y = t * .02; for (const o of a.children) if (o.userData.y) o.position.y = o.userData.y + Math.sin(t * .3 + o.position.x) * 1.6; } };
}
