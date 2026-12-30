import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { GEOMETRY } from '../core/places';
import { CODE, HAZE, NOISE, glow, shared } from './atmosphere';

/** The green side of the city: cities like stacked saucers in the fog, and a column of geometry with a light inside. */

/** Saucer: a thin rim, a shallow roof, a deeper belly. `u` runs round it, `v` from the belly to the roof. */
function saucer(R: number, tall: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = -1 + 2 * t, w = Math.pow(1 - Math.pow(Math.abs(a), 1.7), .62); pts.push(new THREE.Vector2(Math.max(w * R, .01), (a < 0 ? a * .62 : a * .42) * tall)); }
  return new THREE.LatheGeometry(pts, 96);
}

function cities(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [], r = rng(31);
  const disc = (x: number, y: number, z: number, R: number, tall: number) => { const g = saucer(R, tall); g.setAttribute('aR', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(R), 1)); parts.push(g.translate(x, y, z)); };
  const stack = (x: number, z: number, y: number, s: number) => { disc(x, y, z, 118 * s, 36 * s); disc(x, y + 44 * s, z, 150 * s, 44 * s); disc(x, y + 96 * s, z, 92 * s, 40 * s); const g = new THREE.CylinderGeometry(16 * s, 30 * s, y + 60 * s, 24, 1, true).translate(x, (y + 60 * s) / 2, z); g.setAttribute('aR', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(20 * s), 1)); parts.push(g); };
  stack(-1010, -330, 150, 1); stack(-1090, -800, 190, 1.25); stack(-650, -1080, 170, 1.05); stack(-1500, -520, 230, 1.5); stack(-330, -1330, 210, 1.1); stack(-1240, -1300, 260, 1.6);
  // One is right overhead, above anything that can fly
  disc(-700, 372, -610, 235, 96); disc(-905, 236, -560, 120, 46);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 60 + r() * 120, h = 14 + r() * 44, g = new THREE.CylinderGeometry(.5, .2, h, 5).translate(-700 + Math.cos(a) * d, 318 - h / 2 + d * .10, -610 + Math.sin(a) * d); g.setAttribute('aR', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(0), 1)); parts.push(g); }
  const m = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared },
    vertexShader: 'attribute float aR; varying vec3 vWp, vN; varying vec2 vUv; varying float vR; void main(){ vUv = uv; vR = aR; vN = normal; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `uniform float uTime; varying vec3 vWp, vN; varying vec2 vUv; varying float vR; ${NOISE}${HAZE}
      void main(){
        vec3 N = normalize(vN), V = normalize(vWp - cameraPosition); if(dot(N, V) > 0.) N = -N;
        // Plates in rings and ribs, each its own shade of old metal
        float rings = vUv.y * 30., ribs = vUv.x * floor(6.2832 * max(vR, 6.) / 9.); vec2 id = vec2(floor(ribs / (1. + floor(hash1(floor(rings)) * 5.))), floor(rings)); float plate = hash2(id + 3.);
        float fr = fwidth(rings), seam = mix(smoothstep(0., .10, abs(fract(rings) - .5) - .0) , 1., smoothstep(.2, .6, fr));
        vec3 c = mix(vec3(.010,.016,.012), vec3(.040,.054,.038), plate) * (.45 + .75 * max(N.y, 0.)) * (.55 + .45 * seam);
        c += vec3(.05,.12,.06) * pow(max(1. - abs(dot(N, V)), 0.), 4.);
        // Windows gather in dashes round the rim
        vec2 w = vec2(ribs * 3., rings * 3.), wi = floor(w), wf = fract(w); float crowd = smoothstep(.55, .78, vnoise(vec2(wi.x * .09, floor(rings) * 3.7))), far = smoothstep(.3, .9, max(fwidth(w.x), fwidth(w.y)));
        float on = step(.62, hash2(wi + 11.)) * crowd * step(.5, vR), spot = mix(step(.2, wf.x) * step(wf.x, .8) * step(.3, wf.y) * step(wf.y, .62), .16, far);
        vec3 tint = mix(vec3(.10,.95,.42), vec3(.35,.85,1.), step(.80, hash2(wi + 5.))); tint = mix(tint, vec3(1.,.62,.24), step(.955, hash2(wi + 8.))); c += tint * on * spot * .75;
        // Seen from the rest of the city they stand deep in the fog
        vec3 d = vWp - cameraPosition; float L = length(d), k = 1. - exp(-max(L - 120., 0.) * mix(.0016, .0019, uJade)); vec3 fog = mix(hazeColor(d / L), vec3(.030,.150,.060) * (.35 + .65 * smoothstep(.6, 0., d.y / L)), .35 + .3 * uJade); gl_FragColor = vec4(mix(c, fog, k), 1.);
      }` })); m.frustumCulled = false; return m;
}

/** Sixteen drawings, each inside its own square of the sheet. */
function drawings(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 4; const x = c.getContext('2d')!; x.lineCap = 'round'; x.lineJoin = 'round';
  const P = (n: number, R: number, a0 = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i * 2 * Math.PI) / n) * R, Math.sin(a0 + (i * 2 * Math.PI) / n) * R]);
  const line = (a: number[], b: number[]) => { x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }, ring = (R: number, cx = 0, cy = 0) => { x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); };
  const all = (p: number[][]) => p.forEach((a, i) => p.slice(i + 1).forEach((b) => line(a, b))), star = (p: number[][], k: number) => p.forEach((a, i) => line(a, p[(i + k) % p.length])), dots = (p: number[][], r = 6) => p.forEach(([a, b]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
  const figs: (() => void)[] = [
    () => { const h = P(6, 200); ring(222); ring(200); all(h); all(P(6, 116, 0)); ring(58); dots(h); },
    () => { ring(210); star(P(12, 210), 5); star(P(12, 150), 4); ring(150); ring(40); dots(P(24, 226), 4); },
    () => { for (const p of [[0, 0], ...P(6, 76), ...P(6, 152)]) ring(76, p[0], p[1]); ring(230); }, // flower of circles
    () => { const p = P(7, 205); all(p); ring(222); dots(p, 8); },
    () => { const p = P(8, 200), q = P(8, 110, 0); star(p, 1); star(q, 1); p.forEach((a, i) => { line(a, q[i]); line(a, q[(i + 7) % 8]); line(q[i], q[(i + 3) % 8]); }); ring(224); dots(p); },
    () => { let a = 0, R = 214; for (let i = 0; i < 12; i++) { star(P(4, R, a), 1); a += .19; R *= .855; } ring(224); }, // square inside square
    () => { ring(214); const n = 90; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 - 1.57, b = (2 * i / n) * 6.2832 - 1.57; line([Math.cos(a) * 214, Math.sin(a) * 214], [Math.cos(b) * 214, Math.sin(b) * 214]); } }, // times two round a circle
    () => { x.beginPath(); let u = 1, v = 1, px = -30, py = 40, a = 0; for (let i = 0; i < 9; i++) { const R = u * 4.6; x.arc(px, py, R, a, a + Math.PI / 2); const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2); px -= nx * (v - 0) * 4.6 * (u === v && i === 0 ? 0 : 1) * ((v + u - u - 0) / v) * ((u ? (v - (v - u) - u + v - u) : 0) / Math.max(v - u, 1)) * (v === u ? 0 : (v - u) / v); py -= ny * (v - u); [u, v] = [v, u + v]; a += Math.PI / 2; } x.stroke(); ring(222); star(P(5, 222), 2); },
  ];
  const sums = ['e^{iπ} + 1 = 0', '∇²φ = 4πGρ', 'r = 2GM / c²', '∫ e^{−x²} dx = √π', '∑ 1/n² = π²/6', 'iħ ∂ψ/∂t = Ĥψ', 'S = k log W', 'a² + b² = c²'];
  const cell = (i: number, f: () => void) => { x.save(); x.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); x.strokeStyle = x.fillStyle = '#fff'; for (const [w, b, a] of [[7, 14, .22], [2.6, 0, 1]]) { x.lineWidth = w; x.shadowBlur = b; x.shadowColor = '#fff'; x.globalAlpha = a; f(); } x.restore(); };
  figs.forEach((f, i) => cell(i, f));
  sums.forEach((s, i) => cell(8 + i, () => { const bits = s.split(/\^\{(.+?)\}/); x.textBaseline = 'alphabetic'; const font = (k: number) => { x.font = `italic ${k % 2 ? 34 : 58}px "STIX Two Math", "Cambria Math", Georgia, serif`; }; let w = 0; bits.forEach((t, k) => { font(k); w += x.measureText(t).width; }); let at = -w / 2; bits.forEach((t, k) => { font(k); x.fillText(t, at, k % 2 ? -26 : 0); at += x.measureText(t).width; }); }));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

function column(light: boolean) {
  const g = new THREE.Group(); g.position.set(GEOMETRY.x, 0, GEOMETRY.z);
  const items: number[][] = [], r = rng(5); let y = 20; // y, size, side, cell, turn, depth
  for (let i = 0; y < GEOMETRY.h - 10; i++) { const s = 27 + 9 * Math.sin(i * 2.1); items.push([y + s / 2, s, 0, [0, 6, 2, 4, 1, 5, 3, 7][i % 8], (i % 2 ? -1 : 1) * (.05 + r() * .07), 0]); for (const e of [-1, 1]) { items.push([y + s * (.25 + r() * .6), 10 + r() * 7, e * (22 + r() * 7), Math.floor(r() * 7), .16 * e, 2]); items.push([y + s * (.1 + r() * .8), 17, e * (27 + r() * 9), 8 + ((i * 2 + (e > 0 ? 1 : 0)) % 8), 0, 4]); } y += s + 3; }
  const geo = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1); geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  geo.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((v) => v.slice(0, 3))), 3)); geo.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((v) => v.slice(3))), 3)); geo.instanceCount = items.length;
  const max = { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
  const figs = new THREE.Mesh(geo, glow({ ...max, uniforms: { tMap: { value: drawings() } },
    vertexShader: `attribute vec3 a, b; uniform float uTime; varying vec2 vUv, vP; varying float vCell, vK, vTurn; void main(){ vUv = uv; vP = position.xy; vCell = b.x; vTurn = b.y * uTime;
      vec3 o = (modelMatrix * vec4(0., a.x, 0., 1.)).xyz, f = normalize(vec3(cameraPosition.x - o.x, 0., cameraPosition.z - o.z)), s = vec3(f.z, 0., -f.x);
      vec3 p = o + s * (a.z + position.x * a.y) + vec3(0., position.y * a.y, 0.) + f * b.z; float L = distance(p, cameraPosition); vK = exp(-L * .0016) * (b.x > 7.5 ? .55 : a.z == 0. ? 1. : .5) * smoothstep(4., 30., L); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uTime; varying vec2 vUv, vP; varying float vCell, vK, vTurn; ${NOISE} void main(){ vec2 p = vP; float s = sin(vTurn), c = cos(vTurn); p = mat2(c, -s, s, c) * p; if(max(abs(p.x), abs(p.y)) > .495) discard; vec2 at = vec2(mod(vCell, 4.), 3. - floor(vCell / 4.)); float m = texture2D(tMap, (at + p + .5) / 4.).r;
      float lod = mix(.30, 1., smoothstep(.018, .004, length(fwidth(vP)))), draw = .72 + .28 * sin(atan(p.y, p.x) * 2. - uTime * .7); gl_FragColor = vec4(mix(vec3(.05,.62,.17), vec3(.34,1.,.46), m * m) * m * vK * draw * lod * .9, 1.); }` })); figs.frustumCulled = false; g.add(figs);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow({ vertexShader: `varying vec2 vP; varying float vK; void main(){ vP = position.xy; vec3 o = modelMatrix[3].xyz, f = normalize(vec3(cameraPosition.x - o.x, 0., cameraPosition.z - o.z)), p = o + vec3(f.z, 0., -f.x) * position.x * 60. + vec3(0., (position.y + .5) * ${GEOMETRY.h + 90}., 0.); vK = exp(-distance(p, cameraPosition) * .0015); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vP; varying float vK; ${NOISE} void main(){ float d = abs(vP.x) * 2., n = vnoise(vec2(vP.x * 30., vP.y * 14. - uTime * .5)); float k = exp(-d * 46.) * .85 + exp(-d * 8.) * .16 * (.5 + n) + exp(-d * 3.) * .05; gl_FragColor = vec4(vec3(.10,.85,.30) * k * vK * smoothstep(1., .55, d) * smoothstep(.5, .3, vP.y), 1.); }` })); beam.frustumCulled = false; g.add(beam);
  const fall = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, GEOMETRY.h, 40, 1, true).translate(0, GEOMETRY.h / 2, 0), glow({ ...max, vertexShader: 'varying vec3 vP; varying float vL; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vL = length(m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: `uniform float uTime; varying vec3 vP; varying float vL; ${NOISE}${HAZE}${CODE} void main(){ float a = atan(vP.z, vP.x) / 6.2832; vec2 c = codeRain(vec2(a * 286., vP.y), 7.); float col = step(.62, hash1(floor(a * 286. / 1.1) + 2.)); gl_FragColor = vec4(mix(vec3(.05,.72,.22), vec3(.6,1.,.75), c.y) * c.x * col * .62 * exp(-vL * .0022) * smoothstep(${GEOMETRY.h}., ${GEOMETRY.h - 70}., vP.y) * smoothstep(20., 60., vL), 1.); }` })); g.add(fall);
  if (light) fall.visible = false; return g;
}

export function makeJade(light: boolean): THREE.Group { const g = new THREE.Group(); g.add(cities(), column(light)); return g; }
