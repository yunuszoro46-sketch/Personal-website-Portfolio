import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, NO_REFLECT, glow, hazy } from './atmosphere';

type P = [number, number, number];

/** Flat-shaded polygon soup: hard creases, like folded sheet metal. */
class Panels {
  pos: number[] = [];
  tri(a: P, b: P, c: P) { this.pos.push(...a, ...b, ...c); }
  quad(a: P, b: P, c: P, d: P) { this.tri(a, b, c); this.tri(a, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    return g;
  }
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z);
  return strip(g);
};
const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };

/** Body sections from nose to tail: z, then [y, half width] for floor, sill, belt and roof. */
const SECTIONS: [number, P2, P2, P2, P2][] = [
  [-1.86, [0.34, 0.60], [0.44, 0.74], [0.60, 0.76], [0.63, 0.66]],
  [-0.66, [0.20, 0.80], [0.42, 0.98], [0.86, 0.96], [0.92, 0.84]],
  [0.52, [0.16, 0.84], [0.42, 1.04], [0.98, 1.02], [1.40, 0.70]],
  [1.42, [0.16, 0.84], [0.46, 1.06], [1.04, 1.04], [1.46, 0.68]],
  [2.62, [0.30, 0.80], [0.58, 1.02], [1.02, 1.00], [1.20, 0.80]],
  [3.16, [0.56, 0.70], [0.68, 0.92], [0.94, 0.92], [1.00, 0.82]],
];
/** The two long arms the car is built around: z, inner and outer x, floor, top, corner cut. */
const ARM: [number, number, number, number, number, number][] = [
  [-3.42, 0.90, 1.47, 0.00, 0.80, 0.09], [-2.3, 0.88, 1.49, -0.02, 0.88, 0.10], [-0.7, 0.90, 1.46, 0.03, 0.99, 0.12],
  [0.9, 0.92, 1.38, 0.10, 1.07, 0.13], [2.3, 0.88, 1.27, 0.28, 1.05, 0.12], [3.24, 0.80, 1.12, 0.46, 0.94, 0.09],
];
type P2 = [number, number];

export interface CarModel {
  group: THREE.Group;
  /** Hides the glass, seats and pillars that would block the view from the driver's seat. */
  inside(on: boolean): void;
  update(dt: number, time: number, s: { throttle: number; boost: number; steer: number; climb: number; speed: number }): void;
}

