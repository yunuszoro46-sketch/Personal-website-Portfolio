import * as THREE from 'three';
import { rng } from '../core/math';
import { NOISE, glow } from './atmosphere';

/** Everything green: a giant dot-matrix figure over the canal, and the white rabbit that leads the way. */

type V = [number, number, number];
const len = (x: number, y: number, z: number) => Math.hypot(x, y, z);
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x: number, y: number, z: number, r: V) => { const k = len(x / r[0], y / r[1], z / r[2]); return (k - 1) * Math.min(...r); };
const cap = (x: number, y: number, z: number, a: V, b: V, r: number, r2 = r) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return len(px - bx * t, py - by * t, pz - bz * t) - (r + (r2 - r) * t);
};

/** Head, bobbed hair and high-collared coat. Face looks toward +z; the head is about 2 units tall. */
function figure(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  let d = ell(x, y - 0.16, z, [0.70, 0.86, 0.80]);
  d = smin(d, ell(x, y + 0.42, z - 0.16, [0.46, 0.52, 0.52]), 0.34);
  d = smin(d, ell(x, y + 0.80, z - 0.42, [0.17, 0.13, 0.15]), 0.16); // chin
  d = smin(d, ell(ax - 0.37, y + 0.22, z - 0.50, [0.19, 0.16, 0.16]), 0.18); // cheekbones
  d = -smin(-d, ell(ax - 0.27, y - 0.06, z - 0.86, [0.19, 0.105, 0.15]), 0.13); // eye sockets
  d = smin(d, ell(ax - 0.265, y - 0.045, z - 0.655, [0.125, 0.072, 0.085]), 0.03); // eyelids
  d = smin(d, cap(x, y, z, [0, 0.10, 0.74], [0, -0.26, 0.905], 0.05, 0.088), 0.10); // nose
  d = smin(d, ell(ax - 0.07, y + 0.29, z - 0.84, [0.055, 0.04, 0.06]), 0.05);
  d = smin(d, ell(x, y + 0.515, z - 0.70, [0.185, 0.040, 0.085]), 0.045); // lips
  d = smin(d, ell(x, y + 0.60, z - 0.69, [0.15, 0.050, 0.085]), 0.045);
  d = smin(d, cap(x, y, z, [0, -0.7, -0.05], [0, -1.5, -0.12], 0.30, 0.34), 0.16); // neck
  // Hair: a shell around the skull, open at the face, straight fringe
  let hair = ell(x, y - 0.18, z + 0.06, [0.90, 1.02, 0.94]);
  hair = smin(hair, cap(ax, y, z, [0.76, 0.0, -0.02], [0.72, -0.98, 0.10], 0.20, 0.13), 0.25);
  hair = smin(hair, ell(x, y + 0.35, z + 0.42, [0.78, 0.85, 0.46]), 0.2);
  const faceHole = Math.max(ax - 0.555, y - 0.36, 0.1 - z);
  hair = Math.max(hair, -faceHole);
  d = Math.min(d, hair);
  // Coat with a raised collar
  let coat = ell(x, y + 2.45, z + 0.14, [1.62, 0.95, 0.74]);
  coat = smin(coat, ell(ax - 1.18, y + 2.36, z + 0.12, [0.56, 0.52, 0.54]), 0.4);
  const collar = Math.max(Math.abs(len(x * 0.92, z + 0.10, 0) - 0.60 - (y + 1.5) * 0.22) - 0.05, Math.abs(y + 1.5) - 0.36, (z - 0.42) - ax * 0.7);
  d = Math.min(d, coat, collar);
  return d;
}

