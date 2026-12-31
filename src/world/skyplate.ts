import * as THREE from 'three';
import { NOISE, NO_REFLECT, shared } from './atmosphere';

/** The tools for painting on the sky: flat pictures (`plate`) and real lines and points (`strands`), both at the edge of the world. */
const TO_SKY = 'vec4 sky(vec3 p){ vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * (modelMatrix * vec4(p, 1.)).xyz, 1.); return c.xyww; }';
/** How much of space shows through the weather here. */
const AIR = 'uniform float uTime, uCloud, uStorm, uSnow, uDusk, uCalm; float air(float y){ return smoothstep(.03, .28, y) * (1. - uCloud * .55) * (1. - uStorm * .5) * (1. - uSnow * .5) * (1. - uDusk * .3); } mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }';
export const calmed = { value: 1 };

/** A flat picture in the sky. `main` sets `c` (light) and `a` (how much it covers) from `p`; `h` is its half height. */
export function plate(w: number, h: number, body: string, head = ''): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...shared, uCalm: calmed },
    vertexShader: `varying vec2 vP; varying float vY; ${TO_SKY} void main(){ vP = position.xy; vY = normalize((modelMatrix * vec4(position, 1.)).xyz).y; gl_Position = sky(position); }`,
    fragmentShader: `varying vec2 vP; varying float vY; ${AIR} ${NOISE} ${head} void main(){ vec2 p = vP; vec3 c = vec3(0.); float a = 0., t = uTime * uCalm; ${body}
      vec2 e = abs(vP) / vec2(${w.toFixed(3)}, ${h.toFixed(3)}); float k = air(vY) * smoothstep(1., .72, e.x) * smoothstep(1., .72, e.y); c = max(c, 0.); c /= 1. + .62 * max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * k, clamp(a, 0., 1.) * k); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -7; return m;
}

/** Lines and points that really have depth and turn. `aS` is where along its line a point lies, `aK` a random number for the line. */
export function strands(pos: number[], s: number[], k: number[], points: boolean, vert: string, frag: string): THREE.Object3D {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uCalm: calmed },
    vertexShader: `attribute float aS, aK; varying float vS, vK, vY; varying vec3 vC; ${AIR} ${TO_SKY} void main(){ vS = aS; vK = aK; vC = vec3(1.); vec3 p = position; float t = uTime * uCalm; ${vert} vY = normalize((modelMatrix * vec4(p, 1.)).xyz).y; gl_Position = sky(p); }`,
    fragmentShader: `varying float vS, vK, vY; varying vec3 vC; ${AIR} void main(){ vec3 c = vC; float t = uTime * uCalm; ${frag} gl_FragColor = vec4(c * air(vY), 1.); }` });
  const o = points ? new THREE.Points(g, m) : new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = -6; o.layers.set(NO_REFLECT); return o;
}
export const TURN = (a: string, tilt: number) => `{ float a = ${a}, s = sin(a), c = cos(a); p.xz = mat2(c, -s, s, c) * p.xz; float q = ${tilt.toFixed(3)}, u = sin(q), v = cos(q); p.yz = mat2(v, u, -u, v) * p.yz; }`;
