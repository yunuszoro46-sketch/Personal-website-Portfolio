import * as THREE from 'three';
import { rng } from '../core/math';
import { MERGE } from '../core/space';
import { NOISE, NO_REFLECT, shared } from './atmosphere';

/**
 * Ten things to find in the sky, over the dome of `sky.ts`. They hang in ten places, and each universe deals them
 * to other places and mirrors every second one, so the same street has another sky each time you come back to it.
 */
const PLACES: [azimuth: number, height: number, size: number][] = [
  [340, 24, 0.17], [22, 25, 0.22], [60, 40, 0.24], [112, 25, 0.26], [204, 27, 0.33], [238, 27, 0.22], [310, 31, 0.23], [138, 52, 0.30], [200, 66, 0.34], [273, 26, 0.22],
];

const TO_SKY = 'vec4 sky(vec3 p){ vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * (modelMatrix * vec4(p, 1.)).xyz, 1.); return c.xyww; }';
/** How much of space shows through the weather here. */
const AIR = 'uniform float uTime, uCloud, uStorm, uSnow, uDusk, uCalm; float air(float y){ return smoothstep(.03, .28, y) * (1. - uCloud * .55) * (1. - uStorm * .5) * (1. - uSnow * .5) * (1. - uDusk * .3); } mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }';
const calmed = { value: 1 };

/** A flat picture in the sky. `main` sets `c` (light) and `a` (how much it covers) from `p`; `h` is its half height. */
function plate(w: number, h: number, body: string, head = ''): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...shared, uCalm: calmed },
    vertexShader: `varying vec2 vP; varying float vY; ${TO_SKY} void main(){ vP = position.xy; vY = normalize((modelMatrix * vec4(position, 1.)).xyz).y; gl_Position = sky(position); }`,
    fragmentShader: `varying vec2 vP; varying float vY; ${AIR} ${NOISE} ${head} void main(){ vec2 p = vP; vec3 c = vec3(0.); float a = 0., t = uTime * uCalm; ${body}
      vec2 e = abs(vP) / vec2(${w.toFixed(3)}, ${h.toFixed(3)}); float k = air(vY) * smoothstep(1., .72, e.x) * smoothstep(1., .72, e.y); c = max(c, 0.); c /= 1. + .62 * max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * k, clamp(a, 0., 1.) * k); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -7; return m;
}

/** A black hole drinking a star. */
const feeding = () => plate(1.5, 0.95, /* glsl */ `
  vec2 s = p - vec2(.62, .26), b = rot(-.42) * (p - vec2(-.68, -.18)); float r = length(s), an = atan(s.y, s.x); vec2 ring = vec2(cos(an), sin(an));
  // The star: boiling, too bright to look at, with arcs lifting off its edge
  float body = smoothstep(.405, .385, r), z = sqrt(max(1. - r * r / .16, 0.)), cell = fbm(s * 11. + t * .05), fine = fbm(s * 30. - t * .08), hair = fbm(ring * 5. + vec2(r * 3. - t * .10, t * .04));
  c += mix(vec3(1.5,.22,.02), vec3(2.6,1.35,.38), clamp(z * .75 + (cell - .45) * 1.5, 0., 1.)) * body * (.25 + .75 * z) * (.3 + 1.5 * fine * fine); a = body;
  c += (1. - body) * .6 * (vec3(1.5,.42,.07) * exp(-(r - .39) * mix(16., 4.5, smoothstep(.35,.7,hair))) * .95 + vec3(.55,.09,.02) * exp(-(r - .39) * 2.6) * .55 * (.4 + hair));
  // Its gas falls across in long threads and winds up on the disc
  vec2 q = p - vec2(.62, .26); float u = clamp(-(q.x * .95 + q.y * .32) / 1.15, 0., 1.4), mid = -.20 - .42 * sin(min(u, 1.) * 2.6) * .55, across = (q.y - q.x * .34) - (mid + .16 - u * .06), wide = mix(.26, .035, smoothstep(0., .85, u));
  float thread = fbm(vec2(across / wide * 3.2, u * 2.4 - t * .16)), stream = exp(-pow(across / wide, 2.) * 1.6) * smoothstep(.16, .38, u) * smoothstep(1.18, .95, u);
  c += mix(vec3(1.6,.52,.10), vec3(1.2,.75,.62), u) * stream * pow(thread, 1.6) * 3.4 * (1. - body);
  // The disc, blue hot, and two jets
  vec2 d = b * vec2(1., 1.95); float R = length(d), w = atan(d.y, d.x), wind = w * 1. + log(R + .02) * 3.6 - t * .22; vec2 sw = vec2(cos(wind), sin(wind));
  float arms = fbm(sw * 2.6 + R * 3.), dust = fbm(sw * 7. + R * 9.), disc = exp(-R * 3.1) * smoothstep(.030, .055, R);
  c += mix(vec3(.10,.34,1.7), vec3(1.3,1.6,2.1), smoothstep(.34, .04, R)) * disc * (.35 + 2.4 * arms * arms + dust * .5) * 1.5 + vec3(1.2,.62,.40) * exp(-abs(R - .50 - .06 * sin(w)) * 26.) * smoothstep(-.2, .9, sin(w + 2.4)) * .55;
  c += vec3(.03,.10,.42) * pow(max(1. - R * .95, 0.), 2.) * fbm(b * 4. + 3.) * 1.5; a = max(a, smoothstep(.05, .03, R)); c *= mix(1., .0, smoothstep(.045, .030, R));
  float jet = exp(-abs(b.x + b.y * .03) / (.007 + abs(b.y) * .045)) * exp(-abs(b.y) * 1.9) * smoothstep(.0, .05, abs(b.y)); c += vec3(.55,.80,1.7) * jet * (.8 + .5 * vnoise(vec2(b.y * 14. - sign(b.y) * t * 1.8, 2.))) * 1.5;
