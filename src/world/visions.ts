import { dipAt, openSea } from '../core/planet';
import * as THREE from 'three';
import { rng } from '../core/math';
import { NOISE, NO_REFLECT, shared } from './atmosphere';
import { WATCH } from './omens';

/**
 * Weather that belongs to one place each: a watching star over the sea, a volcano and a giant planet beyond the desert, a red aurora
 * over the snow, and in the storm real bolts with red sprites above them. Fire falls out of the sky now and then, and stars
 * always do. All of it keeps out of the north, where the black hole is.
 */
const SKY = 'vec4 sky(vec3 p){ return (projectionMatrix * vec4(mat3(viewMatrix) * p, 1.)).xyww; }';
const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
type Vision = { mesh: THREE.Mesh; on: THREE.IUniform<number>; ext: Record<string, THREE.IUniform> };

/** The horizon sinks as the camera climbs, and what stands on it sinks too. */
const dip = { value: 0 };
/** A picture that stands on the horizon at `deg` from north. `p.y` is height above it. `body` sets light `c` and cover `a`. */
function stand(deg: number, w: number, h: number, body: string, head = '', ext: Record<string, THREE.IUniform> = {}): Vision {
  const on = { value: 0 }, a = (deg * Math.PI) / 180, mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h + 0.06).translate(0, (h - 0.06) / 2, 0), new THREE.ShaderMaterial({
    ...over, side: THREE.DoubleSide, uniforms: { ...shared, uOn: on, uDip: dip, ...ext }, vertexShader: `uniform float uTurn, uDip; varying vec2 vP; ${SKY} void main(){ vP = position.xy; float s = sin(uTurn), c = cos(uTurn); gl_Position = sky(vec3(s + c * position.x, position.y - uDip, -c + s * position.x)); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime, uOn, uAge, uSeed; ${NOISE} ${head} void main(){ vec2 p = vP; vec3 c = vec3(0.); float a = 0., t = uTime; ${body}
      float k = uOn * pow(smoothstep(1., .55, abs(vP.x) / ${w.toFixed(3)}), 2.) * smoothstep(${h.toFixed(3)}, ${(h * 0.74).toFixed(3)}, vP.y); c = max(c, 0.); c /= 1. + .55 * max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * k, clamp(a, 0., 1.) * k); }`,
  })); (mesh.material as THREE.ShaderMaterial).uniforms.uTurn = { value: a };
  mesh.frustumCulled = false; mesh.renderOrder = -5; mesh.layers.set(NO_REFLECT); mesh.visible = false; return { mesh, on, ext };
}

/** One crooked line of light. `x` is how far across, `y` how far down it; every seed is another bolt. */
const BOLT = `float crook(float y, float s){ return (vnoise(vec2(y * 5., s)) - .5) * .20 + (vnoise(vec2(y * 17., s + 9.)) - .5) * .075 + (vnoise(vec2(y * 52., s + 21.)) - .5) * .026; }
float thread(float d, float w){ return w / (abs(d) + w) ; }`;

const seaEye = () => stand(232, 1.5, 1.06, /* glsl */ `
  // The watching star again, high over the water, and the other light low down under gold cloud
  vec2 q = p - vec2(0., .50); vec4 w = watch(q, t); c += w.rgb; a = w.a; float m = fbm(p * vec2(2.6, 11.) + vec2(t * .012, 0.)), n = fbm(p * vec2(5., 21.) - vec2(t * .02, 0.)), bank = smoothstep(.40, .72, m * .7 + n * .35 + .12 * exp(-abs(p.y - .16) * 9.)) * exp(-p.y * 2.4); vec3 gold = vec3(1.7,.86,.27);
  float lit = exp(-length((p - vec2(0., .03)) * vec2(.8, 1.7)) * 3.2); c = mix(c, vec3(.075,.030,.018) + gold * lit * (.35 + n * n * 2.2), bank * .8 * (1. - w.a)); a = max(a, bank * .7); c += (vec3(.30,.095,.032) + gold * .32 * lit) * exp(-p.y * 5.) * (.4 + m);
  c += vec3(3.,1.9,.85) * exp(-length((p - vec2(0., .030)) * vec2(1., 1.6)) * 26.) + vec3(1.2,.50,.13) * exp(-length(p * vec2(.55, 2.2)) * 3.4) * .7;`, WATCH);

