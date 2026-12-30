import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF, PITCH, RAIL, isOpenBlock, type City } from '../core/city';
import { districtAt } from '../core/districts';
import { rng } from '../core/math';
import { ROAD_NORTH, type RoadCar } from '../core/roads';
import { NO_REFLECT, NOISE, glow, hazy } from './atmosphere';

/** A box with a colour; `lit` above 0 makes it a lamp that ignores shading. */
type Part = [w: number, h: number, d: number, x: number, y: number, z: number, color: string, lit?: number];
export function parts(list: Part[], shape?: (g: THREE.BufferGeometry, i: number) => void): THREE.BufferGeometry {
  return mergeGeometries(list.map(([w, h, d, x, y, z, color, lit = 0], i) => {
    const g = new THREE.BoxGeometry(w, h, d); shape?.(g, i); g.translate(x, y, z); g.deleteAttribute('uv');
    return paint(g, color, lit);
  }))!;
}
export function paint(g: THREE.BufferGeometry, color: string, lit = 0): THREE.BufferGeometry {
  const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3), l = new Float32Array(n).fill(lit);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('lit', new THREE.BufferAttribute(l, 1));
  return g;
}
/** Lit material for `parts`: shaded paint and lamps in one draw call. */
export function painted(rough = 0.45, metal = 0.35): THREE.MeshStandardMaterial {
  return hazy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit;').replace('#include <project_vertex>', '#include <project_vertex>\nvLit = lit;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;')
      .replace('#include <opaque_fragment>', `if(vLit > .001) outgoingLight = vColor.rgb * vLit; else outgoingLight += diffuseColor.rgb * streetGlow(vWp) * exp(-vWp.y / 14.) * .35;\n#include <opaque_fragment>`);
  });
}
const place = (x: number, y: number, z: number, yaw = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s));
/** Many copies of one thing. Only those near and in view are handed to the GPU: see `cull`. */
interface Crowd { mesh: THREE.InstancedMesh; at: THREE.Matrix4[]; tint?: THREE.Color[]; walk?: Float32Array; range: number }
const crowds: Crowd[] = [];
export function crowd(g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4[], tint?: (i: number) => THREE.Color, range = 420, walk?: Float32Array): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(g, m, Math.max(1, at.length)), colors = tint && at.map((_, i) => tint(i));
  at.forEach((q, i) => { mesh.setMatrixAt(i, q); if (colors) mesh.setColorAt(i, colors[i]); });
  mesh.frustumCulled = false; mesh.count = at.length;
  crowds.push({ mesh, at, tint: colors, walk, range });
  return mesh;
}
export function cull(cam: THREE.Vector3, look: THREE.Vector3) {
  const dx = look.x - cam.x, dz = look.z - cam.z, flat = Math.hypot(dx, dz) || 1, fx = dx / flat, fz = dz / flat;
  for (const c of crowds) {
    let n = 0; const far = c.range + cam.y * 0.8, m = c.mesh.instanceMatrix.array, w = c.mesh.geometry.attributes.iWalk;
    for (let i = 0; i < c.at.length; i++) {
      const e = c.at[i].elements, x = e[12] - cam.x, z = e[14] - cam.z, d = x * x + z * z;
      if (d > far * far || (d > 3600 && x * fx + z * fz < Math.sqrt(d) * 0.25)) continue;
      m.set(e, n * 16); if (c.tint) c.mesh.setColorAt(n, c.tint[i]);
      if (c.walk) (w.array as Float32Array).set(c.walk.subarray(i * 4, i * 4 + 4), n * 4);
      n++;
    }
    c.mesh.count = n; c.mesh.visible = n > 0; c.mesh.instanceMatrix.needsUpdate = true;
    if (c.mesh.instanceColor) c.mesh.instanceColor.needsUpdate = true; if (c.walk) w.needsUpdate = true;
  }
}