export function makeCar(): CarModel {
  const group = new THREE.Group();
  // Black lacquer with rain on it: the surface is never quite even, so reflections break up and run
  const paint = hazy(new THREE.MeshStandardMaterial({ color: '#030405', metalness: 0.3, roughness: 0.16, envMapIntensity: 0.55 }), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 wq = vLp.xz * 3. + vLp.y * 2.; float w1 = vnoise(wq * 1.3), w2 = vnoise(wq * 14.), w3 = vnoise(vec2(vLp.x * 40. + vLp.y * 9., vLp.z * 5.)); normal = normalize(normal + vec3(w1 - .5, w2 - .5, w3 - .5) * vec3(.016, .022, .034)); }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { // Clear coat: skyline, lit windows and street lamps slide over the black as the car moves
        vec3 cn = inverseTransformDirection(normalize(vNormal + (normal - normalize(vNormal)) * .25), viewMatrix), cv = normalize(vWp - cameraPosition), cr = reflect(cv, cn); float fr = .04 + .42 * pow(max(1. - abs(dot(cn, cv)), 0.), 3.6);
        float az = atan(cr.x, -cr.z) * 7.64 + dot(vWp.xz, vec2(.031, .023)), blk = floor(az), top = .10 + .62 * hash1(blk + 3.), up = cr.y, inb = step(.06, fract(az)) * step(fract(az), .92);
        float soft = fwidth(az) + fwidth(up) * 6.; vec2 wc = vec2(fract(az) * 7., up * 46.); float lit = step(.62, hash2(floor(wc) + blk * 7.)) * step(.22, fract(wc.x)) * step(.35, fract(wc.y));
        float mass = inb * smoothstep(top + .02, top - .02, up) * smoothstep(-.02, .03, up); vec3 air = hazeColor(normalize(vec3(cr.x, abs(cr.y) * .7 + .03, cr.z)));
        vec3 seen = mix(air * 1.5, air * .32 + mix(vec3(1.,.52,.20), vec3(.45,.80,.95), step(.7, hash1(blk))) * mix(lit, .13, smoothstep(.12, .7, soft)) * .85, mass) * smoothstep(-.35, .05, up);
        seen += min(streetGlow(vWp), vec3(.30)) * .10 * smoothstep(.05, -.5, up);
        if(up > .12){ vec2 lp = vWp.xz + cr.xz / up * 7.; float row = abs(fract(lp.y / 24.) - .5) * 24., bar = exp(-pow(row / 1.1, 2.)) * smoothstep(9., 4., abs(abs(lp.x) - 6.)); seen += vec3(1.,.66,.36) * bar * 1.5; }
        gl_FragColor.rgb += seen * fr * 1.25; }`);
  });
  const bronze = hazy(new THREE.MeshStandardMaterial({ color: '#6b4327', metalness: 0.9, roughness: 0.42, envMapIntensity: 1.1 }));
  const trim = hazy(new THREE.MeshStandardMaterial({ color: '#0a0b0d', metalness: 0.5, roughness: 0.5, envMapIntensity: 0.6 }));
  const chrome = hazy(new THREE.MeshStandardMaterial({ color: '#c9d2d8', metalness: 1, roughness: 0.12, envMapIntensity: 1.6 }));
  const glass = hazy(new THREE.MeshStandardMaterial({ color: '#05090b', metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.72, envMapIntensity: 2, side: THREE.DoubleSide }));
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 0.42, 0.12) });
  const amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.5, 0.3) });
  const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 3.1, 3.6) });
  const teal = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.6, 1.35) });
  const beaconR = new THREE.MeshBasicMaterial({ color: '#f00' }), beaconB = new THREE.MeshBasicMaterial({ color: '#00f' });

  const add = (m: THREE.Material, ...g: THREE.BufferGeometry[]) => {
    const mesh = new THREE.Mesh(g.length > 1 ? mergeGeometries(g.map((q) => { if (!q.attributes.normal) q.computeVertexNormals(); return q; }))! : g[0], m);
    group.add(mesh);
    return mesh;
  };

  // Cabin and tail
  const body = new Panels(), win = new Panels();
  for (const s of [-1, 1] as const) {
    const ring = SECTIONS.map(([z, ...p]) => p.map(([y, w]) => [w * s, y, z] as P));
    const face = (t: Panels, a: P, b: P, c: P, d: P) => (s > 0 ? t.quad(a, b, c, d) : t.quad(d, c, b, a));
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      face(body, a[0], a[1], b[1], b[0]);
      face(body, a[1], a[2], b[2], b[1]);
      face(i === 1 || i === 2 ? win : body, a[2], a[3], b[3], b[2]);
      // Hood, windscreen, roof, engine deck
      const mid = (p: P): P => [0, p[1] + (i > 0 ? 0.03 : 0.02), p[2]];
      face(i === 1 ? win : body, a[3], mid(a[3]), mid(b[3]), b[3]);
      face(body, [0, a[0][1], a[0][2]], a[0], b[0], [0, b[0][1], b[0][2]]);
    }
    for (const k of [0, ring.length - 1]) for (let j = 0; j < 3; j++) {
      const c: P = [0, ring[k][j][1], ring[k][j][2]], d: P = [0, ring[k][j + 1][1], ring[k][j + 1][2]];
      if (k === 0) face(body, c, d, ring[k][j + 1], ring[k][j]); else face(body, ring[k][j], ring[k][j + 1], d, c);
    }
  }
  add(paint, body.geometry());
  const glassMesh = add(glass, win.geometry());
  glassMesh.renderOrder = 2;

  // Pillars, roof kit, louvres, side pods, all the bolt-on clutter
  const bits: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) frame.push(box(0.06, 0.06, 1.24, s * 0.80, 1.14, -0.08, 0.412, s * -0.11), box(0.05, 0.52, 0.10, s * 0.9, 1.18, 0.48, 0, 0, s * 0.62), box(0.05, 0.52, 0.16, s * 0.93, 1.23, 1.5, 0, 0, s * 0.66));
  const both = (f: (s: number) => THREE.BufferGeometry) => bits.push(f(-1), f(1));
  for (let i = 0; i < 9; i++) bits.push(box(1.12 - i * 0.012, 0.03, 0.085, 0, 1.468 - i * 0.026, 1.60 + i * 0.115, -0.42)); // louvres down the back
  bits.push(box(1.24, 0.05, 0.2, 0, 1.475, 1.0), box(1.44, 0.22, 0.3, 0, 0.42, 3.0), box(1.5, 0.05, 0.34, 0, 1.03, 3.08, 0.12));
  bits.push(box(1.0, 0.24, 0.5, 0, 0.44, -1.9), box(1.3, 0.05, 0.4, 0, 0.30, -1.95));
  both((s) => box(0.014, 0.5, 0.014, s * 0.52, 1.7, 1.5, -0.3));
  add(trim, ...bits);

  // The arms: one long folded shell on each side, open at the front, burning at the back
  const lift = (secs: typeof ARM, side: number, close = true) => {
    const t = new Panels(), ring = secs.map(([z, a, b, y0, y1, c]) => ([[a + c, y0], [b - c, y0], [b, y0 + c], [b, y1 - c], [b - c, y1], [a + c, y1], [a, y1 - c], [a, y0 + c]] as P2[]).map(([x, y]) => [x * side, y, z] as P));
    const face = (a: P, b: P, c: P, d: P) => (side > 0 ? t.quad(a, b, c, d) : t.quad(d, c, b, a));
    for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; face(ring[i][k], ring[i][j], ring[i + 1][j], ring[i + 1][k]); }
    if (close) for (const [e, r] of [[0, ring[0]], [1, ring.at(-1)!]] as const) for (let j = 1; j < 7; j++) { const q = side > 0 === (e === 0); if (q) t.tri(r[0], r[j], r[j + 1]); else t.tri(r[0], r[j + 1], r[j]); }
    return t.geometry();
  };
  const armAt = (z: number) => { let i = 0; while (i < ARM.length - 2 && ARM[i + 1][0] < z) i++; const a = ARM[i], b = ARM[i + 1], k = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))); return a.map((v, j) => v + (b[j] - v) * k); };
  const works: THREE.BufferGeometry[] = [], pipes: THREE.BufferGeometry[] = [], strips: THREE.BufferGeometry[] = [], shiny: THREE.BufferGeometry[] = [], lamps: THREE.BufferGeometry[] = [], orange: THREE.BufferGeometry[] = [], cool: THREE.BufferGeometry[] = [], fire: THREE.BufferGeometry[] = [];
  const rod = (r: number, len: number, x: number, y: number, z: number, rx = Math.PI / 2, ry = 0, seg = 10) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); return strip(g); };
  /** A bar lying along the arm's outer wall between two points, `off` proud of it. */
  const along = (s: number, z0: number, z1: number, h: number, t: number, w = 0.014) => { const a = armAt(z0), b = armAt(z1), len = Math.hypot(z1 - z0, b[2] - a[2]), y0 = a[3] + (a[4] - a[3]) * h, y1 = b[3] + (b[4] - b[3]) * h; return box(w, t, len, s * ((a[2] + b[2]) / 2 + 0.004), (y0 + y1) / 2, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0), s * Math.atan2(b[2] - a[2], z1 - z0)); };
  const collar: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // A worn bronze frame around the mouth, a black grille in it, small lights top and bottom
    collar.push(lift([[-3.50, 0.885, 1.485, -0.015, 0.815, 0.10], [-3.36, 0.875, 1.495, -0.025, 0.830, 0.10]], s), lift([[-2.36, 0.872, 1.498, -0.03, 0.887, 0.105], [-2.31, 0.872, 1.498, -0.03, 0.890, 0.105]], s));
    works.push(box(0.44, 0.68, 0.02, s * 1.185, 0.40, -3.505)); for (let i = 0; i < 15; i++) works.push(box(0.17, 0.016, 0.03, s * 1.185, 0.13 + i * 0.039, -3.525, 0.5));
    strips.push(box(0.10, 0.028, 0.02, s * 1.185, 0.725, -3.522)); cool.push(box(0.10, 0.020, 0.02, s * 1.185, 0.675, -3.522), box(0.10, 0.020, 0.02, s * 1.185, 0.095, -3.522));
    // The tall blade of white light, and thin dashes behind it
    strips.push(box(0.018, 0.66, 0.055, s * 1.496, 0.41, -3.02, 0.05), along(s, -2.12, -1.62, 0.76, 0.022), along(s, -2.12, -1.62, 0.26, 0.022), along(s, 0.2, 0.62, 0.72, 0.016));
    pipes.push(box(0.020, 0.56, 0.10, s * 1.494, 0.40, -2.84, 0.05), along(s, -2.28, 0.86, 0.9, 0.020, 0.018), along(s, 0.92, 3.1, 0.9, 0.018, 0.018));
    // Panels: a sunk window of machinery, seams, a hatch
    works.push(along(s, -0.35, 1.35, 0.56, 0.36, 0.012), along(s, 1.7, 2.7, 0.52, 0.22, 0.012), along(s, -2.2, -0.55, 0.5, 0.012), along(s, -1.5, -0.6, 0.38, 0.10, 0.012), along(s, 1.45, 3.1, 0.14, 0.02));
    for (const z of [-1.36, -0.5, 1.5]) { const a = armAt(z); works.push(box(0.012, (a[4] - a[3]) * 0.78, 0.018, s * a[2], (a[3] + a[4]) / 2, z)); }
    for (let i = 0; i < 9; i++) pipes.push(along(s, -0.26 + i * 0.17, -0.20 + i * 0.17, 0.56, 0.26, 0.018));
    // Machinery on the inner wall, and the headlamp that hangs from it
    for (let i = 0; i < 5; i++) pipes.push(rod(0.018 + (i % 2) * 0.012, 1.3, s * (0.865 - (i % 2) * 0.02), 0.20 + i * 0.12, -2.5));
    works.push(box(0.10, 0.30, 0.34, s * 0.83, 0.46, -2.22), box(0.08, 0.5, 0.12, s * 0.86, 0.42, -2.9), box(0.09, 0.42, 0.18, s * 0.86, 0.42, -1.98), rod(0.135, 0.22, s * 0.74, 0.50, -2.34, Math.PI / 2, 0, 24));
    const ring = strip(new THREE.TorusGeometry(0.125, 0.018, 8, 26)); ring.translate(s * 0.74, 0.50, -2.455); shiny.push(ring); lamps.push(rod(0.095, 0.02, s * 0.74, 0.50, -2.456, Math.PI / 2, 0, 24));
    // Top of the arm: a long seam and vents
    for (let i = 0; i < 7; i++) { const z = -1.95 + i * 0.11, a = armAt(z); works.push(box(0.24, 0.018, 0.05, s * 1.18, a[4] + 0.004, z, 0.4)); }
    // Tail: a white-hot crescent in a black throat
    const t = ARM.at(-1)!, cx = (t[1] + t[2]) / 2, cy = (t[3] + t[4]) / 2; works.push(box(0.27, 0.40, 0.02, s * cx, cy, 3.245)); pipes.push(...[-1, 1].map((e) => box(0.30, 0.02, 0.10, s * cx, cy + e * 0.225, 3.24)));
    for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.2375; fire.push(box(0.040, 0.060, 0.02, s * (cx - 0.12 + Math.cos(a) * 0.16), cy + Math.sin(a) * 0.19, 3.262, 0, 0, a)); }
    orange.push(box(0.05, 0.018, 0.12, s * 1.18, armAt(-2.7)[4] + 0.008, -2.7), box(0.08, 0.03, 0.04, s * 0.60, 1.50, 0.98));
  }
  add(paint, lift(ARM, -1), lift(ARM, 1));
  // The hood between the arms: long shut lines and cooling slats, like a grand piano left out in the rain
  for (let i = 0; i < 8; i++) { const z = -0.92 - i * 0.105, y = 0.63 + ((z + 1.86) / 1.2) * 0.29 + 0.03; works.push(box(0.92 - i * 0.02, 0.018, 0.045, 0, y, z, 0.55)); }
  for (const x of [-0.52, 0.52]) works.push(box(0.026, 0.03, 1.02, x, 0.785, -1.30, -0.237));
  add(trim, ...works); add(bronze, ...pipes, ...collar); add(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 2.5, 2.8) }), ...strips); add(teal, ...cool);
  add(chrome, ...shiny); add(white, ...lamps); add(amber, ...orange);
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.5, 0.5) }); add(hot, ...fire);

  // Rear: one thin red line the width of the car, broken by the arms and turned up at the ends
  const bars: THREE.BufferGeometry[] = [box(1.30, 0.030, 0.03, 0, 0.885, 3.175)];
  for (const s of [-1, 1]) bars.push(box(0.20, 0.030, 0.03, s * 0.70, 0.825, 3.17, 0, 0, s * 0.75), box(0.24, 0.022, 0.03, s * 0.42, 0.79, 3.175));
  add(red, ...bars);
  // Behind the line, a deep field of small lamps under smoked glass; below it a diffuser with its fins
  const cells: THREE.BufferGeometry[] = [], under: THREE.BufferGeometry[] = [box(1.46, 0.20, 0.03, 0, 0.80, 3.150), box(1.34, 0.035, 0.42, 0, 0.36, 2.98, 0.22), box(1.40, 0.03, 0.05, 0, 0.955, 3.18), box(1.40, 0.025, 0.05, 0, 0.685, 3.18)];
  for (let i = 0; i < 27; i++) for (let j = 0; j < 2; j++) cells.push(box(0.030, 0.024, 0.02, -0.65 + i * 0.05, 0.735 + j * 0.036, 3.166));
  for (let i = 0; i < 9; i++) under.push(box(0.018, 0.20, 0.42, -0.60 + i * 0.15, 0.43, 3.02, 0.22));
  for (const e of [-1, 1]) under.push(rod(0.075, 0.12, e * 0.34, 0.56, 3.18, Math.PI / 2, 0, 20), box(0.05, 0.26, 0.10, e * 0.72, 0.50, 3.10));
  add(trim, ...under); const embers = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.03, 0.02) }); add(embers, ...cells);
  add(bronze, ...[-1, 1].map((e) => { const g = new THREE.TorusGeometry(0.078, 0.012, 8, 24); g.translate(e * 0.34, 0.56, 3.245); return strip(g); }));

  // Inside: seats, driver, instrument glow
  const cabin = [glassMesh, add(trim, ...frame)];
  cabin.push(add(trim, box(0.42, 0.66, 0.14, -0.38, 0.86, 0.86, 0.2), box(0.42, 0.66, 0.14, 0.38, 0.86, 0.86, 0.2), box(1.5, 0.2, 0.3, 0, 0.8, -0.2)));
  const head = new THREE.SphereGeometry(0.125, 12, 10); head.translate(-0.38, 1.17, 0.62);
  cabin.push(add(trim, strip(head), box(0.4, 0.36, 0.22, -0.38, 0.88, 0.66)));
  cabin.push(add(teal, box(0.36, 0.09, 0.02, -0.38, 0.93, -0.06, -0.4), box(0.22, 0.07, 0.02, 0.2, 0.92, -0.06, -0.4)));

  add(beaconR, box(0.2, 0.035, 0.09, -0.3, 1.545, 0.98)); add(beaconB, box(0.2, 0.035, 0.09, 0.3, 1.545, 0.98));

  // Light: flares, lifters underneath, headlight shafts in the rain
  const flare = (x: number, y: number, z: number, w: number, h: number, color: [number, number, number], dir: number) => {
    const u = { uC: { value: new THREE.Vector3(...color) }, uK: { value: 1 }, uDir: { value: dir } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow({
      uniforms: u,
      vertexShader: `uniform float uDir; varying vec2 vP; varying float vF; void main(){ vP = position.xy*2.; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); vec3 n = normalize(normalMatrix*vec3(0.,0.,1.)); float f = dot(n, normalize(-c.xyz)); vF = uDir == 0. ? 1. : smoothstep(-.1,.7,f*uDir); c.xy += position.xy*vec2(${w.toFixed(2)},${h.toFixed(2)}); c.z += .4; gl_Position = projectionMatrix*c; }`,
      fragmentShader: `uniform vec3 uC; uniform float uK; varying vec2 vP; varying float vF; void main(){ float d = length(vP); float a = exp(-d*d*9.)*.55 + exp(-d*3.4)*.35 + exp(-abs(vP.y)*34.)*exp(-abs(vP.x)*3.)*.5; gl_FragColor = vec4(uC*a*uK*vF*smoothstep(1.,.5,d), 1.); }`,
    }));
    m.position.set(x, y, z);
    group.add(m);
    return u;
  };
  const tails = [flare(0, 0.885, 3.2, 2.6, 0.42, [0.42, 0.025, 0.012], 1), flare(-0.96, 0.70, 3.35, 1.5, 1.1, [0.62, 0.22, 0.06], 1), flare(0.96, 0.70, 3.35, 1.5, 1.1, [0.62, 0.22, 0.06], 1)];
  for (const s of [-1, 1]) flare(s * 0.74, 0.50, -2.5, 2.8, 1.5, [0.34, 0.46, 0.56], -1);
  const lifts = [flare(-1.18, -0.22, -2.4, 2.4, 0.9, [1, 0.45, 0.14], 0), flare(1.18, -0.22, -2.4, 2.4, 0.9, [1, 0.45, 0.14], 0), flare(0, 0.05, 2.2, 3.2, 1.1, [1, 0.38, 0.12], 0)];
  const beacons = [flare(-0.3, 1.6, 0.98, 2.2, 1.6, [0.5, 0.2, 0.05], 0), flare(0.3, 1.6, 0.98, 2.2, 1.6, [0.04, 0.26, 0.32], 0)];

  const cone = new THREE.CylinderGeometry(0.12, 4.2, 30, 20, 1, true); cone.translate(0, -15, 0); cone.rotateX(Math.PI / 2 + 0.07);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(cone, glow({
      side: THREE.DoubleSide,
      vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = clamp(-position.z/30.,0.,1.); vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vV = mv.xyz; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vY; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(.72,.90,1.)*pow(f,2.2)*pow(max(1.-vY, 0.),2.)*.11, 1.); }`,
    }));
    m.position.set(s * 0.74, 0.5, -2.5); m.rotation.y = s * -0.05;
    m.layers.set(NO_REFLECT);
    group.add(m);
  }
  // Headlights on the road
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(24, 46), glow({
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uK; varying vec2 vP; varying vec3 vW; ${NOISE} void main(){ float y = (vP.y + 23.) / 46.; float w = 1.6 + y * 8.; float a = exp(-pow((abs(vP.x) - 1.1 - y * 1.2) / w * 1.9, 2.)) * smoothstep(.02, .16, y) * pow(max(1. - y, 0.), 2.2); gl_FragColor = vec4(vec3(.80,.93,1.) * 1.35 * a * (.35 + .9 * vnoise(vW.xz * 2.3)) * .15 * uK, 1.); }`,
  }));
  spill.rotation.order = 'YXZ'; spill.rotation.x = -Math.PI / 2; spill.layers.set(NO_REFLECT); group.add(spill);
  group.scale.setScalar(1.35);

  let glowK = 0.6;
  return {
    group,
    inside(on) { cabin.forEach((m) => (m.visible = !on)); },
    update(dt, time, s) {
      // The pool of light stays flat on the ground while the car pitches and climbs
      spill.position.set(0, (0.09 - group.position.y) / 1.35, -26); spill.rotation.set(-Math.PI / 2 - group.rotation.x, 0, 0);
      (spill.material as THREE.ShaderMaterial).uniforms.uK.value = Math.max(0, 1 - group.position.y / 16);
      glowK += ((0.5 + Math.abs(s.throttle) * 0.5 + s.boost * 1.3) - glowK) * Math.min(1, dt * 6);
      tails.forEach((u) => (u.uK.value = glowK * 0.7));
      hot.color.setRGB(1.6 + glowK * 2.6, 0.45 + glowK * 1.2, 0.12 + glowK * 0.6);
      embers.color.setRGB(0.22 + glowK * 0.62, 0.008 + glowK * 0.03, 0.006 + glowK * 0.02);
      red.color.setRGB(1.5 + glowK * 1.5, 0.05 + glowK * 0.09, 0.03 + glowK * 0.05);
      lifts.forEach((u, i) => (u.uK.value = 0.26 + s.climb * 0.5 + s.boost * 0.5 + Math.sin(time * 31 + i * 2) * 0.05));
      const blink = Math.sin(time * 1.6);
      const a = blink > 0.55 ? 1 : 0.06, b = blink < -0.55 ? 1 : 0.06;
      beacons[0].uK.value = a; beacons[1].uK.value = b;
      beaconR.color.setRGB(0.12 + a * 3, 0.04 + a * 1.1, 0.2 * a); beaconB.color.setRGB(0.1 * b, 0.06 + b * 1.7, 0.08 + b * 2.1);
        },
  };
}

/** A tiny neon room rendered once into an environment map, so the black paint has something to reflect. */
export function neonEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.012, 0.028, 0.034);
  const lamp = (x: number, y: number, z: number, w: number, h: number, c: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  lamp(0, 1.5, -10, 26, 1.6, [0.75, 0.26, 0.08]);
  lamp(-9, 4, -2, 1.2, 9, [0.2, 1.5, 1.4]); lamp(-9, 1, 4, 0.7, 6, [1.2, 0.3, 0.14]);
  lamp(9, 3, 1, 1.2, 10, [2.0, 0.6, 0.16]); lamp(9, 5, -5, 3, 2, [0.5, 1.2, 1.6]);
  lamp(0, 10, 2, 9, 1.1, [1.1, 1.5, 1.7]); lamp(3, 6, 9, 5, 1.2, [0.9, 0.4, 0.22]); lamp(-5, 3, 9, 1, 5, [0.6, 1.8, 2.2]);
  lamp(0, -6, 0, 16, 16, [0.05, 0.08, 0.08]);
  const gen = new THREE.PMREMGenerator(renderer);
  const t = gen.fromScene(s, 0.012).texture;
  gen.dispose();
  return t;
}