const saturn = () => stand(118, 1.25, 1.12, /* glsl */ `
  vec2 q = p - vec2(.06, .50); float ti = -.30, s = sin(ti), cs = cos(ti); q = mat2(cs, -s, s, cs) * q; const float R = .345; float r = length(q) / R, z = sqrt(max(1. - r * r, 0.)), lat = q.y / R + z * .16;
  float band = vnoise(vec2(lat * 13., 3.)) * .5 + vnoise(vec2(lat * 41., 7.)) * .28 + .22 * vnoise(vec2(lat * 24. , q.x * 6. + t * .02)); vec3 gas = mix(vec3(.46,.23,.075), vec3(1.05,.72,.36), band); float day = smoothstep(-.30, .95, dot(vec3(q / R, z), normalize(vec3(.58,.42,.50))));
  float body = smoothstep(1., 1. - .006 / R, r); c = gas * (.03 + 1.25 * day) * body; a = body; c += vec3(.9,.45,.16) * exp(-max(r - 1., 0.) * 16.) * (1. - body) * .22;
  // The rings: thin lines, one wide gap, and the shadow of the planet across them
  vec2 e = vec2(q.x, q.y / .20); float w = length(e) / R, lines = .45 + .55 * vnoise(vec2(w * 62., 1.)) * (.6 + .4 * vnoise(vec2(w * 170., 4.))), ring = smoothstep(1.24, 1.30, w) * smoothstep(2.36, 2.30, w) * (1. - .92 * smoothstep(.045, .025, abs(w - 1.97))) * mix(.45, 1., smoothstep(1.5, 1.6, w)), front = step(q.y, 0.); ring *= mix(1. - body, 1., front);
  float shade = 1. - .85 * smoothstep(.05, -.05, abs(q.y + q.x * .35 - .02) - .16 * R) * step(q.x, -.8 * R) * (1. - front); vec3 rc = mix(vec3(.62,.36,.15), vec3(1.15,.85,.52), lines) * lines * shade; c = mix(c, rc, ring * .85); a = max(a, ring * .8); c *= 1. - .5 * body * (1. - ring) * smoothstep(.035, .0, abs(q.y - .055)) ;
  // The field in front of it is burning
  float up = p.y, f = fbm(vec2(p.x * 9., up * 7. - t * .32)), g = fbm(vec2(p.x * 26., up * 15. - t * .7)), h = .035 + .10 * f * f + .05 * g, fire = smoothstep(h + .03, h * .25, up); c = mix(c, mix(vec3(1.0,.17,.02), vec3(2.1,1.0,.26), smoothstep(h, 0., up)) * (.35 + g), fire); a = max(a, fire * .9); c += vec3(1.1,.30,.06) * exp(-up * 7.5) * .55 * (.5 + f);
  float smoke = fbm(vec2(p.x * 2.6 - t * .01, up * 5. - t * .03)); smoke = smoothstep(.46, .72, smoke) * exp(-up * 2.6); c = mix(c, vec3(.17,.050,.018) * (1. + 2. * exp(-up * 6.)), smoke * .75); a = max(a, smoke * .7);
  vec2 b = vec2(p.x * 40., up * 34. - t * (1.1 + .3 * sin(p.x * 5.))), id = floor(b); float sp = hash2(id); c += vec3(2.,.8,.2) * step(.955, sp) * smoothstep(.32, 0., length(fract(b) - .5 + .25 * sin(t + sp * 50.))) * exp(-up * 3.);`);