`);

/** Two black holes going round each other, faster and closer, until they are one. Then it begins again. */
const merging = () => plate(1.2, 1.0, /* glsl */ `
  p.y *= 1.45; float T = ${MERGE.every.toFixed(1)}, x = fract(t / T + ${MERGE.phase}), near = clamp(x / .86, 0., 1.), gap = .40 * pow(max(1. - near, 0.), .42), turn = -9. * pow(max(1. - near, 0.), .55) * 2.2, one = smoothstep(.85, .87, x), after = max(x - .86, 0.) * T;
  vec2 o = vec2(cos(turn), sin(turn)) * gap; float r = length(p), an = atan(p.y, p.x);
  // Space itself carries the waves away
  float wave = sin(an * 2. + r * 34. - turn * 2.) * exp(-r * 1.9) * smoothstep(gap + .10, gap + .34, r); c += vec3(.16,.62,1.15) * pow(max(wave, 0.), 3.) * (.25 + near * near * 1.6) * (1. - one) * .75;
  float shell = exp(-pow((r - after * .16) * 11., 2.)) * one * exp(-after * .55); c += vec3(.7,1.,1.5) * shell * 1.6 + vec3(1.6,1.4,1.2) * exp(-r * 5.) * one * exp(-after * 1.6) * 5.;
  // Shared gas in two arms
  float arm = pow(.5 + .5 * cos(an * 2. - turn * 2. + log(r + .04) * 4.6), 4.); c += mix(vec3(1.3,.40,.09), vec3(.16,.42,1.2), smoothstep(.15,.75,r)) * arm * exp(-r * 3.) * fbm(p * 7. + t * .05) * 2.6 * (1. - exp(-r * 9.));
  for(int i = 0; i < 2; i++){ float s = i == 0 ? 1. : -1., big = i == 0 ? .088 : .066; big = mix(big, .112, one); vec2 q = p - o * s * (i == 0 ? .85 : 1.15); if(i == 1 && one > .5) break; float d = length(q), w = atan(q.y, q.x);
    vec3 hot = i == 0 ? vec3(1.9,.72,.18) : vec3(.42,.85,1.9); float grain = vnoise(vec2(d * 90., 3.)) * .5 + fbm(vec2(cos(w - t * 1.1 - d * 9.), sin(w - t * 1.1 - d * 9.)) * 3. + d * 12.);
    vec2 f = q * vec2(1., 3.6); float flat_ = length(f), halo = exp(-abs(d - big * 1.22) * 75.) * 1.3 + exp(-max(d - big, 0.) * 15.) * .42 * grain, band = exp(-abs(flat_ - big * 2.0) * 15.) * smoothstep(big * 1.15, big * 1.5, flat_) * grain;
    float hole = smoothstep(big * 1.02, big * .93, d), front = step(q.y, 0.); c = mix(c, vec3(0.), hole); a = max(a, hole); c += hot * (halo * (1. - hole) + band * mix(1. - hole, 1., front) * (1. + .8 * sin(w + 1.6))) * 1.25; }
