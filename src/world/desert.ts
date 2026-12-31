import { CENTRE, fromCentre, SAND } from '../core/planet';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { DIAMOND, PYRAMIDS, SPHINX, dune, landAt, type Pyramid } from '../core/outland';
import { HAZE, NOISE, glow, shared } from './atmosphere';
import { ball, block, limb, sculpt, smax, smin } from './sculpt';

/** The blue desert east of the city and everything that stands in it, and the two stepped temples in the north. */

const VERT = 'varying vec3 vWp, vP, vN; varying vec2 vUv; void main(){ vP = position; vN = normal; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
/** Thin night air: things out here stay clear for a long way. */
const FAR = `vec3 thin(vec3 c, vec3 wp, float k){ vec3 d = wp - cameraPosition; float L = length(d); return mix(c, hazeColor(d / L) * mix(vec3(1.), vec3(.55,.8,1.35), .6), 1. - exp(-max(L - 60., 0.) * k)); }`;
const solid = (body: string, uniforms: Record<string, THREE.IUniform> = {}, side: THREE.Side = THREE.FrontSide) => new THREE.ShaderMaterial({ side, uniforms: { ...shared, ...uniforms }, vertexShader: VERT, fragmentShader: `varying vec3 vWp, vP, vN; varying vec2 vUv; uniform float uTime; ${NOISE}${HAZE}${FAR} ${body}` });
const max = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
const at = (m: THREE.Object3D, x: number, y: number, z: number) => { m.position.set(x, y, z); return m; };

function sand(light: boolean): THREE.Group {
  const W = 2600, D = 2100, nx = light ? 150 : 300, nz = light ? 120 : 240, g = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2).translate(766 + W / 2, 0, 215), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, dune(p.getX(i), p.getZ(i)) - (p.getX(i) < 775 ? 1.2 : -0.12));
  g.computeVertexNormals();
  const out = new THREE.Group(), m = solid(`void main(){
    float L = distance(vWp, cameraPosition), near = smoothstep(260., 10., L); vec3 N = normalize(vN);
    float rip = sin(vWp.x * 1.5 + sin(vWp.z * .21) * 2.4 + vnoise(vWp.xz * .11) * 7.); N = normalize(N + vec3(rip * .10, 0., rip * .03) * near + vec3(vnoise(vWp.xz * 2.) - .5, 0., vnoise(vWp.zx * 2.) - .5) * .12 * near);
    vec3 S = normalize(vec3(.92, .30, -.26)), V = normalize(cameraPosition - vWp); float sun = max(dot(N, S), 0.), back = pow(max(1. - max(dot(N, V), 0.), 0.), 3.);
    vec3 c = vec3(.004,.016,.062) + vec3(.016,.085,.34) * pow(sun, 1.4) * 1.25 + vec3(.05,.24,.62) * back * .16;
    c += vec3(.25,.62,1.) * step(.985, hash2(floor(vWp.xz * 5.))) * near * pow(max(dot(reflect(-S, N), V), 0.), 3.) * .9; // grains that catch the light
    // Gold light along the foot of the lit pyramid, and lines of light that cross the sand to it
    vec2 q = abs(vWp.xz - vec2(${PYRAMIDS[1].x}., ${PYRAMIDS[1].z}.)); float e = max(q.x, q.y) - ${PYRAMIDS[1].r}.; c += vec3(1.,.55,.16) * exp(-abs(e - 4.) * .10) * .42 * (.4 + .6 * vnoise(vWp.xz * .3));
    vec2 r = abs(vWp.xz - vec2(${PYRAMIDS[0].x}., ${PYRAMIDS[0].z}.)); float e2 = max(r.x, r.y) - ${PYRAMIDS[0].r}.; c += vec3(.16,.50,1.) * exp(-max(e2, 0.) * .02) * .22;
    c = mix(vec3(.004,.006,.009), c, smoothstep(768., 850., vWp.x)); gl_FragColor = vec4(thin(c, vWp, .00042), 1.); }`); out.add(new THREE.Mesh(g, m));
  // Everything beyond, in tiles that are left out one by one when they are behind you; up to where the sand goes under the sea
  const T = 784, X0 = 766, Z0 = -6272;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 17; j++) {
    const x0 = X0 + i * T, z0 = Z0 + j * T, k = light ? 20 : 28, inside = (x: number, z: number, m: number) => x < 766 + W - m && z > 215 - D / 2 + m && z < 215 + D / 2 - m;
    if (fromCentre(Math.min(Math.max(CENTRE.x, x0), x0 + T), Math.min(Math.max(CENTRE.z, z0), z0 + T)) > SAND[1] + 60) continue;
    const idx: number[] = [], pos: number[] = [], s = T / k;
    for (let b = 0; b <= k; b++) for (let a = 0; a <= k; a++) { const x = x0 + a * s, z = z0 + b * s; pos.push(x, dune(x, z) + (x < 775 ? -1.2 : 0.12) - (inside(x, z, -1) ? 4 : 0), z); }
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const x = x0 + a * s, z = z0 + b * s; if ([[x, z], [x + s, z], [x, z + s], [x + s, z + s]].every(([u, v]) => inside(u, v, s))) continue; const n = b * (k + 1) + a; idx.push(n, n + k + 1, n + 1, n + 1, n + k + 1, n + k + 2); }
    if (!idx.length) continue; const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); t.setIndex(idx);
    const h = 6, nrm: number[] = []; for (let q = 0; q < pos.length; q += 3) { const x = pos[q], z = pos[q + 2], v = new THREE.Vector3(dune(x - h, z) - dune(x + h, z), 2 * h, dune(x, z - h) - dune(x, z + h)).normalize(); nrm.push(v.x, v.y, v.z); }
    t.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.add(new THREE.Mesh(t, m));
  }
  return out;
}

