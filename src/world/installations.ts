import * as THREE from 'three';
import { BOARD_H, BOARD_W, type Board } from '../core/tour';
import { rng } from '../core/math';
import { HAZE, NOISE, glow } from './atmosphere';

/**
 * Every project is told by the machine that carries it. `FACES` is how the picture behaves
 * while nobody is near (`wild` = 1) and settles for a reader; the text is always clean at `wild` = 0.
 * Input: uv, wild, uTime, tMap. Output: c, the picture.
 */
export const FACES: Record<string, string> = {
  // The flood is over the board, and falls as help comes near
  rokkha: `
    float level = mix(-.08, .47, wild) + sin(uTime * .35) * .03 * wild + (sin(uv.x * 17. + uTime * 1.4) * .009 + sin(uv.x * 41. - uTime * 2.3) * .004) * wild;
    float under = smoothstep(.004, -.004, uv.y - level), deep = max(level - uv.y, 0.);
    vec2 w = vec2(vnoise(uv * vec2(9., 22.) + vec2(uTime * .5, -uTime * .3)), vnoise(uv * vec2(12., 26.) - uTime * .4)) - .5;
    c = tex(uv + w * .035 * under);
    c = mix(c, c * vec3(.25,.62,.74) * exp(-deep * 2.2) + vec3(.01,.10,.13) * (.6 + vnoise(uv * vec2(20., 60.) + uTime * .8)), under);
    c += vec3(.5,.9,1.) * smoothstep(.012, 0., abs(uv.y - level)) * step(.001, level) * .9;`,
  // Entry codes: the picture is a pass that has to be scanned
  club: `
    vec2 cell = floor(uv * vec2(32., 20.)); float scan = fract(uTime * .16) * 1.5 - .25;
    float kept = step(hash2(cell + floor(uTime * .5)), wild * .62) * smoothstep(.46, .60, uv.x);
    c = tex(uv); c = mix(c, vec3(step(.5, hash2(cell + 3.))) * vec3(.95,.90,.80), kept);
    c += vec3(1.,.55,.30) * (smoothstep(.006, 0., abs(uv.x - scan)) * 1.6 + smoothstep(.14, 0., scan - uv.x) * step(uv.x, scan) * .22) * wild;`,
  // Twelve shops, one generator: some windows are always dark until you arrive
  stayon: `
    vec2 cell = floor(uv * vec2(4., 3.)); float n = cell.x + cell.y * 4., turn = floor(uTime / 2.6 + n * .083);
    float on = step(.40, hash1(n * 7.3 + turn * 3.1)), blink = step(.5, hash1(floor(uTime * 26.) + n)), t0 = fract(uTime / 2.6 + n * .083);
    on = mix(on * (t0 < .10 ? blink : 1.), 1., smoothstep(n / 14., n / 14. + .1, 1. - wild));
    c = tex(uv) * mix(vec3(.035,.045,.06), vec3(1.), on);`,
  // An old photograph that gets its colour back
  about: `
    vec2 q = uv + vec2(0., (hash1(floor(uTime * 12.)) - .5) * .006 * wild); c = tex(q);
    float g = dot(c, vec3(.3,.6,.1)), burn = smoothstep(.45, .8, fbm(uv * 3. + floor(uTime * .4) * 7.) + length(uv - .5) * .35);
    c = mix(c, g * vec3(1.05,.72,.42) + vec3(.05,.022,.008) + burn * vec3(.5,.18,.04) * .5, wild * .92);
    c *= 1. - wild * .35 * step(.9985, hash1(floor(uv.x * 500.) + floor(uTime * 9.)));`,
  // Mechanical slats that turn over one after another
  skills: `
    float s = floor(uv.x * 40.), f = fract(uv.x * 40.) - .5, a = smoothstep(0., .22, fract(uTime * .09 - s / 90.)) - smoothstep(.40, .62, fract(uTime * .09 - s / 90.));
    a = a * wild * 3.1416; float k = cos(a), wide = abs(k), g = f / max(wide, .02);
    vec3 front = tex(vec2((s + .5 + g) / 40., uv.y)), back = mix(vec3(.02), vec3(.9,.36,.09), step(.5, fract((s / 40. + uv.y * .6) * 6.)));
    c = (k > 0. ? front : back) * step(abs(g), .5) * (.45 + .55 * wide);`,
  // Theatre bulbs chasing round the frame
  wins: `
    c = tex(uv); vec2 e = min(uv, 1. - uv) * vec2(${BOARD_W}., ${BOARD_H}); bool side = e.x < e.y; float along = side ? uv.y * ${BOARD_H} : uv.x * ${BOARD_W}., off = min(e.x, e.y);
    vec2 b = vec2(fract(along / 1.25) - .5, (off - .62) / 1.25); float id = floor(along / 1.25) * (side == (uv.x < .5) ? 1. : -1.);
    if(off < 1.24) c = vec3(.03,.008,.006) + vec3(1.,.62,.28) * smoothstep(.36, .12, length(b)) * (.35 + 2.2 * step(fract(id / 4. - uTime * .9), .3));`,
  // Weather crosses the map; the route opens when you get there
  projectx: `
    c = tex(uv); vec2 q = uv * vec2(3.2, 2.) + vec2(uTime * .10, uTime * .03); float cloud = smoothstep(.40, .62, fbm(q) + .12 * wild) * wild;
    float bolt = step(.93, hash1(floor(uTime * 7.))) * step(.5, hash1(floor(uTime * .7)));
    c = mix(c, vec3(.012,.026,.022) + vec3(.35,.55,.5) * bolt * fbm(q * 3.), cloud * .93);`,
  // A drawing until the three checks have passed, then the built thing
  teammate: `
    float row = floor((1. - uv.y) * 3.), ok = smoothstep(row * .28 + .1, row * .28 + .34, 1. - wild); c = tex(uv); vec2 e = vec2(.0022, .0035);
    float ink = length(c - tex(uv + vec2(e.x, 0.))) + length(c - tex(uv + vec2(0., e.y))); vec2 grid = abs(fract(uv * vec2(32., 20.)) - .5);
    vec3 plan = vec3(.010,.045,.065) + vec3(.35,.80,.95) * min(ink * 1.6, 1.2) + vec3(.03,.10,.12) * step(.47, max(grid.x, grid.y));
    c = mix(plan, c, ok); c += vec3(.35,.8,.95) * smoothstep(.008, 0., abs(fract((1. - uv.y) * 3.) - ok)) * step(.01, ok) * step(ok, .99);`,
  // Light keeps leaving the sun
  contact: `
    c = tex(uv); float d = length((uv - vec2(.831, .39)) * vec2(1.6, 1.)); c *= 1. + (.22 + .3 * wild) * pow(.5 + .5 * sin(d * 26. - uTime * 2.4), 6.) * smoothstep(1.3, .1, d);`,
};

