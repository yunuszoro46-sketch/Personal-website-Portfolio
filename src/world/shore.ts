import * as THREE from 'three';
import { LIMIT } from '../core/city';
import { rng } from '../core/math';
import { HAZE, NOISE, shared } from './atmosphere';

/**
 * South of the city everything runs to one point: a wall of buildings, a park, the road, the beach, the sea.
 * All of it keeps going until it is too small to see.
 */
const END = 6200, Z0 = LIMIT + 12, FAR = 'vec3 thin(vec3 c, vec3 wp, float k){ vec3 d = wp - cameraPosition; float L = length(d); d /= L; vec3 h = hazeColor(vec3(d.x, .02, d.z)); return mix(c, h, 1. - exp(-max(L - 120., 0.) * k)); }';
const shader = (vertex: string, fragment: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: vertex, fragmentShader: `varying vec3 vWp; uniform float uTime; ${NOISE}${HAZE}${FAR} ${fragment}`, ...more });
/** Spread along z so that the picture stays equally full all the way to the end. */
const along = (u: number) => Z0 + 700 * (Math.pow((END - Z0) / 700 + 1, u) - 1);
const instanced = (base: THREE.BufferGeometry, n: number, attrs: Record<string, number[]>, m: THREE.Material) => {
  const q = new THREE.InstancedBufferGeometry(); q.index = base.index; for (const k of ['position', 'normal']) if (base.attributes[k]) q.setAttribute(k, base.attributes[k]);
  for (const [k, v] of Object.entries(attrs)) q.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), v.length / n)); q.instanceCount = n; const o = new THREE.Mesh(q, m); o.frustumCulled = false; return o;
};