const pyramid = (p: Pyramid) => { const g = new THREE.BufferGeometry(), a = p.r, h = p.h, v: number[] = [], n: number[] = [], u: number[] = [], l = Math.hypot(a, h);
  for (let i = 0; i < 4; i++) { const s = i * Math.PI / 2, c = Math.round(Math.cos(s)), d = Math.round(Math.sin(s)); // each face: outward (c, d), along (-d, c)
    v.push(c * a - -d * a, 0, d * a - c * a, 0, h, 0, c * a + -d * a, 0, d * a + c * a); for (let k = 0; k < 3; k++) n.push(c * h / l, a / l, d * h / l); u.push(-a, 0, 0, l, a, 0); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; };

/** Black glass with a galaxy a long way behind the front. */
function galaxy(p: Pyramid): THREE.Group {
  const g = new THREE.Group(), slope = Math.hypot(p.r, p.h);
  const m = new THREE.Mesh(pyramid(p), solid(`
    float star(vec2 q, float d, float cut){ vec2 i = floor(q * d), f = fract(q * d) - .5; float s = hash2(i + 3.); return step(cut, s) * smoothstep(.32, 0., length(f - (vec2(hash2(i), hash2(i + 9.)) - .5) * .5)) * (.3 + 2.5 * pow(fract(s * 77.), 5.)); }
    void main(){ vec3 V = normalize(vWp - cameraPosition), N = normalize(vN), T = normalize(cross(vec3(0,1,0), N)), B = cross(N, T); vec2 v = vec2(dot(V, T), dot(V, B)) / max(-dot(V, N), .25);
      vec2 base = vec2(-vUv.x, vUv.y); if(dot(T, normalize(dFdx(vWp) * dFdx(vUv.x) + dFdy(vWp) * dFdy(vUv.x))) > 0.) base.x = vUv.x;
      vec3 c = vec3(.001,.003,.010); for(int i = 0; i < 3; i++){ float d = 30. + float(i) * 60.; c += star((base + v * d) * .011 + float(i) * 5., 11. + float(i) * 6., .86) * mix(vec3(.6,.8,1.), vec3(1.,.8,.6), hash1(float(i) * 7.)) * (.9 - float(i) * .2); }
      vec2 q = base + v * 90. - vec2(0., ${(slope * 0.36).toFixed(1)}); float a = .5, s = sin(a), k = cos(a); q = mat2(k, -s, s, k) * q; q.y *= 1.75; float r = length(q) / 118., an = atan(q.y, q.x);
      float arm = .5 + .5 * cos(2. * an + 6.2 * log(r + .06) + uTime * .04), dust = fbm(q * .05 + 4.), fine = fbm(q * .16);
      float body = exp(-r * 2.3) * (.25 + 1.7 * pow(arm, 2.2) * (.45 + fine)) * smoothstep(1.5, .5, r); body *= 1. - .75 * smoothstep(.45, .75, dust) * smoothstep(.06, .3, r);
      c += body * mix(vec3(1.,.80,.60), vec3(.16,.40,1.), smoothstep(.02, .55, r)) * 1.7 + vec3(1.,.9,.78) * exp(-r * 15.) * 2.2; c += star(q * .03, 12., .72) * pow(arm, 2.) * exp(-r * 1.6) * vec3(.7,.85,1.) * 1.6;
      // Chrome along the edges, a seam or two in the glass
      float w = (${slope.toFixed(1)} - vUv.y) * ${(p.r / slope).toFixed(4)} - abs(vUv.x), fr = pow(max(1. - max(-dot(V, N), 0.), 0.), 4.); float sky = vnoise(vec2(vUv.y * .045 + uTime * .02, 2.));
      float edge = smoothstep(4.2, 3.2, w); c = mix(c, vec3(.05,.12,.30) + vec3(.55,.80,1.) * smoothstep(.45, .8, sky) * 1.3, edge); c += vec3(.2,.5,1.) * exp(-abs(w - 5.) * .16) * .20; c += vec3(.03,.10,.26) * fr * 2.;
      c += vec3(.10,.30,.80) * exp(-vUv.y * .03) * .22; gl_FragColor = vec4(thin(c, vWp, .00026), 1.); }`));
  g.add(at(m, p.x, 0, p.z)); return g;
}

/** Ribs of dark stone, thousands of small lamps, gold at the foot and one star at the tip. */
function lamps(p: Pyramid, light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(808), slope = Math.hypot(p.r, p.h);
  g.add(at(new THREE.Mesh(pyramid(p), solid(`void main(){ float y = vUv.y / 4.6, id = floor(y), f = fract(y); float fw = fwidth(y), rib = mix(smoothstep(.0,.5,f) * smoothstep(1.,.62,f), .45, smoothstep(.3, .9, fw)); vec3 N = normalize(vN);
    float x = vUv.x / 2.9 + hash1(id) * 9., lx = floor(x); vec2 q = vec2(fract(x) - .5, f - .26); float on = step(.52, hash2(vec2(lx, id))), tw = .55 + .45 * sin(uTime * (.4 + 2. * hash2(vec2(id, lx))) + lx); float fx = max(fwidth(x), fw);
    float lampA = on * smoothstep(.17, .05, length(q * vec2(2.9, 4.6) * .32)) * tw * 2.2, l = mix(lampA, .115 * (.4 + 1.2 * vnoise(vec2(lx * .15, id * .4))), smoothstep(.35, 1., fx));
    float low = exp(-vUv.y * .020), side = max(dot(N, normalize(vec3(-.4,.3,-.6))), 0.);
    vec3 c = vec3(.004,.006,.012) + vec3(.012,.030,.075) * rib * (.4 + side) + mix(vec3(.75,.88,1.), vec3(1.,.62,.24), clamp(low * 1.4 + step(.8, hash2(vec2(id * 3., lx))) * .5, 0., 1.)) * l * (.55 + low * 1.3);
    c += vec3(1.,.50,.14) * low * low * rib * .34 + vec3(.35,.62,1.) * exp((vUv.y - ${slope.toFixed(1)}) * .035) * (.25 + rib); gl_FragColor = vec4(thin(c, vWp, .00030), 1.); }`)), p.x, 0, p.z));
  const star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow({ ...max, vertexShader: `varying vec2 vUv; void main(){ vUv = (uv - .5) * 2.; vec4 v = modelViewMatrix * vec4(0,0,0,1); v.xy += position.xy * vec2(620., 260.); v.z += 8.; gl_Position = projectionMatrix * v; }`, fragmentShader: `varying vec2 vUv; uniform float uTime; void main(){ vec2 q = vUv * vec2(310., 130.); float r = length(q), t = .9 + .1 * sin(uTime * 1.7);
    float c = exp(-r * .22) * 5. + exp(-r * .055) * .34 + exp(-abs(q.y) * .9) * exp(-abs(q.x) * .017) * 1.1 + exp(-abs(q.x) * 1.1) * exp(-abs(q.y) * .05) * .45; c *= smoothstep(1., .6, length(vUv)); gl_FragColor = vec4(mix(vec3(.22,.46,1.), vec3(1.), clamp(c * .5, 0., 1.)) * c * t, 1.); }` })); g.add(at(star, p.x, p.h + 3, p.z));
  // Drones on slow rings, and long lines of light over the sand that all lead here
  const n = light ? 40 : 90, pos: number[] = [], orb: number[] = []; for (let i = 0; i < n; i++) { pos.push(0, 0, 0); orb.push(120 + r() * 260, 40 + r() * 330, r() * 6.28, (0.02 + r() * 0.06) * (r() < 0.5 ? 1 : -1)); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setAttribute('aO', new THREE.Float32BufferAttribute(orb, 4));
  const drones = new THREE.Points(dg, glow({ uniforms: { uPx: { value: 1 } }, vertexShader: 'attribute vec4 aO; uniform float uTime, uPx; varying float vB; void main(){ float a = aO.z + uTime * aO.w; vec4 v = modelViewMatrix * vec4(cos(a) * aO.x, aO.y + sin(a * 3.) * 5., sin(a) * aO.x, 1.); vB = .5 + .5 * step(.5, fract(uTime * .7 + aO.z)); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 2.6 / -v.z, 1.5, 12.); }', fragmentShader: 'varying float vB; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.75,.9,1.) * smoothstep(.5, .1, d) * vB * 1.5, 1.); }' })); drones.frustumCulled = false; g.add(at(drones, p.x, 0, p.z));
  const seg: number[] = [], run: number[] = [];
  for (let i = 0; i < 15; i++) {
    const x0 = 850 + r() * 300, z0 = -250 + r() * 1000, x1 = p.x + (r() - 0.5) * p.r * 1.7, z1 = p.z - p.r * (r() < 0.8 ? 1 : -1), bow = (r() - 0.5) * 240, s = r() * 9, N = 60;
    const point = (t: number): [number, number, number] => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t + Math.sin(t * Math.PI) * bow; return [x, dune(x, z) + 1.1, z]; };
    for (let j = 0; j < N; j++) { seg.push(...point(j / N), ...point((j + 1) / N)); run.push(j / N + s, (j + 1) / N + s); }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); lg.setAttribute('aT', new THREE.Float32BufferAttribute(run, 1));
  const lines = new THREE.LineSegments(lg, glow({ ...max, vertexShader: 'attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vT; uniform float uTime; void main(){ float d = fract(vT * 1.4 - uTime * .05); gl_FragColor = vec4(mix(vec3(.10,.24,.55), vec3(.85,.94,1.), pow(d, 14.)) * (.55 + pow(d, 14.) * 1.6), 1.); }' })); lines.frustumCulled = false; g.add(lines); return g;
}

