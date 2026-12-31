import * as THREE from 'three';
import { BENT, CELL, SHELL, houses, toWorld, type Bent } from '../core/bent';
import { many, solid } from './forms';
import { NO_REFLECT } from './atmosphere';

const f = (n: number) => n.toFixed(4);
/** The map of `core/bent.ts` for the graphics chip: from the plan (across, along, up) to the world. */
const lay = (b: Bent) => `varying vec3 vWp, vQ, vN; varying vec4 vA; varying vec2 vB; vec3 lay(float s, float t, float h){ vec3 p;
  ${b.id === 'roll' ? `float e = clamp((t - ${f(b.from)}) / ${f(b.over)}, 0., 1.), k = max(e * e * (3. - 2. * e) / ${f(b.r)}, 1e-6), c = 1. / k; float a = s * k, q = sin(a * .5); p = vec3((c - h) * sin(a), t, h + (c - h) * 2. * q * q);`
    : `float a = clamp((t - ${f(b.from)}) / ${f(b.r)}, 0., ${f(b.turn)}), rest = max(0., t - ${f(b.from + b.turn * b.r)}); p = t <= ${f(b.from)} ? vec3(s, t, h) : vec3(s, ${f(b.from)} + (${f(b.r)} - h) * sin(a) + rest * cos(a), ${f(b.r)} - (${f(b.r)} - h) * cos(a) + rest * sin(a));`}
  return vec3(${f(b.x)} + ${f(b.fx)} * p.y - ${f(b.fz)} * p.x, p.z, ${f(b.z)} + ${f(b.fz)} * p.y + ${f(b.fx)} * p.x); }`;
/** Faces the eye, and light that comes up from the lamps in the streets. `h` is the height over its own street, not over the ground. */
const LIT = `varying vec3 vQ, vN; varying vec4 vA; varying vec2 vB;
  vec3 facing(){ vec3 N = normalize(cross(dFdx(vWp), dFdy(vWp))); return dot(N, cameraPosition - vWp) < 0. ? -N : N; }
  vec3 lamps(float h){ return vec3(1.,.47,.17) * exp(-max(h, 0.) * .085) * .17 + vec3(.05,.13,.17) * exp(-max(h, 0.) * .02) * .10; }`;

