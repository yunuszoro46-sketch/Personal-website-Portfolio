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
    vertexShader: `attribute float aEnd; uniform float uTime, uRain; uniform vec3 uStreak; varying float vA;
      void main(){ vec3 B = vec3(90.,70.,90.); vec3 p = position * B + vec3(-9., -62., 5.) * uTime * (.85 + .3*fract(position.x*91.));
        p = mod(p - cameraPosition + B*.5, B) - B*.5; float L = length(p); p += cameraPosition + uStreak * aEnd;
        vA = (1. - aEnd*.9) * smoothstep(45., 12., L) * smoothstep(1.5, 5., L); vA *= step(fract(position.x*57.3 + position.z*13.1), uRain); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(.42,.55,.62) * vA * .34, 1.); }`,
  }));
  mesh.frustumCulled = false;
  mesh.layers.set(NO_REFLECT);
  return { mesh, streak };
}

/** Snow in the wind: soft flakes near the car, streaks when it flies through them. */
export function makeSnow(count: number): THREE.Points {
  const r = rng(41), pos = new Float32Array(count * 3); for (let i = 0; i < pos.length; i++) pos[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, glow({
    uniforms: { uScale: { value: 700 } }, blending: THREE.NormalBlending,
    vertexShader: `uniform float uTime, uSnow, uScale; varying float vA; void main(){ vec3 B = vec3(80.,50.,80.); float h = fract(position.x * 91.7);
      vec3 p = position * B + vec3(-17., -6.5 - h * 4., 7.) * uTime; p.x += sin(uTime * (.7 + h) + h * 40.) * 2.2; p.z += cos(uTime * (.5 + h) + h * 70.) * 2.2; p.y += sin(uTime * 1.3 + h * 90.) * .8;
      p = mod(p - cameraPosition + B * .5, B) - B * .5; float L = length(p); vA = smoothstep(40., 14., L) * smoothstep(1.2, 4., L) * step(fract(position.z * 37.1), uSnow) * min(1., uSnow * 1.4);
      vec4 mv = viewMatrix * vec4(p + cameraPosition, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(uScale * (.05 + .07 * h) / max(-mv.z, .5), 26.); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.42,.47,.50), vA * smoothstep(1., .1, d) * .75); }`,
  }));
  m.frustumCulled = false; m.layers.set(NO_REFLECT); return m;
}

/** Leaves, blossom, fireflies and sand: one cloud of points that changes with the season. */
export function makeDrift(count: number): THREE.Points {
  const r = rng(77), pos = new Float32Array(count * 3); for (let i = 0; i < pos.length; i++) pos[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, glow({
    uniforms: { uScale: { value: 700 } }, blending: THREE.NormalBlending,
    vertexShader: `uniform float uTime, uScale, uLeaf, uBloom, uFly, uSand; varying float vA, vKind, vSpin, vH, vTilt; void main(){
      float h = fract(position.x * 91.7), pickK = fract(position.y * 53.3), all = max(uLeaf + uBloom + uFly + uSand, 1.), q = pickK * all;
      vKind = q < uLeaf ? 0. : q < uLeaf + uBloom ? 1. : q < uLeaf + uBloom + uFly ? 2. : q < uLeaf + uBloom + uFly + uSand ? 3. : 4.; vH = h;
      vec3 B = vec3(90.,44.,90.), wind = vKind < .5 ? vec3(-3.4, -1.7 - h * 1.5, 1.6) : vKind < 1.5 ? vec3(2.6, -.8 - h * .8, 2.) : vKind < 2.5 ? vec3(.2, .06, .1) : vec3(-26. - h * 14., -1., 6.);
      vec3 p = position * B + wind * uTime; float sway = vKind < 1.5 ? 1. : vKind < 2.5 ? 1.7 : .3;
      p += sway * vec3(sin(uTime * (.6 + h) + h * 40.) * 1.8, sin(uTime * (.8 + h * .6) + h * 90.) * .7, cos(uTime * (.5 + h) + h * 70.) * 1.8);
      p = mod(p - cameraPosition + B * .5, B) - B * .5; float L = length(p), few = vKind < .5 ? .55 : vKind < 1.5 ? .7 : vKind < 2.5 ? .22 : 1.;
      vA = step(vKind, 3.5) * step(fract(position.z * 37.1), few) * smoothstep(45., 22., L) * smoothstep(1.5, 5., L); if(p.y + cameraPosition.y < .05) vA = 0.;
      vSpin = uTime * (1. + h * 2.) * (h > .5 ? 1. : -1.) + h * 30.; vTilt = .25 + .75 * abs(sin(uTime * (1.3 + h * 1.6) + h * 17.));
      if(vKind > 1.5 && vKind < 2.5) vA *= pow(.5 + .5 * sin(uTime * (.9 + h) + h * 60.), 4.);
      float size = vKind < .5 ? .26 + .2 * h : vKind < 1.5 ? .15 + .1 * h : vKind < 2.5 ? .5 : .5;
      vec4 mv = viewMatrix * vec4(p + cameraPosition, 1.); gl_Position = vA > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.); gl_PointSize = min(uScale * size / max(-mv.z, .5), 60.); }`,
    fragmentShader: `uniform vec3 uWarm, uLow; varying float vA, vKind, vSpin, vH, vTilt; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float c = cos(vSpin), s = sin(vSpin), a; vec2 p = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vec3 col;
      if(vKind < .5){ p.y /= vTilt; float w = .46 * (1. - p.x * p.x) * (1. + .35 * sin(p.x * 9.)); a = smoothstep(w, w - .12, abs(p.y)) * step(abs(p.x), .96); col = mix(vec3(.34,.055,.012), vec3(.62,.25,.035), fract(vH * 7.)) * (.45 + .55 * vTilt) * (1. - .45 * smoothstep(.09, .0, abs(p.y))) + uWarm * .35; }
      else if(vKind < 1.5){ p.y /= vTilt; float w = .5 * sqrt(max(0., 1. - p.x * p.x)) * (.72 + .28 * p.x); a = smoothstep(w, w - .16, abs(p.y)); col = mix(vec3(.62,.30,.34), vec3(.72,.62,.60), .5 + .5 * p.x) * (.35 + .4 * vTilt); }
      else if(vKind < 2.5){ float d = length(q); a = exp(-d * d * 9.) * smoothstep(1., .6, d); col = vec3(1.7,1.9,.55) * (.35 + smoothstep(.35, .0, d) * 2.); }
      else { a = exp(-q.y * q.y * 90.) * smoothstep(1., .1, abs(q.x)) * .20; col = uWarm * .8 + uLow + vec3(.05,.045,.04); }
      gl_FragColor = vec4(col, a * vA); }`,
  }));
  m.frustumCulled = false; m.layers.set(NO_REFLECT); return m;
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
      fragmentShader: `varying float vY; varying vec3 vN, vV; uniform vec3 uC; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * pow(f, 2.5) * pow(max(1.-vY, 0.), 2.2) * .10, 1.); }`,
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