/** Three clear stones with a star caught in each, and fans of thin light toward the dark sun. */
function crystals(ps: Pyramid[]): THREE.Group {
  const g = new THREE.Group(), r = rng(31), beam: number[] = [], k: number[] = [];
  for (const p of ps) {
    const m = new THREE.Mesh(pyramid(p), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared, uC: { value: new THREE.Vector3(p.x, p.h * 0.34, p.z) } }, vertexShader: VERT, fragmentShader: `varying vec3 vWp, vP, vN; varying vec2 vUv; uniform float uTime; uniform vec3 uC; ${NOISE}${HAZE}
      vec3 hue(float h){ return .5 + .5 * cos(6.283 * (h + vec3(0.,.33,.67))); }
      void main(){ vec3 V = normalize(vWp - cameraPosition), N = normalize(vN); if(dot(N, V) > 0.) N = -N; vec3 R = refract(V, N, .75), o = vWp - uC; float t = max(-dot(o, R), 0.), d = length(o + R * t) / ${p.h}.;
        vec3 h = normalize(o + R * t); float a = atan(h.y, h.x + h.z), spike = pow(.5 + .5 * sin(a * 7. + uTime * .2), 18.) + .6 * pow(.5 + .5 * sin(a * 11. - uTime * .13), 30.);
        float w = (${Math.hypot(p.r, p.h).toFixed(2)} - vUv.y) * ${(p.r / Math.hypot(p.r, p.h)).toFixed(4)} - abs(vUv.x), fr = pow(max(1. - abs(dot(N, V)), 0.), 3.), lay = fract(vUv.y * .07 + vnoise(vUv * .05) * .8 + d);
        vec3 c = vec3(.010,.055,.17) + vec3(1.) * exp(-d * 34.) * 5. + vec3(.55,.80,1.) * exp(-d * 9.) * .7 + vec3(.7,.9,1.) * spike * exp(-d * 6.) * .8;
        vec2 cell = floor(vUv * .28); c += hue(hash2(cell) + d) * step(.90, hash2(cell + 4.)) * exp(-d * 3.) * .8; c += hue(d * 2.2 + .55) * smoothstep(.93, 1., lay) * .16;
        c += vec3(.45,.75,1.) * (smoothstep(1.3, .5, w) * 1.4 + exp(-w * .35) * .18 + fr * .55); gl_FragColor = vec4(c, clamp(.50 + fr * .4 + exp(-d * 9.) + smoothstep(1.3, .5, w), 0., 1.)); }` })); m.renderOrder = 2; g.add(at(m, p.x, 0, p.z));
    for (let i = 0; i < 26; i++) { const a = -0.55 + (i / 25) * 1.1 + (r() - 0.5) * 0.03, d = new THREE.Vector3(0.62 + r() * 0.2, 1, -0.24).normalize(), s = new THREE.Vector3(-d.z, 0.1, d.x).normalize(), e = d.multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)).multiplyScalar(420 + r() * 380); beam.push(p.x, p.h, p.z, p.x + e.x, p.h + e.y, p.z + e.z); k.push(1, 0); }
  }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(beam, 3)); b.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
  const l = new THREE.LineSegments(b, glow({ vertexShader: 'attribute float aK; varying float vK; varying float vS; void main(){ vK = aK; vS = position.x + position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vK, vS; uniform float uTime; void main(){ gl_FragColor = vec4(vec3(.42,.70,1.) * pow(max(vK, 0.), 1.6) * (.30 + .30 * sin(uTime * .8 + vS * .01)), 1.); }' })); l.frustumCulled = false; g.add(l); return g;
}