`);

/** Magnetic stars: light flowing along the field, r = L sin²θ. `wild` is a magnetar, otherwise a pulsar with thin loops and two beams. */
const magnet = (wild: boolean) => plate(1.15, 1.15, /* glsl */ `
  p = rot(${wild ? '.10 + sin(t * .11) * .16' : '-.52 + sin(t * .5) * .20'}) * p; float r = length(p), sn = abs(p.x) / max(r, .001), L = r / max(sn * sn, .0004), up = abs(p.y) / max(r, .001), th = atan(abs(p.x), p.y);
  ${wild ? /* glsl */ `
  float lane = fbm(vec2(L * 7., th * 1.1 - t * .10)) , hair = vnoise(vec2(L * 46., th * 2.4 - t * .28 + 9.)), inside = smoothstep(1.12, .55, L) * smoothstep(.10, .24, L);
  c += mix(vec3(.05,.26,1.35), vec3(.55,.95,1.9), pow(up, 3.)) * inside * (pow(lane, 2.2) * 3.4 + pow(hair, 4.) * .9) * (.35 + .65 * smoothstep(.9, .2, r));
  float fan = exp(-abs(p.x) / (.02 + abs(p.y) * .34)) * exp(-r * 3.4); c += vec3(.55,.80,1.7) * fan * (.6 + 1.3 * vnoise(vec2(p.x / max(abs(p.y), .02) * 9., r * 5. - t * .6))) * 1.9;
  float R = .155, ball = smoothstep(R, R * .95, r), z = sqrt(max(1. - r * r / R / R, 0.)); vec2 g = p / R / (1. + z); float crust = abs(fbm(g * 4. + t * .04) - .47); a = ball; c = mix(c, vec3(.16,.52,1.0) * (.5 + .6 * z) + vec3(.9,1.3,1.6) * smoothstep(.09, .0, crust), ball); c += vec3(.35,.75,1.7) * exp(-max(r - R, 0.) * 17.) * (1. - ball) * .9;` : /* glsl */ `
  float q = log(L / .12) / .36, near = abs(fract(q) - .5), w = fwidth(q), line = smoothstep(w * 1.6 + .02, 0., .5 - near) * step(.12, L) * smoothstep(1.15, .9, L); c += vec3(.12,.46,.62) * line * .9 * (.6 + .8 * pow(max(sin(th * 2. - t * 1.7 + L * 5.), 0.), 6.));
  float open = .6 + .4 * cos(t * 1.0), beam = smoothstep(.02 + abs(p.y) * .115, abs(p.y) * .035, abs(p.x)) * exp(-abs(p.y) * 1.15); c += vec3(.26,.80,1.5) * beam * open * 1.5 + vec3(.8,1.2,1.6) * exp(-abs(p.x) * 90.) * exp(-abs(p.y) * 2.) * open;
  c += vec3(1.5,1.8,2.1) * (smoothstep(.068, .060, r) * 1.9 + exp(-max(r - .06, 0.) * 26.) * .8);`}