/** Holograms standing over the boards. p is in metres from the centre of the base, y up. Output: vec3 c. */
const CROWNS: Record<string, { w: number; h: number; code: string }> = {
  rokkha: { w: 46, h: 22, code: `
    // Rivers running down to the sea, with a pulse of water moving through them
    for(int i = 0; i < 7; i++){
      float k = float(i) - 3., t = clamp(p.y / 21., 0., 1.), split = smoothstep(.62, .05, t);
      float x = k * (1.4 + 3.6 * smoothstep(.45, 1., t)) * step(.42, t) + k * 5.6 * split * step(t, .42) + k * 1.4 * step(t, .42) * (1. - split) + (vnoise(vec2(p.y * .32 + float(i) * 9., 3.)) - .5) * 5.;
      float d = abs(p.x - x), flow = fract(t + uTime * .16 + float(i) * .37);
      c += vec3(.05,.42,.55) * (smoothstep(.34, .06, d) + .22 * exp(-d * 1.4)) * (.5 + 2.4 * pow(flow, 10.));
    }
    float bar = abs(p.x) - 21.; c += vec3(.10,.55,.68) * step(abs(bar), .5) * step(.55, fract(p.y * .8)) * step(p.y, mix(17., 5., uNear));
    c += vec3(.9,.36,.10) * step(abs(bar), .9) * step(abs(p.y - 14.), .10);
    c *= smoothstep(0., 2., p.y) * smoothstep(22., 17., p.y);` },
  club: { w: 46, h: 22, code: `
    // A pass the size of a house, turning
    float a = uTime * .45 * (1. - uNear), k = cos(a); vec2 q = vec2((p.x - 0.) / (abs(k) < .06 ? .06 : k), p.y - 11.) / 18. + .5;
    if(q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.){
      vec2 g = floor(q * 21.), m = min(g, 20. - g); float on = step(.52, hash2(g + 5.));
      vec2 e = g.x > 10. ? vec2(20. - g.x, g.y) : g; bool eye = (g.x < 8. || g.x > 12.) && (g.y > 12. || g.x < 8.) && !(g.x > 12. && g.y < 8.) && (e.x < 8.) && (g.y < 8. || g.y > 12.);
      if(eye){ vec2 h = abs(vec2(e.x - 3., (g.y > 10. ? 20. - g.y : g.y) - 3.)); float r = max(h.x, h.y); on = r < 1.5 || (r > 2.5 && r < 3.5) ? 1. : 0.; }
      vec2 f = abs(fract(q * 21.) - .5); float scan = fract(uTime * .22);
      c = vec3(1.,.34,.14) * on * step(max(f.x, f.y), .43) * (.20 + 1.4 * smoothstep(.10, 0., abs(q.y - scan)) + .30 * uNear);
    }` },
  stayon: { w: 46, h: 7, code: `
    // Twelve shops on one generator
    float n = floor((p.x + 23.) / 3.8333), x = fract((p.x + 23.) / 3.8333) * 3.8333 - 1.9167; float turn = floor(uTime / 2.6);
    float on = n == 4. ? 1. : max(step(.45, hash1(n * 5.1 + turn * 1.7)), step(n / 12., uNear * 1.1 - .1)); if(fract(uTime / 2.6) < .06 && n != 4.) on *= step(.5, hash1(floor(uTime * 30.) + n));
    vec3 warm = n == 4. ? vec3(.25,.85,.75) : mix(vec3(1.,.48,.15), vec3(1.,.66,.34), hash1(n));
    float shop = step(abs(x), 1.55) * step(.3, p.y) * step(p.y, 3.4), awn = step(abs(x), 1.8) * step(3.5, p.y) * step(p.y, 4.5), stripe = step(.5, fract(x * 1.1));
    float shelf = step(.14, abs(fract(p.y * 1.0) - .1)), man = step(length((vec2(x, p.y) - vec2(sin(n * 9.) * .8, 1.9)) * vec2(1.5, 1.)), .42) + step(abs(x - sin(n * 9.) * .8), .42) * step(p.y, 1.6);
    c = warm * (shop * (.30 + .9 * exp(-length(vec2(x, p.y - 3.1)) * .9)) * shelf * (1. - min(man, 1.) * .85) * 1.6 + awn * (.12 + .5 * stripe)) * (.03 + on);
    c += n == 4. ? vec3(.2,1.,.7) * step(max(abs(x), abs(p.y - 5.6)), .7) * step(min(abs(x), abs(p.y - 5.6)), .22) * 1.4 : vec3(0.);` },
  skills: { w: 46, h: 18, code: `
    // Five towers of level lights, one per group of skills
    float n = floor((p.x + 23.) / 9.2), x = fract((p.x + 23.) / 9.2) * 9.2 - 4.6, row = floor(p.y / .8);
    float h = 4. + 12. * mix(vnoise(vec2(uTime * 1.6 + n * 11., n * 3.)), .96, uNear); vec3 k = n < .5 ? vec3(.8,.15,.07) : n < 1.5 ? vec3(1.,.45,.08) : n < 2.5 ? vec3(.06,.5,.52) : n < 3.5 ? vec3(.15,.33,.62) : vec3(.72,.56,.36);
    vec2 f = vec2(abs(fract(x / 1.5) - .5), abs(fract(p.y / .8) - .5)); c = k * step(abs(x), 3.7) * step(max(f.x, f.y), .38) * (row * .8 < h ? .75 + .8 * step(h - .8, row * .8) : .05);` },
  wins: { w: 46, h: 20, code: `
    // Two cups in neon tube
    for(int i = 0; i < 2; i++){
      vec2 q = vec2(abs(p.x - (i == 0 ? -10. : 10.)), p.y); float d = 1e3;
      d = min(d, abs(length((q - vec2(0., 15.)) * vec2(1., .62)) - 5.) + step(15., q.y) * 9.); d = min(d, max(abs(q.y - 15.), q.x - 5.));
      d = min(d, abs(length(q - vec2(5., 12.6)) - 2.2) + step(q.x, 4.9 - (15. - q.y) * .10) * 9.);
      d = min(d, max(abs(q.x - .7), abs(q.y - 4.6) - 2.4)); d = min(d, max(abs(q.y - 2.1), q.x - 3.4)); d = min(d, max(abs(q.y - .7), q.x - 4.4));
      float buzz = i == 0 ? 1. : .72 + .28 * step(.12, hash1(floor(uTime * 11.))); c += (vec3(1.,.42,.10) * (smoothstep(.34, .10, d) * 1.5 + .30 * exp(-d * .9)) + vec3(.8,.6,.4) * smoothstep(.12, 0., d)) * buzz;
    }
    float s = hash2(floor(p * 1.2) + floor(uTime * 5.)); c += vec3(1.,.6,.3) * step(.992, s) * smoothstep(.4, .1, length(fract(p * 1.2) - .5)) * (.6 + uNear * 2.);` },
  teammate: { w: 46, h: 15, code: `
    // Three critics. They watch you, then each one gives its answer
    for(int i = 0; i < 3; i++){
      vec2 q = p - vec2(float(i - 1) * 14.5, 7.5); float d = length(q), a = atan(q.y, q.x), pass = smoothstep(float(i) * .28 + .1, float(i) * .28 + .3, uNear);
      vec3 k = mix(i == 0 ? vec3(.9,.36,.09) : i == 1 ? vec3(.08,.52,.64) : vec3(.72,.56,.38), vec3(.12,.62,.36), pass); float spin = uTime * (.3 + .2 * float(i)) * (i == 1 ? -1. : 1.);
      vec2 look = clamp(uCar.xy / max(uCar.z, 20.) * 3., vec2(-2.), vec2(2.)); float blink = smoothstep(.0, .06, abs(fract(uTime * .13 + float(i) * .31) - .5));
      c += k * (smoothstep(.22, .05, abs(d - 6.2)) + .7 * smoothstep(.45, .3, abs(d - 5.2)) * step(.35, fract(a * 1.9099 + spin)) + .5 * smoothstep(.12, .03, abs(d - 4.1)));
      c += k * 1.8 * smoothstep(1.5, 1.2, length((q - look) * vec2(1., 1. / max(blink, .05)))) * (1. - pass);
      vec2 t = q - vec2(-.6, -.9); float tick = min(length(t - clamp(dot(t, vec2(-.707,.707)), 0., 1.7) * vec2(-.707,.707)), length(t - clamp(dot(t, vec2(.6,.8)), 0., 3.6) * vec2(.6,.8))); c += k * 2. * smoothstep(.34, .16, tick) * pass;
      c += k * .12 * exp(-abs(d - 6.) * .6);
    }` },
};