/** Two black pyramids tip to tip, covered in scales that turn lilac, a few windows awake in the gap. */
function diamond(): THREE.Group {
  const g = new THREE.Group(), d = DIAMOND, half = pyramid({ id: 'blue', x: 0, z: 0, r: d.r, h: d.h - 3 });
  const m = solid(`void main(){ vec3 V = normalize(cameraPosition - vWp), N = normalize(vN); vec2 p = vUv / vec2(1.9, 1.35); float row = floor(p.y); p.x += mod(row, 2.) * .5; vec2 id = vec2(floor(p.x), row), f = fract(p) - vec2(.5, 1.); float sc = length(f * vec2(1.05, .95)), lod = smoothstep(.25, .8, max(fwidth(p.x), fwidth(p.y)));
    if(sc > 1.){ id.y += 1.; } float h = hash2(id), t = hash2(id + 7.); vec3 n = normalize(N + (vec3(h, t, fract(h * 9.)) - .5) * .75 * (1. - lod)); vec3 R = reflect(-V, n); float s = pow(max(dot(R, normalize(vec3(-.5,.5,.6))), 0.), 6.), b = pow(max(dot(R, normalize(vec3(.8,.3,-.4))), 0.), 5.), fr = pow(max(1. - max(dot(n, V), 0.), 0.), 3.);
    float tw = pow(.5 + .5 * sin(uTime * (.3 + h) + t * 40.), 6.); vec3 iri = .62 * mix(vec3(.55,.34,.85), vec3(.28,.55,.95), .5 + .5 * sin(R.y * 6. + h * 2.));
    vec3 c = vec3(.005,.004,.009) + iri * (s * .85 + b * .5 + fr * .45 + tw * step(.6, h) * .22) * mix(1., .6, lod); c *= mix(smoothstep(1.02, .86, sc) * .75 + .25, .8, lod); c += iri * exp(-vUv.y * .35) * .35;
    gl_FragColor = vec4(thin(c, vWp, .00035), 1.); }`);
  const up = new THREE.Mesh(half, m), down = new THREE.Mesh(half, m); up.position.y = 3; down.position.y = -3; down.rotation.x = Math.PI; g.add(up, down);
  const band = new THREE.Mesh(new THREE.BoxGeometry(d.r * 1.72, 6, d.r * 1.72), solid(`void main(){ vec2 p = vec2(abs(vN.x) > .5 ? vP.z : vP.x, vP.y) / vec2(1.1, 1.2), i = floor(p), f = fract(p); float w = step(.72, hash2(i)) * step(.25, f.x) * step(.3, f.y); gl_FragColor = vec4(vec3(.004) + mix(vec3(1.,.72,.42), vec3(.7,.8,1.), hash2(i + 3.)) * w * .9 + vec3(.35,.2,.6) * .05, 1.); }`)); g.add(band);
  g.position.set(d.x, d.y, d.z); g.rotation.y = 0.5; g.name = 'diamond'; return g;
}

