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
  [-1.62, [0.30, 0.50], [0.42, 0.62], [0.66, 0.62], [0.69, 0.52]],
  [-0.62, [0.20, 0.78], [0.42, 1.00], [0.84, 0.97], [0.90, 0.84]],
  [0.46, [0.16, 0.84], [0.42, 1.12], [0.94, 1.06], [1.37, 0.72]],
  [1.50, [0.16, 0.84], [0.46, 1.17], [1.00, 1.13], [1.44, 0.74]],
  [2.45, [0.28, 0.80], [0.56, 1.17], [1.06, 1.14], [1.30, 0.88]],
  [3.02, [0.52, 0.74], [0.72, 1.08], [1.05, 1.08], [1.16, 0.94]],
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
  const paint = hazy(new THREE.MeshStandardMaterial({ color: '#040506', metalness: 0.35, roughness: 0.22, envMapIntensity: 0.7 }), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 wq = vLp.xz * 3. + vLp.y * 2.; float w1 = vnoise(wq * 1.3), w2 = vnoise(wq * 14.), w3 = vnoise(vec2(vLp.x * 40. + vLp.y * 9., vLp.z * 5.)); normal = normalize(normal + vec3(w1 - .5, w2 - .5, w3 - .5) * vec3(.05, .07, .10)); }`);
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
  both((s) => box(0.34, 0.34, 1.0, s * 1.16, 0.42, 1.98));
  both((s) => box(0.14, 0.46, 0.86, s * 1.2, 0.82, 2.1, 0, 0, s * 0.05));
  both((s) => box(0.24, 0.24, 1.5, s * 1.08, 0.24, 0.4));
  for (let i = 0; i < 6; i++) both((s) => box(0.05, 0.34, 0.05, s * 1.29, 0.84, 1.78 + i * 0.13, 0.35));
  for (let i = 0; i < 7; i++) bits.push(box(1.15, 0.035, 0.09, 0, 1.44 - i * 0.028, 1.68 + i * 0.125, -0.5));
  bits.push(box(1.36, 0.08, 0.26, 0, 1.49, 0.98), box(0.5, 0.12, 0.7, 0, 1.5, 1.42), box(0.86, 0.10, 0.62, 0, 0.83, -1.1, 0.1));
  bits.push(box(0.56, 0.32, 0.5, 0, 0.46, -1.66), box(0.9, 0.14, 0.32, 0, 0.30, -1.62));
  bits.push(box(1.5, 0.26, 0.34, 0, 0.44, 2.86), box(0.32, 0.44, 0.26, 0, 0.84, 3.02));
  both((s) => box(0.05, 0.62, 0.7, s * 0.98, 1.36, 2.6, -0.42));
  both((s) => box(0.02, 0.75, 0.02, s * 0.6, 1.8, 1.55, -0.18));
  add(trim, ...bits);

  // Front pods: disc housings on arms, lamps down the leading edge
  const side = new THREE.Shape();
  side.moveTo(1.62, 0.24);
  side.lineTo(1.62, 0.76); side.lineTo(0.55, 0.92); side.lineTo(0.1, 0.90);
  side.absarc(0, 0.28, 0.63, Math.PI * 0.47, Math.PI * 1.5, false);
  side.lineTo(0.45, -0.28); side.lineTo(0.95, 0.02); side.closePath();
  const pod = strip(new THREE.ExtrudeGeometry(side, { depth: 0.40, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 26 }));
  pod.rotateY(-Math.PI / 2); // shape x -> world z, extrusion -> -x
  const podAt = (s: number) => { const g = pod.clone(); g.translate(s * 1.14 + 0.2, 0.14, -2.02); return g; };
  add(paint, podAt(-1), podAt(1));
  const hub: THREE.BufferGeometry[] = [], shiny: THREE.BufferGeometry[] = [], lamps: THREE.BufferGeometry[] = [], orange: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    const x = s * 1.14 + f * 0.29;
    const disc = (r: number, d: number, off: number, seg = 28) => { const g = new THREE.CylinderGeometry(r, r, d, seg); g.rotateZ(Math.PI / 2); g.translate(x + f * off, 0.42, -2.02); return strip(g); };
    hub.push(disc(0.40, 0.05, 0), disc(0.17, 0.12, 0.02, 12));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; hub.push(box(0.05, 0.09, 0.22, x + f * 0.035, 0.42 + Math.sin(a) * 0.27, -2.02 + Math.cos(a) * 0.27, -a)); }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.98 + i * 0.045); shiny.push(box(0.3, 0.1, 0.03, s * 1.14, 0.42 + Math.sin(a) * 0.70, -2.02 + Math.cos(a) * 0.70, -(a - Math.PI))); }
    for (let i = 0; i < 3; i++) lamps.push(box(0.24, 0.10, 0.04, s * 1.14, 0.84 - i * 0.14, -2.60 - i * 0.055, 0.35 - i * 0.12));
    orange.push(box(0.08, 0.05, 0.1, s * 1.14, 1.06, -1.7), box(0.1, 0.05, 0.05, s * 0.66, 1.53, 0.92), box(0.05, 0.04, 0.3, s * 1.3, 0.3, 1.5));
  }
  // The working parts, left open to the rain: pipes and couplings along each pod, louvres, bolts, a cooling grille on the nose
  const works: THREE.BufferGeometry[] = [], pipes: THREE.BufferGeometry[] = [], strips: THREE.BufferGeometry[] = [];
  const rod = (r: number, len: number, x: number, y: number, z: number, rx = Math.PI / 2, ry = 0) => { const g = new THREE.CylinderGeometry(r, r, len, 10); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); return strip(g); };
  for (const s of [-1, 1]) {
    const top = (z: number) => 1.055 - (z + 1.47) * 0.15;
    for (let i = 0; i < 9; i++) works.push(box(0.26, 0.022, 0.05, s * 1.14, top(-1.36 + i * 0.1) + 0.012, -1.36 + i * 0.1, 0.55));
    for (const e of [-0.17, 0.17]) works.push(box(0.018, 0.026, 1.0, s * 1.14 + e, top(-0.95) + 0.006, -0.95, 0.15));
    works.push(box(0.05, 0.16, 0.9, s * 0.86, 0.72, -0.98), rod(0.075, 0.42, s * 0.8, 0.80, -1.28), box(0.16, 0.05, 0.05, s * 0.8, 0.88, -1.4), box(0.16, 0.05, 0.05, s * 0.8, 0.88, -1.14));
    pipes.push(rod(0.022, 1.05, s * 0.835, 0.86, -0.92), rod(0.016, 1.15, s * 0.80, 0.79, -0.86), rod(0.03, 0.05, s * 0.835, 0.86, -0.62), rod(0.03, 0.05, s * 0.835, 0.86, -1.02), rod(0.018, 0.22, s * 0.86, 0.95, -1.46, 0.5));
    for (let i = 0; i < 5; i++) works.push(rod(0.012, 0.012, s * 0.955, top(-1.4 + i * 0.22) + 0.004, -1.4 + i * 0.22, 0));
    // An angular line of white light, thrown back along each side
    strips.push(box(0.014, 0.034, 0.72, s * 1.395, 0.62, -1.02, 0.62), box(0.014, 0.034, 0.5, s * 1.395, 0.415, -0.62), box(0.014, 0.026, 0.62, s * 1.185, 0.52, 0.95));
  }
  for (let i = 0; i < 6; i++) works.push(box(0.5, 0.02, 0.04, 0, 0.895 - i * 0.004, -0.88 - i * 0.075, 0.5));
  works.push(box(0.03, 0.03, 0.62, -0.33, 0.885, -1.1, 0.1), box(0.03, 0.03, 0.62, 0.33, 0.885, -1.1, 0.1));
  for (const x of [-0.4, 0.4]) for (const z of [-0.84, -1.36]) pipes.push(rod(0.016, 0.014, x, 0.885 + (z + 1.1) * -0.1, z, 0));
  add(trim, ...works); add(bronze, ...pipes); add(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.85, 2.1) }), ...strips);
  add(trim, ...hub); add(chrome, ...shiny); add(white, ...lamps); add(amber, ...orange);

  // Rear: twin stacks of three red bars, as wide as the car
  const bars: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bars.push(box(0.66, 0.045, 0.05, s * 0.58, 1.02 - i * 0.095, 3.05 - i * 0.005));
  add(red, ...bars, box(0.12, 0.12, 0.05, 0, 0.92, 3.16));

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
  const tails = [flare(-0.58, 0.93, 3.1, 2.2, 0.55, [0.5, 0.03, 0.015], 1), flare(0.58, 0.93, 3.1, 2.2, 0.55, [0.5, 0.035, 0.015], 1)];
  for (const s of [-1, 1]) flare(s * 1.14, 0.72, -2.7, 2.8, 1.5, [0.34, 0.46, 0.56], -1);
  const lifts = [flare(-1.14, -0.25, -2.0, 2.4, 1.1, [1, 0.45, 0.14], 0), flare(1.14, -0.25, -2.0, 2.4, 1.1, [1, 0.45, 0.14], 0), flare(0, 0.05, 2.2, 3.6, 1.1, [1, 0.38, 0.12], 0)];
  const beacons = [flare(-0.3, 1.6, 0.98, 2.2, 1.6, [0.5, 0.2, 0.05], 0), flare(0.3, 1.6, 0.98, 2.2, 1.6, [0.04, 0.26, 0.32], 0)];

  const cone = new THREE.CylinderGeometry(0.12, 4.2, 30, 20, 1, true); cone.translate(0, -15, 0); cone.rotateX(Math.PI / 2 + 0.07);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(cone, glow({
      side: THREE.DoubleSide,
      vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = clamp(-position.z/30.,0.,1.); vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vV = mv.xyz; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vY; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(.72,.90,1.)*pow(f,2.2)*pow(1.-vY,2.)*.17, 1.); }`,
    }));
    m.position.set(s * 1.14, 0.7, -2.6); m.rotation.y = s * -0.05;
    m.layers.set(NO_REFLECT);
    group.add(m);
  }
  // Headlights on the road
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(24, 46), glow({
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uK; varying vec2 vP; varying vec3 vW; ${NOISE} void main(){ float y = (vP.y + 23.) / 46.; float w = 1.6 + y * 8.; float a = exp(-pow((abs(vP.x) - 1.1 - y * 1.2) / w * 1.9, 2.)) * smoothstep(.02, .16, y) * pow(1. - y, 2.2); gl_FragColor = vec4(vec3(.80,.93,1.) * 1.35 * a * (.35 + .9 * vnoise(vW.xz * 2.3)) * .26 * uK, 1.); }`,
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
  lamp(-9, 4, -2, 1.2, 9, [0.2, 1.5, 1.4]); lamp(-9, 1, 4, 0.7, 6, [2.4, 0.2, 0.1]);
  lamp(9, 3, 1, 1.2, 10, [2.0, 0.6, 0.16]); lamp(9, 5, -5, 3, 2, [0.4, 2.2, 3.2]);
  lamp(0, 10, 2, 9, 1.1, [1.1, 1.5, 1.7]); lamp(3, 6, 9, 5, 1.2, [1.4, 0.2, 0.4]); lamp(-5, 3, 9, 1, 5, [0.6, 1.8, 2.2]);
  lamp(0, -6, 0, 16, 16, [0.05, 0.08, 0.08]);
  const gen = new THREE.PMREMGenerator(renderer);
  const t = gen.fromScene(s, 0.012).texture;
  gen.dispose();
  return t;
}