`);

/** Gold light going down a drain. */
const whirl = () => plate(1.5, 0.85, /* glsl */ `
  p = rot(.13) * p; vec2 q = vec2(p.x, p.y * 2.25 + .10 * exp(-dot(p, p) * 9.)); float r = length(q), an = atan(q.y, q.x), wind = an + 1.6 * log(r + .03) - t * .20 / (r + .35);
  vec2 d = vec2(cos(wind), sin(wind)); float broad = fbm(d * .9 + r * 7.), thin = vnoise(vec2(r * 74. + broad * 3., 0.) + d * .9), fine = vnoise(vec2(r * 170., 7.) + d * 1.4), gap = smoothstep(.30, .56, broad), face = .55 + .65 * sin(an - .5);
  float lit = (pow(thin, 3.) * 2.1 + pow(fine, 4.) * 1.2) * gap; c += mix(vec3(1.35,.46,.05), vec3(1.7,1.45,1.05), smoothstep(.35, 1., thin * gap) * smoothstep(1.05, .3, r)) * lit * smoothstep(1.42, .85, r) * smoothstep(.05, .20, r) * (.6 + face) * 1.15;
  c += vec3(.42,.12,.01) * exp(-r * 1.9) * .32; float core = length(p * vec2(1., 1.15)); c += vec3(2.2,1.7,1.0) * exp(-core * 30.) * 3. + vec3(1.5,.62,.12) * (exp(-core * 9.) * .75 + exp(-abs(core - .085 - .01 * sin(an * 9. + t)) * 60.) * .6);
`);

/** Two ringed worlds, one the reflection of the other in a water that is not there. */
const twins = () => plate(1.35, 1.2, /* glsl */ `
  float under = step(p.y, 0.), tide = under * (vnoise(vec2(p.x * 3., p.y * 26. + t * .9)) - .5) * .10 * smoothstep(0., -.7, p.y); vec2 q = vec2(p.x + tide, abs(p.y)) - vec2(0., .56); q = rot(.36) * q / .33; float r = length(q), z = sqrt(max(1. - r * r, 0.)), ball = smoothstep(1.02, .98, r);
  float day = smoothstep(-.25, .95, dot(vec3(q, z), normalize(vec3(-.62,.5,.5)))), bands = fbm(vec2(q.y * 5.5 + fbm(q * 2.) * .5, 4.)); vec3 globe = mix(vec3(.95,.52,.22), vec3(1.15,.95,.62), smoothstep(.3,.65,bands)) * (.015 + day * 1.1);
  vec2 flat_ = vec2(q.x, q.y * 3.7); float R = length(flat_), y = (R - 1.28) / 1.12, on = step(0., y) * step(y, 1.) * (1. - smoothstep(.03, .015, abs(y - .62))), grain = vnoise(vec2(R * 30., 2.)) * .55 + vnoise(vec2(R * 84., 6.)) * .45, front = step(q.y, 0.), dark = 1. - .93 * step(abs(q.x * .62 + q.y * .78), .95) * step(0., q.x * .78 - q.y * .62);
  vec3 ring = mix(vec3(1.2,.72,.36), vec3(.42,.78,1.1), smoothstep(.2,1.,y)) * (.22 + grain) * dark; float cover = on * max(front, 1. - ball); c = globe * ball; a = ball; c = mix(c, ring, cover * (.45 + .5 * grain)); a = max(a, cover * .6); c += vec3(.95,.60,.28) * exp(-max(r - 1., 0.) * 7.) * (1. - ball) * day * .3;
  float fade = mix(1., .62 * smoothstep(-1.15, -.1, p.y), under); c *= mix(vec3(1.), vec3(.50,.86,1.25), under) * fade; a *= fade; c += vec3(.35,.85,1.1) * exp(-abs(p.y) * 150.) * exp(-abs(p.x) * 2.) * (.4 + .6 * vnoise(vec2(p.x * 30. - t, 1.)));