export const sphinxBody = (x: number, y: number, z: number) => { const s = Math.abs(z);
    let d = smax(limb(x, y, z, [-26, 9, 0], [10, 11, 0], 10.5, 10), -y, 1); d = smin(d, ball(x - 11, y - 14, z, 9, 13, 10.5), 7); d = smin(d, ball(x + 25, y - 10, s - 7, 12, 11.5, 6), 5); // back, chest, haunches
    d = smin(d, limb(x, y, s, [-26, 3.4, 13], [-8, 2.8, 15.5], 3.8, 2.9), 2.5); d = smin(d, limb(x, y, s, [12, 7, 8], [15, 3.4, 8], 5, 4), 4); d = smin(d, smax(limb(x, y, s, [12, 3.4, 8], [40, 2.8, 8], 3.7, 3.1), -y, 0.5), 2); // legs, long paws
    for (const t of [-2, 0, 2]) d = smin(d, ball(x - 42, y - 2.2, s - 8 - t, 2.6, 2.1, 1.15), 0.5);
    d = smin(d, limb(x, y, z, [11, 20, 0], [13, 30, 0], 6.2, 4.6), 5);
    // The cloth: wide at the shoulders, tight at the brow, falling in front in two flat tails
    const w = 5.6 + Math.max(0, 40 - y) * 0.40, cloth = Math.max(Math.abs(z) - w + 1.4 * Math.max(0, y - 40) * 0.3, Math.abs(x - 11.2) - 5.2, 21 - y, y - 44.2); let n = smax(cloth, ball(x - 11.5, y - 32, z, 10.5, 14, 15), 2.5); n += 0.14 * Math.sin(y * 3.2) * (y > 22 ? 1 : 0); d = smin(d, n, 1.2);
    d = smin(d, smax(block(x - 16.6, y - 22, s - 6.6, 1.2, 7, 2.3, 0.8), -1, 0.2) + 0.12 * Math.sin(y * 3.2), 1.2);
    // The face
    let h = ball(x - 14.6, y - 36.4, z, 5.4, 7, 4.8); h = smin(h, ball(x - 17.4, y - 31.6, z, 2.4, 2.1, 2.5), 2.6); h = smin(h, ball(x - 17.7, y - 35, s - 2.6, 1.7, 1.5, 1.6), 1.5); // skull, chin, cheeks
    h = smin(h, limb(x, y, z, [19.2, 38.4, 0], [20.9, 34.9, 0], 0.55, 0.95), 1); h = smin(h, ball(x - 20.1, y - 34.7, s - 0.75, 0.75, 0.6, 0.6), 0.5); h = smin(h, limb(x, y, s, [19.3, 39.3, 0.6], [17.9, 39.5, 3.4], 0.6, 0.45), 0.7); // nose, brow
    h = smax(h, -ball(x - 19.6, y - 37.6, s - 1.95, 1.05, 0.95, 1.3), 0.8); h = smin(h, ball(x - 18.5, y - 37.6, s - 1.95, 0.75, 0.62, 1.05), 0.12); // eyes
    h = smin(h, ball(x - 19.6, y - 33.1, z, 0.85, 0.42, 1.45), 0.35); h = smin(h, ball(x - 19.5, y - 32.35, z, 0.8, 0.45, 1.15), 0.3); h = smin(h, limb(x, y, z, [18.6, 30.2, 0], [19.6, 24.5, 0], 0.8, 1.05), 0.4);
    d = smin(d, h, 0.35); d = smin(d, limb(x, y, z, [16.6, 42.4, 0], [19, 45.2, 0], 0.85, 0.55), 0.8); return d; };
