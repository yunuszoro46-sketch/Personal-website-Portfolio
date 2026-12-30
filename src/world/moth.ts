import * as THREE from 'three';
import { rng } from '../core/math';
import { NOISE, glow } from './atmosphere';

/** The guide: a moth made of green light that always knows the way. It flies toward -z with its back to you. */
export interface Moth { group: THREE.Group; /** `near` is how far it is from the eye: a moth in front of the lens fades instead of filling it with light. */ update(t: number, dt: number, speed: number, near: number): void }

/** One pair of wings painted like a photograph taken twice: right side only, body at the left edge. */
export function wing(tint: 'green' | 'blue' = 'green'): THREE.CanvasTexture {
  const S = 768, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!, r = rng(111);
  const paint = (path: Path2D, stops: [number, string][], at: number[], root: number[], fan: [number, number], reach: number, alpha: number) => {
    x.save(); x.globalAlpha = alpha; x.clip(path); const g = x.createRadialGradient(root[0], root[1], 10, at[0], at[1], at[2]); for (const [k, s] of stops) g.addColorStop(k, s); x.fillStyle = g; x.fillRect(0, 0, S, S);
    // Pleats and veins fan out from the shoulder
    for (let i = 0; i <= 13; i++) { const a = fan[0] + ((fan[1] - fan[0]) * i) / 13, ex = root[0] + Math.cos(a) * reach, ey = root[1] + Math.sin(a) * reach; const b = a + .045; x.fillStyle = i % 2 ? 'rgba(225,255,150,.13)' : 'rgba(0,30,8,.20)'; x.beginPath(); x.moveTo(root[0], root[1]); x.lineTo(ex, ey); x.lineTo(root[0] + Math.cos(b) * reach, root[1] + Math.sin(b) * reach); x.fill(); x.strokeStyle = 'rgba(8,45,14,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(root[0], root[1]); x.quadraticCurveTo(root[0] + Math.cos(a - .1) * reach * .5, root[1] + Math.sin(a - .1) * reach * .5, ex, ey); x.stroke(); }
    for (let i = 0; i < 900; i++) { x.fillStyle = r() < .5 ? 'rgba(240,255,170,.07)' : 'rgba(0,40,10,.08)'; x.beginPath(); x.arc(r() * S, r() * S, 1 + r() * 5, 0, 7); x.fill(); }
    x.restore(); x.save(); x.globalAlpha = alpha; x.strokeStyle = tint === 'blue' ? 'rgba(120,200,255,.75)' : 'rgba(170,255,130,.75)'; x.shadowColor = tint === 'blue' ? '#3f9dff' : '#4dff70'; x.shadowBlur = 14; x.lineWidth = 3; x.stroke(path); x.restore();
  };
  const fore = new Path2D('M20 300 C110 210 260 130 420 104 C500 92 548 118 556 160 C560 200 520 236 505 282 C492 320 452 336 440 380 C430 420 396 412 384 450 C370 470 330 452 300 430 C210 380 110 340 20 318 Z'), back = new Path2D('M20 322 C120 352 240 420 300 500 C330 548 302 580 296 616 C286 650 262 652 256 688 C246 716 238 690 226 706 C214 736 204 740 196 712 C182 690 168 716 150 702 C118 690 100 706 84 668 C60 590 36 470 20 340 Z'), ghost = new Path2D('M20 304 C160 230 330 180 470 190 C590 200 690 250 738 306 C744 340 716 352 706 384 C680 408 640 400 610 430 C570 444 540 440 500 476 C460 492 420 480 384 452 C250 380 120 340 20 320 Z');
  x.globalCompositeOperation = 'lighter';
  if (tint === 'blue') {
    const night = '#04243f', sea = '#0d4f86', sky = '#3f8fd0', ice = '#cfe9ff';
    paint(fore, [[0, sea], [.35, night], [.66, sea], [.86, sky], [1, night]], [60, 310, 600], [20, 308], [-.62, .42], 620, .95); paint(back, [[0, sky], [.4, sea], [.7, night], [.9, sky], [1, night]], [60, 340, 420], [20, 326], [.40, 1.46], 470, .95);
    // Pale windows near the edge, the way some butterflies have them
    x.fillStyle = ice; x.shadowColor = sky; x.shadowBlur = 18; for (const [px, py, a, b, turn] of [[470, 150, 34, 12, -.2], [410, 210, 52, 17, .2], [385, 262, 56, 18, .3], [350, 312, 52, 17, .4], [310, 356, 44, 14, .5], [250, 520, 40, 14, .9], [212, 580, 38, 13, 1.1], [168, 610, 36, 12, 1.3]]) { x.globalAlpha = .62; x.beginPath(); x.ellipse(px, py, a, b, turn, 0, 7); x.fill(); } x.globalAlpha = 1; x.shadowBlur = 0;
  } else {
  const lime = '#d9f25a', leaf = '#4fd45c', deep = '#0d5a22', peach = '#f08a52';
  paint(ghost, [[0, '#1d5a1c'], [.45, '#a8c23c'], [.72, '#c9b246'], [.86, '#35c062'], [1, '#0a4a20']], [80, 310, 660], [20, 310], [-.42, .34], 780, .62);
  paint(fore, [[0, '#9be04a'], [.22, '#2a6a22'], [.52, '#4c7a24'], [.70, lime], [.80, peach], [.90, '#d8a94e'], [1, deep]], [60, 310, 560], [20, 308], [-.62, .42], 620, .85);
  paint(back, [[0, lime], [.45, '#c6e04c'], [.68, '#e0b65a'], [.80, leaf], [1, '#1a7a3a']], [60, 340, 420], [20, 326], [.40, 1.46], 470, .9);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function makeMoth(light: boolean): Moth {
  const group = new THREE.Group(), body = new THREE.Group(), map = { value: wing() }, flap = { value: 0 }, amp = { value: 1 }, far = { value: 1 };
  body.rotation.x = 1.02; group.add(body); // leaning back, so the pattern faces the car behind it
  const geo = new THREE.PlaneGeometry(1, 1, 14, 6).translate(.5, 0, 0);
  for (const late of [0, 1]) for (const s of [-1, 1]) {
    const m = new THREE.Mesh(geo, glow({ side: THREE.DoubleSide, uniforms: { tMap: map, uFlap: flap, uAmp: amp, uFar: far },
      vertexShader: `uniform float uFlap, uAmp; varying vec2 vUv; varying float vL; void main(){ vUv = uv; float u = position.x, a = (.16 + .78 * sin(uFlap - ${(late * .55).toFixed(2)} - u * .55)) * uAmp; vec3 p = vec3(cos(a) * u * ${s}. * 3.5, sin(a) * u * 3.5, (.02 - position.y) * 3.5 + .3); vec4 m = modelViewMatrix * vec4(p, 1.); vL = -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform sampler2D tMap; uniform float uFar; varying vec2 vUv; varying float vL; void main(){ vec3 c = texture2D(tMap, vUv).rgb; gl_FragColor = vec4(c * ${late ? '.20' : '.62'} * exp(-vL * .0012) * uFar, 1.); }` })); m.frustumCulled = false; body.add(m);
  }
  const skin = new THREE.MeshBasicMaterial(), trunk = new THREE.Mesh(new THREE.CapsuleGeometry(.13, 1.05, 4, 10).rotateX(Math.PI / 2).translate(0, .02, .35), skin); body.add(trunk);
  const feel = new THREE.BufferGeometry(), f: number[] = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const k of [i, i + 1]) f.push(s * (.05 + .55 * Math.pow(k / 6, 1.6)), .08 + .1 * (k / 6), -.25 - k * .16); feel.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); body.add(new THREE.LineSegments(feel, new THREE.LineBasicMaterial({ color: new THREE.Color(.5, .9, .35) })));
  // Dust from the wings, left behind in the air
  const n = light ? 50 : 130, r = rng(8), seed = new Float32Array(n * 3).map(() => r()), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(seed, 3)); const run = { value: 0 };
  const dust = new THREE.Points(dg, glow({ uniforms: { uPx: { value: 1 }, uRun: run }, vertexShader: `uniform float uTime, uPx, uRun; varying float vA; ${NOISE} void main(){ float t = fract(position.x + uTime * (.22 + position.y * .2)); vec3 p = vec3((position.y - .5) * 5., (position.z - .5) * 2.2 - t * 1.6, t * (3. + uRun * 13.)); p.x += sin(t * 7. + position.z * 9.) * .5; vA = (1. - t) * smoothstep(0., .1, t) * (.3 + .7 * position.z); vec4 m = modelViewMatrix * vec4(p, 1.); gl_PointSize = clamp(uPx * .11 / -m.z, 1.5, 9.); gl_Position = projectionMatrix * m; }`, fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.55,1.,.30) * smoothstep(.5, .0, d) * vA * .9, 1.); }' })); dust.frustumCulled = false; group.add(dust);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow({ uniforms: { uFar: far }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy * 2.; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy * 15.; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float uFar; varying vec2 vP; void main(){ gl_FragColor = vec4(vec3(.06,.30,.08) * uFar * pow(max(1. - length(vP), 0.), 2.4) * .8, 1.); }' })); group.add(halo);
  group.scale.setScalar(1.15); let glide = 0;
  return { group, update(t, dt, speed, near) {
    const q = Math.min(1, Math.max(0, (near - 3) / 17)); far.value = .05 + .95 * q * q * (3 - 2 * q); skin.color.setRGB(.62, .95, .30).multiplyScalar(far.value);
    const k = Math.min(1, speed / 26); run.value += (k - run.value) * Math.min(1, dt * 3); glide += dt * .5; const beat = .55 + .45 * Math.sin(glide * 1.7) ; flap.value += dt * (3.4 + k * 7.5) * (.55 + .45 * beat); amp.value = .72 + .28 * beat;
    body.position.y = -Math.sin(flap.value) * .35 + Math.sin(t * .9) * .4; body.rotation.z = Math.sin(t * .8) * .16; body.rotation.x = 1.12 - run.value * .28;
  } };
}