const volcano = () => stand(158, 0.86, 1.08, /* glsl */ `
  float y = p.y, top = .070, w = .028 + .34 * pow(max(y - top, 0.), .86), sway = .05 * (y - top) * sin(y * 3. + 1.) , x = p.x - sway, n = fbm(vec2(x * 7., y * 5. - t * .045)), m = fbm(vec2(x * 17., y * 13. - t * .11) + n * 1.7), edge = abs(x) - w * (.72 + .62 * n);
  float ash = smoothstep(.035, -.05, edge) * smoothstep(top - .012, top + .02, y), bulge = clamp(.5 - edge * 3.2 + (m - .5) * 1.4, 0., 1.); vec3 soot = mix(vec3(.010,.009,.011), vec3(.105,.078,.070), bulge * m * 1.6); c = soot * ash; a = ash * .97;
  c += vec3(1.8,.52,.10) * exp(-(y - top) * 11.) * ash * (.25 + 1.4 * m * m) + vec3(1.1,.34,.07) * exp(-length((p - vec2(.24, .02)) * vec2(1., 2.4)) * 5.) * .55 * (1. - ash * .6);
  // A net of bolts round the column. Each one glows up and dies away on its own clock
  for(int i = 0; i < 7; i++){ float f = float(i), beat = t * (.28 + .07 * f) + f * 3.7, id = floor(beat), ph = fract(beat), seed = f * 17. + id * 5.3, on = exp(-ph * 4.5) * smoothstep(0., .05, ph) + .20 * exp(-abs(ph - .45) * 16.), side = hash1(seed) - .5, y1 = .30 + .66 * hash1(seed + 2.), sp = (y - top) / (y1 - top); if(sp < 0. || sp > 1.) continue;
    float path = side * 1.9 * w * (.35 + .65 * sin(sp * 2.6)) + crook(y * 1.6, seed) * (.35 + sp) * .75, d = x - path; vec3 hue = mix(vec3(.70,.62,1.), vec3(1.,.90,.80), hash1(seed + 4.)); c += hue * (thread(d, .0011) * 2.1 + thread(d, .012) * .16) * on * smoothstep(1., .8, sp);
    for(int j = 0; j < 2; j++){ float g = float(j), y0 = mix(top, y1, .3 + .4 * hash1(seed + g + 6.)), k = (y - y0) / .16; if(k > 0. && k < 1.){ float d2 = d - (hash1(seed + g + 8.) - .5) * .55 * (y - y0) * 1.8 - crook(y * 2.4, seed + g + 3.) * k * .5; c += hue * thread(d2, .0008) * 1.1 * on * (1. - k); } } c += vec3(.30,.24,.50) * ash * exp(-abs(d) * 12.) * on * .32 * m; }
  c += vec3(1.8,.95,.30) * step(.985, hash2(floor(p * 150.) + floor(t * 1.3))) * exp(-abs(edge) * 26.) * smoothstep(.55, .1, y) * .5;
  // The mountain itself, with fire running down
  float hill = top * (1. - pow(min(abs(p.x) / .20, 1.), .8)) + .006 * n, rock = smoothstep(.003, -.003, y - hill); float lava = smoothstep(.012, .0, abs(p.x - .03 * sin(y * 70.) - (hash1(floor(p.x * 26.)) - .5) * .02)) * exp(-(top - y) * 20.) + .8 * smoothstep(.70, .86, vnoise(vec2(p.x * 95., y * 60. + t * .15))) * smoothstep(0., top, y);
  c = mix(c, vec3(.012,.008,.008) + vec3(2.,.50,.06) * lava, rock); a = max(a, rock); c += vec3(2.4,1.1,.3) * exp(-length((p - vec2(0., top + .004)) * vec2(1., 1.7)) * 58.);`, BOLT);

