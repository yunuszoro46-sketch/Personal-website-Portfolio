import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { NOISE, shared } from './atmosphere';

/** Five ringed worlds stacked over the sea like a drawing cut in a plate: every surface is made of lines. */
export const TOWER = { x: -1180, z: 2250 };

const VERT = 'varying vec3 vP, vN, vV; varying vec2 vUv; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const HEAD = `varying vec3 vP, vN, vV; varying vec2 vUv; uniform float uTime; ${NOISE}`;
const v3 = (c: number[]) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;

/** Horizontal strokes of slightly different inks; the shadow is where the strokes get thin. */
const cut = (inks: number[][], R: number) => new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT, fragmentShader: `${HEAD} void main(){ vec3 N = normalize(vN), P = vP; float a = atan(P.z, P.x), k = ${(150 / R).toFixed(3)}, y = P.y * k * .46 + vnoise(vec2(a * 9., P.y * k * .10)) * 1.3 + vnoise(vec2(a * 30., P.y * k * .3)) * .5, id = floor(y), f = abs(fract(y) - .5) * 2.;
  float sun = dot(N, normalize(vec3(.72,.42,.60))), shade = clamp(sun * .8 + .30, .05, 1.); shade *= .80 + .4 * vnoise(vec2(a * 40., id * 3.)); float ink = smoothstep(shade + .10, shade - .12, f), lod = smoothstep(.35, 1., fwidth(y)); ink = mix(ink, shade * .85, lod);
  float h = hash1(id * 1.7 + 3.), g = vnoise(vec2(a * 6. + id, id * .7)); vec3 c = mix(${v3(inks[0])}, ${v3(inks[1])}, step(.45, h * .6 + g * .5)); c = mix(c, ${v3(inks[2])}, step(.86, hash1(floor(P.y * k * .10) * 9.1 + 2.) * .7 + h * .3)); gl_FragColor = vec4(c * ink + vec3(.004,.004,.009), 1.); }` });
const rings = (inks: number[][], inner: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: VERT, fragmentShader: `${HEAD} void main(){ float r = length(vP.xz), a = atan(vP.z, vP.x), y = (r - ${inner.toFixed(3)}) / (1. - ${inner.toFixed(3)}); if(y < 0. || y > 1.) discard; float q = y * 34. + (vnoise(vec2(a * 3., y * 8.)) - .5) * .5, id = floor(q), f = abs(fract(q) - .5) * 2., h = hash1(id * 2.3 + 1.); float w = .25 + .65 * h, line = smoothstep(w, w - .22, f), lod = smoothstep(.35, 1.1, fwidth(q)); line = mix(line, w * .7, lod) * step(.14, h);
  line *= y > .90 ? step(.5, fract(a * 26. + id)) : 1.; vec3 c = mix(${v3(inks[0])}, ${v3(inks[1])}, smoothstep(.15,.6,y + (h - .5) * .3)); c = mix(c, ${v3(inks[2])}, step(.72, hash1(id * 5.1))); gl_FragColor = vec4(c * (.45 + .65 * h), line); }` });