/** An ordinary wheeled car, nose toward -z, standing on y = 0. Boxy, and a little out of date. */
function carGeometry(): THREE.BufferGeometry {
  const wheel = (x: number, z: number) => { const g = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 8); g.rotateZ(Math.PI / 2); g.translate(x, 0.36, z); g.deleteAttribute('uv'); return paint(g, '#050505'); };
  const taper = (g: THREE.BufferGeometry, i: number) => {
    const p = g.attributes.position;
    if (i === 1) for (let k = 0; k < p.count; k++) if (p.getY(k) > 0) { p.setX(k, p.getX(k) * 0.82); p.setZ(k, p.getZ(k) * 0.72 + 0.1); }
    if (i === 0) for (let k = 0; k < p.count; k++) if (p.getZ(k) < 0 && p.getY(k) > 0) p.setY(k, p.getY(k) - 0.16);
    g.computeVertexNormals();
  };
  return mergeGeometries([parts([
    [1.86, 0.62, 4.7, 0, 0.68, 0, '#ffffff'], [1.7, 0.58, 2.7, 0, 1.24, 0.25, '#080b0d'], [1.4, 0.05, 1.7, 0, 1.55, 0.34, '#ffffff'],
    [1.9, 0.14, 4.8, 0, 0.42, 0, '#0b0b0c'],
    [0.5, 0.16, 0.06, -0.62, 0.72, -2.36, '#ffe2b8', 5], [0.5, 0.16, 0.06, 0.62, 0.72, -2.36, '#ffe2b8', 5],
    [1.66, 0.12, 0.06, 0, 0.8, 2.36, '#ff1a10', 1.6], [0.36, 0.16, 0.07, -0.68, 0.8, 2.37, '#ff1a10', 5], [0.36, 0.16, 0.07, 0.68, 0.8, 2.37, '#ff1a10', 5],
    [0.62, 0.2, 0.26, 0, 1.68, 0.2, '#ffb45a', 1.5],
  ], taper), wheel(-0.86, -1.5), wheel(0.86, -1.5), wheel(-0.86, 1.5), wheel(0.86, 1.5)])!;
}

