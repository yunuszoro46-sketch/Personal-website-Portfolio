import * as THREE from 'three';
import { CALCULUS } from '../core/places';
import { HAZE, NOISE, glow } from './atmosphere';

/**
 * The Tower of Calculus. From far away it is a rough stack of slices; the closer you come, the thinner they get,
 * until the sum has become the curve. A four-dimensional cube turns in its waist.
 */
const FORMULAS = ['V = π ∫ r(y)² dy', 'lim  Σ f(xᵢ) Δx  =  ∫ f(x) dx', 'eˣ = Σ xⁿ / n!', 'd/dx ∫ f(t) dt = f(x)', 'e^{iπ} + 1 = 0', '∫ e^{−x²} dx = √π'];
const { x: X, z: Z, h: H, waist } = CALCULUS;

function board(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.textBaseline = 'middle';
  FORMULAS.forEach((f, i) => {
    const parts = f.split(/\^\{(.+?)\}/), size = 92, draw = (at: number, paint: boolean) => { parts.forEach((t, k) => { x.font = `italic ${k % 2 ? size * .58 : size}px "STIX Two Math", "Cambria Math", "DejaVu Serif", Georgia, serif`; if (paint) x.fillText(t, at, 85 + i * 170 - (k % 2 ? 34 : 0)); at += x.measureText(t).width; }); return at; };
    const w = draw(0, false), k = Math.min(1, 960 / w); x.save(); x.translate(512, 0); x.scale(k, 1); draw(-w / 2, true); x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

export function makeCalculus() {
  const group = new THREE.Group(), uNear = { value: 0 }; group.position.set(X, 0, Z);
  const R = `float rAt(float v){ float d = v - ${waist.toFixed(3)}; return 5. + 36.12 * sqrt(1. + 26. * d * d) * abs(d); }`;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 420, true).translate(0, .5, 0), glow({
    side: THREE.DoubleSide, uniforms: { uNear },
    vertexShader: `uniform float uNear, uTime; varying vec3 vWp, vP; varying float vN; ${R} void main(){ float v = position.y, n = floor(exp2(mix(3.6, 8., uNear)) + .5), q = (floor(min(v, .9999) * n) + .5) / n; vN = n;
      float r = mix(rAt(q), rAt(v), smoothstep(.86, 1., uNear)); vP = vec3(atan(position.z, position.x), v, r); vec4 w = modelMatrix * vec4(position.x * r, v * ${H.toFixed(1)}, position.z * r, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uNear; varying vec3 vWp, vP; varying float vN; ${NOISE}${HAZE}
      void main(){ float a = vP.x / 6.28318 * 48., y = vP.y * ${H.toFixed(1)}, w = abs(vP.y - ${waist.toFixed(3)}); vec2 g = vec2(a, y / 3.4), f = abs(fract(g) - .5), fw = fwidth(g);
        float line = max(smoothstep(.5 - fw.x * 1.1 - .015, .5, f.x), smoothstep(.5 - fw.y * 1.1 - .02, .5, f.y)); line = mix(line, .16, smoothstep(.3, .9, max(fw.x, fw.y)));
        vec2 id = floor(g); float h = hash2(id + 7.), run = fract(vP.y * 3. - uTime * .05 + hash1(id.x) * 2.), lit = step(.90 - .12 * uNear, h) * (.3 + .7 * step(.5, fract(h * 17. + uTime * .15)));
        // Bronze below, blue above, and white where the two halves touch
        vec3 c = mix(vec3(1.,.46,.16), vec3(.12,.56,.86), smoothstep(${(waist - .16).toFixed(3)}, ${(waist + .2).toFixed(3)}, vP.y)); c = mix(c, vec3(1.,.95,.88), exp(-w * 16.));
        float slice = smoothstep(.12, 0., abs(fract(vP.y * vN) - .02)) * (1. - uNear) * .5;
        vec3 V = normalize(cameraPosition - vWp); float rim = pow(max(1. - abs(dot(normalize(vec3(cos(vP.x), 0., sin(vP.x))), normalize(vec3(V.x, 0., V.z)))), 0.), 3.);
        vec3 o = c * (line * (.16 + pow(run, 8.) * 1.1) + lit * .42 + slice + rim * .30 + .012) + c * exp(-w * 30.) * .55;
        float d = length(vWp - cameraPosition); gl_FragColor = vec4(o * exp(-max(d - 30., 0.) * .0017) * smoothstep(1., .94, vP.y) * smoothstep(2., 14., d), 1.); }`,
  })); shell.frustumCulled = false; group.add(shell);

  // A tesseract: 16 corners, 32 edges, turning through a direction we cannot point to
  const p: number[] = [], q: number[] = [], corner = (i: number) => [i & 1, i >> 1 & 1, i >> 2 & 1, i >> 3 & 1].map((b) => b * 2 - 1);
  for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) if (!(i >> b & 1)) { const A = corner(i), B = corner(i | 1 << b); for (let s = 0; s < 5; s++) for (const t of [s / 5, (s + 1) / 5]) { const m = A.map((v, k) => v + (B[k] - v) * t); p.push(m[0], m[1], m[2]); q.push(m[3]); } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tg.setAttribute('aW', new THREE.Float32BufferAttribute(q, 1));
  const cube = new THREE.LineSegments(tg, glow({ vertexShader: `attribute float aW; uniform float uTime; varying float vW; mat2 r(float a){ float s = sin(a), c = cos(a); return mat2(c,-s,s,c); } void main(){ vec4 p = vec4(position, aW); p.xw = r(uTime * .31) * p.xw; p.yz = r(uTime * .17) * p.yz; p.yw = r(uTime * .11) * p.yw; vW = p.w; vec3 q = p.xyz * (13. / (3.2 - p.w)); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: 'varying float vW; void main(){ gl_FragColor = vec4(mix(vec3(.10,.50,1.), vec3(1.5,1.2,.9), smoothstep(-1.6, 1.6, vW)) * 1.6, 1.); }' }));
  cube.position.y = H * waist; cube.frustumCulled = false; group.add(cube);

  const map = board(), rings: THREE.Group[] = [];
  FORMULAS.forEach((_, i) => {
    const ring = new THREE.Group(), r = [34, 30, 38, 33, 24, 27][i], w = [40, 52, 34, 44, 34, 40][i]; ring.position.y = [18, 42, 66, 92, 118, 150][i]; ring.rotation.y = i * 2.1;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w * .166, 24, 1, true, -w / r / 2, w / r), glow({ side: THREE.DoubleSide, uniforms: { map: { value: map }, uNear }, vertexShader: 'varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D map; uniform float uNear, uTime; varying vec2 vUv; varying vec3 vWp; void main(){ vec2 u = vUv; if(!gl_FrontFacing) u.x = 1. - u.x; float a = texture2D(map, vec2(u.x, (${(5 - i).toFixed(1)} + u.y) / 6.)).r; float d = length(vWp - cameraPosition); gl_FragColor = vec4(vec3(1.,.86,.64) * a * (.5 + .8 * uNear) * exp(-d * .0022), 1.); }` }));
    ring.add(m); rings.push(ring); group.add(ring);
  });
  return { group, update(dt: number, near: boolean) { uNear.value += ((near ? 1 : 0) - uNear.value) * (1 - Math.exp(-dt * .55)); rings.forEach((r, i) => { r.rotation.y += dt * (i % 2 ? -.07 : .09); }); } };
}
