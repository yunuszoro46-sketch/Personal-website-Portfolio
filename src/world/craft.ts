import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CRAFT, type Craft } from '../core/craft';
import { solid } from './forms';

/** Voyager 1, Hubble and James Webb. Built in real metres, without any badge on them. What a surface is made of, `kind`:
 *  0 paint and metal, 1 crinkled foil, 2 gold mirror, 3 solar cells, 4 sunshield film, 5 lamp. */
type Part = THREE.BufferGeometry; type V = [number, number, number];
const rgb = new THREE.Color();
function part(g: Part, color: string, kind = 0, gloss = 0.35): Part {
  const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position.count; rgb.set(color); for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
  if (!o.attributes.uv) o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  o.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [rgb.r, rgb.g, rgb.b]).flat(), 3)); o.setAttribute('kind', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [kind, gloss]).flat(), 2)); return o;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A tube along z. */
const tube = (r0: number, r1: number, z0: number, z1: number, n = 32, open = false) => new THREE.CylinderGeometry(r1, r0, z1 - z0, n, 1, open).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion();
function strut(a: V, b: V, r: number, n = 6): Part {
  X.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = X.length(); turn.setFromUnitVectors(Y, X.normalize());
  return new THREE.CylinderGeometry(r, r, L, n, 1).translate(0, L / 2, 0).applyQuaternion(turn).translate(...a);
}
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A lattice mast with three legs, as thin as a drawing. */
function mast(a: V, b: V, w: number, n: number, r: number): Part[] {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 0, 1).cross(dir).normalize(), v = dir.clone().cross(u), out: Part[] = [];
  const at = (t: number, k: number): V => { const q = mix(a, b, t), c = Math.cos((k * Math.PI * 2) / 3) * w, s = Math.sin((k * Math.PI * 2) / 3) * w; return [q[0] + u.x * c + v.x * s, q[1] + u.y * c + v.y * s, q[2] + u.z * c + v.z * s]; };
  for (let k = 0; k < 3; k++) { out.push(strut(at(0, k), at(1, k), r, 4)); for (let i = 0; i < n; i++) { out.push(strut(at(i / n, k), at((i + 1) / n, (k + 1) % 3), r * 0.6, 3), strut(at(i / n, k), at(i / n, (k + 1) % 3), r * 0.6, 3)); } }
  return out;
}
const dish = (r: number, deep: number, n: number, ring: number) => new THREE.LatheGeometry(Array.from({ length: ring + 1 }, (_, i) => new THREE.Vector2((i / ring) * r + 1e-4, (i / ring) ** 2 * deep)), n).rotateX(Math.PI / 2);

