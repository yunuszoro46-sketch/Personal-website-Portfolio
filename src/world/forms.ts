import * as THREE from 'three';
import { formAt, type FormId } from '../core/forms';
import { rng } from '../core/math';
import { cells120, edges120, points600, polytope, type P4 } from '../core/shapes4';
import { HAZE, NO_REFLECT, NOISE, glow, shared } from './atmosphere';

/** Light on dark metal: the sky it faces, the street below it, and a cold edge. */
export const SKIN = `${NOISE}${HAZE}
vec3 skin(vec3 N, vec3 wp, vec3 base, float gloss){ vec3 V = normalize(cameraPosition - wp), R = reflect(-V, N); float f = pow(max(1. - abs(dot(N, V)), 0.), 3.); R.y = abs(R.y) * .6 + .02;
  vec3 sky = hazeColor(normalize(vec3(N.x, abs(N.y) * .5 + .12, N.z))), mir = hazeColor(normalize(R)); vec3 street = streetGlow(wp) * exp(-max(wp.y, 0.) * .022) * (.55 - .45 * N.y);
  return base * (sky * 2.6 + street * .55 + .010) + mir * gloss * (.35 + 1.6 * f); }
float flare(float x, float w){ return exp(-x * x / (w * w)); }`;
const WP = 'varying vec3 vWp;', FACE = 'normalize(cross(dFdx(vWp), dFdy(vWp)))';
export const solid = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ ...more, uniforms: { ...shared, ...more.uniforms }, vertexShader, fragmentShader: `uniform float uTime; ${WP}${SKIN}${fragmentShader}` });
/** Copies of one shape, each with its own numbers. */
export function many(base: THREE.BufferGeometry, n: number, data: Record<string, [number, number[] | Float32Array]>, m: THREE.Material) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
  for (const [k, [size, a]] of Object.entries(data)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), size)); g.instanceCount = n; return new THREE.Mesh(g, m);
}

