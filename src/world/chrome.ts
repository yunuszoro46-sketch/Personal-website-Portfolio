import * as THREE from 'three';
import { CHROME } from '../core/places';
import { NOISE, glow, shared } from './atmosphere';
import { ball, block, limb, sculpt, smax, smin } from './sculpt';

/** Somebody made of green mirror, one hand up to look at, one on the side of the head. Faces +z. There is no face. */
export const body = (x: number, y: number, z: number) => {
  const hx = x - 4, s = Math.abs(hx);
  let h = smin(ball(hx, y - 21, z, 8, 10, 9), ball(hx, y - 13.5, z - 1.6, 5.8, 5.6, 6.6), 4.5); h = smin(h, limb(hx, y, z, [0, 20.5, 8.6], [0, 16.8, 9.8], 0.7, 1.25), 1.6); h = smin(h, ball(s - 4.4, y - 16.4, z - 5.4, 2.2, 1.9, 2.2), 2);
  h = smax(h, -ball(s - 3.1, y - 19.6, z - 9.2, 2.1, 1.35, 1.7), 1.6); h = smin(h, ball(hx, y - 12.6, z - 7.7, 2.1, 0.9, 1), 0.9);
  const cap = smax(ball(hx, y - 22, z - 0.2, 8.9, 10, 10), -(y - 21.2 - (z > 0 ? z * 0.12 : z * 0.35)), 0.7); h = smin(h, cap, 0.25);
  let d = smin(h, limb(hx, y, z, [0, 11, -1.5], [0, 0, -2.5], 4.3, 5.4), 2.5);
  d = smin(d, limb(x, y, z, [-12, -8.5, -3], [20, -8.5, -3], 6.6, 6.6), 7); d = smin(d, block(hx, y + 24, z + 2.5, 16.5, 17, 7.5, 6), 7);
  d = smax(d, -(Math.hypot(hx + (y + 6) * 0.14, z - 5.5) - 0.5), 0.6); // the seam of the jacket
  // The hand held up
  let a = limb(x, y, z, [-17, -34, 3], [-20.6, -3, 9.4], 5, 3.1); a = smin(a, block(x + 20.3, y - 4.2, z - 10.4, 4.7, 5.6, 2, 1.8), 3); const f = (p: number[][], r: number) => { a = smin(a, smin(limb(x, y, z, p[0], p[1], r, r * 0.94), limb(x, y, z, p[1], p[2], r * 0.94, r * 0.84), 0.4), 1.1); };
  f([[-23.5, 1, 11], [-27.4, 6.5, 12], [-27, 13, 12.6]], 1.75); f([[-23, 8.6, 10.6], [-20.2, 16, 11.6], [-15.4, 23, 12.4]], 1.6); f([[-20.4, 9, 10.8], [-15, 15.6, 12], [-9, 20.6, 13]], 1.65); f([[-18, 7.2, 11], [-12.4, 10.8, 12.6], [-6.6, 13.2, 13.4]], 1.5); f([[-16.8, 4, 11], [-12, 6, 12.6], [-7, 8.2, 13.2]], 1.35);
  // The other arm, bent, and its fingers around the head
  let b = smin(limb(x, y, z, [21, -9, -3], [31, 1, 0], 5.4, 3.9), limb(x, y, z, [31, 1, 0], [17.4, 17.5, 3], 3.8, 2.7), 1.6); b = smin(b, block(x - 14.6, y - 21, z - 4, 2, 4.9, 3.8, 1.8), 2.4);
  for (let i = 0; i < 4; i++) { const v = 18 + i * 2.7; b = smin(b, smin(limb(x, y, z, [14.4, v, 7], [11.6, v + 0.8, 9.6], 1.4, 1.3), limb(x, y, z, [11.6, v + 0.8, 9.6], [6.8, v + 1, 10.9 - Math.abs(i - 1) * 0.5], 1.3, 1.05), 0.4), 0.7); }
  return Math.min(a, smin(d, b, 0.8));
};