/** The eye over the Earth: a silver tube with its lid open and two wings of cells. It looks along +z. */
function hubble(): Part[] {
  const SILVER = '#c9ccd2', o: Part[] = [
    part(tube(2.14, 2.14, -6.6, -2.7, 40), SILVER, 1, 1), part(tube(2.14, 1.56, -2.7, -2.35, 40), '#9ea2aa', 0, .5), part(tube(1.56, 1.56, -2.35, 6.4, 40, true), SILVER, 1, 1), part(tube(1.45, 1.45, 1, 6.38, 40, true).scale(-1, 1, 1), '#050506', 0, .05),
    part(new THREE.CircleGeometry(1.45, 32).translate(0, 0, 1.1), '#182436', 2, .9), part(tube(1.62, 1.62, 6.3, 6.5, 40, true), '#70747c', 0, .6), part(new THREE.RingGeometry(1.44, 1.62, 40).translate(0, 0, 6.5), '#8a8e96', 0, .5),
    // The lid, standing open above the mouth
    part(new THREE.CylinderGeometry(1.56, 1.56, .1, 36).rotateX(-.32).translate(0, 1.72 + 1.35, 7.02).rotateX(0), '#b9bdc4', 1, .9),
    part(tube(2.18, 2.18, -5.3, -5.18, 40, true), '#5f636b', 0, .6), part(tube(2.18, 2.18, -3.6, -3.48, 40, true), '#5f636b', 0, .6), part(tube(1.62, 1.62, 0, .14, 40, true), '#5f636b', 0, .6), part(tube(1.62, 1.62, 3.1, 3.24, 40, true), '#5f636b', 0, .6),
    part(tube(.55, .8, -7, -6.6, 24), '#3a3d44', 0, .5),
  ];
  // Hand rails, painted yellow for the people who came to mend it
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); o.push(part(strut([c * 2.24, s * 2.24, -6.3], [c * 2.24, s * 2.24, -3], .035, 5), '#b98a2a')); if (i % 2) o.push(part(strut([c * 1.66, s * 1.66, -1.8], [c * 1.66, s * 1.66, 5.8], .03, 5), '#b98a2a')); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5; o.push(part(box(1.1, .12, 1.5, 0, 2.16, -4.4).rotateZ(a), '#8d9199', 0, .6)); }
  for (const s of [1, -1]) {
    o.push(part(strut([s * 1.5, 0, 0], [s * 2.6, 0, 0], .1, 10), '#8a8e96'), part(strut([s * 2.5, 0, -3.6], [s * 2.5, 0, 3.6], .07, 8), '#8a8e96'), part(box(2.5, .05, 7.1, s * 3.85, 0, 0), '#101c46', 3, 1), part(box(.07, .1, 7.2, s * 5.13, 0, 0), '#9a9ea6'), part(box(2.6, .1, .07, s * 3.85, 0, 3.57), '#9a9ea6'), part(box(2.6, .1, .07, s * 3.85, 0, -3.57), '#9a9ea6'), part(box(2.6, .1, .05, s * 3.85, 0, 0), '#9a9ea6'));
    // Its two dishes for talking to home
    o.push(part(strut([0, s * 1.55, -.5], [0, s * 4.3, .6], .05, 6), '#8a8e96'), part(dish(.65, .22, 24, 4).translate(0, s * 4.35, .62), '#d9d7d0', 0, .2), part(strut([0, s * 4.35, .62], [0, s * 4.35, 1.1], .03, 5), '#8a8e96'));
  }
  o.push(part(new THREE.SphereGeometry(.1, 8, 6).translate(0, -2.25, -6.4), '#ff3020', 5)); return o;
}