const aurora = () => stand(296, 1.9, 1.35, /* glsl */ `
  // Three curtains, each hung from a folded rail. Where a fold turns its edge to you the light is deeper
  for(int i = 0; i < 3; i++){ float f = float(i), x = p.x * (1. + .25 * f) + f * 2.1, sway = t * (.030 + .012 * f), fold = sin(x * 2.3 + sway * 3.) * .5 + sin(x * 5.1 - sway * 4. + f) * .28 + .5 * (vnoise(vec2(x * 1.7 + sway, f)) - .5), base = .15 + .11 * f + .085 * fold, h = p.y - base, turn = abs(cos(x * 2.3 + sway * 3.) * 1.15 + cos(x * 5.1 - sway * 4. + f) * 1.4), deep = 1. / (.55 + turn);
    float lift = x * 26. + fold * 9., ray = .10 + 1.35 * pow(vnoise(vec2(lift, t * .25 + f * 7.)), 1.8) * (.45 + .55 * vnoise(vec2(lift * 3.3, t * .5))), body = smoothstep(-.012, .018, h) * exp(-max(h, 0.) * (2.3 + 1.2 * f + ray)); float k = body * ray * deep * (.95 - .2 * f);
    c += mix(vec3(1.35,.10,.085), vec3(.62,.025,.075), smoothstep(.05, .55, h)) * k * 1.25 + vec3(1.2,.42,.22) * exp(-abs(h - .01) * 48.) * ray * deep * .55; }
  // Mountains under it, their snow the colour of the light
  float ridge = .035 + .105 * fbm(vec2(p.x * 2.6 + 4., 1.)) + .022 * vnoise(vec2(p.x * 21., 3.)), land = smoothstep(.003, -.003, p.y - ridge), n = vnoise(vec2(p.x * 34. + p.y * 40., p.y * 60.)), snow = smoothstep(.45, .7, n * .6 + (p.y / ridge) * .5); vec3 hill = mix(vec3(.012,.010,.016), vec3(.17,.045,.055), snow); c = mix(c, hill, land); a = max(a, land);`);

const sprites = () => stand(284, 1.0, 1.0, /* glsl */ `
  // Above a great strike the thin air lights up red for a moment: a bell, and long arms hanging from it
  float on = smoothstep(0., .10, uAge) * exp(-uAge * 1.5); if(on > .004){ for(int i = 0; i < 3; i++){ float f = float(i), s = hash1(uSeed + f * 7.), z = .075 + .085 * hash1(uSeed + f * 3. + 1.); vec2 q = (p - vec2((f - 1.) * .46 + (s - .5) * .26, .56 + .20 * s)) / z; float late = smoothstep(0., .25, uAge - s * .22);
      float shape = length(q * vec2(1.05, 1.9) + vec2(0., .10)), tex = fbm(q * vec2(3.2, 1.6) + s * 30.), bell = exp(-shape * shape * 2.6) * smoothstep(-.32, .30, q.y) * (.35 + 1.1 * tex), hang = 0.;
      for(int j = 0; j < 9; j++){ float g = float(j), h1_ = hash1(g * 3.7 + s * 70.), h2_ = hash1(g * 5.1 + s * 31.), x0 = (g - 4.) * .17 + (h1_ - .5) * .15, len = (.5 + 1.9 * h2_ * h2_) * (1. - .6 * abs(x0)), k = (.16 - q.y) / len; if(k < 0. || k > 1.) continue; float x = x0 * (1. - .22 * k) + (vnoise(vec2(q.y * 3.2, g + s * 40.)) - .5) * .10 * k + (vnoise(vec2(q.y * 13., g + s * 90.)) - .5) * .035; hang += exp(-abs(q.x - x) * (70. - 34. * k)) * (1. - k) * smoothstep(0., .12, k) * (.35 + .9 * h1_) * (.6 + .6 * vnoise(vec2(q.y * 22., g))); }
      float mine = .35 + .85 * hash1(s * 61.); c += (vec3(1.25,.075,.075) * (bell * .6 + hang * 1.15) + vec3(1.3,.50,.42) * hang * hang * .8) * on * late * mine; } c += vec3(.55,.030,.035) * exp(-length((p - vec2(0., .62)) * vec2(.9, 1.6)) * 3.) * on * .10; }`);

