import * as THREE from 'three';
import { rng } from '../core/math';
import type { V3 } from '../core/math';
import { DIAMOND, EDGES, SHIELD, crash, edgeAway, scar } from '../core/outland';
import { NOISE, glow } from './atmosphere';

/**
 * Where the world ends there is a wall nobody can see, until the car crashes into it. Then its code bursts out
 * from the place of the hit, stays for ten seconds and goes very light. The last two hits are remembered.
 */
/** `OUT`: how far behind the invisible wall the code stands, so that it is a view through the windscreen and not inside the car. */
const REACH = 150, OUT = 11, SKIN = 6, LOW = -14, HIGH = 620;

/** 8 x 8 signs. The first two are 0 and 1, then digits and letters turned round, then signs of no language. */
function signs(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!, r = rng(111);
  x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); x.fillStyle = x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 52px "B612 Mono", monospace'; x.lineWidth = 5.5; x.lineCap = 'square';
  const known = '0123457789ACEFHKLTXZ<>+=:';
  for (let i = 0; i < 64; i++) {
    x.save(); x.translate((i % 8) * 64 + 32, (i >> 3) * 64 + 32);
    if (i < known.length) { if (i > 1) x.scale(-1, 1); x.fillText(known[i], 0, 3); }
    else {
      const px = [-17, 0, 17], py = [-21, -7, 7, 21], any = (a: number[]) => a[Math.floor(r() * a.length)];
      x.beginPath(); const bar = any(py.slice(0, 3)); x.moveTo(-18, bar); x.lineTo(18, bar);
      for (let k = 0; k < 3; k++) { const ax = any(px), ay = any(py); x.moveTo(ax, ay); if (r() < 0.45) x.lineTo(ax, ay > 0 ? -21 : 21); else if (r() < 0.6) x.quadraticCurveTo(ax, 14, any(px), 21); else x.lineTo(any(px), ay); }
      x.stroke();
    }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export interface RedCode { group: THREE.Group; /** Returns true in the moment of a new crash. */ update(car: V3, speed: V3, eye: V3, dt: number): boolean }

export function makeRedCode(coarse: boolean, calm: boolean): RedCode {
  const group = new THREE.Group(), hits = [0, 1].map(() => ({ at: new THREE.Vector4(0, 0, 0, 0), age: Infinity })), uHit = { value: hits.map((h) => h.at) }, uAmt = { value: [0, 0] }, tSign = { value: signs() }, uPace = { value: calm ? 0.25 : 1 };
  const material = (reach: number) => glow({
    side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uHit, uAmt, tSign, uPace, uReach: { value: reach } },
    vertexShader: /* glsl */ `attribute vec2 way; varying vec2 vAt; varying vec3 vW, vIn;
      void main(){ vAt = way; vIn = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `varying vec2 vAt; varying vec3 vW, vIn; uniform vec4 uHit[2]; uniform float uAmt[2]; uniform float uTime, uReach, uPace; uniform sampler2D tSign; ${NOISE}
      float sign1(vec2 f, float n, vec2 dx, vec2 dy){ n = floor(n); vec2 at = vec2(mod(n, 8.), 7. - floor(n / 8.));
        return textureGrad(tSign, (at + clamp(f, .03, .97)) / 8., dx / 8., dy / 8.).r; }
      // Falling columns. x: ink, y: how close to the bright head
      vec2 fall(vec2 at, vec2 size, float seed){
        vec2 p = at / size, dx = dFdx(p), dy = dFdy(p), id = floor(p), f = fract(p); float t = uTime * uPace;
        float a = hash1(id.x * 1.7 + seed), b = hash1(id.x * 3.3 + seed + 40.), len = 16. + floor(a * 26.);
        float run = id.y / len + t * (.16 + b * .34) + a * 9., k = fract(run), own = hash2(id + seed);
        float tail = pow(k, 2.4) * step(hash2(vec2(id.x, floor(run)) + seed), .86), n = own * 64. + floor(t * (.4 + own * 3.) + own * 7.) * 23.;
        return vec2(sign1(f, mod(n, 64.), dx, dy) * tail, smoothstep(1. - 1.6 / len, 1., k)); }
      // Ribbons of 0 and 1 that bend across it
      float ribbon(vec2 at, float seed){
        float t = uTime * uPace, bend = 20. * sin(at.x * .021 + seed) + 9. * sin(at.x * .047 - t * .10 + seed * 2.);
        vec2 p = vec2(at.x + t * 9., at.y + bend) / vec2(1.25, 1.9), dx = dFdx(p), dy = dFdy(p), id = floor(p), f = fract(p);
        float lane = hash1(id.y * 2.3 + seed); p.x += lane * 40.; id = floor(p); f = fract(p);
        return sign1(f, step(.5, hash2(id + floor(t * .7 + lane * 9.))), dx, dy) * step(.55, lane) * (.35 + .65 * vnoise(vec2(id.x * .13, id.y * .7 + seed))); }
      void main(){
        // Every hit opens a patch that runs outward from it with a bright rim. w: how far it has run
        float wake = 0., rim = 0., ring = 0., hot = 0.;
        for (int i = 0; i < 2; i++) { float d = distance(vW, uHit[i].xyz), a = uAmt[i], g = exp(-pow(d / (uReach * .52), 2.)), w = a * g * smoothstep(uHit[i].w, uHit[i].w - 18., d);
          wake = max(wake, w); rim = max(rim, g * a * smoothstep(12., 0., abs(d - uHit[i].w + 9.))); hot = max(hot, a * a * smoothstep(60., 0., d));
          ring = max(ring, a * a * g * pow(.5 + .5 * sin(d * .42 - uTime * uPace * 5.), 6.) * exp(-d * .035)); }
        if (wake < .004) discard;
        vec3 eye = vW - cameraPosition; float L = length(eye), back = step(dot(eye, vIn), 0.); // 1 when seen from inside
        // Broken, uneven border, so that it never looks like a disc
        float edge = wake / max(max(uAmt[0], uAmt[1]), .01); wake *= smoothstep(.06, .34, edge + (vnoise(vAt * .06 + uTime * uPace * .15) - .5) * .34);
        vec2 slip = vec2(dot(eye, vec3(-vIn.z, 0., vIn.x)), eye.y) / max(abs(dot(eye, vIn)), 3.);
        vec2 one = fall(vAt, vec2(1.7, 2.1), 3.), two = fall(vAt + clamp(slip, -4., 4.) * 9. + 31., vec2(2.6, 3.2), 71.);
        float bits = ribbon(vAt + clamp(slip, -4., 4.) * 4., 5.) * smoothstep(.42, .66, vnoise(vec2(vAt.x * .012, vAt.y * .03 + 7.)));
        vec3 red = vec3(1., .045, .055), c = red * (one.x * 1.15 + two.x * .34 + bits * .55 + .012 + ring * .10 + rim * .16);
        c += vec3(1., .42, .34) * one.y * one.x * 1.5; c *= .8 + ring * 1.0 + hot * .12 + rim * 1.4;
        float soft = smoothstep(1., 6., L) * mix(.22, 1., back), veil = wake * soft;
        gl_FragColor = vec4(c * veil, veil * mix(.30, .74, hot) * back); }`,
  });
  const wall = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.visible = false; group.add(o); return o; };
  const flat = material(REACH), walls = EDGES.map((e) => {
    const ax = e.x0 - e.nx * OUT, az = e.z0 - e.nz * OUT, bx = e.x1 - e.nx * OUT, bz = e.z1 - e.nz * OUT, long = Math.hypot(bx - ax, bz - az), g = new THREE.BufferGeometry();
    // Lines that meet in a corner run a little past it, so there is no gap
    const ux = (bx - ax) / long * OUT, uz = (bz - az) / long * OUT, set = (n: string, v: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, k));
    set('position', [ax - ux, LOW, az - uz, bx + ux, LOW, bz + uz, bx + ux, HIGH, bz + uz, ax - ux, HIGH, az - uz], 3);
    set('normal', [0, 1, 2, 3].flatMap(() => [e.nx, 0, e.nz]), 3); set('way', [0, LOW, long, LOW, long, HIGH, 0, HIGH], 2); g.setIndex([0, 1, 2, 0, 2, 3]);
    return { e, mesh: wall(g, flat) };
  });
  // The still air round the diamond
  const R = SHIELD - SKIN, ball = new THREE.SphereGeometry(R, coarse ? 32 : 48, coarse ? 20 : 32), uv = ball.attributes.uv, turn = Math.round((Math.PI * 2 * R) / 1.7) * 1.7;
  ball.setAttribute('way', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => [uv.getX(i) * turn, (uv.getY(i) - 0.5) * Math.PI * R]).flat(), 2));
  const shield = wall(ball, material(96)); shield.position.set(DIAMOND.x, DIAMOND.y, DIAMOND.z);
  let last = 0;
  return { group, update(car, speed, eye, dt) {
    for (const h of hits) { h.age += dt; h.at.w += dt * (calm ? 60 : 130); }
    const n = crash(car, speed); let fresh = false;
    if (n) {
      const x = car.x - n.x * OUT, y = car.y - n.y * OUT, z = car.z - n.z * OUT;
      const near = hits.findIndex((h) => h.age < 10 && Math.hypot(h.at.x - x, h.at.y - y, h.at.z - z) < 60);
      // Sliding along the wall takes the patch with it; a hit somewhere else opens a new one
      if (near >= 0) { const h = hits[near], k = 1 - Math.exp(-6 * dt); fresh = h.age > 0.6; h.at.set(h.at.x + (x - h.at.x) * k, h.at.y + (y - h.at.y) * k, h.at.z + (z - h.at.z) * k, h.at.w); h.age = 0; last = near; }
      else { last = 1 - last; hits[last].at.set(x, y, z, 0); hits[last].age = 0; fresh = true; }
    }
    hits.forEach((h, i) => { uAmt.value[i] = h.age < Infinity ? scar(h.age) : 0; });
    const seen = (away: (h: THREE.Vector4) => number) => hits.some((h) => h.age < Infinity && away(h.at) < REACH && Math.hypot(h.at.x - eye.x, h.at.z - eye.z) < 700);
    for (const { e, mesh } of walls) mesh.visible = seen((h) => edgeAway(e, h.x, h.z));
    shield.visible = seen((h) => Math.abs(Math.hypot(h.x - DIAMOND.x, h.y - DIAMOND.y, h.z - DIAMOND.z) - SHIELD) * 10);
    return fresh;
  } };
}