/** The gold honeycomb on its silver kite. It looks along +z, and the sunshield lies under it. */
function webb(): Part[] {
  const o: Part[] = [], s = .76, R3 = Math.sqrt(3);
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
    if (Math.abs(q + r) > 2 || (!q && !r)) continue;
    const x = 1.5 * s * q, y = R3 * s * (r + q / 2), z = (x * x + y * y) / 31.8 + .25, tilt = new THREE.Matrix4().lookAt(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, 15.9), new THREE.Vector3(0, 1, 0));
    const hex = new THREE.CylinderGeometry(s * .985, s * .93, .09, 6, 1).rotateY(Math.PI / 6).rotateX(-Math.PI / 2).applyMatrix4(tilt).translate(x, y + 1.9, z); o.push(part(hex, '#ffa62a', 2, 1));
  }
  // The frame that holds them, the cold instruments behind, and the small second mirror on its three legs
  o.push(part(new THREE.CylinderGeometry(3, 2.7, .5, 6).rotateY(Math.PI / 6).rotateX(Math.PI / 2).translate(0, 1.9, -.12), '#141519', 0, .25), part(box(2.7, 2.6, 2, 0, 1.5, -1.5), '#25272d', 1, .5), part(box(3.6, .1, 2.4, 0, 2.9, -1.7), '#9a8d6e', 1, .6), part(tube(.42, .28, .2, 1.5, 20), '#0b0b0d', 0, .3).translate(0, 1.9, 0));
  const tip: V = [0, 1.9, 7.2]; for (const a of [Math.PI / 2, Math.PI * 1.25, Math.PI * 1.75]) o.push(part(strut([Math.cos(a) * 2.9, 1.9 + Math.sin(a) * 2.9, .3], [tip[0] + Math.cos(a) * .3, tip[1] + Math.sin(a) * .3, tip[2]], .055, 6), '#16171b', 0, .6));
  o.push(part(tube(.4, .4, 7.15, 7.3, 24), '#1a1b20'), part(new THREE.CircleGeometry(.37, 24).rotateY(Math.PI).translate(0, 1.9, 7.14), '#ffa62a', 2, 1)); o[o.length - 2].translate(0, 1.9, 0);
  o.push(part(strut([0, -1, -.6], [0, -2.5, -.6], .5, 12), '#17181c'));
  // Five sheets of film, each thinner than a hair, pulled tight to their corners; the space between them grows outward
  const rim: [number, number][] = [[0, 10.6], [3.4, 8.2], [7.1, 2.2], [7.1, -2.2], [3.4, -8.2], [0, -10.6], [-3.4, -8.2], [-7.1, -2.2], [-7.1, 2.2], [-3.4, 8.2]], tints = ['#dfe3ea', '#d9c9d4', '#cfa9bb', '#c58aa8', '#bf7c9c'];
  for (let l = 0; l < 5; l++) {
    const p: number[] = [], uv: number[] = [], k = 1 - l * .018, rows = 7, at = (i: number, j: number) => { const u = j / rows, seg = i / 3, a = Math.floor(seg) % rim.length, f = seg - Math.floor(seg), A = rim[a], B = rim[(a + 1) % rim.length], sag = 1 - .045 * Math.sin(f * Math.PI) * u, x = (A[0] + (B[0] - A[0]) * f) * u * k * sag, z = (A[1] + (B[1] - A[1]) * f) * u * k * sag; p.push(x, -2.55 - l * (.10 + .30 * u) + .18 * u * u, z); uv.push(x, z); }, N = rim.length * 3;
    for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { at(i, j); at(i, j + 1); at(i + 1, j + 1); if (j) { at(i, j); at(i + 1, j + 1); at(i + 1, j); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); o.push(part(g, tints[l], 4, 1));
  }
  for (const z of [-1, 1]) o.push(part(strut([0, -2.9, z * .8], [0, -3.1, z * 10.5], .09, 6), '#2a2c32')); for (const x of [-1, 1]) o.push(part(strut([x * .8, -3, 0], [x * 7.1, -3, 0], .06, 6), '#2a2c32'));
  // Below, in the sun: the body, the wing of cells, and the dish that talks to home
  o.push(part(box(2.6, 1.1, 2.6, 0, -4.9, 0), '#b99a5a', 1, .9), part(box(2.3, .05, 6, 0, -5, -4.6).rotateX(0), '#101c46', 3, 1), part(dish(.55, .18, 20, 4).rotateX(Math.PI / 2).translate(0, -5.9, .8), '#d9d7d0'), part(new THREE.CylinderGeometry(.25, .8, 1, 12).translate(0, -4.1, 0), '#1a1b20'));
  return o;
}