function land(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(262, END - Z0, 1, 60).rotateX(-Math.PI / 2).translate(29, 0.14, (END + Z0) / 2);
  return new THREE.Mesh(g, shader('varying vec3 vWp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `void main(){
    vec2 p = vWp.xz; float L = distance(vWp, cameraPosition), near = smoothstep(420., 30., L), w = fwidth(p.x);
    float mow = vnoise(p * .035), blade = vnoise(p * 1.7), tuft = fbm(p * .16); vec3 c = mix(vec3(.003,.020,.013), vec3(.014,.058,.024), smoothstep(.3,.75,mow * .6 + tuft * .5)) * (.75 + .5 * mix(.5, blade, near));
    // Small lakes that hold the sky
    float lake = fbm(p * vec2(.017, .0105) + 21.) - .60, inPark = smoothstep(16., 26., p.x) * smoothstep(122., 108., p.x), deep = smoothstep(0., .012, lake) * inPark; vec3 V = normalize(vWp - cameraPosition); vec3 up = hazeColor(vec3(V.x, abs(V.y) + .12, V.z));
    c = mix(c, vec3(.16,.15,.07), smoothstep(-.022, -.004, lake) * inPark * .6); c = mix(c, vec3(.010,.060,.19) + up * .35 + vec3(.5,.8,1.) * step(.965, vnoise(p * vec2(1.1, .4) + uTime * .25)) * near * .8, deep);
    // Paths across the grass
    float path = min(abs(p.x - 70. - 26. * sin(p.y * .011)), abs(fract(p.y / 210. + .06 * sin(p.x * .04)) - .5) * 210.); c = mix(c, vec3(.115,.090,.062), smoothstep(1.3 + w, 1., path) * (1. - deep));
    // The boulevard goes on as a plain road with a few late cars on it
    float r = abs(p.x); vec3 road = vec3(.012,.013,.017) + .008 * blade; road += vec3(.9,.72,.4) * .30 * smoothstep(.16 + w, .10, abs(r - .0)) * step(.5, fract(p.y / 9.)) / (1. + w * 5.); road += vec3(.6) * .10 * smoothstep(.2 + w, .1, abs(r - 8.4));
    float side = sign(p.x), lane = step(4.2, r), run = p.y / 46. + side * uTime * (.36 + .07 * lane) + lane * .37, id = floor(run), f = (fract(run) - .5) * 46.; float lx = r - (lane > .5 ? 6.2 : 2.2), on = step(.45, hash2(vec2(id, side * 3. + lane)));
    float lamp = exp(-(pow(abs(abs(lx) - .55), 2.) + f * f * .12) * 5.) * on; road += (side < 0. ? vec3(1.,.05,.03) : vec3(1.,.86,.62)) * lamp * 1.6; road += vec3(1.,.7,.4) * exp(-(lx * lx + pow(f - 5., 2.) * .06) * .7) * on * .10 * step(0., side);
    c = mix(c, road, smoothstep(9.4 + w, 9.2, r)); c = mix(c, vec3(.13,.115,.095), smoothstep(1.1 + w, .9, abs(r - 10.6)) * .8);
    // Beach: dry sand, footprints, then sand the sea has just left
    float edge = -56. + 1.6 * sin(p.y * .023) + 2.4 * (tuft - .5), wash = -93. + 5. * sin(p.y * .012 + uTime * .23) + 4. * vnoise(vec2(p.y * .05, uTime * .1)); float beach = smoothstep(edge + .6, edge - .6, p.x);
    vec3 s = vec3(.36,.225,.135) * (.62 + .5 * tuft + .22 * (blade - .5) * near); s *= 1. - .35 * smoothstep(.62,.8,vnoise(p * .9)) * near; float wet = smoothstep(wash + 7., wash - 1., p.x); s = mix(s, vec3(.060,.045,.045) + up * .5, wet);
    float lace = smoothstep(.5,.72,vnoise(p * .45 + uTime * .1) * .6 + vnoise(p * 1.4) * .4); s += vec3(.75,.88,1.) * smoothstep(1.6, 0., abs(p.x - wash)) * (.35 + lace) * .8; c = mix(c, s, beach);
    c = mix(c, c * .25, smoothstep(118., 128., p.x)); gl_FragColor = vec4(thin(c, vWp, .00016), 1.); }`));
}

function sea(light: boolean): THREE.Mesh {
  const nx = light ? 130 : 260, nz = light ? 110 : 200, g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = 0.5 - p.getX(i), v = p.getY(i) + 0.5; p.setXYZ(i, -88 - 4300 * Math.pow(u, 3.1), 0, along(v)); }
  const WAVE = `float swell(vec2 q, out float crest){ float s = -88. - q.x, bend = sin(q.y * .011 + s * .006) * 1.5 + sin(q.y * .0043 - 1.) * 2.2 + sin(q.y * .031 + s * .02) * .5, ph = s * .135 + bend + uTime * .62; float k = .5 + .5 * sin(ph + .55 * sin(ph)); crest = pow(k, 5.); float a = smoothstep(2., 34., s) * (1. + 2.4 * exp(-s * .010)); return crest * a * 1.35 + sin(q.x * .05 + uTime * .5) * sin(q.y * .04) * .3 * smoothstep(20., 200., s); }`;
  return new THREE.Mesh(g, shader(`varying vec3 vWp; varying float vC; uniform float uTime; ${WAVE} void main(){ vec3 q = position; float c; q.y = .25 + swell(q.xz, c); vC = c; vWp = q; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`, `varying float vC; ${WAVE} void main(){
    vec2 p = vWp.xz; float L = distance(vWp, cameraPosition), s = -88. - p.x, near = smoothstep(900., 40., L), c0, c1, c2; float h = swell(p, c0), hx = swell(p + vec2(1., 0.), c1), hz = swell(p + vec2(0., 2.), c2);
    float r1 = vnoise(p * vec2(.32,.11) + vec2(uTime * .5, 0.)), r2 = vnoise(p * vec2(.9,.4) - uTime * .4); vec3 N = normalize(vec3(h - hx + (r1 - .5) * .5 * near, 1., (h - hz) * .5 + (r2 - .5) * .45 * near)), V = normalize(vWp - cameraPosition);
    float fr = pow(max(1. - max(dot(N, -V), 0.), 0.), 4.); vec3 R = reflect(V, N); R.y = abs(R.y); vec3 sky = hazeColor(R);
    vec3 c = mix(vec3(.030,.20,.30), vec3(.005,.045,.19), smoothstep(0., 170., s)); c = mix(c, vec3(.003,.014,.075), smoothstep(150., 1500., s)); c *= .55 + 1.1 * vC + .35 * r1; c += vec3(.03,.24,.34) * smoothstep(.3,.9,c0) * exp(-s * .004) * .7;
    c = mix(c, sky * vec3(.55,.75,1.25), fr * .62);
    // Foam: the crest itself, and the lace it drags behind it
    float n = vnoise(p * vec2(.55,.30) + uTime * .06) * .55 + vnoise(p * vec2(1.7,1.1)) * .45, long_ = vnoise(vec2(p.y * .011, floor((s * .135 + uTime * .62) / 6.283) * 3.7)); float gate = smoothstep(.34, .58, long_ + .25 * exp(-s * .012));
    float foam = smoothstep(.55, .92, c0 + (n - .5) * .9) * gate + smoothstep(.12, .6, c0) * smoothstep(.52,.70,n) * .55 * gate + smoothstep(16., 0., s) * smoothstep(.42,.62,n); foam *= smoothstep(1500., 200., s);
    c = mix(c, vec3(.50,.68,.86), clamp(foam, 0., 1.) * mix(.55, .85, near));
    vec2 g = floor(p * vec2(.12,.05)); float t = hash2(g), tw = pow(max(sin(uTime * (.6 + t) + t * 60.), 0.), 24.); vec2 q = fract(p * vec2(.12,.05)) - .5; c += vec3(.8,.93,1.) * step(.93, t) * tw * exp(-length(q * vec2(8.,20.)) * 1.6) * 5. * smoothstep(30., 100., s);
    vec3 far = hazeColor(vec3(V.x, .02, V.z)); gl_FragColor = vec4(mix(c, far * .55 + vec3(.0,.006,.03), smoothstep(700., 4200., L) * .62), 1.); }`, { side: THREE.DoubleSide }));
}

/** Buildings on top of buildings, all the way up. */
function wall(light: boolean): THREE.Mesh {
  const r = rng(3131), pos: number[] = [], size: number[] = [], rows = light ? 22 : 31, step = light ? 1.5 : 1;
  let n = 0, z = Z0 + 6;
  while (z < END) { const k = 1 + (z - Z0) / 900, w = 15 * k * step; for (let j = 0; j < rows; j++) { const up = j * 20 * (light ? 1.4 : 1); pos.push(143 + j * 10.5 + r() * 9, up - 6, z + (r() - 0.5) * w * 0.6, r()); size.push(15 + r() * 12, 26 + r() * r() * 66 * (1 - j / rows * 0.4), w * (0.65 + r() * 0.45)); n++; } z += w; }
  const back = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  return instanced(back, n, { iPos: pos, iSize: size }, shader('attribute vec4 iPos; attribute vec3 iSize; varying vec3 vWp, vL, vN; varying float vS, vH; void main(){ vL = position * iSize; vN = normal; vS = iPos.w; vH = position.y; vWp = iPos.xyz + vL; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }', `varying vec3 vL, vN; varying float vS, vH; void main(){
    bool sideX = abs(vN.x) > .5; vec2 p = vec2(sideX ? vL.z : vL.x, vL.y) / vec2(1.9, 2.7), i = floor(p), f = fract(p), fw = fwidth(p); float lod = smoothstep(.3, 1., max(fw.x, fw.y)), glass = step(.28, f.x) * step(f.x, .80) * step(.30, f.y) * step(f.y, .84); if(abs(vN.y) > .5) glass = 0.;
    vec3 brick = vS < .34 ? vec3(.115,.060,.042) : vS < .58 ? vec3(.135,.085,.058) : vS < .76 ? vec3(.105,.032,.042) : vS < .9 ? vec3(.040,.060,.105) : vec3(.12,.11,.115); brick *= .7 + .6 * fract(vS * 77.);
    float rise = smoothstep(0., 1., vH), lit = abs(vN.y) > .5 ? .95 : sideX ? .60 : .24; vec3 c = brick * (.22 + lit * rise) * (.85 + .3 * vnoise(vL.zy * .4)); c += vec3(.55,.055,.05) * (sideX ? .11 : .20) * rise * (1. - abs(vN.y)); // the red horizon on the west side
    float on = step(.80, hash2(i + floor(vS * 900.))), warm = hash2(i + 3.); vec3 pane = mix(vec3(.006,.010,.020), mix(vec3(1.,.60,.26), vec3(.75,.86,1.), step(.8, warm)) * .85, on); c = mix(c, mix(pane, vec3(.16,.105,.060), lod), glass * (1. - lod) + lod * .36 * (1. - abs(vN.y)));
    // One great patch of the wall is not wall: the windows there show a morning sky
    float patch_ = 1. - smoothstep(.55, 1., length((vWp.zy - vec2(2050., 235.)) / vec2(620., 150.)) + (vnoise(vWp.zy * .012) - .5) * .8); float cloud = fbm(vWp.zy * vec2(.006,.013) + 3.); c = mix(c, (mix(vec3(.025,.13,.46), vec3(.62,.80,1.), smoothstep(.42,.72,cloud)) * .8) * (.45 + .55 * glass + .3 * lod), patch_ * .88);
    gl_FragColor = vec4(thin(c, vWp, .00016), 1.); }`));
}

/** A ceiling of round clouds, blue above and red below, that shrinks to the same point. */
function clouds(light: boolean): THREE.Mesh {
  const r = rng(909), a: number[] = [], b: number[] = []; let n = 0; const many = light ? 110 : 230;
  for (let i = 0; i < many; i++) {
    const u = (i + r()) / many, z = along(Math.pow(u, 0.85)) - 90, k = 1 + (z - Z0) / 2100, x = 330 - r() * (820 - 330 * u), y = 505 + r() * 120 + Math.max(0, x) * 0.32, s = (26 + r() * r() * 52) * k, puffs = 6 + Math.floor(r() * 7);
    for (let j = 0; j < puffs; j++) { const an = r() * 6.28, d = Math.sqrt(r()) * s * 1.5, q = s * (0.42 + r() * 0.62) * (1 - d / (s * 2.6)); a.push(x + Math.cos(an) * d * 1.25, y + q * 0.35 + r() * s * 0.5 * (1 - d / (s * 1.7)), z + Math.sin(an) * d, r()); b.push(q); n++; }
  }
  return instanced(new THREE.IcosahedronGeometry(1, light ? 1 : 2), n, { iPos: a, iR: b }, shader(`attribute vec4 iPos; attribute float iR; uniform float uTime; varying vec3 vWp, vN; varying float vS; void main(){ vec3 n = normalize(position); vS = iPos.w; float s = iPos.w * 40.; float bump = sin(n.x * 5. + s) * sin(n.y * 6. + s * 1.7) * sin(n.z * 5.5 + s * .6) * .16 + sin(n.x * 11. + s * 2.) * sin(n.z * 12. - s) * sin(n.y * 10.) * .07; vec3 p = n * (1. + bump); p.y *= p.y < 0. ? .42 : .82; vN = normalize(n + vec3(0., p.y < 0. ? -.5 : 0., 0.)); vWp = iPos.xyz + p * iR; vWp.x += sin(uTime * .02 + s) * 6.; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`, `varying vec3 vN; varying float vS; void main(){
    vec3 N = normalize(vN), q = vWp * .045; float a = vnoise(q.xz + q.y), b = vnoise(q.zy * 2.3 + q.x * 1.7), c0 = vnoise(q.xy * 5. + q.z * 3.); float knob = a * .5 + b * .32 + c0 * .18; N = normalize(N + (vec3(a, b, c0) - .5) * 1.1);
    float top = smoothstep(-.25, .95, N.y + (knob - .5) * .9), low = smoothstep(.15, -.75, N.y + (knob - .5) * .7); float rim = pow(max(1. - abs(dot(normalize(cameraPosition - vWp), normalize(vN))), 0.), 2.5);
    vec3 c = mix(vec3(.010,.020,.060), vec3(.20,.36,.62), top * top) + vec3(.42,.52,.62) * pow(top, 5.) * .55; c = mix(c, vec3(.120,.040,.050) * (.20 + knob * .9), low * .80); c += vec3(.30,.13,.09) * rim * low * .3 + vec3(.10,.20,.36) * rim * top * .4;
    gl_FragColor = vec4(thin(c, vWp, .00012), 1.); }`));
}

/** Trees in the park and small people on the sand, both flat and turned to you. */
function life(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(66), plane = new THREE.PlaneGeometry(2, 2), trees: number[] = [], folk: number[] = [], nt = light ? 700 : 1900, nf = light ? 160 : 420;
  for (let i = 0; i < nt; i++) { const z = along(r()), side = r(), rowed = r() < 0.4, x = side < 0.8 ? 17 + (rowed ? r() * 6 : r() * 100) : -14 - r() * 38; trees.push(x, 0, z, 2.2 + r() * r() * 4.6); }
  for (let i = 0; i < nf; i++) folk.push(-60 - r() * 28, 0, along(Math.pow(r(), 1.2)), 0.8 + r() * 0.25);
  const card = (grow: string) => `attribute vec4 iP; varying vec2 vUv; varying float vS; varying vec3 vWp; void main(){ vUv = position.xy; vS = fract(iP.x * 7.13 + iP.z * 1.37); vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec2 k = ${grow}; vWp = iP.xyz + r * position.x * k.x + vec3(0., (position.y + 1.) * k.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`;
  g.add(instanced(plane, nt, { iP: trees }, shader(card('vec2(iP.w, iP.w * .95)'), `varying vec2 vUv; varying float vS; void main(){ vec2 p = vUv - vec2(0., .22); float n = vnoise(p * 3.4 + vS * 70.), m = vnoise(p * 9. + vS * 30.), d = length(p * vec2(1., 1.18)) - .56 - (n - .5) * .55 - (m - .5) * .22; float trunk = abs(vUv.x) - .05; if(d > 0. && (trunk > 0. || vUv.y > .1)) discard;
    float up = smoothstep(-.4, .8, p.y + (m - .5) * .9); vec3 c = d > 0. ? vec3(.012,.008,.006) : mix(vec3(.002,.008,.007), mix(vec3(.013,.046,.020), vec3(.14,.055,.022), step(.86, vS)), up * (.35 + m)); c += vec3(.30,.04,.03) * smoothstep(-.12, 0., d) * step(p.x, 0.) * .4 * step(d, 0.); gl_FragColor = vec4(thin(c, vWp, .00016), 1.); }`)));
  g.add(instanced(plane, nf, { iP: folk }, shader(card('vec2(.55, .92) * iP.w'), 'varying vec2 vUv; varying float vS; void main(){ vec2 p = vUv; float d = min(length(p * vec2(1., 1.7) - vec2(0., 1.36)) - .24, max(abs(p.x) - .30 + .12 * p.y, max(p.y - .62, -p.y - .1))); d = min(d, max(abs(abs(p.x) - .15 - .05 * sin(uTime * 2. + vS * 40.)) - .10, max(p.y, -p.y - 1.))); if(d > 0.) discard; vec3 c = p.y > .62 ? vec3(.10,.055,.035) : vec3(hash1(vS * 3.), hash1(vS * 7.), hash1(vS * 11.)) * .16; gl_FragColor = vec4(thin(c, vWp, .00016), 1.); }')));
  return g;
}

export function makeShore(light: boolean) {
  const group = new THREE.Group(); group.add(land(), sea(light), wall(light), clouds(light), life(light)); for (const o of group.children) o.frustumCulled = false;
  const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  return { group, update(cam: THREE.Vector3) { shared.uShore.value = smooth((cam.z - 520) / 420) * smooth((1000 - cam.x) / 300); group.visible = cam.z > 250; } };
}
