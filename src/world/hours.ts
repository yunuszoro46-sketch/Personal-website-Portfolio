import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hour } from '../core/hours';
import { HAZE, NOISE, glow, shared } from './atmosphere';

/** The digits, once, in a row: 0 to 9 and nothing. */
function digits(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = '400 92px "B612 Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) g.fillText(String(i), i * 85 + 42, 68); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

/** Forty-five clocks of five makes. Each has stopped at its own number; only the second hand still tries. All of them are drawn at once. */
export function makeHours(all: Hour[], found: Set<number>) {
  const n = all.length, plane = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), lit = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), where: number[] = [], num: number[] = [], kind: number[] = [];
  g.index = plane.index; g.setAttribute('position', plane.attributes.position);
  all.forEach((h, i) => { where.push(h.x, h.y, h.z, h.yaw); const s = String(h.n).padStart(4, ' '); num.push(...[...s].map((c) => (c === ' ' ? 11 : +c))); kind.push(h.style, h.r, (h.h % 12) / 12 + (h.m % 60) / 720, (h.m % 60) / 60); lit.setX(i, found.has(h.n) ? 1 : 0); });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(where), 4)); g.setAttribute('iNum', new THREE.InstancedBufferAttribute(new Float32Array(num), 4)); g.setAttribute('iKind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 4)); g.setAttribute('iLit', lit); g.instanceCount = n;
  const face = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared, tDig: { value: digits() } }, vertexShader: `attribute vec4 iPos, iNum, iKind; attribute float iLit; varying vec2 vP; varying vec3 vWp; varying float vLit; flat varying vec4 vNum, vKind;
    void main(){ vP = position.xy; vNum = iNum; vKind = iKind; vLit = iLit; float s = sin(iPos.w), c = cos(iPos.w); vec2 q = position.xy * iKind.y; vWp = iPos.xyz + vec3(c * q.x, q.y, -s * q.x) + vec3(s, 0., c) * .34; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    fragmentShader: `varying vec2 vP; varying vec3 vWp; varying float vLit; flat varying vec4 vNum, vKind; uniform float uTime; uniform sampler2D tDig; ${NOISE}${HAZE}
    float dig(vec2 q){ q.x += 2.; float cell = floor(q.x), f = q.x - cell; vec2 dx = dFdx(q) / vec2(12.05, 1.), dy = dFdy(q) / vec2(12.05, 1.); float d = cell < 1. ? vNum.x : cell < 2. ? vNum.y : cell < 3. ? vNum.z : vNum.w; if(cell < 0. || cell > 3. || d > 10. || abs(q.y - .5) > .5) return 0.; return textureGrad(tDig, vec2((d + f) * 85. / 1024., q.y), dx, dy).r; }
    /* The four digits with a colon in the middle; w is the width of one */
    float time(vec2 p, float w, out vec2 q){ float gap = w * .22, side = sign(p.x); p.x -= side * gap; q = vec2(p.x / w, p.y / (w * 1.5) + .5); if(side * p.x < 0.) return 0.; return dig(q); }
    float colon(vec2 p, float w){ return smoothstep(w * .15, w * .10, min(length(p - vec2(0., w * .30)), length(p + vec2(0., w * .30)))); }
    float hand(vec2 p, float turn, float len, float wide){ float a = turn * 6.28318; vec2 d = vec2(sin(a), cos(a)); float t = dot(p, d), s = abs(p.x * d.y - p.y * d.x); return smoothstep(wide, wide * .5, s) * step(-.12, t) * smoothstep(len, len - .02, t); }
    float gear(vec2 p, float r, float teeth, float turn){ float a = atan(p.y, p.x) + turn, l = length(p), e = r + .035 * smoothstep(-.3, .3, sin(a * teeth)); float body = smoothstep(e + .012, e - .012, l) * smoothstep(r * .62, r * .66, l); float spoke = smoothstep(.09, .05, abs(sin(a * 2.5)) * l) * step(l, r * .66); return max(body, max(spoke, smoothstep(r * .22, r * .18, l))); }
    void main(){ vec2 p = vP, q; float r = length(p), a = atan(p.x, p.y), t = uTime, k = vKind.x, L = distance(vWp, cameraPosition), sec = floor(t) + smoothstep(0., .12, fract(t)), on = .75 + .25 * vLit; vec3 c = vec3(0.), gold = vec3(1.,.58,.22); float seed = vNum.w * 3.1 + vNum.z + vKind.y;
      if(k < .5){ // Copper, with its works showing
        if(r > 1.) discard; float g1 = gear(p - vec2(-.34,.36), .30, 18., t * .12), g2 = gear(p - vec2(.36,.30), .24, 14., -t * .15), g3 = gear(p - vec2(.02,-.52), .26, 16., t * .14), g = max(g1, max(g2, g3)); float sh = .5 + .5 * vnoise(p * 22.);
        c = vec3(.016,.011,.009) + vec3(.40,.17,.07) * g * sh * .55; float rim = smoothstep(.86,.89,r) * smoothstep(1.,.97,r); c += vec3(.62,.27,.11) * rim * (.35 + .65 * pow(.5 + .5 * sin(a * 2. + 1.), 2.)); float m = abs(fract(a / 6.28318 * 12. + .5) - .5); c += vec3(1.,.70,.40) * smoothstep(.05,.03,m) * step(.72,r) * step(r,.84) * .8;
        c += vec3(1.,.80,.55) * (hand(p, vKind.z, .46, .035) + hand(p, vKind.w, .66, .024)) * .8 + vec3(1.,.25,.12) * hand(p, sec / 60. * .02 + vKind.w + .004 * sin(t * 6.283), .74, .010);
        vec2 b = abs(p - vec2(0.,-.02)) - vec2(.56,.17); if(max(b.x, b.y) < 0.) c = mix(c, vec3(.010,.008,.007), .88); float w = .22; c += vec3(1.,.66,.34) * (time(p + vec2(0.,.02), w, q) + colon(p + vec2(0.,.02), w)) * 1.35 * on;
      } else if(k < 1.5){ // Glass tubes with a glowing wire in each
        if(abs(p.y) > .56) discard; float w = .40; vec2 u = p; float ch = time(u, w, q), cell = fract(q.x + 2.) - .5; bool in_ = abs(q.x) < 2. && abs(p.x) > w * .22; float tube = in_ ? smoothstep(.46,.42, abs(cell)) * smoothstep(.54,.50, abs(p.y)) : 0.;
        c = vec3(.012,.009,.008); c += vec3(.10,.045,.02) * tube * (1. - abs(cell) * 1.4); c += vec3(.55,.62,.70) * tube * exp(-pow((cell + .33) * 16., 2.)) * .16; float buzz = .92 + .08 * step(.03, hash1(floor(t * 14.) + seed)); c += (vec3(1.5,.52,.10) * ch * 1.5 + vec3(1.,.28,.05) * tube * exp(-dot(vec2(cell * 1.6, p.y * 1.7), vec2(cell * 1.6, p.y * 1.7)) * 5.) * .34) * buzz * on; c += vec3(1.4,.45,.08) * colon(p, w) * 1.2; c += vec3(.30,.14,.07) * smoothstep(.50,.53,abs(p.y));
      } else if(k < 2.5){ // Flaps, as in an old station. One of them keeps trying to turn
        if(abs(p.y) > .50) discard; float w = .43; vec2 u = p; float ch = time(u, w, q), cell = fract(q.x + 2.), id = floor(q.x + 2.); bool in_ = abs(q.x) < 2. && abs(p.x) > w * .22; float flap = in_ ? smoothstep(.03,.06,cell) * smoothstep(.97,.94,cell) * smoothstep(.42,.40,abs(p.y)) : 0.; float try_ = fract(t * .16 + seed * .1), fall = smoothstep(.94,.97,try_) * smoothstep(1.,.97,try_) * step(2.5, id);
        c = vec3(.007,.008,.010); c += vec3(.030,.034,.040) * flap * (p.y > 0. ? .8 : 1.15) * (1. - fall * .6); c += vec3(.95,.93,.86) * ch * flap * .85 * on * (1. - fall * .5 * step(p.y, 0.)); c *= 1. - smoothstep(.018,.008,abs(p.y)) * .9 * flap; c += vec3(.95,.93,.86) * colon(p, w) * .7; c += vec3(.12,.13,.15) * smoothstep(.45,.48,abs(p.y));
      } else if(k < 3.5){ // Green dots
        if(abs(p.y) > .44) discard; vec2 grid = vec2(54., 24.), i = (floor(p * .5 * grid * vec2(1.,1.) ) + .5) / grid * 2., f = fract(p * .5 * grid) - .5; vec2 z; float w = .42, side = sign(i.x), px = i.x - side * w * .22; float d = side * px > 0. ? textureLod(tDig, vec2(((px / w < -1. ? vNum.x : px / w < 0. ? vNum.y : px / w < 1. ? vNum.z : vNum.w) + fract(px / w + 2.)) * 85. / 1024., i.y / (w * 1.5) + .5), 1.).r * step(abs(px / w), 2.) * step((abs(i.y) / (w * 1.5)), .5) * ((px / w < -1. && vNum.x > 10.) ? 0. : 1.) : 0.; d = max(d, colon(i, w)); float dot_ = smoothstep(.42,.24,length(f)), lod = smoothstep(120., 260., L * 6. / vKind.y); dot_ = mix(dot_, .42, lod);
        float rain = pow(fract(hash1(floor(p.x * 27.) + seed) + t * (.10 + .1 * hash1(floor(p.x * 27.) + 4.)) + i.y * .5), 9.); c = vec3(.002,.008,.004) + vec3(.10,1.,.38) * dot_ * (.018 + smoothstep(.3,.6,d) * 1.25 * on + rain * .12);
      } else { // Rings of light round a quiet dark
        if(r > 1.) discard; c = vec3(.004,.009,.014) * smoothstep(1.,.8,r); for(int i = 0; i < 4; i++){ float R = .70 + float(i) * .078, sp = fract(a / 6.28318 - t * (.03 + .02 * float(i)) * (i == 1 ? -1. : 1.) + seed * .37); c += mix(vec3(.10,.62,.80), gold, float(i) / 3.) * smoothstep(.016,.005,abs(r - R)) * (.10 + pow(sp, 5.) * 1.5); } float m = abs(fract(a / 6.28318 * 60. + .5) - .5); c += vec3(.45,.75,.85) * smoothstep(.16,.08,m) * step(.60,r) * step(r,.635) * .4;
        float w = .265; c += vec3(.72,.95,1.) * (time(p, w, q) + colon(p, w) * (.6 + .4 * step(.5, fract(t)))) * 1.25 * on;
      }
      c += c * vLit * vec3(.25,.12,.0) + gold * vLit * .10 * pow(max(1. - abs(r - .97) * 9., 0.), 2.);
      gl_FragColor = vec4(applyHaze(c, vWp), 1.); }` }));
  face.frustumCulled = false;
  // A dark body behind each face, and two arms into the wall
  const bodies: THREE.BufferGeometry[] = []; for (const h of all) { const flat = h.style === 0 || h.style === 4, tall = flat ? h.r : h.r * [1, 0.56, 0.5, 0.44][h.style], b = flat ? new THREE.CylinderGeometry(h.r * 1.03, h.r * 1.03, 0.6, 40).rotateX(Math.PI / 2) : new THREE.BoxGeometry(h.r * 2.06, tall * 2.08, 0.6); const arm = new THREE.BoxGeometry(h.r * 1.2, 0.5, 1.8).translate(0, 0, -0.9); for (const q of [b, arm]) { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute('uv'); bodies.push(o.rotateY(h.yaw).translate(h.x, h.y, h.z)); } }
  const body = new THREE.Mesh(mergeGeometries(bodies), new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: 'varying vec3 vWp, vN; void main(){ vN = normal; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vWp, vN; ${NOISE}${HAZE} void main(){ gl_FragColor = vec4(applyHaze(vec3(.010,.011,.013) * (.7 + .6 * max(vN.y, 0.)) + streetGlow(vWp) * .012 * (.4 + max(-vN.y, 0.)), vWp), 1.); }` }));
  // The light each throws on its wall
  const halo = new THREE.Mesh(g, glow({ vertexShader: 'attribute vec4 iPos, iKind; attribute float iLit; varying vec2 vP; varying vec3 vC; void main(){ vP = position.xy; float k = iKind.x; vC = (k < .5 ? vec3(1.,.45,.16) : k < 1.5 ? vec3(1.,.34,.07) : k < 2.5 ? vec3(.5,.48,.42) : k < 3.5 ? vec3(.10,.9,.35) : vec3(.18,.65,.85)) * (.10 + .12 * iLit); float s = sin(iPos.w), c = cos(iPos.w); vec2 q = position.xy * iKind.y * 2.1; vec3 w = iPos.xyz + vec3(c * q.x, q.y, -s * q.x) - vec3(s, 0., c) * 1.5; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }', fragmentShader: 'varying vec2 vP; varying vec3 vC; void main(){ float k = max(1. - length(vP), 0.); gl_FragColor = vec4(vC * k * k, 1.); }' })); halo.frustumCulled = false;
  const group = new THREE.Group(); group.add(body, face, halo); body.frustumCulled = false;
  return { group, find(h: number) { const i = all.findIndex((q) => q.n === h); if (i >= 0) { lit.setX(i, 1); lit.needsUpdate = true; } } };
}