/** Every window of this tower is one point of the Mandelbrot set. The view falls toward the edge, and comes back. */
function mandelbrot() {
  const g = new THREE.Group(), m = solid(`varying vec3 vN, vP; ${WP} void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vP = position; vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vN, vP;
    void main(){ float side = abs(vN.x) > .5 ? 1. : 0., s = side > .5 ? vN.x : vN.z; vec2 at = vec2(side > .5 ? -vP.z * s : vP.x * s, vP.y); vec3 base = vec3(.030,.034,.042), N = vN;
      if(vN.y > .5){ gl_FragColor = vec4(applyHaze(skin(N, vWp, base, .3), vWp), 1.); return; }
      const float C = 1.25; vec2 id = floor(at / C), f = fract(at / C), w = fwidth(at / C); float lod = smoothstep(.35, 1.1, max(w.x, w.y));
      // Falls in for a minute, waits at the bottom, and rises again; each wall is at its own depth
      float t = uTime * .045 + (side * 2. + s) * .8, z = 5.6 - 5.4 * cos(t), k = exp2(-z) * 3.3, a = .25 * sin(uTime * .021 + side * 1.6), ca = cos(a), sa = sin(a);
      vec2 q = (id + .5) * C - vec2(0., 104.); q = mat2(ca, sa, -sa, ca) * vec2(q.y, q.x) / 104.; vec2 c = mix(vec2(-.55, 0.), vec2(-.743643887, .131825904), 1. - exp2(-z * 1.7)) + q * k, p = vec2(0.); float n = 0., r = 0.;
      for(int i = 0; i < 88; i++){ p = vec2(p.x * p.x - p.y * p.y, 2. * p.x * p.y) + c; r = dot(p, p); if(r > 40.) break; n += 1.; }
      float in_ = step(87.5, n), e = n + 1. - log2(max(log2(max(r, 1.001)) * .5, .001)), v = .5 + .5 * cos(e * .34 - uTime * .22 + .6), edge = smoothstep(2., 34., e);
      vec3 cold = mix(vec3(.006,.03,.12), vec3(.05,.38,.85), v), hot = mix(vec3(.55,.09,.015), vec3(1.6,1.0,.38), v); vec3 light = mix(cold, hot, smoothstep(.12, .55, edge + v * .18)) * (.16 + .9 * edge + .25 * v) * (1. - in_);
      float pane = smoothstep(.06, .06 + w.x + .03, f.x) * smoothstep(.94, .94 - w.x - .03, f.x) * smoothstep(.16, .16 + w.y + .03, f.y) * smoothstep(.96, .96 - w.y - .03, f.y); pane = mix(pane, .68, lod);
      vec3 o = skin(N, vWp, base, .22) + light * pane * .85 + vec3(.5,.62,.8) * step(.985, hash2(id + s * 9.)) * pane * .10; gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`);
  for (const [w, a, b] of [[43, 0, 150], [32, 150, 204], [18, 204, 230]]) g.add(new THREE.Mesh(new THREE.BoxGeometry(w, b - a, w).translate(0, (a + b) / 2, 0), m));
  const rim = solid(`varying vec3 vN; ${WP} void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, 'varying vec3 vN; void main(){ gl_FragColor = vec4(applyHaze(skin(vN, vWp, vec3(.05,.045,.04), .5), vWp), 1.); }');
  for (const [w, y, h] of [[44.6, 149, 1.8], [33.4, 203, 1.6], [19.2, 229, 1.6], [.8, 243, 26], [45, 1.5, 3]]) g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, w).translate(0, y, 0), rim)); return g;
}

/** A column whose every floor is cut to the edge of a Julia set. Its number wanders, so the walls never keep one shape. */
function julia(light: boolean) {
  const { h } = formAt('julia'), U = light ? 192 : 384, V = light ? 44 : 84, g = new THREE.PlaneGeometry(1, 1, U, V);
  return new THREE.Mesh(g, solid(`uniform float uTime; varying vec2 vUv; varying float vR; ${WP}
    vec2 root(vec2 z){ float r = length(z); vec2 s = sqrt(max(vec2(r + z.x, r - z.x) * .5, 0.)); return vec2(s.x, z.y < 0. ? -s.y : s.y); }
    void main(){ float u = uv.x, v = uv.y, a = v * 2.6 + uTime * .13, m = .70 + .20 * sin(v * 5. - uTime * .17); vec2 e = m * vec2(cos(a), sin(a)), c = e * .5 - vec2(e.x * e.x - e.y * e.y, 2. * e.x * e.y) * .25;
      // Start far out, where the set looks like a circle, and take the square root back in, twelve times
      float p2 = 4096., b = 6.2831853 * fract(u * p2); vec2 z = 1.02 * vec2(cos(b), sin(b)); for(int i = 0; i < 12; i++){ p2 *= .5; b = 6.2831853 * fract(u * p2); z = root(z - c); if(dot(z, vec2(cos(b), sin(b))) < 0.) z = -z; }
      float r = 17.5 * (1. - .52 * v) * (1. + .10 * sin(v * 9.)) * smoothstep(1.001, .955, v), y = v * ${h.toFixed(1)}, w = v * 1.4 + uTime * .02; z = mat2(cos(w), sin(w), -sin(w), cos(w)) * z; vUv = uv; vR = length(z);
      vec4 q = modelMatrix * vec4(z.x * r, y, z.y * r, 1.); vWp = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    `varying vec2 vUv; varying float vR; void main(){ vec3 N = ${FACE}; vec2 at = vec2(vUv.x * 192., vUv.y * ${(h / 3.2).toFixed(1)}), id = floor(at), f = fract(at), w = fwidth(at); float lod = smoothstep(.3, .9, max(w.x, w.y));
      float slab = mix(smoothstep(.80, .86, f.y), .16, smoothstep(.3, .9, w.y)), lit = step(.80, hash2(id + 3.)) * step(.35, fract(hash2(id) * 9. + uTime * .03)) * step(.12, f.x) * step(f.x, .88) * step(.2, f.y) * step(f.y, .72); lit = mix(lit, .07, lod);
      // The inlets are deep, so light collects there
      float deep = smoothstep(1.02, .45, vR), run = pow(fract(vUv.y * 2. - uTime * .05 + vR * .4), 10.); vec3 warm = mix(vec3(1.,.40,.10), vec3(.10,.62,.86), smoothstep(.2, .9, vUv.y + .15 * sin(uTime * .2)));
      vec3 o = skin(N, vWp, mix(vec3(.046,.042,.040), vec3(.010), slab * .6), .42) + warm * (deep * deep * .85 + run * (.10 + deep) * .7 + slab * .10) + vec3(1.,.66,.34) * lit * .75; gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`, { side: THREE.DoubleSide }));
}