/** Streets that roll into a tube, and a street that stands up and comes back over your head. */
export function makeBent(light: boolean) {
  const group = new THREE.Group(), back = { side: THREE.BackSide }; // the plan is a mirror image of the world, so its faces turn round
  for (const b of BENT) {
    const list = houses(b).filter((h) => !light || h.kind !== 3), box = new THREE.BoxGeometry(1, 1, 1), bounds = new THREE.Box3(), at = new THREE.Vector3();
    for (let s = -4; s <= 4; s++) for (let t = 0; t <= 20; t++) for (const h of [-SHELL, 50]) { const p = toWorld(b, (s / 4) * b.half, (t / 20) * b.long, h); bounds.expandByPoint(at.set(p.x, p.y, p.z)); }
    const ball = bounds.getBoundingSphere(new THREE.Sphere());
    const town = many(box, list.length, { aA: [4, list.flatMap((h) => [h.s, h.t, h.w, h.d])], aB: [4, list.flatMap((h) => [h.h0 || -1, h.h1, h.top, h.kind])], aC: [1, list.map((h) => h.seed)] }, solid(`attribute vec4 aA, aB; attribute float aC; ${lay(b)}
      void main(){ float y = position.y + .5, k = mix(1., aB.z, y), h = mix(aB.x, aB.y, y); vN = normal; vQ = vec3(position.x * aA.z * k, h, position.z * aA.w * k); vA = vec4(aA.zw, aB.yw); vB = vec2(aC, aB.x); vWp = lay(aA.x + vQ.x, aA.y + vQ.z, h); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`, `${LIT}
      void main(){ vec3 N = facing(), n = abs(vN), col; float h = vQ.y, kind = vA.w, id = vB.x * 97.; bool up = n.y > .5;
        vec3 stone = mix(vec3(.19,.165,.135), vec3(.105,.115,.125), step(.62, vB.x)) * (.8 + .4 * vnoise(vWp.xy * .11 + vWp.z * .13));
        if(kind > 3.5){ // a pool, lit from under the water
          float w = vnoise(vQ.xz * .55 + uTime * .5) * vnoise(vQ.xz * .8 - uTime * .4); gl_FragColor = vec4(applyHaze(vec3(.02,.34,.40) * (.25 + 1.6 * w) + skin(N, vWp, vec3(.01), .3), vWp), 1.); return; }
        if(kind > 1.5 && kind < 2.5) stone = vec3(.040,.048,.058); // slate
        float u = n.x > .5 ? vQ.z : vQ.x, wide = n.x > .5 ? vA.y : vA.x; col = skin(N, vWp, stone, up || kind > 1.5 ? .22 : .05) + stone * lamps(h);
        if(up){ vec2 e = vA.xy * .5 - abs(vQ.xz); col *= .75 + .25 * step(.9, min(e.x, e.y)); if(kind < 1.5) col += stone * .05; }
        else if(kind < 1.5){
          vec2 size = kind < .5 ? vec2(2.7, 3.5) : vec2(2.1, 3.1), g = vec2(u + wide * .5, h) / size, c = floor(g), q = fract(g), w = fwidth(g); float far = smoothstep(.35, .9, max(w.x, w.y));
          vec2 lo = kind < .5 ? vec2(.30, .18) : vec2(.12, .24), hi = kind < .5 ? vec2(.70, .80) : vec2(.88, .78); vec2 edge = smoothstep(lo - w, lo + w, q) * (1. - smoothstep(hi - w, hi + w, q)); float pane = mix(edge.x * edge.y, (hi.x - lo.x) * (hi.y - lo.y), far) * step(1., c.y + step(.5, kind));
          float r = hash2(c + id + floor(n.x * 3.) * 31.), on = mix(step(.80, r), .2, far); vec3 warm = mix(vec3(1.,.56,.22), vec3(.62,.80,.86), step(.72, hash2(c * 1.7 + id)));
          col = mix(col, vec3(.006,.008,.011) + hazeColor(reflect(normalize(vWp - cameraPosition), N)) * .35, pane * .85); vec2 in_ = (q - lo) / (hi - lo); // curtains, a lamp somewhere in the room, the bar across the glass
          float room = .30 + .9 * exp(-dot(in_ - vec2(fract(r * 91.), .72), in_ - vec2(fract(r * 91.), .72)) * 5.), drape = 1. - .75 * step(in_.x * sign(fract(r * 53.) - .5) + step(fract(r * 53.), .5), .12 + .5 * fract(r * 17.)), bars = 1. - .8 * max(smoothstep(.06, .03, abs(in_.x - .5)), smoothstep(.05, .02, abs(in_.y - .68))); col += warm * pane * on * (.12 + .75 * fract(r * 37.) * fract(r * 37.)) * mix(room * drape * bars * 1.5, .62, smoothstep(.10, .4, max(w.x, w.y)));
          col *= 1. - .35 * mix(smoothstep(.93, .98, q.y), .1, far); // a line of stone under each floor
          float shop = (1. - step(size.y, h)) * step(0., h); vec2 sq = vec2((u + wide * .5) / 5.4, h / size.y); float front = step(.08, fract(sq.x)) * step(fract(sq.x), .92) * step(.12, sq.y) * step(sq.y, .8), open = step(.45, hash2(vec2(floor(sq.x), id)));
          col += mix(vec3(1.,.50,.18), vec3(.10,.62,.72), step(.7, hash2(vec2(floor(sq.x) + 5., id)))) * shop * front * open * .75;
        }
        gl_FragColor = vec4(applyHaze(col, vWp), 1.); }`, back));
    // The streets themselves, on a thick skin that is also seen from below
    const nx = b.id === 'roll' ? (light ? 32 : 48) : 1, nz = b.id === 'roll' ? 40 : 60, skin = new THREE.BoxGeometry(2 * b.half, SHELL, b.long, nx, 1, nz); skin.translate(0, -SHELL / 2 + 0.3, b.long / 2);
    const street = new THREE.Mesh(skin, solid(`${lay(b)} void main(){ vN = normal; vQ = position; vA = vec4(0.); vB = vec2(0.); vWp = lay(position.x, position.z, position.y); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`, `${LIT}
      const float C = ${f(CELL)};
      // Cars seen as their lights: two lamps in front, two behind, sliding along a lane
      vec3 cars(float across, float along, float lane, float way, float seed){ float gap = 34. + 26. * hash1(seed), v = along * way - uTime * (13. + 9. * hash1(seed + 4.)), id = floor(v / gap), x = v - (id + .5) * gap; if(hash2(vec2(id, seed)) < .38) return vec3(0.);
        float a = abs(across - lane), w = max(fwidth(across), .25), y = (exp(-pow(max(a - .1, 0.) / (1.5 + w), 2.)));
        float front = exp(-pow((x - 2.) / 1.1, 2.)) + .32 * exp(-max(x - 2., 0.) * .16) * step(2., x), back = exp(-pow((x + 2.4) / 1.0, 2.)); return y * (vec3(1.,.86,.62) * front * 1.5 + vec3(1.,.07,.03) * back * 1.3); }
      void main(){ vec3 N = facing(); float s = vQ.x, t = vQ.z;
        if(vN.y < .5){ vec2 g = abs(fract(vec2(s, t) / 14.75) - .5); float rib = smoothstep(.40, .47, max(g.x, g.y)); vec3 c = skin(N, vWp, vec3(.05,.055,.06) * (.5 + rib), .10); vec2 m = abs(fract(vec2(s, t) / C) - .5) * C; c += vec3(1.,.10,.04) * exp(-dot(m, m) * .5) * (.5 + .5 * sin(uTime * 1.3 + floor(t / C))) * step(vN.y, -.5); gl_FragColor = vec4(applyHaze(c, vWp), 1.); return; }
        vec2 p = vec2(s, t), c = floor(p / C), q = p - (c + .5) * C; float main_ = step(abs(s), C) * sign(s) * 3.5, half_ = main_ == 0. ? 22.5 : 19.; q.x -= main_;
        vec2 out_ = abs(q) - vec2(half_, 22.5); float d = max(out_.x, out_.y), walk = 1. - smoothstep(2.4, 2.8, d), wet = vnoise(p * .09) * .7 + vnoise(p * .5) * .3;
        vec3 base = mix(vec3(.030,.032,.036), vec3(.105,.098,.088), walk); vec3 col = skin(N, vWp, base, mix(.10 + .55 * smoothstep(.35, .7, wet), .08, walk));
        // A lamp at the kerb every quarter of a block
        vec2 l = vec2(d - 3.1, mod(out_.x > out_.y ? t : s, C / 4.) - C / 8.); float spot = exp(-dot(l, l) * .035) + 2.2 * exp(-dot(l, l) * 1.6); col += vec3(1.,.50,.19) * spot * (.10 + base * 2.2) * step(0., d);
        col += vec3(1.,.47,.17) * base * .5;
        float aw = max(fwidth(s), .12); // the avenue
        if(abs(s) < 10.){ float dash = step(.5, fract(t / 9.)); col += vec3(.30,.29,.26) * (smoothstep(.16 + aw, .16, abs(abs(s) - 4.7)) * dash + smoothstep(.14 + aw, .14, abs(abs(s) - .5))) * .55;
          col += cars(s, t, 2.7, 1., 1.) + cars(s, t, 7., 1., 2.) + cars(s, t, -2.7, -1., 3.) + cars(s, t, -7., -1., 4.); }
        else { float k = floor(s / C + .5), a = s - k * C; if(k != 0. && abs(a) < 5.) col += .8 * (cars(a, t, 2.1, 1., 7. + k) + cars(a, t, -2.1, -1., 30. + k)); float j = floor(t / C + .5), o = t - j * C; if(abs(o) < 5.) col += .6 * (cars(o, s, 2.1, 1., 60. + j) + cars(o, s, -2.1, -1., 90. + j)); }
        gl_FragColor = vec4(applyHaze(col, vWp), 1.); }`, back));
    for (const m of [town, street]) { m.geometry.boundingSphere = ball.clone(); m.layers.set(NO_REFLECT); m.name = 'bent ' + b.id; group.add(m); }
  }
  return { group };
}
