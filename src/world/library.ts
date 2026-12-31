import * as THREE from 'three';
import { LIMIT } from '../core/city';
import { LIBRARY as L } from '../core/outland';
import { HAZE, NOISE, shared } from './atmosphere';

/**
 * A hall of old books with eight sides, going west without an end. The picture repeats every `step`, and the car is
 * quietly set back by the same length, so there is always more. Its far end is drawn by following each ray down the hall.
 */
const SIDE = 2 * L.r * Math.tan(Math.PI / 8), CELL = L.step / 2, WALL = 46, TALL = 104;
const oct = (r: number) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) * Math.PI) / 4; return new THREE.Vector2(L.z + (Math.cos(a) * r) / Math.cos(Math.PI / 8), L.y + (Math.sin(a) * r) / Math.cos(Math.PI / 8)); });

export function makeLibrary(anisotropy: number) {
  const group = new THREE.Group(), books = { value: new THREE.DataTexture(new Uint8Array([24, 14, 8, 255]), 1, 1) as THREE.Texture }, awake = { value: 0 }; books.value.needsUpdate = true;
  const pos: number[] = [], idx: number[] = [], x0 = -LIMIT + 1, x1 = -LIMIT - L.deep - 60, ring = oct(L.r);
  for (const x of [x0, x1]) for (const p of ring) pos.push(x, p.y, p.x); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; idx.push(i, j, 8 + i, j, 8 + j, 8 + i); if (i > 0 && i < 7) idx.push(8, 8 + i, 8 + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const hall = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, tBooks: books, uAwake: awake }, vertexShader: 'varying vec3 vWp; void main(){ vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vWp; uniform float uTime, uAwake; uniform sampler2D tBooks; ${NOISE}
    void main(){ vec3 V = normalize(vWp - cameraPosition), o = vWp - V * .02 - vec3(0., ${L.y.toFixed(1)}, ${L.z.toFixed(1)}); float best = 1e6; vec2 N = vec2(1., 0.); float side = 0.;
      // Start at the glass of the end cap or on the wall itself: the first of eight planes the ray meets
      for(int i = 0; i < 8; i++){ float a = float(i) * .7853982; vec2 n = vec2(cos(a), sin(a)); float s = dot(V.zy, n); if(s <= 1e-4) continue; float t = (${L.r.toFixed(1)} - dot(o.zy, n)) / s; if(t < best){ best = t; N = n; side = float(i); } }
      vec3 p = o + V * max(best, 0.); float across = dot(p.zy, vec2(-N.y, N.x)), along = -(p.x + ${LIMIT.toFixed(1)}), dist = length(p + vec3(0., ${L.y.toFixed(1)}, ${L.z.toFixed(1)}) - cameraPosition);
      vec2 at = vec2(across / ${SIDE.toFixed(4)} + .5, along / ${CELL.toFixed(1)}), id = vec2(side, mod(floor(at.y), 2.)), f = vec2(at.x, fract(at.y)), dx = dFdx(at), dy = dFdy(at); float jump = step(.35, max(max(abs(dx.x), abs(dx.y)), max(abs(dy.x), abs(dy.y)))); 
      float s = hash2(id * 3.7 + 1.), m = max(length(vec3(dFdx(p.x), dFdx(p.y), dFdx(p.z))), 1e-4);
      // The dark wooden frame, then the shelves set back behind it
      vec2 edge = vec2(min(f.x, 1. - f.x) * ${SIDE.toFixed(3)}, min(f.y, 1. - f.y) * ${CELL.toFixed(1)}); float e = min(edge.x, edge.y), w = clamp(max(fwidth(edge.x), fwidth(edge.y)) * (1. - jump), .02, .6);
      vec3 inwards = vec3(0., -N.y, -N.x); float ndv = max(dot(-V, inwards), .12); vec3 slide = V + inwards * dot(V, -inwards); float deep = .62; vec2 par = vec2(dot(slide.zy, vec2(-N.y, N.x)) / ${SIDE.toFixed(4)}, -slide.x / ${CELL.toFixed(1)}) / ndv * deep; par = clamp(par, -.11, .11);
      vec2 q = f + par, uv = (q - .085) / .83; float shade = smoothstep(-.02, .06, min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y))); uv = clamp(uv, .004, .996); if(fract(s * 7.) > .5) uv.x = 1. - uv.x; if(fract(s * 13.) > .5) uv.y = 1. - uv.y; uv.x = (uv.x + step(.5, fract(s * 29.))) * .5; uv.x = clamp(uv.x, .003 + .5 * step(.5, fract(s * 29.)), .497 + .5 * step(.5, fract(s * 29.)));
      vec2 scale = vec2(.5, 1.) / .83; float cut = 1. - jump; vec3 b = textureGrad(tBooks, uv, dx * scale * cut + jump * .02, dy * scale * cut + jump * .02).rgb; b = b * b * 1.5 + b * .07;
      // A reading lamp hangs at every frame; every so often one of them wavers
      float ringAt = abs(fract(at.y + .5) - .5) * ${CELL.toFixed(1)}, lamp = exp(-ringAt * .32), n = floor(at.y + .5), waver = .86 + .14 * sin(uTime * (1.2 + hash1(n)) + n * 2.); vec3 warm = vec3(1.,.64,.30);
      vec3 c = b * (.24 + .95 * lamp * waver) * mix(vec3(1.), warm * 1.5, .45) * (.25 + .75 * shade);
      float frame = smoothstep(.62 + w, .62 - w, e), bevel = smoothstep(.62, .50, e) - smoothstep(.20, .08, e), grain = vnoise(edge.x < edge.y ? vec2(along * .6, across * 9.) : vec2(across * .6, along * 9.)); vec3 wood = vec3(.055,.028,.013) * (.55 + .8 * grain) * (.6 + 1.1 * lamp * waver) + warm * .035 * bevel; c = mix(c, wood, frame);
      // Someone went by with a light, a long way in
      float walk = mod(uTime * 9., 420.) , glowAt = exp(-abs(along - 260. + walk * .55) * .05); c += b * warm * glowAt * 1.1;
      // Lines of code pass over the spines now and then: it is still the same city
      float row = floor(across * 1.6), run = fract(along * .012 - uTime * (.03 + .05 * hash1(row + side * 9.)) + hash1(row * 3.1 + side)); c += vec3(.10,.62,.26) * step(.90, hash1(row * 1.7 + side * 5.)) * pow(run, 26.) * (1. - frame) * .5;
      float far = exp(-dist * .0125); c = mix(vec3(.020,.009,.004), c, far); gl_FragColor = vec4(c * 1.15, 1.); }` })); hall.frustumCulled = false;
  // The dark front it opens from, and the light that falls out
  const face = new THREE.Shape([[L.z - WALL, -2], [L.z + WALL, -2], [L.z + WALL, TALL - 18], [L.z + WALL - 18, TALL], [L.z - WALL + 18, TALL], [L.z - WALL, TALL - 18]].map(([a, b]) => new THREE.Vector2(a, b))); face.holes.push(new THREE.Path(oct(L.r + 0.05)));
  const depth = L.deep + 70, wall = new THREE.ExtrudeGeometry(face, { depth, bevelEnabled: false, curveSegments: 1 }), q = wall.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, -LIMIT - 0.5 - q.getZ(i), q.getY(i), q.getX(i)); wall.computeVertexNormals();
  const front = new THREE.Mesh(wall, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: 'varying vec3 vWp; void main(){ vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vWp; uniform float uTime; ${NOISE}${HAZE} void main(){ vec2 p = vWp.zy - vec2(${L.z.toFixed(1)}, ${L.y.toFixed(1)}); float d = 0.; for(int i = 0; i < 8; i++){ float a = float(i) * .7853982; d = max(d, dot(p, vec2(cos(a), sin(a)))); }
      float w = fwidth(d), out_ = d - ${L.r.toFixed(1)}, front = step(${(-LIMIT - 1).toFixed(1)}, vWp.x); float stone = vnoise(vWp.zy * .5) * .5 + vnoise(vWp.zy * 2.3) * .5; vec2 b = vec2(p.x / 3.1 + .5 * step(1., mod(p.y / 1.5, 2.)), p.y / 1.5), f = fract(b); float joint = smoothstep(.0, .06, min(f.x, 1. - f.x) * 2.) * smoothstep(0., .12, min(f.y, 1. - f.y) * 2.);
      vec3 c = vec3(.018,.016,.016) * (.5 + stone) * mix(.55, 1., joint); c += vec3(1.,.56,.22) * exp(-max(out_, 0.) * .11) * (.05 + .20 * stone * joint) * front;
      // Eight-sided steps of stone round the door, each with a thin lit edge
      for(int i = 1; i < 6; i++){ float r = abs(out_ - float(i) * 3.2 - .4); c += vec3(1.,.60,.26) * smoothstep(.12 + w, .06, r) * front * (.75 / float(i)); }
      gl_FragColor = vec4(applyHaze(c, vWp), 1.); }` })); front.frustumCulled = false;
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; void main(){ float x = vUv.x, z = abs(vUv.y - .5) * 2., w = .30 + x * .55; gl_FragColor = vec4(vec3(1.,.55,.20) * .22 * exp(-x * 3.2) * smoothstep(w, w * .3, z) * smoothstep(1., .7, x), 1.); }' })); spill.position.set(-LIMIT + 30, 0.34, L.z);
  group.add(hall, front, spill);
  let asked = false;
  return { group, update(eye: THREE.Vector3) {
    const d = Math.hypot(eye.x + LIMIT, eye.z - L.z); group.visible = d < 620;
    if (!asked && d < 420) { asked = true; new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}art/books.webp`, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = anisotropy; books.value = t; awake.value = 1; }, undefined, () => { asked = false; }); }
  } };
}
