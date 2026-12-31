import * as THREE from 'three';
import { formAt } from '../core/forms';
import { rng } from '../core/math';
import { CRANE, CREASES, TWIST, twistTower } from '../core/origami';
import { many, solid } from './forms';

/**
 * Buildings of folded paper. A lantern that twists itself shorter, walls in Miura's fold that open and close over a lit
 * core, and one sheet that becomes a crane above a square where paper falls, folds itself in the air and flies away.
 */
const PAPER = `varying vec3 vB; float crease(vec3 b, float w){ float e = min(b.x, min(b.y, b.z)), f = fwidth(e); return mix(smoothstep(w + f, w * .3, e), w * 3., smoothstep(.06, .4, f)); }
vec3 facing(){ vec3 N = normalize(cross(dFdx(vWp), dFdy(vWp))); return dot(N, cameraPosition - vWp) < 0. ? -N : N; } float fibre(vec2 p){ return vnoise(p * vec2(1.3, 9.)) * .5 + vnoise(p * vec2(11., 2.)) * .5; }`;

function twist() {
  const { n, floors, r } = TWIST, tris = n * floors * 2, pos = new Float32Array(tris * 9), bary: number[] = [], info: number[] = [];
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) for (let k = 0; k < 3; k++) { bary.push(+(k === 0), +(k === 1), +(k === 2)); info.push(f, s, i); }
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at); g.setAttribute('aB', new THREE.Float32BufferAttribute(bary, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(info, 3));
  const m = new THREE.Mesh(g, solid('attribute vec3 aB, aI; varying vec3 vB, vI, vWp; void main(){ vB = aB; vI = aI; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `${PAPER} varying vec3 vI; void main(){ vec3 N = facing(); float fib = fibre(vWp.xz * .4 + vWp.y * vec2(.2, .5)), line = crease(vB, .012);
      // A lantern: the light sits on the axis, so a panel that leans in is brighter, and the paper is thinner near its middle
      float lean = .5 - .5 * N.y, body = min(vB.x, min(vB.y, vB.z)) * 3., wave = .5 + .5 * sin(uTime * .34 - vI.x * 1.0472), glow = (.16 + .62 * wave) * (.35 + .8 * body) * (.65 + .5 * fib) * mix(1.15, .62, vI.y) * (.75 + .4 * lean);
      vec3 lampC = mix(vec3(1.,.42,.12), vec3(1.,.66,.34), body), c = skin(N, vWp, vec3(.085,.075,.066) * (.7 + .5 * fib), .10) + lampC * glow * .62; c = mix(c, c * .18, line * .8); c += vec3(1.,.70,.40) * pow(max(1. - abs(vB.x - .5) * 2., 0.), 3.) * line * wave * .5; gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`, { side: THREE.DoubleSide }));
  const cap = new THREE.Mesh(new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2), solid('varying vec3 vB, vWp; void main(){ vB = position; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `${PAPER} void main(){ vec3 N = vec3(0., 1., 0.); gl_FragColor = vec4(applyHaze(skin(N, vWp, vec3(.06), .1) + vec3(1.,.5,.2) * .12 * smoothstep(19., 4., length(vB.xz)), vWp), 1.); }`)); const group = new THREE.Group(); group.add(m, cap);
  return { group, update(t: number) { const f = twistTower(t), put = (o: number, k: number, l: number, i: number) => { const a = f[l].turn + (i * 2 * Math.PI) / n; pos[o + k * 3] = Math.cos(a) * r; pos[o + k * 3 + 1] = f[l].y; pos[o + k * 3 + 2] = Math.sin(a) * r; }; let o = 0;
    for (let l = 0; l < floors; l++) { const d = l & 1 ? -1 : 1; for (let i = 0; i < n; i++) { put(o, 0, l, i); put(o, 1, l + 1, i); put(o, 2, l, i + d); o += 9; put(o, 0, l + 1, i); put(o, 1, l + 1, i + d); put(o, 2, l, i + d); o += 9; } } at.needsUpdate = true; cap.position.y = f[floors].y; cap.rotation.y = -f[floors].turn; } };
}

function walls() {
  const { h } = formAt('miura'), group = new THREE.Group(), across = 8, up = Math.round(h / 6.6), p: number[] = [], b: number[] = [];
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) for (const t of [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]]) for (const [x, y] of t) { p.push(i + x - across / 2, j + y, 0); b.push(x, y, (i + j) % 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3));
  // The same sum as `miura` in core/origami.ts
  const sheet = solid(`attribute vec3 aB; uniform float uTime; varying vec3 vB, vWp; varying float vT; void main(){ vB = aB; float yaw = atan(modelMatrix[0].z, modelMatrix[0].x), t = .80 + .52 * sin(uTime * .21 + yaw * .5), g = 1.05, k = sqrt(1. + pow(cos(t) * tan(g), 2.)), s = 7.4 * cos(t) * tan(g) / k, l = 6.8 * sqrt(1. - pow(sin(t) * sin(g), 2.)), v = 7.4 / k, z = 6.8 * sin(t) * sin(g); vT = t;
      vec3 q = vec3(position.x * s, position.y * l + mod(position.x + 8., 2.) * v, mod(position.y, 2.) * z + 20.); q.y += (${h.toFixed(1)} - ${up}. * l) * .5; vec4 w = modelMatrix * vec4(q, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `${PAPER} varying float vT; void main(){ vec3 N = facing(); vec2 e = min(vB.xy, 1. - vB.xy), w = fwidth(vB.xy); float line = max(smoothstep(.02 + w.x, .01, e.x), smoothstep(.02 + w.y, .01, e.y)); line = mix(line, .12, smoothstep(.06, .4, max(w.x, w.y))); float fib = fibre(vB.xy * 6. + vB.z * 7.); bool back = !gl_FrontFacing;
      vec3 c = skin(N, vWp, vec3(.155,.150,.140) * (.7 + .45 * fib), .12); c += vec3(.10,.62,.72) * (back ? .22 : .035) * (.4 + .8 * fib); c += mix(vec3(.10,.55,.66), vec3(.5,.9,.95), .3) * line * (.10 + .55 * pow(max(sin(vWp.y * .06 - uTime * .7), 0.), 6.)); gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`, { side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(g, sheet); m.rotation.y = (i * Math.PI) / 2; group.add(m); }
  group.add(new THREE.Mesh(new THREE.BoxGeometry(33, h, 33).translate(0, h / 2, 0), solid('varying vec3 vB, vN, vWp; void main(){ vB = position; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `${PAPER} varying vec3 vN; void main(){ vec2 at = vec2(abs(vN.x) > .5 ? vB.z : vB.x, vB.y) / vec2(1.6, 3.4), id = floor(at), f = fract(at), w = fwidth(at); float on = step(.42, hash2(id + 5.)) * (.4 + .6 * hash2(id + 11.)), pane = step(.12, f.x) * step(f.x, .88) * step(.2, f.y) * step(f.y, .86); pane = mix(pane * on, .28, smoothstep(.3, 1., max(w.x, w.y))); vec3 c = skin(vN, vWp, vec3(.03), .3); if(abs(vN.y) < .5) c += mix(vec3(1.,.55,.24), vec3(.16,.62,.72), step(.72, hash2(id * 1.7))) * pane * .62; gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`)));
  return group;
}

function cranes(light: boolean) {
  const flat: number[] = [], bird: number[] = [], b: number[] = []; for (const t of CREASES) t.forEach((v, k) => { const c = CRANE[v]; flat.push(c.flat[0], 0, c.flat[1]); bird.push(c.bird[0], c.bird[1], c.bird[2], c.wing); b.push(+(k === 0), +(k === 1), +(k === 2)); });
  const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); base.setAttribute('aW', new THREE.Float32BufferAttribute(bird, 4)); base.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3));
  const n = light ? 40 : 110, r = rng(1000), s = [1, 0, 0, 0]; for (let i = 1; i < n; i++) s.push(0, i / n + r() * 0.004, r(), r());
  const mesh = many(base, n, { iS: [4, s] }, solid(`attribute vec4 aW, iS; attribute vec3 aB; uniform float uTime; varying vec3 vB, vWp; varying vec4 vS; varying float vF;
    float ease(float x){ x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
    vec3 path(float t){ float a = iS.z * 6.2831853, out_ = ease((t - .30) / .7); vec3 fall = vec3(sin(t * 34. + a) * 5. + cos(a) * (6. + 15. * iS.w), mix(205., 60. + 34. * iS.z, min(t / .34, 1.)) + sin(t * 68. + a) * 2., cos(t * 29. + a) * 5. + sin(a) * (6. + 15. * iS.w)); float w = a + out_ * (6. + 3. * iS.w); vec3 fly = vec3(cos(w), 0., sin(w)) * (21. * iS.w + 6. + out_ * 150.); fly.y = 60. + 34. * iS.z + out_ * out_ * 120. + sin(out_ * 14. + a) * 4.; return mix(fall, fly, ease((t - .28) / .14)); }
    void main(){ vB = aB; vS = iS; bool great = iS.x > .5; float t = fract(uTime / 74. + iS.y), f; if(great){ float c = fract(uTime / 46. + .3); f = ease((c - .08) / .30) * (1. - ease((c - .74) / .24)); } else f = ease((t - .22) / .15); vF = f;
      // First the points come up and the sides go in, then the wings and the neck come down
      float up = ease(f * 1.7), last = ease(f * 1.9 - .9); vec3 sheet = position, kite = vec3(position.x * mix(1., .12, step(.45, abs(position.z)) * step(.45, abs(position.x))) * .55, length(position.xz) * .8 - .3, position.z * .45); vec3 q = mix(mix(sheet, kite, up), aW.xyz, last);
      float beat = sin(uTime * (great ? .8 : 2.3 + iS.w) + iS.z * 40.) * smoothstep(-.4, .5, sin(uTime * .31 + iS.w * 30.)); q.y += aW.w * beat * (great ? .16 : .34) * last; q.y += (1. - up) * .10 * sin(position.x * 3. + uTime * 1.7 + iS.z * 9.) * (great ? .4 : 1.);
      float size = great ? 30. : (1.9 + 2.3 * iS.w * iS.w) * smoothstep(0., .03, t) * smoothstep(1., .93, t), yaw, roll = 0.; vec3 at;
      if(great){ at = vec3(0., 72. + 2.5 * sin(uTime * .4), 0.); yaw = uTime * .06; roll = (1. - up) * .5; } else { at = path(t); vec3 d = path(min(t + .004, 1.)) - at; yaw = atan(d.x, d.z); roll = mix(sin(t * 60. + iS.z * 20.) * .8, -.35, last); }
      q.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * q.xy; q.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * q.xz; vec4 w = modelMatrix * vec4(q * size + at, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `${PAPER} varying vec4 vS; varying float vF; void main(){ vec3 N = facing(); float great = vS.x, fib = fibre(vB.xy * 7.), line = crease(vB, great > .5 ? .010 : .02), key = max(dot(N, normalize(vec3(.35,.75,.55))), 0.);
      vec3 paper = vS.w > .93 && great < .5 ? vec3(.36,.045,.05) : vS.z > .62 && great < .5 ? vec3(.05,.17,.20) : vec3(.42,.38,.32); vec3 c = skin(N, vWp, paper * .55 * (.75 + .4 * fib), .05) + paper * (key * .34 + .05); c += vec3(1.,.56,.24) * paper * exp(-max(vWp.y - 12., 0.) * .018) * max(-N.y + .3, 0.) * .5;
      // The folds still to come shine through the flat sheet
      c = mix(c, c * .45, line * .5 * vF); c += vec3(1.,.58,.24) * line * (1. - vF) * (.45 + .4 * sin(uTime * 1.3 + vB.x * 5.)) * (.5 + great); gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`, { side: THREE.DoubleSide })); return mesh;
}

export function makeOrigami(light: boolean) {
  const group = new THREE.Group(), t = twist(), set = [['kresling', t.group], ['miura', walls()], ['crane', cranes(light)]] as const;
  for (const [id, o] of set) { const f = formAt(id); o.position.set(f.x, 0, f.z); o.traverse((m) => { m.frustumCulled = false; }); group.add(o); }
  return { group, update(time: number, eye: THREE.Vector3) { for (const [id, o] of set) { const f = formAt(id); o.visible = Math.hypot(eye.x - f.x, eye.z - f.z) < (light ? 420 : 620); } if (t.group.visible) t.update(time); } };
}
