import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { ISLE, ROOF } from '../core/places';
import { HAZE, NOISE, glow, hazy, shared } from './atmosphere';
import { SIT, STAND, solid, woven, type Limb } from './figures';

/** Rock torn out of the ground: flat on top, hanging roots of stone below. */
export function rock(r: number, deep: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 7), p = g.attributes.position, q = rng(seed), a = Array.from({ length: 5 }, () => q() * 6.28);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.atan2(z, x), n = 1 + .13 * Math.sin(t * 3 + a[0]) + .08 * Math.sin(t * 7 + a[1]) + .05 * Math.sin(t * 13 + a[2] + y * 5), low = Math.max(0, -y);
    const jag = 1 + .35 * Math.sin(x * 5 + a[3]) * Math.sin(z * 6 + a[4]); p.setXYZ(i, x * r * n * (1 - low * .25), y > 0 ? Math.min(y, .16) * 3 - .5 + .25 * Math.sin(x * 9 + a[0]) * Math.sin(z * 8) : -.5 - Math.pow(low, 1.6) * deep * jag, z * r * n * (1 - low * .25)); }
  g.computeVertexNormals(); return g;
}
const stone = () => hazy(new THREE.MeshStandardMaterial({ color: '#2b2a2b', roughness: .95 })), dark = () => hazy(new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: .8 }));
const WAVE: Limb[] = [[0, 0, 0, .10, .26, 0, .055, .05], [.10, .26, 0, .02, .54, -.02, .05, .035], [.02, .6, -.02, .02, .62, -.02, .05, .05]];
/** A friend made of wire, sitting down, with one arm of its own. */
export function wireFriend(scale: number) {
  const g = new THREE.Group(), m = new THREE.LineBasicMaterial({ color: new THREE.Color(.50, .31, .15), transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false });
  const arm = new THREE.LineSegments(woven(WAVE), m); arm.position.set(.22, .62, .04); g.add(new THREE.LineSegments(woven(SIT, 15), m), arm); g.scale.setScalar(scale); let up = 0;
  return { group: g, update(dt: number, t: number, near: boolean) { up += ((near ? 1 : 0) - up) * (1 - Math.exp(-dt * 2)); arm.rotation.set(0, 0, -2.7 * (1 - up) + (-.25 + .42 * Math.sin(t * 5)) * up); } };
}

function isle() {
  const g = new THREE.Group(); g.position.set(ISLE.x, ISLE.y, ISLE.z); g.add(new THREE.Mesh(rock(ISLE.r, 34, 5), stone()));
  // A small observatory with its shutter open
  const wall = new THREE.CylinderGeometry(5.6, 5.8, 4.2, 40).translate(5, 2.1, 5), dome = new THREE.SphereGeometry(5.7, 40, 20, .26, 5.76, 0, Math.PI / 2).rotateY(Math.PI / 2 + .02).translate(5, 4.2, 5), white = hazy(new THREE.MeshStandardMaterial({ color: '#8d8a85', roughness: .7, side: THREE.DoubleSide }));
  const tube = new THREE.CylinderGeometry(.75, .9, 8, 20).rotateX(-1.12).translate(5, 6.4, 2.6);
  g.add(new THREE.Mesh(mergeGeometries([wall, dome]), white), new THREE.Mesh(tube, hazy(new THREE.MeshStandardMaterial({ color: '#34373b', metalness: .7, roughness: .35 }))));
  const lampLight = new THREE.PointLight('#ff9a4a', 160, 34, 1.8); lampLight.position.set(5, 5.4, 4); g.add(lampLight);
  // The one who never stopped looking, at a telescope of their own
  const who = new THREE.Mesh(mergeGeometries([solid(STAND).scale(2.2, 2.2, 2.2).rotateX(.05), new THREE.CylinderGeometry(.3, .62, 1.5, 14, 1, true).scale(1.45, 1.45, 1.45).translate(0, 2.3, 0)]), dark()); who.position.set(-6, 0, -7); g.add(who);
  const legs = [0, 2.1, 4.2].map((a) => new THREE.CylinderGeometry(.04, .05, 2.3, 6).translate(0, -1.1, 0).rotateX(.35).rotateY(a)), scope = mergeGeometries([new THREE.CylinderGeometry(.17, .12, 2.5, 14).rotateX(-1.1).translate(0, .15, -.3), ...legs].map((q) => q.index ? q.toNonIndexed() : q)); const sc = new THREE.Mesh(scope, white); sc.position.set(-6, 2.2, -8.5); g.add(sc);
  const friend = wireFriend(3.1); friend.group.position.set(1.5, .15, -16.6); g.add(friend.group);
  return { g, friend };
}

