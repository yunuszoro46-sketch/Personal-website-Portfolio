import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, rng, type V3 } from '../core/math';
import { JOURNAL } from '../core/places';
import { JOURNAL_DOOR, JOURNAL_HIGH, JOURNAL_LOW, JOURNAL_MID } from '../data/journal';
import { HAZE, NOISE, glow, shared } from './atmosphere';
import { STAND, solid } from './figures';

/**
 * The Journal: a dark tower stacked from the lines of Yunus's diary. The words are its windows.
 * The low floors stand crooked and burn; they straighten as they rise, and the light at the top holds still.
 * The higher you climb beside it, the lower the fire.
 */
const { x: X, z: Z, w: W, base: BASE, door: DOOR, low: LOW, mid: MID, h: H } = JOURNAL;
interface Row { text: string; y: number; h: number }

/** Every line becomes one or two courses as wide as the wall; short lines get tall letters. */
function courses(x: CanvasRenderingContext2D, lines: string[], y0: number, y1: number): Row[] {
  const rows: Row[] = []; x.font = '400 100px "League Gothic", "Arial Narrow", sans-serif';
  for (const line of lines) {
    const words = line.toUpperCase().split(' '), parts = Math.ceil(line.length / 44), cut: string[] = []; let at = 0;
    for (let p = parts; p > 0; p--) { let n = at, len = 0; const want = words.slice(at).join(' ').length / p; while (n < words.length && (len < want - 3 || n === at)) len += words[n++].length + 1; if (p === 1) n = words.length; cut.push(words.slice(at, n).join(' ')); at = n; }
    // The stack is read upward, but a line of two courses still reads downward
    for (const t of cut.filter(Boolean).reverse()) rows.push({ text: t, y: 0, h: clamp((W * 100) / x.measureText(t).width, 2.3, 5) });
  }
  const k = (y1 - y0) / rows.reduce((s, r) => s + r.h, 0); let y = y0;
  for (const r of rows) { r.h *= k; r.y = y; y += r.h; }
  return rows;
}

function letters(light: boolean): { map: THREE.CanvasTexture; rows: Row[] } {
  const c = document.createElement('canvas'), tall = light ? 2048 : 4096, s = tall / H; c.height = tall; c.width = Math.round(W * s * 1.28);
  const x = c.getContext('2d')!, big = (DOOR - 10.5) / 2;
  const rows = [...courses(x, JOURNAL_LOW, DOOR, LOW), ...courses(x, JOURNAL_MID, LOW, MID), ...courses(x, JOURNAL_HIGH, MID, H), ...JOURNAL_DOOR.map((t, i) => ({ text: t.toUpperCase(), y: DOOR - .4 - big * (i + 1), h: big }))];
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  for (const r of rows) {
    // League Gothic capitals are about .72 of the font size: fill the course with them
    const size = (r.h * .80 * s) / .72; x.font = `400 ${size}px "League Gothic", "Arial Narrow", sans-serif`;
    x.save(); x.translate(c.width * .02, tall - (r.y + r.h * .10) * s); x.scale((c.width * .96) / x.measureText(r.text).width, 1); x.fillText(r.text, 0, 0); x.restore();
  }
  const map = new THREE.CanvasTexture(c); map.anisotropy = 8; return { map, rows };
}