export function makeChrome(light: boolean) {
  const group = new THREE.Group(), geo = sculpt(body, [-31, -33, -12], [37, 33, 17], light ? 0.8 : 0.52);
  const figure = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...shared }, vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: `varying vec3 vP, vN, vV; uniform float uTime; ${NOISE}
    void main(){ vec3 N = normalize(vN); float cap = smoothstep(21.2, 21.6, vP.y - max(vP.z, 0.) * .12) * step(length(vP.xy - vec2(4., 22.)), 10.4) * step(vP.x, 12.2) * step(vP.z, 10.3);
      N = normalize(N + (vec3(vnoise(vP.xy * .34), vnoise(vP.yz * .34 + 5.), vnoise(vP.zx * .34)) - .5) * .55); vec3 R = reflect(normalize(vV), N); float t = uTime * .10;
      // A bright room bent around a mirror: soft windows with hard dark edges
      float w = fbm(R.xy * 1.9 + vec2(t, 0.) + R.z * .7), g = smoothstep(.47, .53, w + R.y * .13) , g2 = smoothstep(.56, .68, fbm(R.yx * 3.1 - t + 4.)), fr = pow(max(1. - max(-dot(N, normalize(vV)), 0.), 0.), 3.);
      float L = .04 + g * (.42 + .5 * vnoise(R.xy * 4.)) + g2 * .28 * (1. - g) + fr * .8; L = mix(L, .02 + fr * .5, cap * .93);
      vec2 q = mat2(.866, -.5, .5, .866) * gl_FragCoord.xy / 3.2; float dots = length(fract(q) - .5); float half_ = smoothstep(dots - .16, dots + .16, sqrt(clamp(L, 0., 1.)) * .74); L = mix(L, half_ * .82, .38);
      float line = .84 + .16 * sin(vP.y * 9. - uTime * 3.), jump = step(.992, hash2(vec2(floor(vP.y * 1.3), floor(uTime * 7.)))), low = smoothstep(-33., -14., vP.y + (vnoise(vP.xz * .5) - .5) * 9.);
      vec3 c = mix(vec3(.0,.030,.016), mix(vec3(.05,.62,.27), vec3(.40,1.,.60), L * L), L) * line * (1. + jump * 1.6) + vec3(.06,.9,.36) * fr * .30; gl_FragColor = vec4(c * .72 * low, low * .93); }` }));
  // The question over it, small
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d')!; x.fillStyle = '#fff'; x.font = '700 92px Jost, Futura, "Century Gothic", "B612", sans-serif'; x.textAlign = 'center'; x.fillText('IS THIS WHO YOU', 512, 104); x.fillText('WANTED TO BE', 512, 208); const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8;
  const text = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5).translate(-1, 43, 6), glow({ side: THREE.DoubleSide, uniforms: { tT: { value: tex } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D tT; uniform float uTime; ${NOISE} void main(){ float g = step(.97, hash2(vec2(floor(vUv.y * 24.), floor(uTime * 6.)))) * .02; vec2 u = gl_FrontFacing ? vUv : vec2(1. - vUv.x, vUv.y); gl_FragColor = vec4(vec3(.50,1.,.68) * texture2D(tT, u + vec2(g, 0.)).a * 1.05, 1.); }` }));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(24, 7, 46, 48, 1, true).translate(3, -50, 0), glow({ side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE} void main(){ float s = vnoise(vec2(vUv.x * 60., uTime * .5)); gl_FragColor = vec4(vec3(.05,.70,.28) * (.05 + .16 * s * s) * smoothstep(1., .0, vUv.y), 1.); }` }));
  group.add(beam, figure, text); group.scale.setScalar(CHROME.s); group.position.set(CHROME.x, CHROME.y, CHROME.z); group.rotation.y = CHROME.yaw;
  return { group, update(t: number, cam: THREE.Vector3) { group.visible = cam.distanceTo(group.position) < 620; group.rotation.y = CHROME.yaw + Math.sin(t * 0.17) * 0.16; } };
}