`);

/** The sun and its children in one line, in their true order. Sizes are drawn, not measured. */
const family = () => plate(1.6, 0.42, /* glsl */ `
  vec2 s = p - vec2(-1.18, 0.); float r = length(s), an = atan(s.y, s.x), sun = smoothstep(.285, .272, r), gran = fbm(s * 15. + t * .06), spot = fbm(s * 6. - t * .02 + 3.); c = mix(vec3(1.1,.13,.02), vec3(2.2,1.05,.22), smoothstep(.42,.70,spot * .7 + gran * .4)) * sun * (.10 + gran * gran * 1.5); a = sun;
  c += vec3(.8,.14,.02) * exp(-max(r - .275, 0.) * 24.) * (1. - sun) * (.5 + 1.3 * vnoise(vec2(cos(an), sin(an)) * 7. + t * .12));
  float x = p.x + .78, n = clamp(floor(x / .262), 0., 7.); vec2 q = vec2(x - (n + .5) * .262, p.y); float R = n < .5 ? .040 : n < 1.5 ? .066 : n < 2.5 ? .070 : n < 3.5 ? .050 : n < 4.5 ? .108 : n < 5.5 ? .082 : n < 6.5 ? .078 : .076;
  if(x > 0.){ vec2 g = q / R; float d = length(g), ball = smoothstep(1.03, .96, d), z = sqrt(max(1. - d * d, 0.)), day = smoothstep(-.30, .85, dot(vec3(g, z), normalize(vec3(-.75,.28,.55)))), f = fbm(g * 2.4 + n * 9. + vec2(t * .03, 0.)), b = fbm(vec2(g.y * 5. + f * .7, n * 3.)); vec3 k;
    if(n < .5) k = vec3(.62,.58,.55) * (.5 + f); else if(n < 1.5) k = mix(vec3(1.,.55,.16), vec3(1.2,.86,.46), f); else if(n < 2.5) k = mix(vec3(.04,.20,.85), vec3(.14,.52,.20), smoothstep(.47,.54,f)) + smoothstep(.54,.72,fbm(g * 3.4 + 40.)) * 1.0; else if(n < 3.5) k = mix(vec3(.95,.30,.10), vec3(.55,.16,.07), f);
    else if(n < 4.5) k = mix(vec3(.85,.50,.28), vec3(1.15,.95,.74), smoothstep(.3,.62,b)) - vec3(-.1,.35,.35) * smoothstep(.34,.18,length((g - vec2(.28,-.32)) * vec2(1.,1.8))); else if(n < 5.5) k = mix(vec3(1.05,.76,.40), vec3(1.2,1.,.70), b); else if(n < 6.5) k = vec3(.42,1.05,1.15) * (.8 + .2 * b); else k = mix(vec3(.05,.17,1.15), vec3(.16,.42,1.4), b);
    c += k * ball * (.02 + day * 1.05); a = max(a, ball); if(n > 1.5 && n < 2.5) c += vec3(.10,.45,1.3) * exp(-max(d - 1., 0.) * 7.) * (1. - ball) * .5;
    if(n > 4.5 && n < 5.5){ vec2 e = rot(.42) * g; float E = length(e * vec2(1., 3.3)), on = smoothstep(1.24,1.3,E) * smoothstep(2.05,1.98,E) * (1. - smoothstep(.05,.02,abs(E - 1.76))); on *= max(step(e.y, 0.), 1. - ball); c = mix(c, vec3(1.05,.80,.50) * (.4 + .8 * vnoise(vec2(E * 24., 1.))), on * .85); a = max(a, on * .6); } }
  c += vec3(.5,.42,.34) * exp(-abs(p.y) * 420.) * step(-.88, p.x) * (1. - a) * .22;