/** The one that went furthest: a white dish, ten small rooms of machines, and long thin arms. It faces home, along +z. */
function voyager(): Part[] {
  const o: Part[] = [part(dish(1.83, .55, 56, 8).translate(0, 0, .5), '#e9e6de', 0, .16), part(dish(1.83, .55, 56, 8).translate(0, 0, .44), '#8d8b86', 0, .2), part(new THREE.TorusGeometry(1.83, .025, 5, 56).translate(0, 0, 1.05), '#cfccc4'), part(tube(.24, .16, .5, .95, 16), '#d5d2ca'), part(dish(.27, -.06, 20, 3).translate(0, 0, 1.98), '#e9e6de')];
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; o.push(part(strut([Math.cos(a) * 1.05, Math.sin(a) * 1.05, .7], [Math.cos(a) * .22, Math.sin(a) * .22, 1.97], .022, 5), '#b9b6ae')); }
  // The bus has ten sides, wrapped in black; on one of them is the golden record
  const bus = new THREE.CylinderGeometry(.9, .9, .47, 10, 1).toNonIndexed(); bus.computeVertexNormals(); o.push(part(bus.rotateX(Math.PI / 2).translate(0, 0, .02), '#15161a', 1, .8), part(tube(.36, .36, -.55, -.2, 20), '#9b7a3a', 1, .8));
  for (let i = 0; i < 10; i++) { const a = (i + .5) * Math.PI / 5; if (i % 2) o.push(part(box(.36, .03, .3, 0, .875, .02).rotateZ(a), '#8a8f99', 0, .7)); }
  const gold = [part(new THREE.CylinderGeometry(.155, .155, .03, 32), '#ffa62a', 2, 1), part(new THREE.TorusGeometry(.055, .006, 5, 24).rotateX(Math.PI / 2).translate(0, .018, 0), '#6a430c'), part(new THREE.TorusGeometry(.11, .004, 5, 32).rotateX(Math.PI / 2).translate(0, .018, 0), '#6a430c')]; for (const g of gold) o.push(g.translate(0, .9, .02).rotateZ(Math.PI / 10 - Math.PI / 5));
  // The mast of the magnetometer, thirteen metres
  o.push(...mast([-.7, .55, -.1], [-8.6, 10.8, -.9], .13, 34, .014).map((g) => part(g, '#a9a69c')), part(box(.18, .18, .18, -8.6, 10.8, -.9), '#d9d6cc'), part(box(.16, .16, .16, -4.7, 5.75, -.5), '#d9d6cc'));
  // The power: three barrels of plutonium with fins, on a boom
  o.push(part(strut([.7, .4, -.1], [1.9, 1.35, -.35], .04, 6), '#8f8d86')); for (let k = 0; k < 3; k++) { const a = mix([1.85, 1.3, -.34], [3.7, 2.75, -.72], k / 3), b = mix([1.85, 1.3, -.34], [3.7, 2.75, -.72], (k + .9) / 3); o.push(part(strut(a, b, .15, 14), '#3a3633', 0, .4)); for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3, w = .2, off: V = [Math.cos(t) * w * .6, -Math.cos(t) * w * .78, Math.sin(t) * w]; o.push(part(strut([a[0] + off[0], a[1] + off[1], a[2] + off[2]], [b[0] + off[0], b[1] + off[1], b[2] + off[2]], .022, 4), '#4a4541', 0, .4)); } }
  // The arm with the cameras: the eyes that took the last picture of home
  o.push(...mast([.55, -.7, -.1], [1.9, -2.55, -.3], .09, 8, .016).map((g) => part(g, '#a9a69c')), part(box(.5, .34, .4, 1.95, -2.65, -.35), '#1a1b20', 1, .7), part(strut([2.1, -2.75, -.2], [2.1, -2.75, .55], .12, 14), '#c9c6bd'), part(strut([1.78, -2.75, -.2], [1.78, -2.75, .4], .09, 14), '#c9c6bd'), part(new THREE.CircleGeometry(.1, 16).translate(2.1, -2.75, .56), '#101826', 2, .9), part(box(.3, .25, .3, 1.3, -1.75, -.15), '#8a8f99'));
  // Two long whips that listen to the plasma between the stars
  o.push(part(strut([-.5, -.6, -.2], [-7.3, -7.2, -3.4], .016, 5), '#c9a86a'), part(strut([-.4, -.65, -.2], [2.1, -8.6, -5], .016, 5), '#c9a86a'), part(new THREE.SphereGeometry(.05, 8, 6).translate(0, 0, 2.06), '#ff5a2a', 5));
  return o;
}

/** Where the light falls on each from: a star for Hubble, the desert's low sun for Webb, the black hole's fire for Voyager. */
const LOOK: Record<Craft['id'], { make: () => Part[]; light: V; color: V; far: number }> = {
  hubble: { make: hubble, light: [-.55, .6, .58], color: [.8, .86, 1], far: 1500 }, webb: { make: webb, light: [-.72, .35, .5], color: [1.5, 1.1, .78], far: 2400 }, voyager: { make: voyager, light: [-.5, .42, .66], color: [1.35, 1.2, 1.05], far: 1900 },
};