const strikeAt = () => stand(200, 0.75, 1.25, /* glsl */ `
  float on = exp(-uAge * 5.) + .55 * exp(-abs(uAge - .24) * 13.) * step(.12, uAge); if(on > .004){ float y = p.y, d = p.x - crook(y * .9, uSeed) * 1.5 * smoothstep(1.2, .2, y); vec3 hue = vec3(.74,.82,1.); c += hue * (thread(d, .0016) * 3. + thread(d, .02) * .16) * on;
    for(int i = 0; i < 6; i++){ float f = float(i), y0 = .25 + .8 * hash1(uSeed + f * 5.), len = .20 + .34 * hash1(uSeed + f * 2.), k = (y0 - y) / len; if(k > 0. && k < 1.){ float go = (hash1(uSeed + f * 9.) - .5) * 1.5, e = d - go * (y0 - y) - crook(y * 2.1, uSeed + f * 4.) * k * .9; c += hue * (thread(e, .0009) * 1.5 + thread(e, .010) * .06) * on * (1. - k); } }
    float cloud = fbm(vec2(p.x * 3., y * 4.) + uSeed); c += vec3(.42,.48,.72) * smoothstep(.55, 1.2, y) * cloud * cloud * exp(-abs(d) * 2.2) * on * 1.5; }`, BOLT);

/** Fire that falls. One burst high up, and hundreds of burning pieces that arc over and rain down with smoke behind them. */
function rainOfFire(light: boolean, on: THREE.IUniform<number>, uPx: THREE.IUniform<number>) {
  const N = light ? 160 : 420, T = light ? 8 : 16, r = rng(1945), v: number[] = [], w: number[] = [];
  for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, k = Math.pow(r(), 0.6), up = r(), size = r(); for (let j = 0; j < T; j++) { v.push(Math.cos(a) * k, Math.sin(a) * k * 0.55 + 0.22 * up, r() * 0.4); w.push(j / T, size, i / N); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uOn: on, uPx }, vertexShader: `attribute vec3 aW; uniform float uTime, uPx, uOn; varying vec3 vL; ${SKY} float h1(float x){ return fract(sin(x * 91.345 + 17.13) * 47453.545); } void main(){
      float turn = floor((uTime + 46.) / 71.), t = mod(uTime + 46., 71.) - 1., az = mix(1.0, 5.3, h1(mod(turn, 513.))), life = 7. + 6. * aW.y, b = max(t - aW.z * 1.6 - aW.x * (.55 + .5 * aW.y), 0.), open = 1. - exp(-b * 1.5); vec2 q = position.xy * (.62 * open + .035 * b) + vec2(0., .86) - vec2(0., b * b * .0085 + b * .012); q.x += .006 * sin(b * 5. + aW.z * 60.) * b * .3;
      vec3 F = vec3(sin(az), 0., -cos(az)), S = vec3(cos(az), 0., sin(az)); float fade = smoothstep(0., .15, b) * smoothstep(life, life * .55, t) * (1. - aW.x), head = step(aW.x, .001), k = fade * (head * 2.6 + .42 * (1. - aW.x)) * (.55 + .45 * h1(aW.z * 91. + floor(uTime * 7.) * .13)); vL = mix(vec3(1.2,.36,.07), vec3(1.6,1.25,.72), max(head, exp(-b * .9) * .8)) * k * uOn; gl_Position = sky(F + S * q.x + vec3(0., q.y, 0.)); gl_PointSize = max(uPx * (.0026 + .0022 * aW.y) * mix(1., 1.6, aW.x), 1.4); if(k < .004) gl_Position = vec4(2., 2., 2., 1.); }`, fragmentShader: 'varying vec3 vL; void main(){ gl_FragColor = vec4(vL * smoothstep(.5, .08, length(gl_PointCoord - .5)), 1.); }' }));
  m.frustumCulled = false; m.renderOrder = -4; m.layers.set(NO_REFLECT); return m;
}