`);

/** Lines and points that really have depth and turn. `aS` is where along its line a point lies, `aK` a random number for the line. */
function strands(pos: number[], s: number[], k: number[], points: boolean, vert: string, frag: string): THREE.Object3D {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uCalm: calmed },
    vertexShader: `attribute float aS, aK; varying float vS, vK, vY; varying vec3 vC; ${AIR} ${TO_SKY} void main(){ vS = aS; vK = aK; vC = vec3(1.); vec3 p = position; float t = uTime * uCalm; ${vert} vY = normalize((modelMatrix * vec4(p, 1.)).xyz).y; gl_Position = sky(p); }`,
    fragmentShader: `varying float vS, vK, vY; varying vec3 vC; ${AIR} void main(){ vec3 c = vC; float t = uTime * uCalm; ${frag} gl_FragColor = vec4(c * air(vY), 1.); }` });
  const o = points ? new THREE.Points(g, m) : new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = -6; o.layers.set(NO_REFLECT); return o;
}
const TURN = (a: string, tilt: number) => `{ float a = ${a}, s = sin(a), c = cos(a); p.xz = mat2(c, -s, s, c) * p.xz; float q = ${tilt.toFixed(3)}, u = sin(q), v = cos(q); p.yz = mat2(v, u, -u, v) * p.yz; }`;

/** Where the galaxies near us are falling: every line is a path, all of them end in the same place. */
function flow(light: boolean): THREE.Object3D {
  const r = rng(611), bone: number[][] = [], N = light ? 330 : 760, STEPS = 34, pos: number[] = [], s: number[] = [], k: number[] = [];
  // A bent trunk with side branches; index 0 is the great attractor
  const limb = (from: number[], to: number[], bend: number[], n: number, base: number) => { for (let i = 0; i <= n; i++) { const t = i / n; bone.push([0, 1, 2].map((j) => from[j] + (to[j] - from[j]) * t + bend[j] * Math.sin(t * Math.PI)).concat(base + t)); } };
  const hub = [-0.22, 0.28, 0]; limb(hub, [-0.10, -0.38, 0.1], [-0.10, 0, 0.1], 26, 0); limb([-0.10, -0.38, 0.1], [0.62, -0.62, -0.1], [0, 0.03, 0], 20, 1); limb(hub, [0.46, 0.16, 0.05], [0.05, 0.12, -0.1], 22, 0); limb([0.12, 0.30, 0], [0.34, -0.22, 0.2], [0.06, 0.05, 0], 16, 0.5);
  for (let n = 0; n < N; n++) {
    const goal = bone[Math.floor(r() * bone.length)], a = r() * 6.283, b = Math.acos(2 * r() - 1), R = 0.16 + Math.pow(r(), 0.7) * 0.62, seed = r(); const p = [goal[0] + Math.sin(b) * Math.cos(a) * R, goal[1] + Math.cos(b) * R, goal[2] + Math.sin(b) * Math.sin(a) * R], curl = (r() - 0.5) * 2.6;
    let last = [...p]; for (let i = 1; i <= STEPS; i++) { const t = i / STEPS, dx = goal[0] - p[0], dy = goal[1] - p[1], dz = goal[2] - p[2], pull = 0.055 + t * 0.10; p[0] += dx * pull - dy * curl * pull * (1 - t); p[1] += dy * pull + dx * curl * pull * (1 - t); p[2] += dz * pull; // then along the trunk to the hub
      if (t > 0.6) { const w = (t - 0.6) * 0.16; p[0] += (hub[0] - p[0]) * w; p[1] += (hub[1] - p[1]) * w; } pos.push(...last, ...p); s.push((i - 1) / STEPS, t); k.push(seed, seed); last = [...p]; }
  }
  for (let i = 1; i < bone.length; i++) { if (Math.hypot(bone[i][0] - bone[i - 1][0], bone[i][1] - bone[i - 1][1]) > 0.12) continue; for (let c = 0; c < 7; c++) { const j = () => (r() - 0.5) * 0.02, q = r(); pos.push(bone[i - 1][0] + j(), bone[i - 1][1] + j(), bone[i - 1][2], bone[i][0] + j(), bone[i][1] + j(), bone[i][2]); s.push(0.9, 0.9); k.push(q, q); } }
  return strands(pos, s, k, false, TURN('sin(t * .05) * .5', 0.1), 'float run = pow(max(sin((vS * 2.2 - t * .10 + vK * 7.) * 6.283), 0.), 8.); c = mix(vec3(.62,.36,.08), vec3(1.15,.86,.34), vS) * (.06 + .10 * vS * vS + run * .36) * smoothstep(0., .10, vS);');
}

/** The Lorenz attractor: three short equations that never repeat. It looks like a butterfly. */
function lorenz(light: boolean): THREE.Object3D {
  const n = light ? 5200 : 11000, dt = 0.0055, pos: number[] = [], s: number[] = [], k: number[] = []; let x = 0.6, y = 0.2, z = 12; const step = () => { const a = 10 * (y - x), b = x * (28 - z) - y, c = x * y - (8 / 3) * z; x += a * dt; y += b * dt; z += c * dt; return [x / 26, (z - 25) / 26, y / 34]; };
  for (let i = 0; i < 900; i++) step(); let last = step(); for (let i = 0; i < n; i++) { const q = step(); pos.push(...last, ...q); s.push(i / n, (i + 1) / n); k.push(0, 0); last = q; }
  return strands(pos, s, k, false, TURN('sin(t * .09) * .85', 0), 'float comet = exp(-fract(t * .022 - vS) * 34.) + exp(-fract(t * .022 + .5 - vS) * 34.); c = mix(vec3(.95,.42,.05), vec3(.62,.95,.24), smoothstep(.35,.65, .5 + .5 * sin(vS * 41.))) * .17 + vec3(1.5,1.15,.55) * comet * 1.5;');
}

/** Everything we have left in orbit round one small world. */
function debris(light: boolean): THREE.Object3D {
  const n = light ? 5000 : 14000, r = rng(130), pos: number[] = [], s: number[] = [], k: number[] = [], g = new THREE.Group();
  for (let i = 0; i < n; i++) { const kind = r(), far = kind < 0.30, R = far ? 0.88 + (r() - 0.5) * 0.10 : kind < 0.62 ? 0.27 + Math.pow(r(), 3) * 0.18 : 0.30 + Math.pow(r(), 1.3) * 0.62, tilt = far ? (r() - 0.5) * 0.5 : Math.acos(2 * r() - 1) - Math.PI / 2, node = r() * 6.283; pos.push(R, tilt, node); s.push(r() * 6.283); k.push(r()); }
  g.add(strands(pos, s, k, true, `float R = p.x, w = aS + t * .045 / pow(R, 1.5), i = p.y, o = p.z; vec3 q = vec3(cos(w), sin(w) * sin(i), sin(w) * cos(i)); p = R * vec3(q.x * cos(o) - q.z * sin(o), q.y, q.x * sin(o) + q.z * cos(o));
    float back = 0.; { float u = .32; p.yz = mat2(cos(u), sin(u), -sin(u), cos(u)) * p.yz; } if(p.z < 0. && length(p.xy) < .235) back = 1.; vC = (aK < .74 ? vec3(1.1,.62,.24) : aK < .92 ? vec3(1.2,.24,.12) : vec3(.25,1.05,.85)) * (aK > .985 ? 2.2 : .55) * (1. - back) * clamp(pow(length(modelMatrix[1].xyz) / .30, 3.), .12, 1.); gl_PointSize = ${light ? '1.6' : '1.5'} + step(.985, aK) * 1.4;`, 'c *= smoothstep(.55, .2, length(gl_PointCoord - .5));'));
  g.add(plate(0.5, 0.5, 'float r = length(p) / .235, ball = smoothstep(1.02, .98, r), z = sqrt(max(1. - r * r, 0.)); vec2 g = p / .235 / (1. + z) * 2.; g.x += t * .02; vec2 i = floor(g * 26.); float land = smoothstep(.49, .53, fbm(i / 26. * 2.1 + 7.)), dotty = smoothstep(.48, .2, length(fract(g * 26.) - .5)); c = (vec3(1.35,.92,.22) * (.16 + pow(1. - z, 2.) * 1.3) * (.5 + .7 * vnoise(p * 160.)) + vec3(.22,.85,.75) * land * dotty * z * .9) * ball + vec3(1.5,.95,.25) * exp(-max(r - 1., 0.) * 13.) * (1. - ball) * .8; a = ball * .92;')); return g;
}

export function makeCosmos(light: boolean, calm: boolean) {
  calmed.value = calm ? 0.12 : 1;
  const group = new THREE.Group(), all = [magnet(false), feeding(), flow(light), merging(), whirl(), magnet(true), lorenz(light), debris(light), family(), twins()]; let now = NaN;
  const own = [0.95, 0.85, 1.1, 0.9, 0.85, 0.85, 0.75, 0.9, 1, 0.75]; group.add(...all);
  const cosmos = {
    group,
    /** Deals the sky of universe `u`. */
    deal(u: number) {
      if (u === now) return; now = u; const n = PLACES.length;
      all.forEach((o, i) => { const [az, h, size] = PLACES[(((i + u * 3) % n) + n) % n], a = (az * Math.PI) / 180, e = (h * Math.PI) / 180; o.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); o.scale.set(1, 1, 1); o.lookAt(0, 0, 0); o.scale.setScalar(size * own[i]); if (u % 2) o.scale.x *= -1; o.updateMatrixWorld(true); });
    },
  };
  cosmos.deal(0); return cosmos;
}
