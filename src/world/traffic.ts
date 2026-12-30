import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF, HIGHWAY, PITCH } from '../core/city';
import { rng } from '../core/math';
import { HAZE, NOISE, shared, glow } from './atmosphere';

const SPAN = 1500;

const MOVE = /* glsl */ `
attribute vec4 iLane; /* axis, line, height, side */
attribute vec3 iMove; /* offset, speed, seed */
void lane(out vec3 c, out vec3 dir){
  float s = mod(iMove.x + iMove.y * uTime, ${SPAN}.) - ${SPAN / 2}.;
  dir = iLane.x < .5 ? vec3(0,0,1) : vec3(1,0,0);
  vec3 side = iLane.x < .5 ? vec3(1,0,0) : vec3(0,0,1);
  float sg = sign(iMove.y);
  c = dir * s + side * (iLane.y + iLane.w * sg) + vec3(0, iLane.z + sin(uTime*.7 + iMove.z*40.)*.5, 0);
  dir *= sg;
}`;

/** A stubby air taxi, nose toward +z. */
function cab(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, col: string, taper = 1) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * taper); if (p.getY(i) > 0) p.setY(i, p.getY(i) * (0.4 + taper * 0.6)); }
    g.translate(x, y, z);
    g.computeVertexNormals();
    const c = new THREE.Color(col), a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  add(1.9, 0.8, 3.6, 0, 0, 0, '#8a2b1a', 0.55);
  add(1.75, 0.9, 1.9, 0, 0.8, -0.35, '#0c1512', 0.8);
  add(1.9, 0.16, 2.3, 0, 1.3, -0.35, '#e8b52c', 0.85);
  add(0.4, 0.4, 1.2, 1.1, -0.2, -1.1, '#20262a');
  add(0.4, 0.4, 1.2, -1.1, -0.2, -1.1, '#20262a');
  return mergeGeometries(parts)!;
}