/** Lying across the way to the blue pyramid: my own sphinx, black metal with a gold edge. Faces +x before it is turned. */
function sphinx(light: boolean): THREE.Group {
  const fine = sculpt(sphinxBody, [-46, -1.5, -22], [47, 47, 22], light ? 1 : 0.62), S = 1.25;
  const m = new THREE.Mesh(fine, solid(`void main(){ vec3 V = normalize(cameraPosition - vWp), N = normalize(mat3(${(-Math.cos(SPHINX.yaw)).toFixed(4)}, 0., ${Math.sin(SPHINX.yaw).toFixed(4)}, 0., 1., 0., ${(-Math.sin(SPHINX.yaw)).toFixed(4)}, 0., ${(-Math.cos(SPHINX.yaw)).toFixed(4)}) * vN); N = normalize(N + (vec3(vnoise(vP.xy * 1.7), vnoise(vP.yz * 1.7), vnoise(vP.zx * 1.7)) - .5) * .16);
    vec3 R = reflect(-V, N); float fr = pow(max(1. - max(dot(N, V), 0.), 0.), 4.), key = pow(max(dot(R, normalize(vec3(-.45,.32,.62))), 0.), 9.), wide = max(dot(N, normalize(vec3(-.7,.4,.5))), 0.), blue = pow(max(dot(R, normalize(vec3(.6,.6,-.5))), 0.), 4.);
    float band = smoothstep(.45,.6,vnoise(R.xy * 2.6 + R.z)); vec3 c = vec3(.006,.007,.011) + vec3(1.,.60,.18) * (key * 1.35 + wide * wide * .11) + vec3(.10,.34,1.) * (blue * .5 + fr * .7 + .05 * band); c *= .55 + .45 * smoothstep(0., 9., vP.y);
    float stripe = smoothstep(.55,.8,sin(vP.y * 3.2)) * smoothstep(20.,22.,vP.y) * step(abs(vP.x - 11.5), 6.2) * step(4.6, abs(vP.z)); c += vec3(1.,.58,.16) * stripe * .22;
    float eye = smoothstep(.95,.35,length(vec3((vP.x - 19.2) * .7, vP.y - 37.6, (abs(vP.z) - 1.95) * .75))); c += vec3(1.,.72,.25) * eye * 1.6; gl_FragColor = vec4(thin(c, vWp, .0005), 1.); }`));
  const g = new THREE.Group(); m.scale.setScalar(S); g.add(m); g.position.set(SPHINX.x, dune(SPHINX.x, SPHINX.z) - 1, SPHINX.z); g.rotation.y = SPHINX.yaw + Math.PI; return g;
}

/** Four-pointed yellow stars in the air behind the sphinx. */
function sparks(): THREE.Mesh {
  const r = rng(12), q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2), at_: number[] = []; q.index = p.index; q.setAttribute('position', p.attributes.position);
  for (let i = 0; i < 16; i++) at_.push(PYRAMIDS[5].x - 90 + r() * 170, 60 + r() * 130, PYRAMIDS[5].z - 120 + r() * 210, 5 + r() * r() * 22); q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(at_), 4)); q.instanceCount = 16;
  const m = new THREE.Mesh(q, glow({ ...max, vertexShader: 'attribute vec4 iP; varying vec2 vUv; varying float vS; void main(){ vUv = position.xy; vS = iP.w; vec4 v = viewMatrix * vec4(iP.xyz, 1.); v.xy += position.xy * iP.w; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 vUv; varying float vS; uniform float uTime; void main(){ vec2 a = abs(vUv); float s = exp(-a.x * a.y * 420.) * smoothstep(1., 0., length(vUv)) , t = .55 + .45 * sin(uTime * .9 + vS * 7.); gl_FragColor = vec4((vec3(1.,.66,.14) * s * s * .8 + vec3(1.,.95,.7) * exp(-length(vUv) * 14.) * 1.6) * t, 1.); }' })); m.frustumCulled = false; return m;
}