export function makeStreet(city: City, light: boolean) {
  const r = rng(808), group = new THREE.Group(), body = painted();
  // Taxis are yellow. Everything else is the colour of rain.
  const coat = (seed: number) => new THREE.Color(seed < 0.42 ? '#a8650c' : seed < 0.6 ? '#1b2a33' : seed < 0.75 ? '#3a1210' : seed < 0.9 ? '#17191c' : '#5a5a56');
  const car = carGeometry();

  const cabs = city.props.filter((p) => p.kind === 'cab'), stalls = city.props.filter((p) => p.kind === 'stall');
  group.add(crowd(car, body, cabs.map((p) => place(p.x, 0, p.z, p.yaw)), (i) => coat(cabs[i].seed)));

  // Food stalls: a tin roof, a lit counter, steam
  const canopy = new THREE.CylinderGeometry(2.3, 2.3, 3.6, 12, 1, true, -0.95, 1.9); canopy.rotateX(-Math.PI / 2); canopy.rotateY(Math.PI / 2); canopy.scale(1, 0.62, 1); canopy.translate(0, 1.75, 0); canopy.deleteAttribute('uv');
  const stall = mergeGeometries([paint(canopy, '#2a1b14'), parts([
    [4, 1, 0.7, 0, 0.5, -1, '#1b1512'], [4, 0.06, 1, 0, 1.03, -1.05, '#5a4632'], [4, 2.3, 0.12, 0, 1.15, 1.2, '#14100e'],
    [3.7, 0.5, 0.05, 0, 2.05, 1.1, '#ff9a45', 0.9], [3.8, 0.07, 0.07, 0, 2.62, -1.5, '#ffc98a', 5], [0.09, 2.7, 0.09, -2, 1.35, -1.4, '#0c0c0c'], [0.09, 2.7, 0.09, 2, 1.35, -1.4, '#0c0c0c'],
    [0.34, 0.46, 0.34, -1.5, 2.2, -1.75, '#ff4a1c', 1.8], [0.34, 0.46, 0.34, 1.5, 2.2, -1.75, '#ff4a1c', 1.8],
    [0.5, 0.36, 0.5, -0.9, 1.24, -1, '#77706a'], [0.7, 0.2, 0.5, 0.7, 1.16, -1, '#8a5a2a'],
    [0.36, 0.5, 0.36, -1, 0.25, -2.2, '#151515'], [0.36, 0.5, 0.36, 0.2, 0.25, -2.2, '#151515'], [0.36, 0.5, 0.36, 1.3, 0.25, -2.2, '#151515'],
  ])])!;
  stall.computeVertexNormals();
  const stallMat = painted(0.8, 0.1); stallMat.side = THREE.DoubleSide;
  group.add(crowd(stall, stallMat, stalls.map((p) => place(p.x, 0, p.z, p.yaw + Math.PI))));

  // Street lamps
  const lamps: { x: number; z: number; yaw: number; c: THREE.Color }[] = [];
  const lampAt = (x: number, z: number, yaw: number) => {
    const zone = districtAt(x, z), c = zone === 'underground' ? (r() < 0.5 ? [0.12, 0.72, 0.85] : [0.25, 0.8, 0.4]) : zone === 'skyline' ? [0.5, 0.8, 1] : zone === 'machine' ? [1, 0.36, 0.08] : [1, 0.55, 0.22];
    if (r() < (zone === 'underground' ? 0.3 : 0.12)) return;
    lamps.push({ x, z, yaw, c: new THREE.Color().setRGB(c[0], c[1], c[2]) });
  };
  for (let z = 712; z > -440; z -= 32) for (const s of [-1, 1]) lampAt(s * 54.4, z, s > 0 ? Math.PI : 0);
  for (let i = -6; i <= 5; i++) for (let j = -6; j <= 6; j++) {
    const x = (i + 0.5) * PITCH, z = j * PITCH;
    if (Math.abs(x) < 60) continue;
    for (const [s, dz] of [[-1, -20], [1, 14]]) lampAt(x + s * 13.8, z + dz, s > 0 ? Math.PI : 0);
    if (Math.abs(z + 48) < 700 && i !== 0) lampAt(i * PITCH - 12, z + PITCH / 2 + 13.8, Math.PI / 2);
  }
  const pole = parts([[0.2, 8.4, 0.2, 0, 4.2, 0, '#0c0d0e'], [2.6, 0.12, 0.16, 1.2, 8.35, 0, '#0c0d0e'], [0.5, 0.8, 0.5, 0, 0.4, 0, '#0c0d0e']]);
  group.add(crowd(pole, body, lamps.map((l) => place(l.x, 0, l.z, l.yaw))));
  const head = new THREE.BoxGeometry(1.1, 0.09, 0.34); head.translate(2.1, 8.26, 0);
  group.add(crowd(head, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5) }), lamps.map((l) => place(l.x, 0, l.z, l.yaw)), (i) => lamps[i].c, 900));
  // The cone of rain under each lamp, and the pool it leaves on the road
  const cone = new THREE.CylinderGeometry(0.4, 4.6, 8.2, 20, 1, true); cone.translate(2.1, 4.1, 0);
  const cones = crowd(cone, glow({ side: THREE.DoubleSide,
    vertexShader: 'centroid varying float vY; centroid varying vec3 vV, vW; varying vec3 vN2, vC; void main(){ vY = position.y / 8.2; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vV = normalize(cameraPosition - w.xyz); vN2 = normalize(mat3(instanceMatrix) * normal); vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; centroid varying float vY; centroid varying vec3 vV, vW; varying vec3 vN2, vC; ${NOISE} void main(){ float e = pow(abs(dot(vN2, vV)), 2.2); float m = .55 + .7 * vnoise(vec2(vW.x + vW.z, vW.y - uTime * 6.) * vec2(2.4, .3)); float L = length(vW - cameraPosition); vec3 c = vC * e * m * pow(max(vY, 0.), 1.6) * .17 * exp(-L * .006) * smoothstep(2., 9., L); gl_FragColor = vec4(c.r + c.g + c.b < 9. ? c : vec3(0.), 1.); }`,
  }), lamps.map((l) => place(l.x, 0, l.z, l.yaw)), (i) => lamps[i].c);
  cones.layers.set(NO_REFLECT); group.add(cones);
  const disc = new THREE.PlaneGeometry(26, 26); disc.rotateX(-Math.PI / 2); disc.translate(2.1, 0.06, 0);
  const pools = crowd(disc, glow({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vP; varying vec3 vC, vW; void main(){ vP = position.xz - vec2(2.1, 0.); vC = instanceColor; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vP; varying vec3 vC, vW; ${NOISE} void main(){ float d = length(vP); float g = .4 + .9 * vnoise(vW.xz * 1.6); gl_FragColor = vec4(vC * g * .085 * pow(smoothstep(13., 0., d), 2.2) * exp(-length(vW - cameraPosition) * .004), 1.); }`,
  }), lamps.map((l) => place(l.x, 0, l.z, l.yaw)), (i) => lamps[i].c);
  pools.layers.set(NO_REFLECT); group.add(pools);

  // People: coats, hats, umbrellas. They walk the pavement and never look up.
  const n = light ? 60 : 160, dir = new Float32Array(n * 4), at: THREE.Matrix4[] = [];
  for (let i = 0; i < n; i++) {
    let x: number, z: number, axis = 1;
    if (i < n * 0.62) { x = (r() < 0.5 ? -1 : 1) * (55.4 + r() * 1.4 + (r() < 0.5 ? 5.4 : 0)); z = 690 - r() * 1120; }
    else { const line = (Math.floor(r() * 12) - 6 + 0.5) * PITCH, side = (r() < 0.5 ? -1 : 1) * (14.3 + r() * 1.6); if (r() < 0.5) { x = line + side; z = (r() - 0.5) * 1100; } else { x = (r() - 0.5) * 1100; z = line + side; axis = 0; if (Math.abs(x) < 66) x += 140; } }
    const still = r() < 0.4;
    dir.set([axis, still ? 0 : (r() < 0.5 ? -1 : 1) * (0.9 + r() * 0.7), r(), 26], i * 4);
    at.push(place(x, 0.02, z, r() * 6.28, 0.94 + r() * 0.16));
  }
  const ball = (rad: number, y: number, sx = 1) => { const g = new THREE.SphereGeometry(rad, 8, 6); g.scale(sx, 1, 1); g.translate(0, y, 0); g.deleteAttribute('uv'); return g; };
  const coatG = new THREE.CylinderGeometry(0.2, 0.36, 1.0, 8); coatG.translate(0, 0.98, 0); coatG.deleteAttribute('uv');
  const dome = new THREE.SphereGeometry(0.68, 12, 5, 0, 6.29, 0, 1.15); dome.scale(1, 0.62, 1); dome.translate(0.12, 1.78, 0); dome.deleteAttribute('uv');
  const person = (umbrella: boolean) => mergeGeometries([paint(coatG.clone(), '#0b0c0e'), paint(ball(0.29, 1.42, 1.15), '#0b0c0e'), paint(ball(0.13, 1.68), '#1c1512'),
    parts([[0.14, 0.62, 0.16, -0.11, 0.3, 0, '#070707'], [0.14, 0.62, 0.16, 0.11, 0.3, 0, '#070707'], ...(umbrella ? [[0.03, 0.9, 0.03, 0.12, 1.65, 0, '#222222'] as Part] : [])]), ...(umbrella ? [paint(dome.clone(), '#14171a')] : [])])!;
  const walk = hazy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide }), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iWalk; uniform float uTime;')
      .replace('vec4 hw = vec4(transformed, 1.);', `float go = iWalk.y * uTime + iWalk.z * 90.; float wrap_ = mod(go, iWalk.w * 2.) - iWalk.w; vec3 stepBy = iWalk.y == 0. ? vec3(0.) : (iWalk.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.)) * wrap_;
        transformed.y += iWalk.y == 0. ? 0. : abs(sin(go * 3.6)) * .05; transformed.x += transformed.y < .7 && iWalk.y != 0. ? sin(go * 3.6) * .18 * sign(position.x) * (.7 - transformed.y) : 0.;
        vec4 hw = vec4(transformed, 1.);`)
      .replace('vWp = (modelMatrix * hw).xyz;', 'hw.xyz += stepBy; mvPosition = viewMatrix * modelMatrix * hw; gl_Position = projectionMatrix * mvPosition; vWp = (modelMatrix * hw).xyz;');
  });
  for (const [from, to, umb] of [[0, Math.floor(n * 0.55), true], [Math.floor(n * 0.55), n, false]] as [number, number, boolean][]) {
    const pick = [...at.keys()].filter((i) => (i * 7) % n >= from && (i * 7) % n < to), g = person(umb);
    const steps = new Float32Array(pick.flatMap((i) => [...dir.slice(i * 4, i * 4 + 4)]));
    g.setAttribute('iWalk', new THREE.InstancedBufferAttribute(steps.slice(), 4));
    group.add(crowd(g, walk, pick.map((i) => at[i]), undefined, 210, steps));
  }

  // Wires across the side streets, sagging
  const wire: number[] = [];
  const string = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    const sag = 1.2 + r() * 2.4;
    for (let k = 0; k < 10; k++) for (const t of [k / 10, (k + 1) / 10]) wire.push(ax + (bx - ax) * t, ay + (by - ay) * t - sag * 4 * t * (1 - t), az + (bz - az) * t);
  };
  for (let i = -5; i <= 4; i++) for (let j = -5; j <= 5; j++) {
    if (Math.abs(i + 0.5) < 1 || isOpenBlock(i, j) || isOpenBlock(i + 1, j)) continue;
    const x = (i + 0.5) * PITCH;
    for (let k = 0; k < 5; k++) { const z = j * PITCH + (r() - 0.5) * 56, y = 9 + r() * 11; string(x - 17, y, z, x + 17, y + (r() - 0.5) * 3, z + (r() - 0.5) * 14); }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  const wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#010202', transparent: true, opacity: 0.85 })); wires.frustumCulled = false; wires.layers.set(NO_REFLECT); group.add(wires);

  // The road dives under the harbour
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(parts([
      [38, 1.6, 14, 0, 8, 0, '#17191c'], [2, 8, 14, -18.5, 4, 0, '#17191c'], [2, 8, 14, 18.5, 4, 0, '#17191c'], [36, 8, 0.4, 0, 4, -3, '#000000'],
      [35, 0.12, 0.12, 0, 6.9, 6.9, '#ff7a28', 2.2], [0.12, 6, 0.12, -17.3, 3.4, 6.9, '#ff7a28', 2.2], [0.12, 6, 0.12, 17.3, 3.4, 6.9, '#ff7a28', 2.2],
    ]), body);
    t.position.set(s * 29, 0, ROAD_NORTH - 6); group.add(t);
  }

  // The train: amber windows, somebody in most of them
  const carriage = mergeGeometries([parts([[3.3, 3.5, 21, 0, 2.2, 0, '#23282b'], [2.8, 0.5, 20.6, 0, 4.1, 0, '#101315'], [3.36, 0.16, 21, 0, 1.15, 0, '#ff5a1c', 0.8], [2, 0.6, 18, 0, 0.2, 0, '#060606']])])!;
  const pane = new THREE.PlaneGeometry(19, 1.25), l = pane.clone().rotateY(Math.PI / 2).translate(1.68, 2.75, 0), q = pane.clone().rotateY(-Math.PI / 2).translate(-1.68, 2.75, 0);
  const glass = glow({ blending: THREE.NormalBlending, transparent: false, depthWrite: true,
    vertexShader: 'varying vec2 vUv; varying float vI; void main(){ vUv = uv; vI = float(gl_InstanceID); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; varying float vI; ${NOISE} void main(){ float x = vUv.x * 10., id = floor(x) + vI * 13.; vec2 f = vec2(fract(x), vUv.y); float frame = step(.07, f.x) * step(f.x, .93); float who = hash1(id * 1.7); vec2 m = vec2((f.x - .3 - who * .4) * 1.9, f.y * 1.25);
      float body = who > .35 ? min(1., step(abs(m.x), .27) * step(m.y, .42) + step(length(m - vec2(0., .6)), .15)) : 0.; gl_FragColor = vec4(vec3(1.,.62,.28) * (.55 + .5 * f.y) * frame * (1. - .93 * body), 1.); }` });
  const trainN = 7, train = new THREE.Group(), hull = new THREE.InstancedMesh(carriage, body, trainN), windows = new THREE.InstancedMesh(mergeGeometries([l, q])!, glass, trainN);
  for (let i = 0; i < trainN; i++) { const m = place(0, 0, i * 21.8); hull.setMatrixAt(i, m); windows.setMatrixAt(i, m); }
  const beam = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.5) })); beam.position.set(0, 1.6, -10.7);
  train.add(hull, windows, beam); train.traverse((o) => { o.frustumCulled = false; });
  group.add(train);

  // Moving cars, placed every frame from core/roads
  let moving: THREE.InstancedMesh | null = null;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  return {
    group,
    train,
    update(time: number, cars: RoadCar[]) {
      if (!moving) { moving = new THREE.InstancedMesh(car, body, cars.length); cars.forEach((c, i) => moving!.setColorAt(i, coat(c.seed))); moving.frustumCulled = false; group.add(moving); }
      cars.forEach((c, i) => moving!.setMatrixAt(i, M.compose(P.set(c.x, 0, c.z), Q.setFromAxisAngle(Y, c.dir > 0 ? Math.PI : 0), ONE)));
      moving.instanceMatrix.needsUpdate = true;
      const span = HALF * PITCH * 2 + 900;
      train.position.set(RAIL.x, RAIL.y, span / 2 - ((time * 31 + 900) % span));
    },
  };
}