export function makeTraffic(count: number): THREE.Group {
  const r = rng(31), lane: number[] = [], move: number[] = [];
  for (let i = 0; i < count; i++) {
    const axis = r() < 0.5 ? 0 : 1;
    const line = (Math.floor(r() * (HALF * 2 + 2)) - HALF - 0.5) * PITCH;
    let level = [16, 30, 44, 78, 96, 128][Math.floor(r() * 6)] + (axis ? 7 : 0);
    // The canal banks hold the billboards: only high traffic runs along them
    if (!axis && Math.abs(line) < PITCH && level < 78) level += 66;
    lane.push(axis, line, level + r() * 2, 5 + Math.floor(r() * 2) * 4);
    move.push(r() * SPAN, (r() < 0.5 ? -1 : 1) * (18 + r() * 22), r());
  }
  // The expressway never empties
  const fast = Math.round(count * 0.18);
  for (let i = 0; i < fast; i++) { lane.push(1, HIGHWAY.z, HIGHWAY.y + 0.9, 2.2 + (i % 2) * 3.4); move.push(r() * SPAN, (i % 4 < 2 ? 1 : -1) * (24 + (i % 2) * 5), r()); }
  count += fast;
  const iLane = new THREE.InstancedBufferAttribute(new Float32Array(lane), 4);
  const iMove = new THREE.InstancedBufferAttribute(new Float32Array(move), 3);
  const group = new THREE.Group();

  const body = new THREE.InstancedBufferGeometry().copy(cab() as THREE.InstancedBufferGeometry);
  body.setAttribute('iLane', iLane); body.setAttribute('iMove', iMove); body.instanceCount = count;
  const bodyMesh = new THREE.Mesh(body, new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ...shared },
    vertexShader: `uniform float uTime; varying vec3 vWp, vC, vN; ${MOVE}
      void main(){ vec3 c, d; lane(c, d); vec3 s = vec3(d.z, 0., -d.x);
        float k = 1.25 + iMove.z * .5; vec3 p = position * k;
        vWp = c + s * p.x + vec3(0,p.y,0) + d * p.z; vN = s * normal.x + vec3(0,normal.y,0) + d * normal.z;
        vC = iMove.z > .7 ? color : mix(vec3(dot(color, vec3(.33))), vec3(.10,.12,.15), .7) * .8;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    fragmentShader: `varying vec3 vWp, vC, vN; ${NOISE}${HAZE}
      void main(){ vec3 n = normalize(vN), V = normalize(vWp - cameraPosition);
        vec3 c = vC * (.10 + .35 * max(n.y, 0.) + streetGlow(vWp) * .35 * max(-n.y + .5, 0.) + vec3(1.,.4,.12) * .5 * max(-n.z, 0.));
        c += hazeColor(reflect(V, n)) * .3; gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`,
  }));
  bodyMesh.frustumCulled = false;
  group.add(bodyMesh);

  // Head and tail lights as stretched flares
  const quad = new THREE.PlaneGeometry(1, 1);
  const lights = new THREE.InstancedBufferGeometry();
  lights.index = quad.index; lights.setAttribute('position', quad.attributes.position);
  lights.setAttribute('iLane', iLane); lights.setAttribute('iMove', iMove); lights.instanceCount = count;
  const lightMesh = new THREE.Mesh(lights, glow({
    vertexShader: `uniform float uTime; varying vec2 vP; varying vec3 vC; ${MOVE}
      void main(){ vec3 c, d; lane(c, d); vec3 toCam = cameraPosition - c; float L = length(toCam); toCam /= L;
        float facing = dot(d, toCam);
        c += d * (facing > 0. ? 2.6 : -2.6);
        vC = facing > 0. ? vec3(1.6,1.15,.72) * (.5 + facing) : vec3(1.7,.10,.04) * (.45 - facing * .8);
        vC *= exp(-L * .0017);
        float s = (facing > 0. ? 3.4 : 2.3) + L * .0065;
        vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * vec2(s * 1.7, s); vP = position.xy * 2.; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying vec3 vC;
      void main(){ vec2 q = vec2(abs(vP.x) - .22, vP.y); float d = length(q * vec2(1.6, 1.8)); float a = exp(-d * d * 26.) * 1.6 + exp(-d * 5.) * .30; a *= smoothstep(1., .55, length(vP)); gl_FragColor = vec4(vC * a, 1.); }`,
  }));
  lightMesh.frustumCulled = false;
  group.add(lightMesh);
  return group;
}

/** Country boats on the canal, each with a lantern. */
export function makeBoats(count = 26): THREE.Group {
  const r = rng(9), g = new THREE.Group();
  const hull = new THREE.BoxGeometry(1.7, 0.7, 9, 1, 1, 10);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) / 4.5, k = 1 - Math.pow(Math.abs(t), 2.4);
    p.setX(i, p.getX(i) * (0.12 + 0.88 * k));
    p.setY(i, p.getY(i) + 1.5 * Math.pow(Math.abs(t), 2.6));
  }
  const hood = new THREE.CylinderGeometry(1, 1, 3, 10, 1, true, -Math.PI / 2, Math.PI);
  hood.rotateX(Math.PI / 2); hood.rotateZ(Math.PI); hood.translate(0, 0.35, -0.6); hood.rotateZ(Math.PI); hood.translate(0, 0.7, 0);
  hull.deleteAttribute('uv'); hood.deleteAttribute('uv');
  const geo = mergeGeometries([hull, hood])!; geo.computeVertexNormals();
  const data: number[] = [];
  for (let i = 0; i < count; i++) data.push((r() - 0.5) * 900, r() * 520, (r() < 0.5 ? -1 : 1) * (1.4 + r() * 2.6), r());
  const make = (base: THREE.BufferGeometry) => {
    const ig = new THREE.InstancedBufferGeometry().copy(base as THREE.InstancedBufferGeometry);
    ig.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(data), 4)); ig.instanceCount = count;
    return ig;
  };
  const AT = `attribute vec4 iB; vec3 at(){ return vec3(iB.x, .35 + sin(uTime*1.3 + iB.w*50.)*.12, mod(iB.y + iB.z*uTime, 520.) - 1000.); }`;
  const boats = new THREE.Mesh(make(geo), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...shared },
    vertexShader: `uniform float uTime; varying vec3 vWp, vN; ${AT} void main(){ vec3 p = position; p.xy = mat2(cos(.05*sin(uTime+iB.w*9.)), -.05, .05, 1.) * p.xy; vWp = at() + p; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(vWp,1.); }`,
    fragmentShader: `varying vec3 vWp, vN; ${NOISE}${HAZE} void main(){ vec3 n = normalize(vN); vec3 c = vec3(.022,.014,.010) + vec3(.35,.13,.035)*(.12 + .3*max(-n.z,0.) + .16*max(n.y,0.)); gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`,
  }));
  const lamps = new THREE.Mesh(make(new THREE.PlaneGeometry(1, 1)), glow({
    vertexShader: `uniform float uTime; varying vec2 vP; varying float vF; ${AT} void main(){ vP = position.xy*2.; vF = .8 + .2*sin(uTime*7. + iB.w*80.); vec4 mv = viewMatrix * vec4(at() + vec3(0.,2.4,1.6), 1.); mv.xy += position.xy * (6. + -mv.z*.006); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vP; varying float vF; void main(){ float d = length(vP); gl_FragColor = vec4(vec3(1.,.5,.14) * vF * (exp(-d*d*60.)*4. + exp(-d*4.5)*.55*smoothstep(1.,.6,d)), 1.); }`,
  }));
  for (const m of [boats, lamps]) { m.frustumCulled = false; g.add(m); }
  return g;
}

/** High air lanes: strings of tiny lights arcing over the rooftops. */
export function makeTrails(): THREE.Points {
  const r = rng(73), pos: number[] = [], to: number[] = [], d: number[] = [];
  for (let k = 0; k < 11; k++) {
    const a = r() * 6.28, b = a + 2 + r() * 2, y = 240 + r() * 170, n = 90;
    for (let i = 0; i < n; i++) {
      pos.push(Math.sin(a) * 1100, y, Math.cos(a) * 1100 - 150); to.push(Math.sin(b) * 1100, y + (r() - 0.5) * 6, Math.cos(b) * 1100 - 150);
      d.push((i + r() * 0.5) / n, k % 3 ? 0 : 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('iTo', new THREE.Float32BufferAttribute(to, 3)); g.setAttribute('iD', new THREE.Float32BufferAttribute(d, 2));
  const m = new THREE.Points(g, glow({
    vertexShader: `attribute vec3 iTo; attribute vec2 iD; uniform float uTime; varying vec3 vC; void main(){ float t = fract(iD.x + uTime * .006); vec3 p = mix(position, iTo, t); p.y -= sin(t * 3.1416) * 70.; vC = (iD.y > .5 ? vec3(1.,.16,.05) : vec3(1.,.62,.28)) * smoothstep(0.,.1,t) * smoothstep(1.,.9,t); vec4 mv = viewMatrix * vec4(p, 1.); gl_PointSize = clamp(1500. / -mv.z, 1.6, 5.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC * smoothstep(.5, .1, length(gl_PointCoord - .5)) * 1.1, 1.); }`,
  }));
  m.frustumCulled = false;
  return m;
}