/** One small person in a long robe, walking and never arriving, and a rider. Drawn flat, always turned to you. */
function people(): { g: THREE.Group; walk: (t: number) => void } {
  const g = new THREE.Group(), make = (rider: number, size: number) => new THREE.Mesh(new THREE.PlaneGeometry(size, size).translate(0, size / 2, 0), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: 'varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vec4 c = modelMatrix * vec4(0,0,0,1); vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vWp = c.xyz + r * position.x + vec3(0, position.y, 0); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vWp; uniform float uTime; float seg(vec2 p, vec2 a, vec2 b, float r, float s){ vec2 q = b - a; float t = clamp(dot(p - a, q) / dot(q, q), 0., 1.); return length(p - a - q * t) - mix(r, s, t); }
      void main(){ vec2 p = vUv - vec2(.5, 0.); float d, w = sin(uTime * 2.2) * .02; ${rider ? `d = min(seg(p, vec2(-.20,.44), vec2(.14,.47), .085, .075), seg(p, vec2(.14,.49), vec2(.27,.68), .06, .04)); d = min(d, seg(p, vec2(.27,.69), vec2(.36,.61), .042, .024)); for(int i = 0; i < 4; i++){ float x = i < 2 ? -.21 + float(i) * .05 : .07 + float(i) * .032, s = sin(uTime * 2.2 + float(i) * 1.9) * .035; d = min(d, seg(p, vec2(x,.40), vec2(x + s,.02), .030, .013)); }
        d = min(d, seg(p, vec2(-.28,.46), vec2(-.35,.22), .022, .010)); d = min(d, seg(p, vec2(-.02,.52), vec2(.0,.78), .062, .042)); d = min(d, length(p - vec2(.012,.86)) - .042); d = min(d, seg(p, vec2(.01,.40), vec2(.04,.26), .035, .02));` : 'd = seg(p, vec2(w * .5,.05), vec2(0.,.62), .13, .07); d = min(d, seg(p, vec2(-.10 + w,.03), vec2(-.02,.5), .05, .06)); d = min(d, length(p - vec2(.012,.76)) - .062); d = min(d, seg(p, vec2(.17,.0), vec2(.15,.80), .010, .008)); d = min(d, seg(p, vec2(.02,.56), vec2(.155,.50), .035, .018));'}
      if(d > 0.) discard; float rim = smoothstep(-.022, 0., d) * step(0., p.x); gl_FragColor = vec4(vec3(.002,.004,.010) + vec3(.35,.65,1.) * rim * .7, 1.); }` }));
  const one = make(0, 3.4), rider = make(1, 5.4); g.add(one, rider); const put = (o: THREE.Object3D, x: number, z: number) => o.position.set(x, landAt(x, z), z);
  return { g, walk(t) { const k = (t * 0.6) % 260; put(one, 1130 + k * 0.6, 60 - Math.sin(k * 0.02) * 12); put(rider, 880 + ((t * 0.9) % 60), 200 - ((t * 0.9) % 60) * 0.2); } };
}

/** Stone steps in the jungle north of the city. The stairs and the old signs are still switched on. */
function temples(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(505), boxes: THREE.BufferGeometry[] = [], stairs: THREE.BufferGeometry[] = [], leaves: number[] = [];
  for (const [px, pz, s, turn] of [[-205, -1080, 1, 0.12], [235, -1200, 1.15, -0.14]]) {
    const own: THREE.BufferGeometry[] = [], st: THREE.BufferGeometry[] = [], N = 9; let y = 0;
    for (let i = 0; i < N; i++) { const w = 300 - i * 27, h = 23 - i * 0.6; own.push(new THREE.BoxGeometry(w, h, w).translate(0, y + h / 2, 0), new THREE.BoxGeometry(w + 5, 3, w + 5).translate(0, y + h - 1.5, 0)); y += h; }
    own.push(new THREE.BoxGeometry(52, 24, 46).translate(0, y + 12, 0), new THREE.BoxGeometry(60, 5, 54).translate(0, y + 26, 0), new THREE.BoxGeometry(38, 22, 10).translate(0, y + 38, 0));
    for (const a of [0, 1, 2, 3]) { const run = 150 - 33, l = Math.hypot(run + 8, y), flight = new THREE.PlaneGeometry(34, l, 1, 1).rotateX(-Math.atan2(run + 8, y)).translate(0, y / 2 + 1.2, 158 - (run + 8) / 2 + 1); st.push(flight.rotateY(a * Math.PI / 2)); for (const e of [-1, 1]) { const b = new THREE.BoxGeometry(6, l, 7).rotateX(-Math.atan2(run + 8, y)).translate(e * 20, y / 2, 158 - (run + 8) / 2); own.push(b.rotateY(a * Math.PI / 2)); } }
    for (const [list, to] of [[own, boxes], [st, stairs]] as const) for (const q of list) to.push(q.scale(s, s, s).rotateY(turn).translate(px, 0, pz));
    for (let i = 0; i < (light ? 160 : 420); i++) { const a = r() * 6.28, d = (165 + r() * r() * 170) * s; leaves.push(px + Math.cos(a) * d, r() * 12, pz + Math.sin(a) * d, 9 + r() * 20); }
  }
  g.add(new THREE.Mesh(mergeGeometries(boxes), solid(`void main(){ vec3 N = normalize(vN); vec2 p = abs(N.y) > .7 ? vWp.xz : abs(N.x) > abs(N.z) ? vWp.zy : vWp.xy; vec2 b = p / vec2(9., 5.7); b.x += mod(floor(b.y), 2.) * .5; vec2 f = abs(fract(b) - .5), i = floor(b); float joint = smoothstep(.44,.5,max(f.x * 1.02, f.y)), rough = fbm(p * .22), moss = smoothstep(.45,.7,fbm(p * .05 + 3.)) * (.4 + .6 * step(.7, N.y));
      float back = max(dot(N, normalize(vec3(.2,.6,-.7))), 0.), front = max(dot(N, normalize(vec3(-.4,.35,.8))), 0.);
      vec3 c = vec3(.020,.010,.034) * (.4 + rough + hash2(i) * .5) + vec3(.30,.035,.17) * (back * .35 + front * .10) * rough; c = mix(c, vec3(.004,.022,.014) * (.6 + rough), moss * .7); c *= 1. - joint * .6;
      // Carved signs: a frame, a mouth, a ring or steps; most are dark, some still hold their light
      vec2 q = p / 15., id = floor(q), u = abs(fract(q) - .5); float h = hash2(id + 2.), k = min(abs(max(u.x, u.y) - .36), h < .33 ? abs(length(u) - .20) : h < .66 ? abs(u.x + u.y - .26) : abs(max(u.x * .6, u.y) - .14)); if(h > .5) k = min(k, max(u.y - .05, abs(u.x - .22)));
      float px = fwidth(q.x) + fwidth(q.y), ln = smoothstep(.03 + px, .012, k) * step(.62, hash2(id)) * step(abs(N.y), .5); float beat = .55 + .45 * sin(uTime * .7 + h * 20.); c += vec3(.05,1.,.42) * ln * beat * .75 * smoothstep(3., .5, px * 8.) + vec3(.02,.35,.15) * exp(-k * 14.) * step(.62, hash2(id)) * step(abs(N.y), .5) * beat * .3;
      c += vec3(.02,.30,.14) * exp(-vWp.y * .035) * .20; gl_FragColor = vec4(applyHaze(c * 1.25, vWp * vec3(.55,1.,.55) + cameraPosition * vec3(.45,0.,.45)), 1.); }`)));
  g.add(new THREE.Mesh(mergeGeometries(stairs), solid(`void main(){ float s = vUv.y * 74., f = fract(s), x = abs(vUv.x - .5) * 2., fw = fwidth(s); float tread = mix(smoothstep(.55,.95,f), .28, smoothstep(.3,1.,fw)), run = pow(.5 + .5 * sin(vUv.y * 16. - uTime * 1.1), 10.); vec3 c = vec3(.004,.020,.012) + vec3(.06,1.,.40) * (tread * (.55 + run * .9) * (1. - x * .35) + smoothstep(.90,.96,x) * .9);
      gl_FragColor = vec4(applyHaze(c, vWp * vec3(.4,1.,.4) + cameraPosition * vec3(.6,0.,.6)), 1.); }`, {}, THREE.DoubleSide)));
  const q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); q.index = p.index; q.setAttribute('position', p.attributes.position); q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(leaves), 4)); q.instanceCount = leaves.length / 4;
  const jungle = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: 'attribute vec4 iP; varying vec2 vUv; varying float vS; varying vec3 vWp; void main(){ vUv = position.xy; vS = iP.w + iP.x; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vWp = iP.xyz + r * position.x * iP.w * .9 + vec3(0, (position.y + .8) * iP.w * .75, 0); gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }',
    fragmentShader: `varying vec2 vUv; varying float vS; varying vec3 vWp; ${NOISE}${HAZE} void main(){ float s = hash1(vS), a = atan(vUv.y, vUv.x), r = length(vUv), fr = abs(sin(a * (4. + floor(s * 4.)) + s * 9.)); float leaf = r - (.42 + .5 * pow(fr, .6)) * (.75 + .35 * vnoise(vUv * 5. + s * 40.)); if(leaf > 0.) discard; float v = vnoise(vUv * 9. + s * 20.); vec3 c = mix(vec3(.001,.006,.006), vec3(.006,.075,.040), smoothstep(-.2, 0., leaf) * v + .10) + vec3(.09,.006,.05) * smoothstep(.2,1.,vUv.y) * v; gl_FragColor = vec4(applyHaze(c, vWp * vec3(.55,1.,.55) + cameraPosition * vec3(.45,0.,.45)), 1.); }` })); jungle.frustumCulled = false; g.add(jungle);
  // A magenta cloud behind each, so the steps stand out black
  for (const [x, z, s] of [[-250, -1420, 1], [300, -1560, 1.1]]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(1050 * s, 620 * s), glow({ ...max, vertexShader: 'varying vec2 vUv; void main(){ vUv = (uv - .5) * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE} void main(){ vec2 p = vUv * vec2(1.7, 1.); float n = fbm(p * 2.2 + 3. + uTime * .006), m = fbm(p * 4.6 + n * 1.8); float b = smoothstep(1., .15, length(vUv * vec2(1., 1.15)) + (n - .5) * .9); gl_FragColor = vec4(mix(vec3(.10,.012,.11), vec3(.95,.09,.34), pow(m, 1.7)) * b * (.10 + pow(m, 2.) * 1.05), 1.); }` })); g.add(at(c, x, 250, z)); }
  return g;
}