/** A round land of burning mountains. */
function mountains(R: number): THREE.Mesh {
  const r = rng(51), A = 150, B = 46, g = new THREE.PlaneGeometry(1, 1, A, B), p = g.attributes.position, tops = Array.from({ length: 34 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * 0.66; return [Math.cos(a) * d, Math.sin(a) * d, 0.10 + r() * r() * 0.42, 0.045 + r() * 0.12]; });
  for (let i = 0; i < p.count; i++) { const a = (p.getX(i) + 0.5) * Math.PI * 2, d = p.getY(i) + 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d; let h = 0.02 * (1 - d); for (const [tx, tz, th, tw] of tops) { const e = Math.hypot(x - tx, z - tz) / tw; h = Math.max(h, th * Math.exp(-e * 1.25) * (1 + 0.25 * Math.sin(Math.atan2(z - tz, x - tx) * 7 + th * 90))); } p.setXYZ(i, x * R * (1 + (d > 0.98 ? (r() - 0.5) * 0.05 : 0)), h * R * Math.min(1, (1 - d) * 6), z * R); }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: VERT, fragmentShader: `${HEAD} void main(){ vec3 N = normalize(vN); if(N.y < 0.) N = -N; float a = atan(vP.z, vP.x), r = length(vP.xz), y = vP.y * .30 + r * .16 + (vnoise(vP.xz * .10) + vnoise(vP.xz * .3) * .5) * 1.6, id = floor(y), f = abs(fract(y) - .5) * 2.; float shade = clamp(dot(N, normalize(vec3(.72,.42,.60))) * .9 + .22, .06, 1.), ink = mix(smoothstep(shade + .15, shade - .15, f), shade * .8, smoothstep(.35,1.,fwidth(y)));
    vec3 c = mix(vec3(.95,.13,.05), vec3(1.05,.42,.10), step(.5, hash1(id) * .5 + vnoise(vP.xz * .05) * .6)); c = mix(c, vec3(.52,.075,.02), step(.62, r / ${R}. + hash1(id * 3.) * .3)); gl_FragColor = vec4(c * ink * .9 + vec3(.02,.002,.004), 1.); }` }));
}

