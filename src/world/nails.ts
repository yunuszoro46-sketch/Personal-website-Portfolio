import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { NAILS } from '../core/places';
import { HAZE, NOISE, glow, shared } from './atmosphere';

/** A heap of pale nails, and the ones still falling, all stopped at the same instant. */
export function makeNails(light: boolean) {
  const r = rng(515), n = light ? 1100 : 3000, air = Math.round(n * 0.16), shank = new THREE.CylinderGeometry(0.2, 0.17, 7, 5, 1, true).translate(0, -0.4, 0), tip = new THREE.CylinderGeometry(0.17, 0.01, 0.9, 5, 1, true).translate(0, -4.35, 0), head = new THREE.CylinderGeometry(0.62, 0.55, 0.22, 8).translate(0, 3.2, 0);
  const nail = mergeGeometries([shank, tip, head]), m = new THREE.InstancedMesh(nail, new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: 'varying vec3 vN, vWp; varying float vS; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vWp = w.xyz; vS = fract(instanceMatrix[3].x * 7.1 + instanceMatrix[3].z * 3.3); vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying vec3 vN, vWp; varying float vS; uniform float uTime; ${NOISE}${HAZE} void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vWp); float key = max(dot(N, normalize(vec3(.75,.55,.35))), 0.), spec = pow(max(dot(reflect(-V, N), normalize(vec3(.75,.55,.35))), 0.), 14.), fr = pow(max(1. - max(dot(N, V), 0.), 0.), 3.), deep = smoothstep(0., 26., vWp.y);
    vec3 c = mix(vec3(.004,.030,.034), vec3(.16,.42,.40), key) * (.35 + .65 * deep) * (.7 + .5 * vS) + vec3(.62,.95,.88) * spec * .75 + vec3(.10,.42,.44) * fr * .5; c += vec3(.75,1.,.95) * pow(max(sin(uTime * .5 + vS * 60.), 0.), 40.) * .5; gl_FragColor = vec4(applyHaze(c, vWp), 1.); }` }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283; if (i < n - air) { const d = Math.sqrt(r()) * NAILS.r, top = NAILS.h * Math.pow(1 - d / NAILS.r, 0.85); o.position.set(Math.cos(a) * d, top * (0.72 + r() * 0.34) + 0.4, Math.sin(a) * d); o.rotation.set(Math.PI / 2 + (r() - 0.5) * 1.5, r() * 6.283, (r() - 0.5) * 1.3); }
    else { const k = r(); o.position.set(Math.cos(a) * (3 + r() * 15) * (1 - k * 0.5), NAILS.h + 2 + k * k * 105, Math.sin(a) * (3 + r() * 15) * (1 - k * 0.5)); o.rotation.set((r() - 0.5) * 1.5, r() * 6.283, (r() - 0.5) * 1.5); }
    o.scale.setScalar(0.72 + r() * 0.4); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  }
  const core = new THREE.Mesh(new THREE.ConeGeometry(NAILS.r * 0.88, NAILS.h * 0.8, 24).translate(0, NAILS.h * 0.4, 0), new THREE.MeshBasicMaterial({ color: '#010606' }));
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec4 w = modelMatrix * vec4(0,0,0,1); w.xyz += r * position.x * 34. + vec3(0., (position.y + 1.) * 66., 0.) - normalize(vec3(cameraPosition.x - w.x, 0., cameraPosition.z - w.z)) * 24.; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec2 vUv; void main(){ float k = exp(-vUv.x * vUv.x * 5.) * smoothstep(1., -.9, vUv.y) * smoothstep(-1., -.9, vUv.y); gl_FragColor = vec4(vec3(.05,.30,.29) * k * .75, 1.); }' }));
  const group = new THREE.Group(); group.add(core, mist, m); group.position.set(NAILS.x, 0.2, NAILS.z); m.frustumCulled = false; mist.frustumCulled = false;
  return { group, update(cam: THREE.Vector3) { group.visible = cam.distanceTo(group.position) < 460; } };
}