/** A tower of scales. Each is turned by the golden angle from the one below; the angle drifts by a hair and all the spirals move. */
function seed(light: boolean) {
  const { h } = formAt('seed'), n = light ? 420 : 900, g = new THREE.Group(), scale = new THREE.BoxGeometry(1, 1, 1, 1, 3, 1).translate(0, .5, 0), P = scale.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 - .82 * y * y; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * (1 - .7 * y) + y * y * .35); }
  const R = `float rAt(float v){ return 24. * (.66 + .34 * smoothstep(0., .2, v)) * pow(max(1. - v, 0.), .62) + .4; }`;
  g.add(many(scale, n, { aI: [1, Array.from({ length: n }, (_, i) => i)] }, solid(`attribute float aI; uniform float uTime; varying vec3 vL; varying float vOpen, vV; ${WP}${R}
    void main(){ float i = aI, v = pow((i + .5) / ${n.toFixed(1)}, 1.22), a = i * (2.3999632 + .0042 * sin(uTime * .055)) + uTime * .03, r = rAt(v), wave = .5 + .5 * sin(v * 8. - uTime * .55), tilt = .20 + .75 * wave * wave; float s = ${light ? '1.42' : '1.'} * (1.6 + r * .215);
      vec3 out_ = vec3(cos(a), 0., sin(a)), side = vec3(-sin(a), 0., cos(a)), up = normalize(vec3(0., cos(tilt), 0.) + out_ * sin(tilt)), th = cross(side, up); th *= sign(dot(th, out_) + 1e-4);
      vec3 p = out_ * r * .84 + vec3(0., v * ${(h - 8).toFixed(1)}, 0.) + side * position.x * s * 1.25 + up * position.y * s * 1.9 + th * position.z * s * .34; vL = position; vOpen = wave; vV = v; vec4 w = modelMatrix * vec4(p, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 vL; varying float vOpen, vV; void main(){ vec3 N = ${FACE}; float k = 1. - .82 * vL.y * vL.y, e = abs(vL.x) / max(k * .5, .02), edge = smoothstep(.80, .97, e), rib = smoothstep(.09, .02, abs(vL.x)) + smoothstep(.12, .0, abs(fract(vL.y * 6. - .1) - .5)) * .3; vec3 base = mix(vec3(.045,.060,.040), vec3(.10,.062,.030), vV);
    vec3 o = skin(N, vWp, base * (.7 + .5 * rib), .40) + mix(vec3(.10,.72,.30), vec3(1.,.56,.16), smoothstep(.1, .75, vV)) * (edge * .20 + smoothstep(.45, 0., vL.y) * vOpen * .75 + smoothstep(.9, 1., vL.y) * vOpen * .8); gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`)));
  // What shines out between them when they open
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 24, true).translate(0, .5, 0), solid(`varying float vV; ${WP}${R} void main(){ vV = position.y; float r = rAt(vV) * .80; vec4 w = modelMatrix * vec4(position.x * r, vV * ${(h - 5).toFixed(1)}, position.z * r, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    `varying float vV; void main(){ float wave = .5 + .5 * sin(vV * 8. - uTime * .55); vec3 c = mix(vec3(.06,.55,.20), vec3(1.,.50,.13), smoothstep(.1, .75, vV)) * (.05 + .65 * wave * wave); gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`))); return g;
}

/** Floors with the outline of a snowflake that is still being folded: three sides, twelve, forty-eight, and on. */
function koch(light: boolean) {
  const { h } = formAt('koch'), L = light ? 2 : 3, N = 3 * 4 ** L, floors = light ? 22 : 34, at: number[][][] = [];
  let ring: [number, number][] = [0, 1, 2].map((i) => [Math.cos(-i * 2.0944) * 1, Math.sin(-i * 2.0944) * 1]);
  for (let l = 0; l <= L; l++) {
    // Every ring is given the full number of points, spread along its sides, so one can flow into the next
    const each = N / ring.length; at.push(ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length]; return Array.from({ length: each }, (_, k) => [a[0] + (b[0] - a[0]) * k / each, a[1] + (b[1] - a[1]) * k / each]); }));
    ring = ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length], dx = (b[0] - a[0]) / 3, dy = (b[1] - a[1]) / 3; return [a, [a[0] + dx, a[1] + dy], [a[0] + 1.5 * dx - dy * .866, a[1] + 1.5 * dy + dx * .866], [a[0] + 2 * dx, a[1] + 2 * dy]] as [number, number][]; });
  }
  if (L < 3) at.push(at[L]);
  // Each floor: down the wall, and in to the core along its top and its underside
  const rows = [[.0, 0], [1, 0], [1, 1], [.0, 1]], pos: number[] = [], a01: number[] = [], a23: number[] = [], idx: number[] = [];
  rows.forEach(([out, up]) => { for (let i = 0; i <= N; i++) { const q = at.map((r) => r[i % N]); pos.push(out, up, i / N); a01.push(...q[0], ...q[1]); a23.push(...q[2], ...q[3]); } });
  for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const b = r * (N + 1) + i; idx.push(b, b + 1, b + N + 1, b + 1, b + N + 2, b + N + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('a01', new THREE.Float32BufferAttribute(a01, 4)); g.setAttribute('a23', new THREE.Float32BufferAttribute(a23, 4)); g.setIndex(idx);
  const o = many(g, floors, { aI: [1, Array.from({ length: floors }, (_, i) => i)] }, solid(`attribute vec4 a01, a23; attribute float aI; uniform float uTime; varying vec3 vL; varying float vV, vFold; ${WP}
    void main(){ float v = aI / ${(floors - 1).toFixed(1)}, f = clamp(1.5 + 1.9 * sin(v * 5.2 - uTime * .30), 0., 3.); vec2 q = f < 1. ? mix(a01.xy, a01.zw, f) : f < 2. ? mix(a01.zw, a23.xy, f - 1.) : mix(a23.xy, a23.zw, f - 2.); q = mix(a01.xy * .5, q, position.x);
      float a = v * 2.0944 + .5 * sin(v * 3. - uTime * .19) + uTime * .02, r = 26. * (1. - .42 * v) * (.94 + .06 * sin(v * 11. + uTime * .3)); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * r; vL = position; vV = v; vFold = f; vec4 w = modelMatrix * vec4(q.x, (aI + position.y * .62) * ${(h / floors).toFixed(3)}, q.y, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 vL; varying float vV, vFold; void main(){ vec3 N = ${FACE}; bool wall = vL.x > .995; vec3 c = mix(vec3(.10,.66,.92), vec3(1.,.44,.12), smoothstep(.15, .85, vV + .2 * sin(uTime * .11))); float run = pow(fract(vL.z * 3. - uTime * .06 + vV * 2.), 12.);
    vec3 o = skin(N, vWp, vec3(.050,.052,.056), wall ? .55 : .22); if(wall){ vec2 at = vec2(vL.z * ${(N * 2).toFixed(1)}, 0.), w = fwidth(at); vec2 cell = vec2(floor(at.x * 2.), floor(vV * 99.)), f = vec2(fract(at.x * 2.), vL.y); float lod = smoothstep(.3, .9, w.x * 2.);
      float bay = mix(smoothstep(.05, .09, f.x) * smoothstep(.95, .91, f.x), .8, lod) * smoothstep(.20, .23, f.y) * smoothstep(.80, .77, f.y), mull = mix(smoothstep(.0, .02, abs(f.x - .5) - .012), .9, lod), sill = smoothstep(.17, .20, f.y) - smoothstep(.20, .23, f.y);
      float on = mix(step(.66, hash2(cell + 2.)), .3, lod), tone = hash2(cell + 5.), room = mix(.35, 1., smoothstep(.22, .80, f.y)) * (.55 + .45 * vnoise(vec2(at.x * 9., f.y * 5.) + cell)), blind = step(1. - tone * .5, f.y * 1.2);
      o *= mix(.72 + .5 * fbm(vWp.xy * .5 + vWp.z * .4), .35, bay); o += mix(vec3(1.,.56,.24), vec3(.78,.86,.90), step(.8, tone)) * bay * mull * on * room * mix(1., .35, blind) * .62 + vec3(.05) * sill; o += c * (smoothstep(.90, .93, vL.y) * smoothstep(1., .97, vL.y) * (.16 + run * .9)); } else o += mix(c, vec3(1.,.62,.32), .55) * smoothstep(.45, 1., vL.x) * .07 * (.4 + vFold * .3); gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`, { side: THREE.DoubleSide }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9.5, h + 14, 24, 1).translate(0, h / 2 + 7, 0), solid(`varying vec3 vP; ${WP} void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vP; void main(){ float y = vP.y / ${h.toFixed(1)}; gl_FragColor = vec4(applyHaze(mix(vec3(.05,.33,.46), vec3(.62,.24,.06), smoothstep(.15,.85,y)) * (.24 + .5 * pow(fract(y * 3. - uTime * .1), 6.)), vWp), 1.); }`));
  const all = new THREE.Group(); all.add(o, core); return all;
}

/** A spire with the middle taken out of every part. One size of part at a time turns to its next corner, and it looks the same. */
function sierpinski(light: boolean) {
  const { h } = formAt('sierpinski'), L = light ? 4 : 5, n = 4 ** L, tetra = new THREE.TetrahedronGeometry(1), P = [[1, 0, 0], [-.5, 0, .8660254], [-.5, 0, -.8660254], [0, 1.4142136, 0]], p: number[] = [];
  for (const f of [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]]) for (const v of f) p.push(...P[v]); tetra.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const bary: number[] = []; for (let i = 0; i < 4; i++) bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1); tetra.setAttribute('aB', new THREE.Float32BufferAttribute(bary, 3)); tetra.deleteAttribute('normal'); tetra.deleteAttribute('uv');
  return many(tetra, n, { aI: [1, Array.from({ length: n }, (_, i) => i)] }, solid(`attribute vec3 aB; attribute float aI; uniform float uTime; varying vec3 vB; varying float vTurn, vId; ${WP}
    vec3 corner(float k){ return k < .5 ? vec3(1.,0.,0.) : k < 1.5 ? vec3(-.5,0.,.8660254) : k < 2.5 ? vec3(-.5,0.,-.8660254) : vec3(0.,1.4142136,0.); }
    void main(){ float i = aI, s = 1. / ${(2 ** L).toFixed(1)}; vec3 p = position * s; vTurn = 0.; const float ALL = ${L.toFixed(1)}; float beat = uTime * .11, who = mod(floor(beat), ALL), t = fract(beat), go = smoothstep(.12, .82, t), puff = sin(3.14159 * go);
      for(int l = 0; l < ${L}; l++){ float k = mod(i, 4.); i = floor(i / 4.); vec3 c = corner(k) * s; float mine = step(abs(float(l) - (ALL - 1. - who)), .5);
        // Parts leave a little room before they turn, and close again
        p += c * (1. + mine * puff * .42); float a = mine * go * 2.0943951; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; vTurn += mine * puff; s *= 2.; }
      vB = aB; vId = aI; vec4 w = modelMatrix * vec4(p.x * 31., p.y * ${(h / 1.4142).toFixed(2)}, p.z * 31., 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 vB; varying float vTurn, vId; void main(){ vec3 N = ${FACE}; float m = min(min(vB.x, vB.y), vB.z), fw = fwidth(m), line = smoothstep(.035 + fw * 1.5, .012, m); float up = clamp(vWp.y / ${h.toFixed(1)}, 0., 1.); vec3 c = mix(vec3(.08,.78,.34), vec3(.72,.86,.22), up);
    float pulse = pow(fract(up * 1.5 - uTime * .07 + hash1(vId) * .12), 9.); vec3 o = skin(N, vWp, vec3(.030,.044,.036), .60) + c * (line * (.42 + pulse * 1.6 + vTurn * .5) + .014 + vTurn * .03) * exp(-distance(vWp, cameraPosition) * .0016); gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`, { side: THREE.DoubleSide }));
}

/** Six regular shapes of the fourth dimension, one above another, seen by the shadows they cast into ours. */
function fourth(light: boolean) {
  const list: { p: P4[]; e: [number, number][]; y: number; r: number; ball: number; rod: number }[] = [
    { ...polytope(5), y: 194, r: 8, ball: .55, rod: .20 }, { ...polytope(16), y: 174, r: 10, ball: .55, rod: .20 }, { ...polytope(8), y: 151, r: 13, ball: .7, rod: .24 }, { ...polytope(24), y: 123, r: 16, ball: .7, rod: .22 }, { ...points600(), y: 86, r: 21, ball: .5, rod: .13 }];
  if (!light) list.push({ p: cells120(), e: edges120(), y: 38, r: 27, ball: .34, rod: .13 }); else list.push({ ...polytope(24), y: 38, r: 27, ball: 1, rod: .3 });
  const A: number[] = [], B: number[] = [], K: number[] = [], S: number[] = [], SK: number[] = [];
  list.forEach((s, i) => { for (const [a, b] of s.e) { A.push(...s.p[a]); B.push(...s.p[b]); K.push(s.y, s.r, s.rod, i); } for (const q of s.p) { S.push(...q); SK.push(s.y, s.r, s.ball, i); } });
  const TURN = `uniform float uTime; varying vec3 vN; varying float vW, vI; ${WP} mat2 rr(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
    vec4 turn(vec4 p, float i){ float t = uTime * (.16 + .03 * i) + i * 2.; p.xw = rr(t) * p.xw; p.yz = rr(t * .61) * p.yz; p.zw = rr(t * .37) * p.zw; return p; } vec3 shade(vec4 p, vec4 k){ return p.xyz * (k.y * 1.55 / (1.85 - p.w)) + vec3(0., k.x, 0.); }`;
  const look = `varying vec3 vN; varying float vW, vI; void main(){ vec3 N = normalize(vN); vec3 cold = vec3(.10,.46,.95), warm = vec3(1.,.55,.16); float d = distance(vWp, cameraPosition); vec3 c = mix(cold, warm, smoothstep(-.9, .9, vW)); vec3 o = skin(N, vWp, vec3(.24,.23,.22), 1.1) + c * (GLOW) * exp(-d * .0018); gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`;
  const rods = many(new THREE.CylinderGeometry(1, 1, 1, light ? 4 : 5, 1, true), K.length / 4, { aA: [4, A], aB4: [4, B], aK: [4, K] }, solid(`attribute vec4 aA, aB4, aK; ${TURN}
    void main(){ vec4 p = turn(aA, aK.w), q = turn(aB4, aK.w); vec3 a = shade(p, aK), b = shade(q, aK), d = normalize(b - a + 1e-5), u = normalize(cross(d, abs(d.y) > .9 ? vec3(1.,0.,0.) : vec3(0.,1.,0.))), v = cross(d, u); float t = position.y + .5; vW = mix(p.w, q.w, t); vI = aK.w; float r = aK.z * mix(.55, 1.7, smoothstep(-1., 1., vW));
      vec3 n = u * position.x + v * position.z, o = mix(a, b, t) + n * r; vN = mat3(modelMatrix) * n; vec4 w = modelMatrix * vec4(o, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, look.replace('GLOW', '.16 + .30 * smoothstep(.1, 1., vW)')));
  const balls = many(new THREE.IcosahedronGeometry(1, 1), SK.length / 4, { aA: [4, S], aK: [4, SK] }, solid(`attribute vec4 aA, aK; ${TURN} void main(){ vec4 p = turn(aA, aK.w); vW = p.w; vI = aK.w; vN = mat3(modelMatrix) * position; vec4 w = modelMatrix * vec4(shade(p, aK) + position * aK.z * mix(.6, 1.8, smoothstep(-1., 1., p.w)), 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, look.replace('vec3(.24,.23,.22)', 'vec3(.62,.36,.08)').replace('GLOW', '.42 + .5 * smoothstep(0., 1., vW)')));
  const g = new THREE.Group(), metal = solid(`varying vec3 vN; ${WP} void main(){ vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, 'varying vec3 vN; void main(){ gl_FragColor = vec4(applyHaze(skin(normalize(vN), vWp, vec3(.05), .6), vWp), 1.); }');
  g.add(rods, balls, new THREE.Mesh(new THREE.CylinderGeometry(6, 11, 9, 8).translate(0, 4.5, 0), metal), new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 200, 6).translate(0, 100, 0), metal)); return g;
}

/** Nine rooms with sides 1, 1, 2, 3 and so on to 34. They turn one after another, and for a while the spiral on them is broken. */
function golden() {
  const F = [1, 1, 2, 3, 5, 8, 13, 21, 34], sq: { x: number; y: number; s: number; q: number }[] = []; let x0 = 0, y0 = 0, x1 = 1, y1 = 1; sq.push({ x: .5, y: .5, s: 1, q: 0 });
  for (let i = 1; i < 9; i++) { const s = F[i], d = i % 4; let x = 0, y = 0; if (d === 1) { x = x1; y = y1 - s; x1 += s; } else if (d === 2) { x = x1 - s; y = y1; y1 += s; } else if (d === 3) { x = x0 - s; y = y0; x0 -= s; } else { x = x0; y = y0 - s; y0 -= s; } sq.push({ x: x + s / 2, y: y + s / 2, s, q: d }); }
  // The bounding rectangle is 34 by 55; stand it on its short side
  const tall = y1 - y0 > x1 - x0, k = 94 / Math.max(x1 - x0, y1 - y0), g = new THREE.Group(), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const mat = (s: number, i: number, q: number) => solid(`varying vec3 vP, vN, vO; ${WP} void main(){ vP = position; vO = normal; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `uniform float uTurn; varying vec3 vP, vN, vO; void main(){ vec3 N = normalize(vN); float S = ${s.toFixed(2)}; vec2 p = vP.xy / S; vec3 gold = vec3(1.,.60,.20); vec3 o = skin(N, vWp, vec3(.058,.047,.034), .62); float fw = fwidth(p.x) + fwidth(p.y);
      if(abs(vO.z) > .5){ float b = .5 - max(abs(p.x), abs(p.y)), rim = smoothstep(.012 + fw, .006, b); vec2 c = ${['vec2(.5,-.5)', 'vec2(-.5,-.5)', 'vec2(-.5,.5)', 'vec2(.5,.5)'][[2, 2, 1, 0, 3][i === 0 ? 0 : q === 0 ? 4 : q]]}; float r = distance(p, c), arc = smoothstep(.016 + fw * 1.4, .008, abs(r - 1.)), run = pow(fract(atan(p.y - c.y, p.x - c.x) / 6.283 * 4. - uTime * .12 - ${(i * .13).toFixed(2)}), 5.);
        vec2 at = vP.xy / 2.4, id = floor(at), f = fract(at), w = fwidth(at); float win = mix(step(.10, f.x) * step(f.x, .90) * step(.22, f.y) * step(f.y, .84), .5, smoothstep(.3, .9, max(w.x, w.y))), on = step(.62, hash2(id + ${i * 7}.)) * (.35 + .65 * step(.3, fract(hash2(id + 4.) * 7. + uTime * .02))), inside = smoothstep(1.01, .99, r);
        o += gold * (rim * .55 + arc * (.95 + run * 2.4)) + mix(vec3(.10,.42,.60), vec3(1.,.56,.24), inside) * win * on * (.12 + .26 * inside); }
      else { vec2 at = vec2(abs(vO.x) > .5 ? vP.y : vP.x, vP.z) / 2.4, f = fract(at), w = fwidth(at); o += vec3(1.,.62,.30) * mix(step(.80, hash2(floor(at))) * step(.15, f.x) * step(.15, f.y), .12, smoothstep(.3, .9, max(w.x, w.y))) * .34; }
      o += gold * uTurn * .05; gl_FragColor = vec4(applyHaze(o, vWp), 1.); }`, { uniforms: { uTurn: { value: 0 } } });
  const rooms = sq.map((q, i) => { const s = q.s * k, m = new THREE.Mesh(new THREE.BoxGeometry(s * .985, s * .985, 24 + (8 - i) * 1.6), mat(s, i, q.q)); m.position.set((q.x - cx) * k, (q.y - cy) * k + 48, 0); g.add(m); return m; }); if (!tall) { const inner = new THREE.Group(); inner.add(...rooms.map((m) => { m.position.y -= 48; return m; })); inner.rotation.z = Math.PI / 2; inner.position.y = 48; g.add(inner); }
  return { group: g, update(t: number) { rooms.forEach((m, i) => { const c = (t * .1 + 100 - i * .045) % 5, n = Math.floor(c), f = c - n, e = n < 4 ? THREE.MathUtils.smootherstep(f, .1, .8) : 0, a = (n % 4 + e) * Math.PI / 2, b = Math.sin(e * Math.PI); m.rotation.z = a; const s = 1 - .30 * b; m.scale.set(s, s, 1 + b * .25); (m.material as THREE.ShaderMaterial).uniforms.uTurn.value = b; }); } };
}

/** Barnsley's fern: one leaf of light from four small rules, chosen by chance many thousand times. */
function fern(light: boolean) {
  const { h } = formAt('fern'), n = light ? 9000 : 34000, r = rng(157), p: number[] = [], d: number[] = []; let x = 0, y = 0;
  for (let i = -20; i < n; i++) { const k = r(); [x, y] = k < .01 ? [0, .16 * y] : k < .86 ? [.85 * x + .04 * y, -.04 * x + .85 * y + 1.6] : k < .93 ? [.2 * x - .26 * y, .23 * x + .22 * y + 1.6] : [-.15 * x + .28 * y, .26 * x + .24 * y + .44]; if (i >= 0) { const f = i % 5; p.push(x / 10, y / 10, (r() - .5) * .02); d.push(f, r()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), h * .75);
  return new THREE.Points(g, glow({ blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uPx: { value: 1 } }, vertexShader: `attribute vec2 aD; uniform float uTime, uPx; varying vec3 vC; ${NOISE}
    void main(){ float big = aD.x < 2.5 ? 1. : .5 + .06 * aD.x, a = aD.x < 2.5 ? .5 : aD.x * 2.3, y = position.y, lean = aD.x < 2.5 ? .10 : .42; float bend = (lean + .05 * sin(uTime * .31 + aD.x)) * y * y, flick = .012 * sin(uTime * .9 + y * 7. + position.x * 5.) * (.3 + y);
      vec3 q = vec3(position.x + flick, y * (1. - bend * .3), position.z + bend + abs(position.x) * .16) * big * ${h.toFixed(1)}; q.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xz; q.y += 4.; vec4 e = modelViewMatrix * vec4(q, 1.); float L = -e.z, run = pow(fract(y * .9 + abs(position.x) * 1.6 - uTime * .07), 7.);
      vC = mix(vec3(.03,.42,.14), vec3(.42,1.,.40), clamp(run + abs(position.x) * 1.2, 0., 1.)) * (.40 + run * 1.7 + step(.985, aD.y) * 1.3) * exp(-L * .0016) * smoothstep(3., 12., L); float s = uPx * .30 / max(L, 1.); vC *= clamp(s / 1.5, .35, 1.); gl_PointSize = clamp(s, 1.5, 9.); gl_Position = projectionMatrix * e; }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }' }));
}

/** All eight. Each is drawn only from closer than the haze would hide it. */
export function makeForms(light: boolean) {
  const group = new THREE.Group(), gold = golden(), leaf = fern(light), all: [FormId, THREE.Object3D][] = [['mandelbrot', mandelbrot()], ['julia', julia(light)], ['seed', seed(light)], ['koch', koch(light)], ['sierpinski', sierpinski(light)], ['fourth', fourth(light)], ['golden', gold.group], ['fern', leaf]];
  for (const [id, o] of all) { const f = formAt(id); o.position.set(f.x, 0, f.z); o.traverse((m) => { const q = m as THREE.Mesh; if (q.geometry && id !== 'mandelbrot' && id !== 'golden') { q.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, f.h / 2, 0), f.h / 2 + 34); } if (id !== 'mandelbrot') m.layers.set(NO_REFLECT); }); group.add(o); }
  gold.group.rotation.y = -.35;
  return { group, points: leaf, update(t: number, eye: THREE.Vector3) { const far = light ? 420 : 620; for (const [id, o] of all) { const f = formAt(id); o.visible = Math.hypot(eye.x - f.x, eye.z - f.z) < far; } if (gold.group.visible) gold.update(t); } };
}
