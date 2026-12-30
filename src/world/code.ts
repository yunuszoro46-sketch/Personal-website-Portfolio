import * as THREE from 'three';
import { rng } from '../core/math';
import { NOISE, glow } from './atmosphere';

/** Everything green: a giant dot-matrix figure over the canal. */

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
        float rim = pow(max(1. - max(facing, 0.), 0.), 2.6);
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

/** Point sizes depend on the drawing buffer height. */
export function setPointScale(o: THREE.Object3D, bufferHeight: number, fov: number) {
  o.traverse((m) => { // everything drawn as points, whichever group it is in
    const u = ((m as THREE.Points).material as THREE.ShaderMaterial | undefined)?.uniforms?.uPx;
    if (u) u.value = bufferHeight / (2 * Math.tan((fov * Math.PI) / 360));
  });
}