export function makePlanets(light: boolean) {
  const g = new THREE.Group(), r = rng(77), turn: THREE.Object3D[] = [];
  const red = [[1.0, 0.17, 0.05], [1.05, 0.33, 0.12], [0.75, 0.04, 0.15]], bone = [[0.62, 0.56, 0.49], [0.80, 0.76, 0.68], [0.85, 0.12, 0.26]], rust = [[0.85, 0.20, 0.07], [0.60, 0.24, 0.17], [0.90, 0.10, 0.14]];
  const green = [[0.10, 0.30, 0.62], [0.22, 0.80, 0.20], [0.45, 0.80, 0.95]], ice = [[0.75, 0.68, 0.72], [0.22, 0.52, 0.95], [0.85, 0.80, 0.95]], olive = [[0.80, 0.22, 0.08], [0.48, 0.60, 0.16], [0.85, 0.75, 0.32]], pale = [[0.80, 0.50, 0.56], [0.75, 0.75, 0.80], [0.85, 0.80, 0.78]];
  const worlds: [number, number, number, number[][], number[][] | null][] = [[395, 112, 300, red, green], [592, 96, 312, bone, ice], [745, 43, 152, rust, olive], [820, 20, 66, bone, pale], [856, 8, 0, bone, null], [874, 4, 0, olive, null]];
  for (const [y, R, ring, ink, band] of worlds) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(R, light ? 40 : 72, light ? 28 : 48), cut(ink, R)); s.position.y = y; g.add(s); turn.push(s);
    if (band) { const q = new THREE.Mesh(new THREE.RingGeometry(0.36, 1, 128, 1).rotateX(-Math.PI / 2), rings(band, R * 1.28 / ring)); q.scale.set(ring, 1, ring); q.position.y = y - R * 0.08; q.rotation.z = 0.035; g.add(q); turn.push(q); }
  }
  const base = mountains(318), under = new THREE.Mesh(new THREE.SphereGeometry(105, 48, 32), cut(red, 105)); base.position.y = 205; under.position.y = 172; g.add(base, under); turn.push(base);
  // The orbits, dotted, and the drawing's own measuring lines
  const pts: number[] = [], seg: number[] = [], arc = (R: number, h: number, y: number, w: number, dash: number) => { const N = 240; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI, b = ((i + dash) / N) * Math.PI, c = Math.cos(w), s = Math.sin(w); seg.push(Math.cos(a) * R * c, y + Math.sin(a) * h, Math.cos(a) * R * s, Math.cos(b) * R * c, y + Math.sin(b) * h, Math.cos(b) * R * s); } };
  arc(330, 420, 500, 0.6, 0.35); arc(268, 400, 510, 0.9, 0.9); arc(210, 330, 590, 0.4, 0.3); arc(140, 230, 690, 0.8, 0.35); arc(84, 110, 800, 0.6, 0.4); arc(44, 60, 850, 0.8, 1);
  for (const [R, y, t] of [[372, 600, 0.10], [400, 585, -0.05], [350, 380, 0.06], [330, 420, -0.12], [180, 750, 0.18], [340, 180, 0.03]]) for (let i = 0; i < 160; i++) { const a = (i / 160) * 6.283, b = ((i + (i % 5 ? 1 : 0.3)) / 160) * 6.283; seg.push(Math.cos(a) * R, y + Math.sin(a) * R * t, Math.sin(a) * R, Math.cos(b) * R, y + Math.sin(b) * R * t, Math.sin(b) * R); }
  const mk = (list: number[], c: number[]) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); return new THREE.LineSegments(q, new THREE.LineBasicMaterial({ color: new THREE.Color(...(c as [number, number, number])) })); };
  g.add(mk(seg, [0.42, 0.42, 0.44]));
  const c = Math.cos(0.5), s = Math.sin(0.5); for (const [y, a, side] of [[930, 90, 1], [880, 60, -1], [745, 160, 1], [592, 330, -1], [560, 330, 1], [395, 320, -1], [330, 230, 1], [205, 330, -1], [150, 260, 1], [120, 240, -1]]) { for (const q of [side, y > 850 ? -side : side]) pts.push(q * a * c, y, -q * a * s, q * 470 * c, y, -q * 470 * s); for (let i = 0; i < 9; i++) { const u = side * (478 + i * 5); pts.push(u * c, y, -u * s, (u + side * (1 + r() * 3)) * c, y, -(u + side * 2) * s); } }
  g.add(mk(pts, [0.75, 0.25, 0.08]));
  // A small old city on a rock in the sea, under all that
  const stones: THREE.BufferGeometry[] = []; for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 115, tall = (1 - d / 125) * (20 + r() * 46) + 7, w = 6 + r() * 9; stones.push(new THREE.BoxGeometry(w, tall, w).toNonIndexed().translate(Math.cos(a) * d, 14 + tall / 2, Math.sin(a) * d * 0.7)); if (r() < 0.35) stones.push(new THREE.ConeGeometry(w * 0.6, 14 + r() * 18, 6).toNonIndexed().translate(Math.cos(a) * d, 14 + tall + 7, Math.sin(a) * d * 0.7)); }
  const old = new THREE.Mesh(mergeGeometries(stones), new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT, fragmentShader: `${HEAD} void main(){ vec2 p = vec2(vP.x + vP.z, vP.y) / vec2(2.6, 3.4), i = floor(p); float shade = clamp(dot(normalize(vN), normalize(vec3(.72,.42,.60))) + .2, .08, 1.), f = abs(fract(vP.y * .5 + vnoise(vP.xz * .3)) - .5) * 2., w = step(.80, hash2(i)); gl_FragColor = vec4(vec3(.16,.21,.24) * smoothstep(shade + .2, shade - .2, f) + mix(vec3(1.,.5,.2), vec3(.4,.9,1.), step(.5, hash2(i + 5.))) * w * .5, 1.); }` }));
  const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), cut([[0.07, 0.24, 0.15], [0.36, 0.30, 0.22], [0.75, 0.16, 0.06]], 60)); rock.scale.set(165, 20, 118); g.add(old, rock);
  g.position.set(TOWER.x, 0, TOWER.z); g.name = 'planets';
  return { group: g, update(t: number, cam: THREE.Vector3) { g.visible = cam.z > 250; turn.forEach((o, i) => { o.rotation.y = t * (0.03 + (i % 3) * 0.012) * (i % 2 ? 1 : -1); }); } };
}