export function makeDesert(light: boolean) {
  const group = new THREE.Group(), out = new THREE.Group(), folk = people(), [a, b, c1, c2, c3, blue] = PYRAMIDS, gem = diamond();
  const small = new THREE.Mesh(pyramid(blue), solid(`void main(){ vec2 b = vUv / vec2(7., 4.); b.x += mod(floor(b.y), 2.) * .5; vec2 f = abs(fract(b) - .5); float lod = smoothstep(.2,.7,fwidth(b.y)), j = smoothstep(.42,.5,max(f.x, f.y)) * (1. - lod), n = fbm(vUv * .12), s = max(dot(normalize(vN), normalize(vec3(-.8,.4,-.2))), 0.); vec3 c = vec3(.003,.010,.036) + vec3(.012,.065,.26) * (.12 + s * .85) * (.45 + n * .9 + hash2(floor(b)) * .16); c *= 1. - j * .45; c += vec3(.2,.5,1.) * exp((vUv.y - ${Math.hypot(blue.r, blue.h).toFixed(1)}) * .05) * .5; gl_FragColor = vec4(thin(c, vWp, .0004), 1.); }`)); at(small, blue.x, 0, blue.z);
  out.add(sand(light), galaxy(a), lamps(b, light), crystals([c1, c2, c3]), gem, small, sphinx(light), sparks(), folk.g); const north = temples(light); group.add(out, north);
  return { group, update(t: number, cam: THREE.Vector3) { out.visible = cam.x > 60 || cam.y > 130; north.visible = cam.z < 420 || cam.y > 130; gem.position.y = DIAMOND.y + Math.sin(t * 0.35) * 2.2; gem.rotation.y = 0.5 + t * 0.03; folk.walk(t); } };
}