/** Falling stars, each on its own clock: a thin wedge of light with the bright end in front. */
function fallingStars(light: boolean, on: THREE.IUniform<number>) {
  const n = light ? 16 : 34, r = rng(812), p: number[] = [], k: number[] = [], idx: number[] = []; for (let i = 0; i < n; i++) { const a = r(), b = r(); for (const [x, y] of [[0, -1], [0, 1], [1, 0]]) { p.push(x, y, i); k.push(a, b); } idx.push(i * 3, i * 3 + 1, i * 3 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uOn: on }, vertexShader: `attribute vec2 aK; uniform float uTime; varying vec3 vA; ${SKY} float h1(float x){ return fract(sin(x * 91.345 + 17.13) * 47453.545); } void main(){ float every = 5. + aK.x * 13., b = uTime / every + aK.y, id = mod(floor(b), 611.) * 1.7 + position.z * 7.3, go = .55 + 1.1 * h1(id + 5.), t = fract(b) * every / go, az = mix(.75, 5.53, h1(id)), el = .45 + .75 * h1(id + 1.);
      vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), s = normalize(cross(d, vec3(0., 1., 0.))), u = cross(s, d), dir = normalize(s * (h1(id + 2.) - .5) * 2.2 - u), side = cross(dir, d); float len = (.10 + .22 * h1(id + 3.)) * smoothstep(0., .5, t), at = t * .62; vec3 q = d + dir * (at - len * position.x) + side * position.y * .0016 * (1. + h1(id + 4.)); vA = vec3(position.x, smoothstep(0., .12, t) * smoothstep(1., .6, t), h1(id + 6.)); gl_Position = t < 1. ? sky(q) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'varying vec3 vA; uniform float uOn; void main(){ gl_FragColor = vec4(mix(vec3(.62,.82,1.2), vec3(1.2,.72,.36), step(.72, vA.z)) * pow(max(1. - vA.x, 0.), 2.2) * vA.y * uOn * 2.2, 1.); }' }));
  m.frustumCulled = false; m.renderOrder = -4; m.layers.set(NO_REFLECT); return m;
}

export function makeVisions(light: boolean, calm: boolean) {
  const group = new THREE.Group(), age = { value: 99 }, age2 = { value: 99 }, seed = { value: 1 }, watcher = seaEye(), planet = saturn(), mount = volcano(), red = aurora(), jelly = sprites(), bolt = strikeAt(), clear = { value: 1 }, uPx = { value: 800 };
  for (const [v, a] of [[jelly, age2], [bolt, age]] as const) { const u = (v.mesh.material as THREE.ShaderMaterial).uniforms; u.uAge = a; u.uSeed = seed; }
  const fire = rainOfFire(light, clear, uPx), stars = fallingStars(light, clear), all = [watcher, planet, mount, red, jelly, bolt]; for (const v of all) group.add(v.mesh); group.add(fire, stars);
  const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return {
    group, points: fire,
    /** A bolt somewhere in the sky, never in the north, and sometimes the red light far above it. Returns how far off it is, 0..1. */
    strike(random: () => number): number { if (calm) return random(); seed.value = Math.floor(random() * 400); age.value = 0; const far = random(), t = (bolt.mesh.material as THREE.ShaderMaterial).uniforms.uTurn; t.value = 1.05 + random() * 4.2; if (random() < 0.6) age2.value = -0.12; return far; },
    update(dt: number, cam: THREE.Vector3) {
      age.value += dt; age2.value += dt; dip.value = dipAt(cam.y); const desert = step(560, 900, cam.x) * (1 - openSea(cam.x, cam.z)), storm = shared.uStorm.value, snow = shared.uSnow.value; clear.value = (1 - snow * 0.5) * (1 - shared.uCloud.value * 0.45) * (1 - storm * 0.35);
      watcher.on.value = shared.uShore.value * 0.95; planet.on.value = desert; mount.on.value = desert * 0.95; red.on.value = step(0.15, 0.8, snow) * (1 - desert); jelly.on.value = age2.value < 5 ? step(0.2, 0.6, storm) : 0; bolt.on.value = age.value < 2 ? step(0.2, 0.6, storm) : 0;
      for (const v of all) v.mesh.visible = v.on.value > 0.01;
    },
  };
}