export interface Installation { group: THREE.Group; update(near: number, car: { x: number; y: number; z: number }): void }

export function installation(b: Board): Installation {
  const group = new THREE.Group(); group.position.set(b.pos.x, b.pos.y, b.pos.z); group.rotation.y = b.yaw;
  const near = { value: 0 }, car = { value: new THREE.Vector3(0, 0, 60) }, crown = CROWNS[b.id];
  if (crown) {
    const g = new THREE.PlaneGeometry(crown.w, crown.h); g.translate(0, crown.h / 2, 0);
    const m = new THREE.Mesh(g, glow({
      side: THREE.DoubleSide, uniforms: { uNear: near, uCar: car },
      vertexShader: 'varying vec2 vP; varying vec3 vWp; void main(){ vP = position.xy; vWp = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }',
      fragmentShader: /* glsl */ `uniform float uNear, uTime; uniform vec3 uCar; varying vec2 vP; varying vec3 vWp; ${NOISE}${HAZE}
        void main(){ vec2 p = vP; vec3 c = vec3(0.);
          p.x += step(.985, hash1(floor(uTime * 3.) + ${b.pos.z.toFixed(1)})) * (hash1(floor(p.y * 2.) + floor(uTime * 20.)) - .5) * 1.6; // the projector slips
          ${crown.code}
          float line = fract(vP.y * 3.5), fine = fwidth(vP.y * 3.5); c *= mix(.66 + .5 * smoothstep(.2, .5, abs(line - .5)), 1., smoothstep(.3, .8, fine));
          float L = distance(vWp, cameraPosition); gl_FragColor = vec4(c * (.75 + .35 * uNear) * exp(-L * .0011 * uDens), 1.); }`,
    }));
    m.position.set(0, BOARD_H / 2 + 2.4, 0.4); group.add(m);
  }
  if (b.id === 'projectx' || b.id === 'about') group.add(swarm(b.id === 'about', near));
  return { group, update(n, c) {
    near.value = n; const dx = c.x - b.pos.x, dz = c.z - b.pos.z;
    car.value.set(dx * b.normal.z - dz * b.normal.x, c.y - b.pos.y - BOARD_H / 2 - 8, Math.max(dx * b.normal.x + dz * b.normal.z, 1));
  } };
}

