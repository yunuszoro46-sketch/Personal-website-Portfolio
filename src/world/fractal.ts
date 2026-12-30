import * as THREE from 'three';
import { FALL, LOW, MIX, SPAN, TURN } from '../core/mandel';
import { FRACTAL } from '../core/places';
import { glow } from './atmosphere';

/** A round window into the Mandelbrot set that falls for ever. The whole fall is one picture, unrolled around its centre (`tools/bake-fractal.ts`), so each frame only looks it up. */
export function makeFractal(light: boolean) {
  const group = new THREE.Group(), uReady = { value: 0 }, empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), tS = { value: empty as THREE.Texture }; empty.needsUpdate = true; let asked = false;
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), glow({ side: THREE.DoubleSide, uniforms: { tS, uReady }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vP; uniform sampler2D tS; uniform float uReady, uTime;
    void main(){ vec2 p = gl_FrontFacing ? vP : vec2(-vP.x, vP.y); float r = length(p), w = fwidth(r); if(r > 1.2) discard; float a = atan(p.y, p.x) / 6.2831853, l = log(max(r, .002)) + .75 - uTime * .24, k = floor((l - ${LOW.toFixed(5)}) / ${FALL.toFixed(5)}), u = l - ${LOW.toFixed(5)} - k * ${FALL.toFixed(5)};
      // Slopes worked out by hand, so there is no seam where the angle or the fall starts again
      vec2 px = vec2(dFdx(p.x), dFdy(p.x)), py = vec2(dFdx(p.y), dFdy(p.y)); float r2 = max(r * r, 1e-5); vec2 da = (p.x * py - p.y * px) / r2 / 6.2831853, dl = (p.x * px + p.y * py) / r2 / ${SPAN.toFixed(5)}; vec2 gx = vec2(da.x, dl.x), gy = vec2(da.y, dl.y); float t = a + k * ${(TURN / (Math.PI * 2)).toFixed(6)};
      vec3 c = textureGrad(tS, vec2(t, u / ${SPAN.toFixed(5)}), gx, gy).rgb; if(u < ${MIX.toFixed(2)}) c = mix(textureGrad(tS, vec2(t - ${(TURN / (Math.PI * 2)).toFixed(6)}, (u + ${FALL.toFixed(5)}) / ${SPAN.toFixed(5)}), gx, gy).rgb, c, smoothstep(.1, ${(MIX - 0.1).toFixed(2)}, u));
      c *= c; c *= .80 * uReady * smoothstep(1. + w, 1. - w, r); float rim = abs(r - 1.02); c += vec3(1.,.52,.16) * (smoothstep(.008 + w, .004, rim) * .9 + exp(-rim * 34.) * .16) + vec3(.14,.40,1.) * smoothstep(.006 + w, .003, abs(r - 1.055)) * .5; gl_FragColor = vec4(c, 1.); }` }));
  // Something dark behind it, so the light of the street does not wash it out
  const back = new THREE.Mesh(new THREE.CircleGeometry(1.01, 72), new THREE.MeshBasicMaterial({ color: '#020304', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 })); group.add(back, disc); disc.renderOrder = 2;
  group.scale.setScalar(FRACTAL.r); group.position.set(FRACTAL.x, FRACTAL.y, FRACTAL.z); group.rotation.y = FRACTAL.yaw;
  return { group, update(cam: THREE.Vector3) {
    const far = cam.distanceTo(group.position); group.visible = far < 1100; if (tS.value !== empty) uReady.value += (1 - uReady.value) * 0.03;
    if (asked || far > 700) return; asked = true; // the picture is only fetched once somebody is near
    new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}fractal${light ? '-small' : ''}.webp`, (t) => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; tS.value = t; });
  } };
}