function scan(sdf: (x: number, y: number, z: number) => number, y0: number, y1: number, rows: number, cols: number, reach: number) {
  const pos: number[] = [], nor: number[] = [];
  const r = rng(11);
  for (let j = 0; j < rows; j++) {
    const y = y0 + ((y1 - y0) * j) / rows;
    for (let i = 0; i < cols; i++) {
      const a = ((i + (j % 2) * 0.5) / cols) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
      let t = reach, hit = false;
      for (let k = 0; k < 60; k++) {
        const d = sdf(sx * t, y, sz * t);
        if (d < 0.006) { hit = true; break; }
        t -= Math.max(d * 0.75, 0.005);
        if (t < 0) break;
      }
      if (!hit || (t > reach * 0.55 && r() < 0.25)) continue;
      const x = sx * t, z = sz * t, e = 0.012;
      const n = new THREE.Vector3(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize();
      pos.push(x, y, z); nor.push(n.x, n.y, n.z);
    }
  }
  return { pos, nor };
}

export interface Figure { mesh: THREE.Points; update(t: number): void }

export function makeFigure(detail: number): Figure {
  const { pos, nor } = scan(figure, -3.0, 1.35, Math.round(190 * detail), Math.round(250 * detail), 2.6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mesh = new THREE.Points(g, glow({
    uniforms: { uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uPx; varying float vB; varying vec3 vC; ${NOISE}
      void main(){
        vec3 p = position;
        float row = floor(p.y * 14.);
        float g = step(.988, hash1(row * 3.7 + floor(uTime * 7.)));
        p.x += g * (hash1(row + floor(uTime*16.)) - .5) * .5;
        // The base dissolves into falling code
        float low = smoothstep(-2.1, -3.0, p.y); float h = hash2(position.xz * 31. + position.y);
        p.y -= low * fract(h * 7. + uTime * .16) * 1.3;
        vec4 w = modelMatrix * vec4(p, 1.); vec4 mv = viewMatrix * w;
        vec3 n = normalize(mat3(modelMatrix) * normal), V = normalize(cameraPosition - w.xyz);
        float facing = dot(n, V);
        float key = max(dot(normal, normalize(vec3(-.55,.5,.66))), 0.);
        float rim = pow(1. - max(facing, 0.), 2.6);
        float sweep = smoothstep(.12, 0., abs(fract(uTime * .11) * 6. - 3.6 - p.y));
        vB = (.03 + pow(key, 1.7) * .95 + rim * .55 + sweep * .7) * smoothstep(-.02, .16, facing) * (1. - low * .7) * (.75 + .5 * h);
        vB *= exp(-length(mv.xyz) * .0011);
        vC = mix(vec3(.05,1.,.26), vec3(.62,1.,.72), clamp(pow(key,3.) + sweep, 0., 1.));
        float px = uPx * .0125 * length(modelMatrix[1].xyz) / -mv.z; vB *= min(1., px * px / 2.2) * .8;
        gl_PointSize = clamp(px, 1.4, 14.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vB; varying vec3 vC; void main(){ vec2 q = abs(gl_PointCoord - .5); float a = smoothstep(.5,.34,max(q.x*.85,q.y*1.25)); gl_FragColor = vec4(vC * vB * a * 1.5, 1.); }`,
  }));
  mesh.frustumCulled = false;
  mesh.scale.setScalar(34);
  mesh.position.set(0, 128, -640);
  return { mesh, update(t) { mesh.rotation.y = Math.sin(t * 0.13) * 0.42; mesh.position.y = 128 + Math.sin(t * 0.3) * 2; } };
}

export interface Rabbit { group: THREE.Group; update(t: number, dt: number, speed: number): void; look: { value: number } }

/** Runs toward -z. Each point carries the limb it belongs to, and the gallop happens on the GPU. */
export function makeRabbit(): Rabbit {
  const r = rng(21), pos: number[] = [], limb: number[] = [], piv: number[] = [], rnd: number[] = [];
  const skin = (n: number, id: number, pivot: V, a: V, b: V, r1: number, r2: number, flat = 1) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), L = dir.length();
    dir.normalize();
    const U = new THREE.Vector3(1, 0, 0), W = new THREE.Vector3().crossVectors(dir, U).normalize();
    U.crossVectors(W, dir);
    for (let i = 0; i < n; i++) {
      const t = r() * (L + r1 + r2) - r1, k = Math.min(1, Math.max(0, t / L)), rad = r1 + (r2 - r1) * k;
      const over = t < 0 ? -t : t > L ? t - L : 0;
      const q = Math.sqrt(Math.max(rad * rad - over * over, 0)) * (0.86 + 0.16 * r()), th = r() * Math.PI * 2;
      const p = A.clone().addScaledVector(dir, t).addScaledVector(U, Math.cos(th) * q * flat).addScaledVector(W, Math.sin(th) * q);
      pos.push(p.x, p.y, p.z); limb.push(id); piv.push(...pivot); rnd.push(r());
    }
  };
  // 0 body, 1 hind legs, 2 front legs, 3 ears, 4 tail
  skin(1500, 0, [0, 0, 0], [0, 0.10, 0.62], [0, 0.02, -0.42], 0.46, 0.34);
  skin(420, 0, [0, 0, 0], [0, 0.10, -0.45], [0, 0.34, -0.86], 0.28, 0.21);
  skin(700, 0, [0, 0, 0], [0, 0.42, -0.90], [0, 0.35, -1.22], 0.265, 0.13);
  for (const s of [-1, 1]) {
    skin(330, 3, [0, 0.60, -0.86], [s * 0.10, 0.62, -0.86], [s * 0.17, 1.34, -0.70], 0.075, 0.085, 1);
    skin(420, 1, [s * 0.26, 0.05, 0.62], [s * 0.27, 0.0, 0.60], [s * 0.28, -0.36, 0.32], 0.27, 0.12);
    skin(260, 1, [s * 0.26, 0.05, 0.62], [s * 0.28, -0.38, 0.34], [s * 0.28, -0.66, 0.74], 0.085, 0.06);
    skin(170, 1, [s * 0.26, 0.05, 0.62], [s * 0.28, -0.68, 0.76], [s * 0.28, -0.72, 0.42], 0.065, 0.055);
    skin(300, 2, [s * 0.16, -0.05, -0.40], [s * 0.17, -0.12, -0.42], [s * 0.17, -0.72, -0.52], 0.12, 0.05);
  }
  skin(260, 4, [0, 0.2, 1.0], [0, 0.26, 1.08], [0, 0.32, 1.14], 0.15, 0.13);
  // Loose characters shed behind it
  for (let i = 0; i < 900; i++) { pos.push((r() - 0.5) * 0.9, (r() - 0.4) * 1.0, r() * 1.2 - 0.3); limb.push(9); piv.push(0, 0, 0); rnd.push(r()); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 1));
  g.setAttribute('piv', new THREE.Float32BufferAttribute(piv, 3));
  g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 1));
  // Brightest wins instead of adding up, so overlapping characters stay crisp and never burn out
  const phase = { value: 0 }, run = { value: 0 }, look = { value: 1 };
  const pts = new THREE.Points(g, glow({
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uPh: phase, uRun: run, uK: look, uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float limb, rnd; attribute vec3 piv; uniform float uTime, uPh, uRun, uPx; varying float vB, vG, vW;
      vec3 rot(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
      void main(){
        vec3 p = position; float a = 0.; float s = sin(uPh);
        if(limb > .5 && limb < 1.5) a = (-s * 1.05 - .1) * uRun;
        else if(limb > 1.5 && limb < 2.5) a = (sin(uPh + 2.5) * 1.0) * uRun;
        else if(limb > 2.5 && limb < 3.5) a = (.55 + .22*sin(uPh - .8)) * uRun + sin(uTime*1.7)*.06;
        p = piv + rot(p - piv, a);
        // Spine flexes through the stride
        float k = (p.z) * (p.z) * .20 * uRun; p.y -= k * (.4 + .6 * cos(uPh)); p.y += .22 * uRun * sin(uPh + .9);
        p = rot(p, .20 * uRun * cos(uPh + .6));
        vW = 0.;
        if(limb > 8.5){ float t = fract(rnd * 9. + uTime * (.5 + rnd)); p = position + vec3((rnd-.5)*t*1.6, -t*1.6*rnd, t*(1.2 + 4.5*uRun)); vW = t; }
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vG = floor(rnd * 60. + uTime * (2. + rnd * 6.));
        vB = limb > 8.5 ? (1. - vW) * .55 : (.42 + .9 * fract(rnd * 17.)) ;
        if(limb < .5 && length(vec2(position.z + 1.08, position.y - .47)) < .055) vB = 9.;
        float px = uPx * length(modelMatrix[1].xyz) * (.040 + .022 * rnd) / -mv.z; vB *= clamp(px * px / 20., .25, 1.);
        gl_PointSize = clamp(px, 1.5, 22.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uK; varying float vB, vG, vW; ${NOISE}
      void main(){
        // Tiny 4x5 random glyphs that fall back to dots when small
        vec2 c = floor(gl_PointCoord * vec2(5., 6.)); vec2 f = fract(gl_PointCoord * vec2(5., 6.));
        float on = step(.46, hash2(c + vG * 7.3)) * step(.5, c.x) * step(.5, c.y);
        gl_FragColor = vec4(mix(vec3(.10,1.,.32), vec3(.75,1.,.82), clamp(vB - .8, 0., 1.)) * on * min(vB, 1.7) * uK * .62, 1.);
      }`,
  }));
  pts.frustumCulled = false;
  const group = new THREE.Group();
  group.add(pts);
  group.scale.setScalar(1.9);
  return {
    group, look,
    update(_t, dt, speed) {
      const want = Math.min(1, speed / 12);
      run.value += (want - run.value) * Math.min(1, dt * 4);
      phase.value += dt * (2 + 11 * run.value);
    },
  };
}

/** Point sizes depend on the drawing buffer height. */
export function setPointScale(o: THREE.Object3D, bufferHeight: number, fov: number) {
  o.traverse((m) => {
    const u = ((m as THREE.Points).material as THREE.ShaderMaterial | undefined)?.uniforms?.uPx;
    if (u) u.value = bufferHeight / (2 * Math.tan((fov * Math.PI) / 360));
  });
}
