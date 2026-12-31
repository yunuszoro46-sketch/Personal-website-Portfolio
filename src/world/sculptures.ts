import * as THREE from 'three';
import { clamp, dist, type V3 } from '../core/math';
import { SCULPTURES, type Shape } from '../core/sculptures';
import { glow } from './atmosphere';
import { lantern } from './buildings';

/** The shapes of light in the Labyrinth and beyond it: thousands of points each, with a pulse running along them. */
const INKS: Record<Shape['ink'][0], [number, number, number]> = { amber: [1, 0.46, 0.13], cyan: [0.12, 0.66, 0.84], green: [0.14, 0.86, 0.4], gold: [1, 0.76, 0.36], red: [0.95, 0.15, 0.17], ice: [0.6, 0.8, 1] };
/** From how far away a shape can be seen. */
const reach = (r: number) => (r < 30 ? 330 : r < 60 ? 760 : 3400);

export interface SculptureSet { group: THREE.Group; update(eye: V3, time: number, dt: number): void; /** The visitor has just found this one. */ found(i: number): void }

export function makeSculptures(coarse: boolean, calm: boolean): SculptureSet {
  const group = new THREE.Group(), ink = new THREE.Color(), made: (THREE.Points | null)[] = SCULPTURES.map(() => null); let frame = 0, lit = -1;
  function build(i: number): THREE.Points {
    const { shape, r, x, y, z } = SCULPTURES[i], p = shape.make((r < 30 ? 6000 : 10000) * (coarse ? 0.5 : 1)), n = p.length / 3, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, k) => k / n), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    const o = new THREE.Points(g, glow({
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uPx: { value: 1 }, uAmt: { value: 0 }, uHit: { value: 9 }, uDot: { value: r * (coarse ? 0.017 : 0.0125) }, uA: { value: INKS[shape.ink[0]] }, uB: { value: INKS[shape.ink[1]] }, uPace: { value: calm ? 0.25 : 1 } },
      vertexShader: /* glsl */ `attribute float t; uniform float uTime, uPx, uAmt, uHit, uDot, uPace; uniform vec3 uA, uB; varying vec3 vC;
        void main(){
          float d = length(position), own = fract(sin(t * 91345.7) * 4375.5), T = uTime * uPace;
          vec3 p = position * (1. + .10 * exp(-uHit * 1.6) * sin(d * 14. - uHit * 9.)); vec4 v = modelViewMatrix * vec4(p, 1.); float L = -v.z;
          float run = fract(t * 3. - T * .055), pulse = pow(run, 14.) + .5 * pow(fract(t * 3. - T * .055 + .47), 26.);
          float size = uPx * uDot * (.7 + .6 * own) * (1. + pulse * .9) / max(L, .1), full = clamp(size / 1.5, 0., 1.);
          gl_PointSize = clamp(size, 1.5, 15.);
          vC = mix(uA, uB, smoothstep(.12, .95, d * .72 + (position.y * .5 + .5) * .28)) * (.34 + .22 * own + pulse * 1.7 + exp(-uHit * 1.1) * 1.3) * uAmt * mix(.45, 1., full) * smoothstep(1.5, 7., L);
          gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .12, r), 1.); }`,
    }));
    o.position.set(x, y, z); o.scale.setScalar(r); o.rotation.order = 'YXZ'; group.add(o); return made[i] = o;
  }
  return {
    group,
    update(eye, time, dt) {
      let next = -1, near = 1e9;
      SCULPTURES.forEach((s, i) => {
        const d = dist(eye, s), o = made[i], far = reach(s.r); if (!o) { if (d < near) { near = d; next = i; } return; }
        const u = (o.material as THREE.ShaderMaterial).uniforms, amt = clamp((far - d) / (far * 0.3), 0, 1); u.uAmt.value = amt; u.uHit.value += dt; o.visible = amt > 0; if (!amt) return;
        o.rotation.y = time * (calm ? 0.01 : 0.05) + i * 1.7; o.rotation.x = Math.sin(time * 0.07 + i) * (calm ? 0 : 0.1);
      });
      // The nearest one lights the walls; its light goes out before the next one's comes on
      let best = -1, low = 260; SCULPTURES.forEach((s, i) => { if (s.r > 60 || !made[i]) return; const d = dist(eye, s) - s.r; if (d < low) { low = d; best = i; } });
      const lamp = lantern.uLamp.value, step = 1 - Math.exp(-dt * 3);
      if (best !== lit) { lamp.w *= 1 - step * 1.6; if (lamp.w < 0.02) { lit = best; lamp.w = 0; if (lit >= 0) { const s = SCULPTURES[lit]; lamp.set(s.x, s.y, s.z, 0); lantern.uLampC.value.setRGB(...INKS[s.shape.ink[0]]).lerp(ink.setRGB(...INKS[s.shape.ink[1]]), 0.4); } } }
      else if (lit >= 0) lamp.w += (clamp((260 - low) / 90, 0, 1) * (1 + 0.6 * Math.exp(-(made[lit]!.material as THREE.ShaderMaterial).uniforms.uHit.value)) * SCULPTURES[lit].r / 21 - lamp.w) * step;
      // Each takes some milliseconds to work out: the nearest first, one at a time, the far ones without hurry
      if (next >= 0 && frame++ % (near < 420 ? 6 : 30) === 0) build(next);
    },
    found(i) { const o = made[i]; if (o) (o.material as THREE.ShaderMaterial).uniforms.uHit.value = 0; },
  };
}
