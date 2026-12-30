import * as THREE from 'three';
import { rng } from '../core/math';
import { NO_REFLECT, NOISE, glow } from './atmosphere';

export interface Rain { mesh: THREE.LineSegments; streak: THREE.Vector3 }

export function makeRain(count: number): Rain {
  const r = rng(5), pos = new Float32Array(count * 6), end = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const p = [r(), r(), r()];
    pos.set([...p, ...p], i * 6);
    end[i * 2 + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const streak = new THREE.Vector3(0, 1.4, 0);
  const mesh = new THREE.LineSegments(g, glow({
    uniforms: { uStreak: { value: streak } },
    vertexShader: `attribute float aEnd; uniform float uTime; uniform vec3 uStreak; varying float vA;
      void main(){ vec3 B = vec3(90.,70.,90.); vec3 p = position * B + vec3(-9., -62., 5.) * uTime * (.85 + .3*fract(position.x*91.));
        p = mod(p - cameraPosition + B*.5, B) - B*.5; float L = length(p); p += cameraPosition + uStreak * aEnd;
        vA = (1. - aEnd*.9) * smoothstep(45., 12., L) * smoothstep(1.5, 5., L); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(.42,.55,.62) * vA * .34, 1.); }`,
  }));
  mesh.frustumCulled = false;
  mesh.layers.set(NO_REFLECT);
  return { mesh, streak };
}

/** Steam rolling off the water, coloured by the nearest neon. */
export function makeSteam(count: number): THREE.Mesh {
  const r = rng(8), d: number[] = [];
  for (let i = 0; i < count; i++) {
    const canal = i % 3 === 0;
    d.push(canal ? (r() - 0.5) * 100 : (Math.floor(r() * 10) - 4.5) * 96, 4 + r() * 12, (r() - 0.5) * 1250, r());
  }
  const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(d), 4)); g.instanceCount = count;
  const m = new THREE.Mesh(g, glow({
    vertexShader: `attribute vec4 iD; varying vec2 vP; varying float vS, vA; void main(){ vP = position.xy*2.; vS = iD.w; vec4 mv = viewMatrix*vec4(iD.xyz,1.); float s = 34. + iD.w*34.; mv.xy += position.xy*vec2(s*1.7, s*.8); vA = smoothstep(14., 70., -mv.z) * smoothstep(620., 240., -mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vP; varying float vS, vA; uniform float uTime; ${NOISE}
      void main(){ float n = fbm(vP*1.7 + vec2(vS*40. + uTime*.05, -uTime*.09)); float a = smoothstep(.35,.85,n) * smoothstep(1.,.1,length(vP));
        vec3 c = vS < .4 ? vec3(1.,.38,.12) : vS < .8 ? vec3(.10,.55,.55) : vec3(.9,.15,.32); gl_FragColor = vec4(c*a*vA*.085, 1.); }`,
  }));
  m.frustumCulled = false; m.layers.set(NO_REFLECT);
  return m;
}

/** Slow searchlights sweeping the cloud base. */
export function makeSearchlights(): THREE.Group {
  const g = new THREE.Group(), r = rng(66);
  const cone = new THREE.CylinderGeometry(20, 1.2, 420, 20, 1, true); cone.translate(0, 210, 0);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(cone, glow({
      side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(i % 2 ? '#ffb377' : '#8fe6e0') } },
      vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = position.y/420.; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vV = mv.xyz; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vY; varying vec3 vN, vV; uniform vec3 uC; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * pow(f, 2.5) * pow(1.-vY, 2.2) * .10, 1.); }`,
    }));
    m.position.set((r() - 0.5) * 900, 50, -200 - r() * 480);
    m.userData.s = r() * 9;
    m.layers.set(NO_REFLECT);
    g.add(m);
  }
  return g;
}
export function sweep(g: THREE.Group, t: number) {
  for (const m of g.children) { const s = m.userData.s; m.rotation.set(Math.sin(t * 0.11 + s) * 0.4, 0, Math.cos(t * 0.09 + s * 2) * 0.45); }
}
