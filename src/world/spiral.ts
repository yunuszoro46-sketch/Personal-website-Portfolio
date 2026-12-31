import * as THREE from 'three';
import type { V3 } from '../core/math';
import { COUNT, EYE, GAP, TOP, isPrime, joints } from '../core/spiral';
import { NO_REFLECT, glow } from './atmosphere';

const max = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const, GOLD = Math.PI * (3 - Math.sqrt(5));

/** The way itself: a river of light that turns to face you, and three threads wound round it. */
function river(way: V3[]) {
  const pos: number[] = [], dir: number[] = [], at: number[] = [], idx: number[] = []; let run = 0, base = 0;
  const strip = (p: THREE.Vector3[], kind: number) => { run = 0;
    p.forEach((v, i) => { const t = p[Math.min(p.length - 1, i + 1)].clone().sub(p[Math.max(0, i - 1)]).normalize(); if (i) run += v.distanceTo(p[i - 1]); for (const s of [-1, 1]) { pos.push(v.x, v.y, v.z); dir.push(t.x, t.y, t.z); at.push(s, run, kind, Math.min(i, p.length - 1 - i) / 12); } if (i) { const b = base + i * 2; idx.push(b - 2, b - 1, b, b, b - 1, b + 1); } }); base += p.length * 2; };
  const line = way.map((p) => new THREE.Vector3(p.x, p.y, p.z)); strip(line, 0);
  for (let k = 0; k < 3; k++) { const wound: THREE.Vector3[] = [], n = way.length * 2;
    for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * (line.length - 1), a = Math.floor(u), b = Math.min(line.length - 1, a + 1), p = line[a].clone().lerp(line[b], u - a), t = line[b].clone().sub(line[Math.max(0, a - (a === b ? 1 : 0))]).normalize(), s = new THREE.Vector3(-t.z, 0, t.x).normalize(), up = s.clone().cross(t), w = i * 0.16 + (k * Math.PI * 2) / 3; wound.push(p.addScaledVector(s, Math.cos(w) * 5.5).addScaledVector(up, Math.sin(w) * 5.5)); }
    strip(wound, 1 + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(idx);
  const o = new THREE.Mesh(g, glow({ ...max, side: THREE.DoubleSide, vertexShader: `attribute vec3 aD; attribute vec4 aT; varying vec4 vT; varying float vL, vThin; void main(){ vec3 to = position - cameraPosition; float L = length(to), w = aT.z < .5 ? 2.6 : .42, least = L * (aT.z < .5 ? .0060 : .0016); vThin = min(1., w / least); vec3 s = normalize(cross(aD, to)); vT = aT; vL = L; gl_Position = projectionMatrix * viewMatrix * vec4(position + s * aT.x * max(w, least), 1.); }`,
    fragmentShader: `varying vec4 vT; varying float vL, vThin; uniform float uTime; void main(){ float x = abs(vT.x), ends = clamp(vT.w, 0., 1.), k = vT.z, run = vT.y; vec3 amber = vec3(1.,.50,.16), cyan = vec3(.12,.62,.78); vec3 tint = mix(amber, cyan, .5 + .5 * sin(run * .006 - uTime * .12 + k));
      float pulse = pow(max(1. - fract(run / 74. - uTime * .70), 0.), 9.), dash = smoothstep(.5, .9, sin(run * .52 - uTime * 27.) * .5 + .5); vec3 c;
      if(k < .5) c = tint * exp(-x * x * 5.5) * (.16 + .10 * dash) + mix(tint, vec3(1.), .55) * exp(-x * x * 46.) * (.34 + pulse * 1.5); else c = tint * (1. - x * .7) * (.26 + pow(max(1. - fract(run / 130. - uTime * .42 + k * .37), 0.), 16.) * 1.4);
      float nearEye = smoothstep(4., 26., vL); gl_FragColor = vec4(c * ends * vThin * nearEye * mix(1., .55, smoothstep(300., 1100., vL)), 1.); }` })); o.frustumCulled = false; return o;
}

/** A ring to pass through where one quarter ends and the next begins. */
function rings(way: V3[]) {
  const pos: number[] = [], k: number[] = [];
  joints().forEach((j, n) => { let i = 0, d = 1e9; way.forEach((w, q) => { const e = Math.hypot(w.x - j.x, w.z - j.z); if (e < d) { d = e; i = q; } }); if (d > 12 || i < 2 || i > way.length - 3) return;
    const p = way[i], t = new THREE.Vector3(way[i + 1].x - way[i - 1].x, 0, way[i + 1].z - way[i - 1].z).normalize(), N = 90;
    for (const R of [13, 13.7, 15.4]) for (let a = 0; a < N; a++) for (const e of [a, a + 1]) { const w = (e / N) * Math.PI * 2; pos.push(p.x - t.z * Math.cos(w) * R, p.y + Math.sin(w) * R, p.z + t.x * Math.cos(w) * R); k.push(e / N + n * 0.2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
  return new THREE.LineSegments(g, glow({ ...max, vertexShader: 'attribute float aK; varying float vK; void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vK; uniform float uTime; void main(){ gl_FragColor = vec4(vec3(1.,.62,.26) * (.30 + pow(fract(vK * 3. - uTime * .3), 8.) * 1.6), 1.); }' }));
}

/** Every number skips down the line in steps of its own size, left and right in turn. The points nobody lands on are the primes. */
function sieve() {
  const pos: number[] = [], run: number[] = [], who: number[] = [], pts: number[] = [], pk: number[] = [];
  for (let n = 1; n <= COUNT; n++) { const a = n * GOLD, c = Math.cos(a), s = Math.sin(a), R = (n * GAP) / 2;
    for (let k = 0; (k + 1) * n <= COUNT; k++) { const mid = TOP - (k + 0.5) * n * GAP, N = 10 + Math.min(34, n), side = k % 2 ? -1 : 1; for (let i = 0; i < N; i++) for (const e of [i, i + 1]) { const w = (e / N) * Math.PI, x = Math.sin(w) * R * side; pos.push(EYE.x + c * x, mid + Math.cos(w) * R, EYE.z + s * x); run.push((k + e / N) * n); who.push(n); } }
    pts.push(EYE.x, TOP - n * GAP, EYE.z); pk.push(isPrime(n) ? n : -n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(run, 1)); g.setAttribute('aN', new THREE.Float32BufferAttribute(who, 1));
  const lines = new THREE.LineSegments(g, glow({ ...max, vertexShader: 'attribute float aR, aN; varying float vR, vN; void main(){ vR = aR; vN = aN; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vR, vN; uniform float uTime; void main(){ float d = mod(uTime * 5. - vR, ${COUNT + 14}.), head = exp(-d * .42); vec3 tint = mix(vec3(1.,.56,.20), vec3(.16,.60,.72), smoothstep(3., 26., vN)); gl_FragColor = vec4(tint * (mix(.26, .10, smoothstep(4., 40., vN)) + head * .95), 1.); }` }));
  const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); p.setAttribute('aN', new THREE.Float32BufferAttribute(pk, 1));
  const dots = new THREE.Points(p, glow({ uniforms: { uPx: { value: 1 } }, vertexShader: `attribute float aN; varying float vP, vB; uniform float uTime, uPx; void main(){ float prime = step(0., aN); vP = prime; float d = mod(uTime * 5. - abs(aN), ${COUNT + 14}.); vB = .55 + exp(-d * .5) * 1.6; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * mix(1.0, 4.6, prime) / -v.z, 1.6, 40.); }`,
    fragmentShader: 'varying float vP, vB; void main(){ float d = length(gl_PointCoord - .5) * 2.; vec3 c = mix(vec3(.4,.25,.12), vec3(1.,.90,.72), vP) * (smoothstep(.42, .28, d) + exp(-d * 4.) * .5 * vP) * vB * smoothstep(1., .7, d); gl_FragColor = vec4(c, 1.); }' }));
  return { lines, dots };
}

export function makeSpiral(way: V3[]) {
  const group = new THREE.Group(), s = sieve(); group.add(river(way), rings(way), s.lines, s.dots); group.traverse((o) => { o.frustumCulled = false; o.layers.set(NO_REFLECT); });
  return { group, points: s.dots, update(eye: THREE.Vector3) { const d = Math.hypot(eye.x - EYE.x, eye.z - EYE.z); s.lines.visible = s.dots.visible = d < 900; group.visible = eye.z < 1500 && eye.x < 1500; } };
}
