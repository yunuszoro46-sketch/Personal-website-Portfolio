import * as THREE from 'three';
import { rng } from '../core/math';
import { CLOCK } from '../core/places';
import { faceAt, label } from '../core/synchro';
import { NOISE, glow } from './atmosphere';

/** A crystal grown from one seed: dots that drift in and stick, each copied to twelve places. Red holds when a dot arrived, green that it is there. */
function crystal(light: boolean): THREE.CanvasTexture {
  const S = light ? 512 : 1024, N = 221, C = 110, R = 104, r = rng(1111), order = new Float32Array(N * N), list: number[] = []; let far = 4;
  const add = (x: number, y: number) => { for (let i = 0; i < 6; i++) for (const m of [1, -1]) { const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), px = Math.round(C + x * c - y * m * s), py = Math.round(C + x * s + y * m * c); if (!order[py * N + px]) { order[py * N + px] = list.length + 1; list.push(px, py); } } far = Math.max(far, Math.hypot(x, y)); };
  add(0, 0); add(3, 1);
  for (let tries = 0; far < R - 3 && tries < 60000; tries++) {
    const a = r() * 6.283; let x = Math.cos(a) * (far + 3), y = Math.sin(a) * (far + 3);
    for (let k = 0; k < 900; k++) { const b = r() * 6.283; x += Math.cos(b) * 1.1; y += Math.sin(b) * 1.1; const d = Math.hypot(x, y); if (d > far + 14 || d > R) break; const i = Math.round(C + y) * N + Math.round(C + x); if ((order[i + 1] || order[i - 1] || order[i + N] || order[i - N]) && r() < 0.5) { add(x, y); break; } }
  }
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, u = S / N; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighten';
  for (let i = 0; i < list.length; i += 2) { const x = list[i], y = list[i + 1], k = Math.round((255 * Math.hypot(x - C, y - C)) / R); g.fillStyle = `rgb(${k},255,0)`; g.fillRect(x * u - u * 0.35, y * u - u * 0.35, u * 1.7, u * 1.7); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

/** The clock that only shows 1:11, 2:22, 3:33. The planets around it fall into line each time it changes. */
export function makeClock(light: boolean) {
  const group = new THREE.Group(), digits = document.createElement('canvas'); digits.width = 512; digits.height = 192; const q = digits.getContext('2d')!, tDig = new THREE.CanvasTexture(digits), uK = { value: 0 }, uHands = { value: new THREE.Vector2() }, uHit = { value: 0 }; let shown = '', until = 0;
  const write = (s: string) => { if (s === shown) return; shown = s; q.fillStyle = '#000'; q.fillRect(0, 0, 512, 192); q.fillStyle = '#fff'; q.font = '300 128px "B612 Mono", monospace'; q.textAlign = 'center'; q.textBaseline = 'middle'; const [h, m] = s.split(':'), wide = q.measureText('0').width, all = (h.length + 2.44) * wide; let at = 256 - all / 2; for (const c of h) { q.fillText(c, at + wide / 2, 100); at += wide; } q.fillText(':', at + wide * 0.22, 94); at += wide * 0.44; for (const c of m) { q.fillText(c, at + wide / 2, 100); at += wide; } tDig.needsUpdate = true; };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow({ side: THREE.DoubleSide, uniforms: { tCr: { value: crystal(light) }, tDig: { value: tDig }, uK, uHands, uHit }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vP; uniform sampler2D tCr, tDig; uniform float uK, uHit, uTime; uniform vec2 uHands; ${NOISE}
    float ray(vec2 p, float a, float l, float w){ vec2 d = vec2(sin(a), cos(a)); float t = dot(p, d), s = abs(p.x * d.y - p.y * d.x); return (smoothstep(w, w * .3, s) + exp(-s * 60.) * .28) * smoothstep(.27, .29, t) * smoothstep(l, l - .02, t); }
    void main(){ vec2 p = gl_FrontFacing ? vP : vec2(-vP.x, vP.y); float r = length(p); if(r > 1.) discard; float a = atan(p.x, p.y), arrive = exp(-uK * 9.), grown = smoothstep(0., .62, uK);
      vec2 e = texture2D(tCr, p / .72 * .5 + .5).rg; float in_ = step(r, .72), here = e.g * smoothstep(.02, -.02, e.r - grown * 1.04) * in_, tip = here * smoothstep(.10, 0., grown * 1.04 - e.r) * step(grown, .995), old = e.g * in_ * arrive;
      vec3 copper = mix(vec3(1.,.44,.20), vec3(1.,.62,.40), e.r), c = copper * (here * (.42 + .14 * sin(e.r * 26. - uTime * 1.4)) + old * 1.2) + vec3(1.,.86,.66) * tip * 1.5;
      c *= smoothstep(.235, .265, r); // a quiet middle for the digits
      vec2 t = p / vec2(.40, .15) * .5 + .5; if(all(lessThan(abs(t - .5), vec2(.5)))) c += vec3(.80,.97,1.) * texture2D(tDig, t).r * (1.15 + arrive * 2.);
      c += vec3(.55,.90,1.) * (ray(p, uHands.x, .50, .012) + ray(p, uHands.y, .70, .007)) * 1.2;
      float w = fwidth(r) * 1.2; float m = abs(fract(a / 6.28318 * 60. + .5) - .5), big = abs(fract(a / 6.28318 * 12. + .5) - .5); c += vec3(.5,.62,.66) * smoothstep(.09, .05, m) * step(.755, r) * step(r, .770) * .5 + vec3(1.,.72,.45) * smoothstep(.022, .014, big) * step(.745, r) * step(r, .785);
      // Five planets, each quicker than the next. At the change they stand in one line
      for(int i = 0; i < 5; i++){ float f = float(i), R = .815 + f * .042, an = uK * 6.28318 * (5. - f); vec2 at = vec2(sin(an), cos(an)) * R; float d = length(p - at), back = mod(an - a, 6.28318); vec3 tint = mix(vec3(1.,.55,.25), vec3(.35,.80,1.), f / 4.); c += tint * (smoothstep(w * 1.5, 0., abs(r - R)) * (.10 + .55 * exp(-back * 1.6)) + smoothstep(.013, .008, d) * 1.6 + exp(-d * 85.) * .6); }
      c += vec3(1.,.9,.75) * exp(-abs(p.x) * 260.) * step(0., p.y) * step(.24, r) * arrive * 1.6; float wave = fract(uTime * .22); c += vec3(.45,.95,1.) * uHit * exp(-abs(r - wave) * 34.) * (1. - wave) * 1.6;
      gl_FragColor = vec4(c * (1. + uHit * .5), 1.); }` })); face.scale.setScalar(CLOCK.r); face.position.set(CLOCK.x, CLOCK.y, CLOCK.z); face.rotation.y = CLOCK.yaw; group.add(face);
  return { group, /** The visitor's own clock just showed one of these. */ hit(s: string, now: number) { until = now + 60; shown = ''; write(s); }, update(t: number, cam: THREE.Vector3) {
    group.visible = cam.distanceTo(face.position) < 900; const f = faceAt(t); uK.value = f.k; uHit.value += ((t < until ? 1 : 0) - uHit.value) * 0.03; if (t >= until) write(label(f.h, f.m)); uHands.value.set(((f.h % 12) + f.m / 60) / 12, f.m / 60).multiplyScalar(Math.PI * 2);
  } };
}