/** Two buildings shaped like people who never got to speak, with the sun between them. */
function heads(): THREE.Group {
  const s = new THREE.Shape(); s.moveTo(-46, -260); s.lineTo(-46, -92);
  s.bezierCurveTo(-52, -50, -96, -34, -98, 22); s.bezierCurveTo(-100, 84, -52, 112, -4, 110); s.bezierCurveTo(36, 108, 58, 82, 62, 48); // back of the head, crown, forehead
  s.bezierCurveTo(63, 38, 60, 34, 63, 28); s.lineTo(80, 4); s.bezierCurveTo(83, -1, 78, -5, 70, -6); s.bezierCurveTo(69, -11, 70, -13, 78, -17); s.bezierCurveTo(80, -20, 77, -23, 71, -24); s.bezierCurveTo(77, -26, 79, -30, 75, -34); s.bezierCurveTo(68, -38, 71, -43, 71, -50); // nose, lips, chin
  s.bezierCurveTo(68, -64, 46, -66, 30, -70); s.bezierCurveTo(18, -80, 22, -110, 28, -140); s.lineTo(34, -260); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 60, bevelEnabled: true, bevelSize: 2.5, bevelThickness: 12, bevelSegments: 3, curveSegments: 18 }).translate(0, 0, -30);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: 'varying vec3 vWp, vP, vN; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; varying vec3 vWp, vP, vN; ${NOISE}${HAZE} void main(){ vec2 g = vP.xy / vec2(3.2, 4.4), id = floor(g), f = fract(g); if(hash2(floor(vP.xy / vec2(6.4, 8.8)) + 2.) < smoothstep(-85., -215., vP.y)) discard; float up = smoothstep(130., -250., vP.y), w = step(.965 - .03 * up, hash2(id + 5.)) * step(.3, f.x) * step(f.x, .7) * step(.3, f.y) * step(f.y, .65) * step(.4, abs(vN.x));
      vec3 V = normalize(vWp - cameraPosition), c = vec3(.030,.0065,.009) + vec3(.30,.05,.018) * uDusk * pow(max(1. - abs(dot(V, vN)), 0.), 2.) + AMBER * w * .8; c = mix(c, hazeColor(V), (.16 + .55 * up * up) * mix(.6, 1., uDusk)); gl_FragColor = vec4(c, 1.); }` });
  const g = new THREE.Group(); for (const side of [-1, 1]) { const h = new THREE.Mesh(geo, m); h.scale.setScalar(1.55); h.position.set(1080 + (side < 0 ? 60 : 0), 440, -324 + side * 330); h.rotation.y = side < 0 ? -Math.PI / 2 + .28 : Math.PI / 2 + .28; h.frustumCulled = false; g.add(h); }
  return g;
}

/** Orion, a burning ship, beams beside a gate, and rain that turns to light. */
function tears(light: boolean) {
  const g = new THREE.Group(), uNear = { value: 0 }, r = rng(1982), roof = new THREE.Vector3(ROOF.x, ROOF.h, ROOF.z);
  const who = new THREE.Mesh(solid([...SIT, [.23, .62, .04, .2, .2, -.2, .055, .04]]).scale(2.4, 2.4, 2.4), hazy(new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: .6 }))); who.position.set(ROOF.x - 14.2, ROOF.h + .2, ROOF.z - 5); who.rotation.y = Math.PI / 2; g.add(who); const glint = new THREE.PointLight('#a9d4ff', 60, 26, 1.7); glint.position.set(ROOF.x - 9, ROOF.h + 5, ROOF.z - 1); g.add(glint);
  const pos: number[] = [], sd: number[] = [], n = light ? 500 : 1400; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 30, s = r(); for (const e of [0, 1]) { pos.push(roof.x + Math.cos(a) * d, roof.y, roof.z + Math.sin(a) * d); sd.push(s, e); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('aS', new THREE.Float32BufferAttribute(sd, 2));
  const drops = new THREE.LineSegments(lg, glow({ uniforms: { uNear }, vertexShader: 'attribute vec2 aS; uniform float uTime, uNear; varying float vA; void main(){ float t = fract(uTime * (.10 + .05 * aS.x) + aS.x * 7.); vec3 p = position; p.y += (1. - t) * 46. * mix(1., 0., 0.) ; if(uNear > .5) p.y = position.y + t * 46.; p.y += aS.y * mix(1.6, .5, uNear); vA = sin(t * 3.1416) * uNear; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(.62,.86,1.1) * vA * .9, 1.); }' })); drops.frustumCulled = false; g.add(drops);
  // The bird that gets away
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, 0, 0, .7, 1.7, 0, .2], 3)); wing.computeVertexNormals(); const feather = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.25, 1.15), side: THREE.DoubleSide }), bird = new THREE.Group(), L = new THREE.Mesh(wing, feather), R = new THREE.Mesh(wing, feather); R.scale.x = -1; bird.add(L, R); g.add(bird);
  // Far off in the clouds
  const sky = new THREE.Group(); sky.position.set(-1500, 560, 60); sky.rotation.y = Math.PI / 2; g.add(sky);
  const O = [[-62, 120, 1.7, 1], [58, 104, 1.1, 0], [-20, 8, 1.2, 0], [0, 0, 1.2, 0], [20, -7, 1.2, 0], [-52, -116, 1.1, 0], [66, -104, 1.9, 0], [4, 160, .7, 0], [-6, -46, .8, 2], [-2, -58, .7, 2]], op: number[] = [], os: number[] = []; for (const [x, y, s, k] of O) { op.push(x * 1.5, y * 1.5, 0); os.push(s, k); }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); og.setAttribute('aS', new THREE.Float32BufferAttribute(os, 2));
  const stars = new THREE.Points(og, glow({ uniforms: { uNear, uPx: { value: 700 } }, vertexShader: 'attribute vec2 aS; uniform float uPx, uTime; varying float vK; void main(){ vK = aS.y; vec4 v = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * v; gl_PointSize = uPx * 34. * aS.x / -v.z * (.9 + .1 * sin(uTime * 3. + position.x)); }', fragmentShader: 'uniform float uNear; varying float vK; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float d = length(q); vec3 c = vK > 1.5 ? vec3(1.,.4,.5) : vK > .5 ? vec3(1.,.45,.2) : vec3(.7,.86,1.2); gl_FragColor = vec4(c * (exp(-d * 9.) * 2.2 + exp(-min(abs(q.x), abs(q.y)) * 40.) * exp(-d * 4.) * .6) * smoothstep(1.,.6,d) * (.25 + uNear), 1.); }' })); stars.frustumCulled = false; sky.add(stars);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 460), glow({ side: THREE.DoubleSide, uniforms: { uNear }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uTime, uNear; varying vec2 vP; ${NOISE}
      vec3 ship(vec2 p, float s, float k){ p /= s; float body = smoothstep(.12, .0, abs(p.y + .02) - .10 * (1. - abs(p.x) * .8)) * step(abs(p.x), 1.); vec2 q = vec2(p.x * 1.3 - uTime * .25, p.y * 2. - uTime * .7); float n = fbm(q * 2. + k); float f = smoothstep(.38, .75, n + .28 - abs(p.x) * .22 - max(p.y, 0.) * .28 - step(p.y, -.12) * .5) * exp(-max(p.y, 0.) * .5) * smoothstep(1.7, .8, abs(p.x)); return vec3(1.,.36,.08) * f * 1.6 + vec3(1.,.8,.5) * pow(f, 4.) * 1.6 - vec3(.5) * body * 0.; }
      void main(){ vec3 c = ship(vP - vec2(-190., 60.), 46., 3.) + ship(vP - vec2(205., 118.), 30., 9.) * .8;
        vec2 q = vP - vec2(275., -85.); float R = length(q * vec2(1., .92)); c += vec3(.7,.86,1.) * (exp(-abs(R - 74.) * .5) * .8 + exp(-abs(R - 66.) * 1.2) * .3) * (.6 + .4 * vnoise(q * .1)); // the gate
        for(int i = 0; i < 9; i++){ float h = hash1(float(i) * 3.3), y = q.y * 1. + (q.x + 200.) * (.10 + h * .22) - 90. + h * 95.; float x = q.x + 330.; float g = pow(vnoise(vec2(q.x * .22 - uTime * (3. + h * 4.), float(i) * 7.)), 5.) * 9.; c += mix(vec3(.4,.9,1.), vec3(1.,.8,.5), h) * exp(-abs(y) * 1.1) * (.10 + g) * smoothstep(-300., -120., q.x) * smoothstep(60., 0., q.x); }
        gl_FragColor = vec4(c * (.12 + .9 * uNear) * smoothstep(450., 360., abs(vP.x)) * smoothstep(230., 170., abs(vP.y)), 1.); }` })); far.frustumCulled = false; sky.add(far);
  return { g, update(dt: number, t: number, near: boolean) { uNear.value += ((near ? 1 : 0) - uNear.value) * (1 - Math.exp(-dt * .7)); const p = (t * .045) % 1, a = p * 9; bird.position.set(roof.x - 14 + Math.cos(a) * (3 + p * 16), roof.y + 3 + p * 64, roof.z - 5 + Math.sin(a) * (3 + p * 16)); bird.rotation.y = -a; L.rotation.z = Math.sin(t * 13) * .7; R.rotation.z = -L.rotation.z; bird.visible = p < .97; } };
}

export function makeMonuments(light: boolean) {
  const group = new THREE.Group(), i = isle(), t = tears(light), h = heads(); group.add(i.g, t.g, h);
  return { group, update(dt: number, time: number, cam: THREE.Vector3, near: (id: string) => boolean) { i.friend.update(dt, time, near('astronomer')); t.update(dt, time, near('tears')); h.position.set(cam.x * .62, 0, cam.z * .62); } };
}