/** Lights that fly: drones that gather into a medical cross, or paper lanterns that only rise. */
function swarm(lanterns: boolean, near: THREE.IUniform): THREE.Points {
  const N = lanterns ? 46 : 150, r = rng(8), seed = new Float32Array(N * 4), goal = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    seed.set([r(), r(), r(), r()], i * 4);
    let x = 0, y = 0; do { x = (r() - 0.5) * 18; y = (r() - 0.5) * 18; } while (Math.min(Math.abs(x), Math.abs(y)) > 3);
    goal.set([Math.round(x / 1.5) * 1.5, Math.round(y / 1.5) * 1.5 + BOARD_H / 2 + 13, 0], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(goal, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const p = new THREE.Points(g, glow({
    uniforms: { uNear: near },
    vertexShader: lanterns ? `attribute vec4 seed; uniform float uTime, uDens; varying vec3 vC; void main(){
        float t = fract(seed.x + uTime * (.008 + seed.y * .008)); vec3 q = vec3((seed.z - .5) * 74. + sin(uTime * .3 + seed.w * 20.) * 3., -26. + t * 120., (seed.w - .3) * 40. + sin(uTime * .21 + seed.x * 30.) * 2.);
        vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(1500. * (.5 + .5 * seed.y) / -m.z, 2., 60.);
        vC = vec3(1.,.40,.11) * (.8 + .2 * sin(uTime * 5. + seed.w * 60.)) * smoothstep(0., .08, t) * smoothstep(1., .7, t) * 1.3 * exp(m.z * .0016 * uDens); }`
      : `attribute vec4 seed; uniform float uTime, uNear, uDens; varying vec3 vC; void main(){
        float a = uTime * (.16 + seed.x * .22) + seed.y * 40.; vec3 q = vec3(cos(a) * (12. + seed.z * 26.), 22. + seed.w * 26. + sin(a * 2.3) * 3., sin(a) * (10. + seed.z * 16.));
        float k = smoothstep(seed.x * .5, seed.x * .5 + .5, uNear); q = mix(q, position + vec3(sin(uTime + seed.y * 9.), cos(uTime * 1.3 + seed.z * 9.), 0.) * .14, k);
        vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(520. / -m.z, 1.6, 26.);
        float beacon = step(.86, fract(uTime * .8 + seed.w)); vC = (mix(vec3(.55,.75,.72), vec3(.16,.75,.42), k) * (.5 + k) + vec3(1.,.2,.06) * beacon * (1. - k) * 2.) * exp(m.z * .0014 * uDens); }`,
    fragmentShader: lanterns ? 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; float body = smoothstep(.24, .19, max(abs(q.x) * 1.35, abs(q.y))), fire = exp(-dot(q - vec2(0., .1), q - vec2(0., .1)) * 60.); gl_FragColor = vec4(vC * (body * (.5 + 1.2 * fire) + .10 * exp(-dot(q, q) * 18.)), 1.); }'
      : 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * (smoothstep(.2, .08, d) * 1.6 + .25 * smoothstep(.5, .1, d)), 1.); }',
  }));
  p.frustumCulled = false; return p;
}
