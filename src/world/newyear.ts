import * as THREE from 'three';
import { rng } from '../core/math';
import { shared } from './atmosphere';

/** Fireworks too far away to hear. They belong to the sky, so the towers stand in front of them, and they stay out of the north, where the black hole is. */
export function makeNewYear(coarse: boolean, calm: boolean) {
  const SHELLS = coarse ? 14 : 24, TRAIL = coarse ? 6 : 10, EACH = (coarse ? 34 : 56) * TRAIL, n = SHELLS * EACH, r = rng(3112), g = new THREE.BufferGeometry(), rate = { value: 0 };
  const dir = new Float32Array(n * 3), who = new Float32Array(n * 3), v = new THREE.Vector3();
  // Every spark is a short row of points: the first leads, the others are where it was a moment ago
  for (let i = 0; i < n; i += TRAIL) { const y = r() * 2 - 1, a = r() * Math.PI * 2, k = Math.sqrt(1 - y * y); v.set(k * Math.cos(a), y, k * Math.sin(a)).multiplyScalar(0.8 + r() * 0.2); const own = Math.floor(r() * 89) / 90; for (let j = 0; j < TRAIL; j++) { v.toArray(dir, (i + j) * 3); who[(i + j) * 3] = Math.floor(i / EACH); who[(i + j) * 3 + 1] = own; who[(i + j) * 3 + 2] = j / TRAIL; } }
  g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('aW', new THREE.BufferAttribute(who, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPx: { value: 1 }, uRate: rate, uCalm: { value: calm ? 0 : 1 } },
    vertexShader: /* glsl */ `attribute vec3 aW; uniform float uTime, uPx, uRate, uCalm, uCloud, uStorm, uSnow; varying vec3 vL;
      float h1(float x){ return fract(sin(x * 91.345 + 17.13) * 47453.545); }
      void main(){ float s = aW.x, span = 5.5 + h1(s) * 4., when = uTime / span + h1(s + 40.), turn = floor(when), t = fract(when) * span - 1.3, id = s * 13.7 + mod(turn, 997.) * 3.1;
        float az = mix(.62, 5.66, h1(id)), el = .20 + .26 * h1(id + 1.), size = .085 + .12 * h1(id + 2.), kind = h1(id + 3.);
        vec3 up = vec3(0., 1., 0.), c = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), p; float k;
        if (t < 0.) { float u = clamp(1. + t / 1.3 - aW.z * .10, 0., 1.), e = el - (1. - u) * (1. - u) * .30; p = vec3(sin(az) * cos(e), sin(e), -cos(az) * cos(e)); k = .30 * (1. - aW.z) * step(aW.y, .06) * smoothstep(-1.3, -.9, t); }
        else { float b = max(t - aW.z * (.16 + .30 * step(.6, kind)) * (1. + t * .5), 0.), open = 1. - exp(-b * 2.1); p = c + position * size * open - up * (b * b * .011 + b * .003);
          float slow = mix(1.35, .62, step(.6, kind));                                                      // some hang in the air like a willow
          k = exp(-t * slow) * (1. - aW.z) * (1. - aW.z * .4) * 1.5 * (1. + uCalm * 1.6 * exp(-t * 9.)) * mix(1., step(.45, fract(aW.y * 37. + uTime * (3. + aW.y * 4.))), uCalm * smoothstep(.9, 2., t)); }
        vec3 col = kind < .34 ? vec3(1., .50, .20) : kind < .6 ? vec3(.28, .74, .86) : kind < .84 ? vec3(1., .74, .42) : vec3(.34, .92, .50);
        col = mix(col, vec3(1., .93, .82), .55 * exp(-max(t, 0.) * 3.));
        vL = col * k * step(h1(id + 5.), uRate) * (1. - uCloud * .45) * (1. - uStorm * .7) * (1. - uSnow * .4) * 1.9;
        vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.); gl_Position = q.xyww; gl_PointSize = max(uPx * .0052 * (1. - aW.z * .45), 1.7); if (k < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'varying vec3 vL; void main(){ gl_FragColor = vec4(vL * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }',
  });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false;
  return { mesh, set(k: number) { rate.value = k; mesh.visible = k > 0; } };
}