export function makeJournal(light: boolean) {
  const group = new THREE.Group(), r = rng(404), uFire = { value: 1 }, { map, rows } = letters(light); group.position.set(X, 0, Z);
  const slab = (w: number, y: number, h: number, dx: number, dz: number, yaw: number) => {
    const b = new THREE.BoxGeometry(w, h - .22, w), uv = b.attributes.uv, n = b.attributes.normal, blank = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) { blank[i] = Math.abs(n.getY(i)); uv.setY(i, (y + .11 + uv.getY(i) * (h - .22)) / H); }
    b.setAttribute('aBlank', new THREE.BufferAttribute(blank, 1)); return b.rotateY(yaw).translate(dx, y + h / 2, dz);
  };
  const parts = rows.slice(0, -2).map((q) => { const loose = Math.pow(clamp(1 - (q.y - DOOR) / (MID - DOOR), 0, 1), .8); return slab(W, q.y, q.h, (r() - .5) * 5.4 * loose, (r() - .5) * 5.4 * loose, (r() - .5) * .19 * loose); });
  parts.push(slab(BASE, 0, DOOR, 0, 0, 0));
  const FIRE = `vec3 burn(float h){ return vec3(.34,.018,.004) * smoothstep(.05,.5,h) + vec3(.62,.13,.012) * smoothstep(.45,.95,h) + vec3(.8,.42,.12) * smoothstep(.9,1.25,h); }`;
  const wall = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({
    uniforms: { ...shared, tText: { value: map }, uFire },
    vertexShader: 'attribute float aBlank; varying vec2 vUv; varying vec3 vWp, vN; varying float vB; void main(){ vUv = uv; vB = aBlank; vN = normal; vec4 w = modelMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D tText; uniform float uTime, uFire; varying vec2 vUv; varying vec3 vWp, vN; varying float vB; ${NOISE}${HAZE}${FIRE}
      void main(){ float y = vWp.y, t = texture2D(tText, vUv).r * (1. - vB), halo = texture2D(tText, vUv, 4.5).r * (1. - vB), s = (vUv.x - .5) * ${W}. + vN.x * 31.;
        float low = 1. - smoothstep(${LOW - 14}., ${LOW + 16}., y), high = smoothstep(${MID - 8}., ${MID + 12}., y), door = 1. - smoothstep(${DOOR}., ${DOOR}.4, y), row = floor(y / 2.8);
        // Behind the letters: a room on fire below, a cold room in the middle, a lamp left on above
        float f = fbm(vec2(s * .10, y * .07 - uTime * .55)), f2 = vnoise(vec2(s * .45, y * .3 - uTime * 2.1)); float heat = (f * 2.1 + f2 * .3 - .52) * mix(.55, 1., uFire);
        float gasp = .55 + .45 * step(.16, vnoise(vec2(row * 7.3, uTime * .7)));
        vec3 fire = burn(heat) * gasp, cold = vec3(.085,.115,.15) * (.25 + .7 * vnoise(vec2(row * 3.1, uTime * .22))), gold = vec3(1.,.60,.25) * (.17 + .20 * smoothstep(${MID}., ${H}., y) + .05 * sin(uTime * .5 + row)) * mix(1.5, 1., uFire), hope = vec3(1.,.74,.48) * .62;
        vec3 L = cold * (1. - low) * (1. - high) + fire * low * (1. - door) + gold * high + hope * door;
        float soot = fbm(vWp.xz * .11 + y * .05), rib = vnoise(vec2(s * 2.2, y * .25));
        vec3 c = vec3(.0065,.006,.006) * (.4 + soot * 1.1 + rib * .3) + burn(heat * .8) * low * (1. - door) * .018;
        // Embers in the cracks of the burnt floors
        float crack = smoothstep(.035, .0, abs(fbm(vec2(s * .16, y * .16) + 9.) - .5)); c += vec3(1.,.20,.03) * crack * low * (1. - door) * f * .34 * uFire;
        c += L * (t * .95 + halo * halo * .16);
        gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`,
  })); group.add(wall);
  // The fire inside, seen through the gaps between floors
  const core = new THREE.Mesh(new THREE.BoxGeometry(W - 9, LOW - DOOR, W - 9).translate(0, (LOW + DOOR) / 2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .05, .008) })); group.add(core);

  // Flames on every side. They start above the door, which stays clear.
  const flames: THREE.BufferGeometry[] = [], FW = 60, FH = 118; for (let i = 0; i < 4; i++) for (const out of light ? [3.6] : [3.4, 6]) { const p = new THREE.PlaneGeometry(FW, FH).translate(0, FH / 2 + DOOR - 5, W / 2 + out).rotateY(i * Math.PI / 2); p.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(4).fill(i * 13.7 + out), 1)); flames.push(p); }
  const fire = new THREE.Mesh(mergeGeometries(flames), glow({ blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { uFire }, vertexShader: 'attribute float aK; varying vec2 vUv; varying float vK; varying vec3 vWp; void main(){ vUv = uv; vK = aK; vec4 w = modelMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uFire; varying vec2 vUv; varying float vK; varying vec3 vWp; ${NOISE}${FIRE} void main(){ float s = (vUv.x - .5) * ${FW}., y = vUv.y * ${FH}.; float bend = (vnoise(vec2(y * .05 - uTime * .6, vK)) - .5) * 9. * vUv.y; s += bend;
      float n = fbm(vec2(s * .15 + vK, y * .046 - uTime * .70)), n2 = vnoise(vec2(s * .62 + vK, y * .16 - uTime * 2.3)); float patch_ = smoothstep(.42, .70, vnoise(vec2(s * .045 + vK * 3., y * .018 - uTime * .10)));
      float edge = smoothstep(${W / 2 - 9}., ${W / 2}., abs(s)) * .22, body = n * 2.3 + n2 * .34 + patch_ * .40 + edge - 1.33 - vUv.y * mix(1.2, .50, uFire); body *= smoothstep(${FW / 2}., ${W / 2 - 2}., abs(s)) * smoothstep(0., .07, vUv.y);
      float h = smoothstep(.0, .75, body); if(h < .004) discard; gl_FragColor = vec4(burn(h * 1.2) * h * (.35 + .65 * uFire) * exp(-length(vWp - cameraPosition) * .0009), 1.); }` })); group.add(fire);

  // Smoke, turned to the viewer and lit from below
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uFire }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec3 o = modelMatrix[3].xyz; vec2 d = normalize(cameraPosition.xz - o.xz + 1e-3), side = vec2(d.y, -d.x); vec3 p = o + vec3(side.x, 0., side.y) * position.x * 170. + vec3(-26. * uv.y * uv.y, 104. + uv.y * 250., 0.); p.xz -= d * 24.; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: `uniform float uTime, uFire; varying vec2 vUv; ${NOISE} void main(){ vec2 q = vec2((vUv.x - .5) * 3.4, vUv.y * 5.); float n = fbm(q * 1.5 + vec2(0., -uTime * .16)), n2 = fbm(q * 3.4 + vec2(n * 2., -uTime * .3)); float wide = .12 + .36 * vUv.y, x = abs(vUv.x - .5 + (n - .5) * .16);
      float a = smoothstep(wide, wide * .25, x) * smoothstep(.22, .62, n * .6 + n2 * .5) * smoothstep(0., .16, vUv.y) * smoothstep(1., .45, vUv.y) * .82; vec3 c = mix(vec3(.26,.06,.016) * (.4 + uFire * .6), vec3(.026,.027,.031), smoothstep(.02, .42, vUv.y)) * (.35 + n2) * .8; gl_FragColor = vec4(c, a); }` })); smoke.frustumCulled = false; smoke.renderOrder = -1; group.add(smoke);

  const n = light ? 350 : 1000, pos = new Float32Array(n * 3), sd = new Float32Array(n); for (let i = 0; i < n; i++) { const a = r() * 6.283, q = 20 + r() * 9; pos.set([Math.cos(a) * q, r(), Math.sin(a) * q], i * 3); sd[i] = r(); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); eg.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
  const embers = new THREE.Points(eg, glow({ uniforms: { uPx: { value: 700 }, uFire }, vertexShader: 'attribute float aS; uniform float uTime, uPx, uFire; varying float vA; void main(){ float t = fract(position.y + uTime * (.030 + aS * .045)); vec3 p = position; p.y = 20. + t * 260.; float a = t * (3. + aS * 5.) + aS * 20.; p.xz = p.xz * (1. + t * .9) + vec2(sin(a) * 7. - t * t * 34., cos(a * 1.3) * 7.); vec4 m = modelViewMatrix * vec4(p, 1.); vA = (1. - t) * smoothstep(0., .04, t) * (.5 + .5 * sin(uTime * 9. * (aS + .3) + aS * 40.)) * step(aS, .35 + uFire * .65); gl_PointSize = clamp(uPx * (.16 + aS * .24) / -m.z, 1., 14.); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.,.27,.04) * 1.5 * vA * smoothstep(.5, .1, d), 1.); }' })); embers.frustumCulled = false; group.add(embers);

  // The open door: light on the street, and somebody holding it for you
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 9).rotateY(Math.PI / 2).translate(BASE / 2 + .06, 4.6, 0), glow({ blending: THREE.NormalBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; void main(){ vec2 e = min(vUv, 1. - vUv) * vec2(6.4, 9.); gl_FragColor = vec4(mix(vec3(.62,.38,.19), vec3(1.25,.98,.68), smoothstep(.9, .1, distance(vUv, vec2(.5,.42)) * 1.6)), smoothstep(0., .12, min(e.x, vUv.y > .5 ? e.y : 1.))); }' }));
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2).translate(0, .35, 0), glow({ uniforms: { uFire }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `uniform float uTime, uFire; varying vec3 vP; ${NOISE} void main(){ float x = vP.x - ${(BASE / 2).toFixed(2)}, w = 3.2 + max(x, 0.) * .32, beam = step(0., x) * smoothstep(w, w * .55, abs(vP.z)) * exp(-x * .055); float r = length(vP.xz), n = .6 + .4 * vnoise(vec2(uTime * 2.6, 4.)); float g = fbm(vP.xz * .2);
    gl_FragColor = vec4(vec3(1.,.76,.46) * beam * .30 * (.6 + g * .6) + vec3(1.,.22,.04) * smoothstep(64., 24., r) * .05 * n * uFire * (.3 + g), 1.); }` }));
  const who = new THREE.Mesh(solid(STAND), new THREE.MeshBasicMaterial({ color: '#080605' })); who.scale.setScalar(2.3); who.position.set(BASE / 2 + 1.2, .3, 1.3); who.rotation.y = -Math.PI / 2; group.add(lit, spill, who);

  return { group, update(dt: number, car: V3) {
    const close = Math.hypot(car.x - X, car.z - Z) < 130; uFire.value = damp(uFire.value, close ? 1 - .75 * clamp((car.y - 60) / 130, 0, 1) : 1, .8, dt); core.material.color.setRGB(.5 * uFire.value, .05 * uFire.value, .008);
  } };
}