export function makeCraft() {
  const group = new THREE.Group(), all = CRAFT.map((c) => {
    const { make, light, color } = LOOK[c.id], g = mergeGeometries(make())!; g.computeBoundingSphere();
    const m = new THREE.Mesh(g, solid(`attribute vec3 tint; attribute vec2 kind; varying vec3 vN, vC, vP; varying vec2 vK, vUv; varying vec3 vWp;
      void main(){ vC = tint; vK = kind; vUv = uv; vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vN, vC, vP; varying vec2 vK, vUv; uniform vec3 uSun, uSunC;
      // What a mirror sees up here: haze low down, a band of old light across the sky, and the stars
      vec3 heaven(vec3 r){ float b = dot(r, normalize(vec3(.35,.72,.6))), n = vnoise(r.xy * 3.1 + r.z * 2.) * .6 + vnoise(r.yz * 7.3) * .4; vec3 c = hazeColor(r) * 1.3 + (vec3(.20,.07,.10) * n + vec3(.03,.06,.10)) * exp(-b * b * 7.);
        c += uSunC * (pow(max(dot(r, uSun), 0.), 60.) * 3. + pow(max(dot(r, uSun), 0.), 6.) * .22); return c; }
      void main(){
        vec3 V = normalize(cameraPosition - vWp), N = normalize(vN); if(dot(N, V) < 0.) N = -N; float kind = floor(vK.x + .5), gloss = vK.y, own = 1.; vec3 base = vC;
        if(kind == 1.){ // foil: small flat creases, each catching its own light; they melt into one another far away
          float w = length(fwidth(vP)); vec3 q = vP * 4.5, e = vec3(vnoise(q.xy + q.z * 1.7), vnoise(q.yz + 7.1), vnoise(q.zx * 1.9 + 3.3)) - .5; e = mix(e, floor(e * 5.) / 5., .6) * .34 * (1. - smoothstep(.08, .3, w)); q = vP * 15.; e += (vec3(vnoise(q.xy + q.z), vnoise(q.yz + 2.1), vnoise(q.zx + 5.3)) - .5) * .42 * (1. - smoothstep(.02, .09, w)); N = normalize(N + e);
          float seam = min(abs(fract(vP.z * .9) - .5), .5); base *= .82 + .18 * smoothstep(.0, .03 + w * .2, seam); }
        if(kind == 4.){ float f = vnoise(vUv * .9) * .5 + vnoise(vUv * vec2(.5, 3.5)) * .5 - .5; N = normalize(N + vec3(f, 0., f * .7) * .34); base *= .8 + .4 * f; }
        float lit = max(dot(N, uSun), 0.), fr = pow(max(1. - abs(dot(N, V)), 0.), 4.); vec3 R = reflect(-V, N), H = normalize(V + uSun), col;
        if(kind == 2.) { N = normalize(N + vec3(vP.x * .16, (vP.y - 1.9) * .16, 0.) + .05 * (vnoise(floor(vP.xy * 1.3) * 7.) - .5)); R = reflect(-V, N); }
        if(kind == 2.) col = base * (heaven(R) * 3.4 + .022 + lit * uSunC * .10) + heaven(R) * fr * .5;
        else if(kind == 3.){ vec2 cell = vec2(vP.x, vP.z) * vec2(5.2, 4.2), w = fwidth(cell) + 1e-4, l = abs(fract(cell) - .5); float line = max(smoothstep(.5 - .05 - w.x, .5, l.x), smoothstep(.5 - .05 - w.y, .5, l.y)) * (1. - smoothstep(.4, 1., max(w.x, w.y)));
          base = mix(base, vec3(.38,.34,.30), line * .6); col = base * (uSunC * lit * .8 + .03) + heaven(R) * (.16 + fr); }
        else if(kind == 4.) col = base * (uSunC * (lit * .34 + max(dot(-N, uSun), 0.) * .10) + .03) + base * heaven(R) * 1.1;
        else if(kind == 5.) col = base * (2.4 * smoothstep(.93, 1., sin(uTime * 1.9)) + .12);
        else col = skin(N, vWp, base, gloss * .6) + base * uSunC * lit * (kind == 1. ? .30 : .62) + uSunC * pow(max(dot(N, H), 0.), 36.) * gloss * .7 + (kind == 1. ? base * heaven(R) * .9 : vec3(0.));
        vec3 d = vWp - cameraPosition; float L = length(d); col = mix(col, hazeColor(d / L), 1. - exp(-max(L - 120., 0.) * .00055)); gl_FragColor = vec4(min(col, vec3(6.)), 1.); }`,
      { side: THREE.DoubleSide, uniforms: { uSun: { value: new THREE.Vector3(...light).normalize() }, uSunC: { value: new THREE.Vector3(...color) } } }));
    m.rotation.order = 'YXZ'; m.rotation.set(c.pitch, c.yaw, c.roll); m.position.set(c.x, c.y, c.z); m.scale.setScalar(c.size); group.add(m); return { c, m, far: LOOK[c.id].far };
  });
  return { group, update(eye: THREE.Vector3) { for (const { c, m, far } of all) m.visible = Math.hypot(eye.x - c.x, eye.y - c.y, eye.z - c.z) < far; } };
}
