import { FLAT } from './planet';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FUNNEL, HALL, LAND, LEGS, pathOf, type LegId } from '../core/journey';
import { rng, type V3 } from '../core/math';
import { paintings, projects } from '../data/profile';
import { glow, NOISE, shared } from './atmosphere';
import { codeSheet } from './codesheet';
import { threadShip } from './dream';
import { solid, STAND } from './figures';

/** Five worlds inside the black hole. Loaded only when somebody comes near it. The road through them is `core/journey.ts`. */
const VERT = /* glsl */ `${FLAT}varying vec3 vWp, vN, vLp; varying vec2 vUv; void main(){ vUv = uv; vLp = position; vec4 p = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vec4 w = modelMatrix * p; vWp = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAD = `varying vec3 vWp, vN, vLp; varying vec2 vUv; uniform float uTime; ${NOISE}`;
const paint = (body: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ ...more, uniforms: { ...shared, ...more.uniforms }, vertexShader: VERT, fragmentShader: HEAD + body });
const MAX = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;

/** 1. A whirlpool of zeros and ones, with a sheet of code going down it. */
function fall(calm: boolean): THREE.Group {
  const g = new THREE.Group(), end = (FUNNEL.r - 2) * FUNNEL.slope;
  // Digits keep their shape all the way down because both sides of a cell shrink with the radius
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(FUNNEL.r, 2, end, 96, 40, true).rotateX(Math.PI / 2).translate(0, 0, -end / 2), paint(/* glsl */ `
    float digit(vec2 q, float one){ q = (q - .5) * vec2(1., 1.); float ring = abs(length(q * vec2(1.65, 1.)) - .30) , bar = max(abs(q.x) - .015, abs(q.y) - .30), foot = max(abs(q.x) - .13, abs(q.y + .30) - .012), flag = max(abs(q.x + .06 + (q.y - .24) * -.6) - .02, abs(q.y - .23) - .07);
      float d = mix(ring, min(bar, min(foot, flag)), one); return smoothstep(.085, .03, d) + exp(-max(d, 0.) * 11.) * .22; }
    void main(){ float r = length(vWp.xy), v = log(max(r, 1.) / 160.), a = atan(vWp.y, vWp.x) - v * .55 + uTime * ${calm ? '.03' : '.13'};
      float n = 84.; vec2 p = vec2(a * n / 6.28318, v * n / 6.28318 * .86 + uTime * ${calm ? '.5' : '2.2'}), id = floor(p); id.x = mod(id.x, n); vec2 f = fract(p);
      float h = hash2(id + 3.), hot = smoothstep(-1.5, -3.6, v);
      // Marbled grey and tan, stirred by the turn
      vec2 m = vec2(sin(a * 2.) * 2. + v * 2.4, cos(a * 2.) * 2. + v * 1.4 + uTime * .06); float w = fbm(m * 1.4 + fbm(m * 2.3 + 4.) * 2.6), vein = pow(max(1. - abs(w * 2. - .94), 0.), 7.);
      vec3 c = mix(vec3(.005,.007,.009), vec3(.048,.038,.027), smoothstep(.3,.62,w)) + vec3(.052,.055,.058) * vein;
      float spoke = .30 + .70 * smoothstep(-.35, .55, sin(a * 7. + w * 2.6)); c *= spoke;
      float lit = step(.34, h) * (.25 + .75 * pow(hash2(id + floor(uTime * (.4 + h * 2.) + h * 9.)), 2.)) * mix(spoke, 1., .3);
      vec3 ink = mix(mix(vec3(.62,.72,.76), vec3(.9,.58,.26), step(.72, hash2(id + 9.))), vec3(1.5,.52,.11), hot);
      c += ink * digit(f, step(.5, hash2(id + floor(uTime * h * 1.5)))) * lit * .85;
      c += vec3(1.,.36,.07) * hot * (.10 + .5 * pow(vnoise(vec2(a * 5., v * 7. + uTime * 3.)), 3.));
      gl_FragColor = vec4(c, 1.); }`, { side: THREE.DoubleSide }));
  // Lightning around the throat
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), glow({ vertexShader: VERT, fragmentShader: HEAD + /* glsl */ `void main(){ vec2 q = vLp.xy; float r = length(q), a = atan(q.y, q.x), s = 0.;
      for(int i=0;i<4;i++){ float k = float(i); s += .16 / (.12 + abs(r - 15. - k * 2.6 - (vnoise(vec2(cos(a), sin(a)) * (3. + k * 2.) + uTime * (${calm ? '.2' : '1.1'} + k * .3) + k * 9.) - .5) * 9.)); }
      gl_FragColor = vec4(vec3(.72,.86,1.) * s * .75 * smoothstep(44., 24., r) * smoothstep(5., 13., r), 1.); }` })); rim.position.z = -262;
  // The sheet winds down the wall
  const N = 420, pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let i = 0; i <= N; i++) { const k = i / N, z = -6 - k * 296, r = (FUNNEL.r + z / FUNNEL.slope) * .74, a = 2.5 + Math.pow(k, 1.5) * 8.2, w = r * .52; for (const e of [-1, 1]) { const b = a + e * .12, rr = r + e * w * .35; pos.push(Math.cos(b) * rr, Math.sin(b) * rr, z - e * w * .55); uv.push((e + 1) / 2, k); } if (i < N) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(ix); sg.computeVertexNormals();
  const sheet = new THREE.Mesh(sg, paint(/* glsl */ `uniform sampler2D tCode; void main(){ float k = vUv.y; vec3 t = texture2D(tCode, vec2(vUv.x, -(pow(k, 1.5) * 10. - log(1. - k * .96) * 2.) + uTime * .12)).rgb; float ink = max(t.r, t.g), burn = smoothstep(.35, .95, k + (vnoise(vUv * vec2(9., 60.) - vec2(0., uTime)) - .5) * .25), edge = smoothstep(0., .03, vUv.x) * smoothstep(1., .97, vUv.x);
      vec3 c = mix(vec3(.010,.013,.016) + t * .62, vec3(1.5,.50,.10) * (ink + .16), burn) + vec3(1.,.55,.2) * (1. - edge) * .5; gl_FragColor = vec4(c, 1.); }`, { side: THREE.DoubleSide, uniforms: { tCode: { value: codeSheet() } } }));
  g.add(cone, rim, sheet); return g;
}

/** 2. A hall where every moment is stretched into a line, and the pictures stay whole. */
function hall(light: boolean): { group: THREE.Group; load(max: number): Promise<void> } {
  const g = new THREE.Group(), L = HALL.length, H = HALL.half, TONE = /* glsl */ `
    vec3 tone(float z){ float q = clamp(-z / ${L.toFixed(1)}, 0., 1.); return mix(mix(vec3(.95,.44,.15), vec3(.16,.42,1.), smoothstep(.28,.62,q)), vec3(.85,.95,1.), smoothstep(.74,1.,q)); }
    vec3 finish(vec3 c, vec3 wp){ float far = 1. - exp(-length(wp - cameraPosition) * .0021), left = max(${L.toFixed(1)} + wp.z, 0.); return mix(c, tone(wp.z - 120.) * .075, far) + vec3(.8,.92,1.) * exp(-left * .0062) * .8; }`;
  const wall = (half: number, open: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(half * 2, half * 2, L + 200, 1, 1, 1).translate(0, 0, -L / 2 + 100), paint(TONE + /* glsl */ `
      void main(){ float side = abs(vN.x) > .5 ? sign(vN.x) * 40. + 90. : sign(vN.y) * 40. + 260., x = abs(vN.x) > .5 ? vWp.y : vWp.x; if(abs(vN.z) > .5){ gl_FragColor = vec4(vec3(.8,.92,1.) * ${open > .5 ? '0.' : '.8'}, 1.); return; }
        float lod = smoothstep(.25, 1.2, fwidth(x)), s = 0.; vec3 c = vec3(0.);
        for(int i=0;i<3;i++){ float k = float(i), w = k < .5 ? 4.6 : k < 1.5 ? 1.35 : .42, id = floor(x / w + side), h = hash2(vec2(id, side + k * 7.)), run = vnoise(vec2(id * 7.3 + side, vWp.z * (.006 + h * .022) + uTime * (.12 + h * .3))), b = smoothstep(.42, .95, run) * (.25 + h * h * 1.2);
          float f = fract(x / w + side); b *= smoothstep(0., .12, f) * smoothstep(1., .88, f); vec3 hue = mix(vec3(1.), .55 + .55 * cos(6.283 * (h * 1.7 + vec3(0.,.33,.62))), .42); c += tone(vWp.z) * hue * b * mix(1., .55, k * .5 * lod); }
        c *= .21; float bay = abs(fract(vWp.z / 26.) - .5) * 26.; c += tone(vWp.z) * smoothstep(.5, .1, bay) * .16;
        gl_FragColor = vec4(${open > .5 ? `finish(c, vWp) * smoothstep(.46, .62, vnoise(vec2(floor(x / 9.) * 5. + side, floor(vWp.z / 26.) * 3.7)))` : 'finish(c, vWp)'}, 1.); }`, { side: THREE.BackSide, ...(open > .5 ? { transparent: true, depthWrite: false, ...MAX } : {}) })); m.frustumCulled = false; return m; };
  g.add(wall(H * 1.75, 0), wall(H, 1));
  // Threads along the hall, and frames across it: the lattice you could reach through
  const r = rng(77), count = light ? 260 : 620, frames = Math.floor(L / 26), rod = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paint(TONE + 'void main(){ float p = pow(.5 + .5 * sin(vWp.z * .03 + uTime * 3. + vWp.x + vWp.y * 1.7), 12.); gl_FragColor = vec4(finish(tone(vWp.z) * (.16 + p * .9), vWp), 1.); }'), count + frames * 8), m = new THREE.Matrix4(); let n = 0;
  const put = (x: number, y: number, z: number, a: number, b: number, c: number) => rod.setMatrixAt(n++, m.makeScale(a, b, c).setPosition(x, y, z));
  for (let i = 0; i < count; i++) { const side = Math.floor(r() * 4), a = (r() * 2 - 1) * H * 1.4, b = 27 + Math.pow(r(), .7) * 34, len = 30 + r() * 200, t = .06 + r() * .16; put(side < 2 ? (side ? b : -b) : a, side < 2 ? a : side === 2 ? b : -b, -r() * L, t, t, len); }
  for (let i = 0; i < frames; i++) for (const s of [-1, 1]) for (const q of [H, H * 1.55]) { put(s * q, 0, -i * 26, .3, q * 2, .3); put(0, s * q, -i * 26, q * 2, .3, .3); }
  rod.frustumCulled = false; g.add(rod);
  // The pictures, each one trailing its own edges back through time
  const all = [...paintings.map((p) => ({ src: p.src, k: p.w / p.h })), ...projects.map((p) => ({ src: p.shot, k: 1.6 })), { src: 'shots/award.webp', k: 1 }], order: typeof all = []; for (let i = 0; i < 11; i++) { order.push(all[i]); if (i % 2) { const e = all[11 + (i - 1) / 2]; if (e) order.push(e); } }
  const none = new THREE.DataTexture(new Uint8Array([20, 12, 8, 255]), 1, 1); none.needsUpdate = true; const frame = new THREE.PlaneGeometry(1, 1), mats: { src: string; mats: THREE.ShaderMaterial[]; mesh: THREE.Group }[] = [];
  const TUBE = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -.5);
  order.forEach((p, i) => {
    const h = Math.min(24, 21 / p.k), w = h * p.k, s = i % 2 ? 1 : -1, o = new THREE.Group(), tPic = { value: none as THREE.Texture };
    const pic = paint(`uniform sampler2D tPic; ${TONE} void main(){ gl_FragColor = vec4(finish(texture2D(tPic, vUv).rgb * .55, vWp), 1.); }`, { uniforms: { tPic } });
    const trail = paint(`uniform sampler2D tPic; ${TONE} void main(){ if(abs(vN.z) > .5) discard; vec2 e = clamp(vLp.xy + .5, .012, .988); float k = -vLp.z; vec3 c = texture2D(tPic, e).rgb * (.75 + .5 * vnoise(vec2((e.x + e.y) * 60., k * 9.))) * exp(-k * 2.6) * .6; gl_FragColor = vec4(finish(c, vWp) * smoothstep(1., .7, k), 1.); }`, { side: THREE.DoubleSide, transparent: true, depthWrite: false, ...MAX, uniforms: { tPic } });
    const a = new THREE.Mesh(frame, pic), b = new THREE.Mesh(TUBE, trail); a.scale.set(w, h, 1); b.scale.set(w, h, 95); o.add(a, b); o.position.set(s * (13.5 + w / 2), Math.sin(i * 2.4) * 7, -190 - i * ((L - 520) / order.length)); g.add(o); mats.push({ src: p.src, mats: [pic, trail], mesh: o });
  });
  return { group: g, async load(max) {
    const l = new THREE.TextureLoader(); await Promise.all(mats.map(async (q) => { try { const t = await l.loadAsync(`./${q.src}`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, max); for (const m of q.mats) m.uniforms.tPic.value = t; } catch { q.mesh.visible = false; } }));
  } };
}

/** 3. Red space: one person on a rope, above a station, and a ship made of thread far away. */
function red(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(41);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 32), paint(/* glsl */ `void main(){ vec3 d = normalize(vWp - cameraPosition); vec2 p = d.xy * 1.5 / (.55 + abs(d.z)); float a = fbm(p * 1.7 + 3.), n = fbm(p * 2.2 + a * 2.4 + uTime * .006), f = fbm(p * 7. + n * 3.);
      float body = smoothstep(.40, .74, n), core = exp(-dot(p - vec2(-.25,.22), p - vec2(-.25,.22)) * 2.2);
      vec3 c = vec3(.007,.001,.002) + vec3(.17,.009,.007) * body * (.35 + f) + vec3(.95,.13,.045) * pow(body, 3.) * core * 1.1 + vec3(1.,.42,.16) * pow(core, 5.) * .34; c *= .20 + .65 * smoothstep(.28,.55,f);
      gl_FragColor = vec4(c, 1.); }`, { side: THREE.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -5;
  const n = light ? 900 : 2400, p = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 3] = (r() - .5) * 900; p[i * 3 + 1] = (r() - .5) * 560; p[i * 3 + 2] = 60 - r() * 1700; s[i * 2] = .5 + Math.pow(r(), 7) * 7; s[i * 2 + 1] = r(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const stars = new THREE.Points(sg, glow({ uniforms: { uPx: { value: 800 } }, vertexShader: 'attribute vec2 aS; uniform float uPx, uTime; varying float vB, vR; void main(){ vec4 q = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * q; float z = max(-q.z, 1.), size = aS.x * uPx * .55 / z; gl_PointSize = clamp(size, 1.6, 46.); vR = smoothstep(5., 16., size); vB = (.55 + .45 * sin(uTime * (.4 + aS.y) + aS.y * 40.)) * smoothstep(3., 26., z) * mix(1., .16, vR); }',
    fragmentShader: 'varying float vB, vR; void main(){ float d = length(gl_PointCoord - .5) * 2.; float dot_ = exp(-d * d * 5.) * 1.3, ring = smoothstep(1., .9, d) * (.5 + .7 * smoothstep(.6, .92, d)); gl_FragColor = vec4(mix(vec3(1.5,1.05,.85), vec3(1.,.16,.09), vR) * mix(dot_, ring, vR) * vB * step(d, 1.), 1.); }' })); stars.frustumCulled = false;
  // Everything solid here is lit from behind by the red, with one cold edge
  const dark = (extra = '') => paint(/* glsl */ `void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vWp); float rim = pow(max(1. - max(dot(n, v), 0.), 0.), 2.4), back = max(dot(n, normalize(vec3(-.35,.5,-.8))), 0.), key = max(dot(n, normalize(vec3(.8,.35,.5))), 0.); vec3 c = vec3(.006,.005,.006) + vec3(1.,.15,.06) * (back * .16 + rim * .30) + vec3(.55,.75,.85) * key * .045; ${extra} gl_FragColor = vec4(c, 1.); }`);
  const cyl = (rad: number, l: number, x: number, y: number, z: number, along = true) => { const c = new THREE.CylinderGeometry(rad, rad, l, 18); if (along) c.rotateZ(Math.PI / 2); return c.translate(x, y, z); }, box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const st: THREE.BufferGeometry[] = [cyl(6, 90, 0, 0, 0), cyl(8.5, 22, -30, 0, 0), cyl(8.5, 16, 14, 0, 0), cyl(5, 46, 0, 12, 0, false), cyl(7, 10, 0, 30, 0, false), box(3, 3, 190, 30, 0, 0), box(3, 3, 150, -48, 0, 0)];
  for (const [x, k] of [[30, 90], [-48, 70]] as const) for (const e of [-1, 1]) for (const f of [-1, 1]) st.push(box(26, .8, 46, x + f * 16, 0, e * (k - 14)));
  for (let i = 0; i < 26; i++) st.push(box(2 + r() * 4, 2 + r() * 4, 2 + r() * 6, -40 + r() * 76, (r() - .5) * 14, (r() - .5) * 14));
  const station = new THREE.Mesh(mergeGeometries(st.map((q) => q.index ? q.toNonIndexed() : q)), dark(`vec2 w = vLp.xz * .45; c += vec3(1.,.62,.30) * step(.93, hash2(floor(w))) * step(abs(vLp.y), 8.) * step(length(vLp.xz - vec2(-8.,0.)), 42.) * step(.3, fract(w.x)) * step(.3, fract(w.y)) * .8; if(abs(vLp.z) > 40.) c += vec3(.9,.14,.05) * step(.93, max(fract(vLp.x * .25), fract(vLp.z * .25))) * .12;`)); station.position.set(-46, -46, -485); station.rotation.set(.32, .5, .12); station.name = 'station';
  const suit = mergeGeometries([solid(STAND), new THREE.SphereGeometry(.23, 18, 14).translate(0, 1.66, 0), new THREE.CapsuleGeometry(.20, .42, 4, 10).translate(-.12, 1.2, .24), new THREE.CapsuleGeometry(.20, .42, 4, 10).translate(.12, 1.2, .24)].map((q) => q.index ? q.toNonIndexed() : q)); suit.translate(0, -1, 0);
  const man = new THREE.Mesh(suit, dark()); man.scale.setScalar(7); man.position.set(-24, 30, -452); man.rotation.set(-.35, .5, .42); man.name = 'man';
  const a = new THREE.Vector3(-24, 30, -451), b = new THREE.Vector3(-44, -18, -480), rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, new THREE.Vector3(-12, 16, -455), new THREE.Vector3(-34, 2, -468), b]), 60, .14, 5), paint('void main(){ gl_FragColor = vec4(vec3(1.,.72,.55) * .55, 1.); }'));
  const far = threadShip(true); far.position.set(260, 70, -980); far.scale.setScalar(1.5);
  g.add(sky, stars, station, man, rope, far); return g;
}

/** 4. A country on the inside of a turning wheel. Nobody about; one light on. */
const BANK = (z: number) => 60 * Math.sin(z * .004) + 35 * Math.sin(z * .0097 + 1), HOME = { s: BANK(-265) + 36, z: -265 };
function land(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(9), R = LAND.r, L = LAND.length, AIR = /* glsl */ `
    const vec3 SUN = vec3(0.,0.,-1.);
    vec3 airOf(vec3 d){ float s = max(dot(d, SUN), 0.); return mix(vec3(.030,.058,.075), vec3(.34,.20,.085), pow(s, 5.)) + vec3(.40,.19,.06) * pow(s, 60.); }
    vec3 air(vec3 c, vec3 wp){ vec3 d = wp - cameraPosition; float l = length(d); return mix(c, airOf(d / l), 1. - exp(-l * .00105)); }`;
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 128, 1, true).rotateX(Math.PI / 2), paint(AIR + /* glsl */ `
    float bank(float z){ return 60. * sin(z * .004) + 35. * sin(z * .0097 + 1.); }
    void main(){ float s = atan(vWp.x, -vWp.y) * ${R.toFixed(1)}, z = vWp.z, wob = (vnoise(vec2(s, z) * .012) - .5) * 40.;
      vec2 p = vec2(s + z * .22 + wob, z - s * .16); float row = floor(p.y / 62.); p.x += hash1(row) * 90.; float w = 74. + hash1(row + 7.) * 50.; vec2 id = vec2(floor(p.x / w), row), f = vec2(fract(p.x / w) * w, fract(p.y / 62.) * 62.); float h = hash2(id), e = min(min(f.x, w - f.x), min(f.y, 62. - f.y));
      vec3 c = h < .34 ? vec3(.030,.056,.024) : h < .56 ? vec3(.052,.068,.024) : h < .72 ? vec3(.135,.095,.034) : h < .86 ? vec3(.050,.034,.022) : vec3(.026,.050,.036);
      float px = max(fwidth(s), fwidth(z)), furrow = sin((h > .5 ? f.x : f.y) * 2.1) * (1. - smoothstep(.4, 1.4, px)); c *= .86 + .22 * furrow + .9 * (fbm(vec2(s, z) * .16) - .47) + .7 * (fbm(vec2(s, z) * .021 + 8.) - .47);
      c = mix(c, vec3(.020,.045,.022), smoothstep(2.6, .6, e + (vnoise(vec2(s, z) * .35) - .5) * 3.) * .7); // hedges
      float lane = abs(s - bank(z) - 52. - 9. * sin(z * .021)); c = mix(c, vec3(.15,.12,.085), smoothstep(2.6, 1.8, lane));
      float river = abs(s - bank(z)), wide = 15. + 5. * sin(z * .013); vec3 d = normalize(vWp - cameraPosition), up = normalize(vec3(-vWp.xy, 0.)); up.z += (vnoise(vec2(s * .5, z * .35 - uTime * 1.4)) - .5) * .16; vec3 q = reflect(d, normalize(up));
      c = mix(c, vec3(.085,.070,.045), smoothstep(wide + 5., wide + 1., river)); c = mix(c, airOf(q) * .75 + vec3(.004,.02,.026), smoothstep(wide + 1., wide - .5, river));
      c *= .42 + .75 * smoothstep(.38, .62, vnoise(vec2(s * .0042 + uTime * .010, z * .0042 + 5.))); // shadows of clouds
      c += vec3(1.,.50,.16) * exp(-length(vec2(s - ${HOME.s.toFixed(1)}, z - ${HOME.z.toFixed(1)})) * .085) * .55;
      gl_FragColor = vec4(air(c, vWp), 1.); }`, { side: THREE.BackSide })); ground.frustumCulled = false;
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 64), paint(AIR + `void main(){ float q = length(vLp.xy); vec3 c = airOf(normalize(vWp - cameraPosition)) + vec3(1.,.62,.28) * (exp(-q * .017) * .75) + vec3(1.,.86,.62) * smoothstep(48., 42., q) * 1.5; gl_FragColor = vec4(c, 1.); }`)); cap.position.z = -L / 2 + 1;
  const back = new THREE.Mesh(new THREE.CircleGeometry(R, 32), paint(AIR + 'void main(){ gl_FragColor = vec4(airOf(vec3(0.,0.,1.)), 1.); }')); back.position.z = L / 2 - 1; back.rotation.y = Math.PI;
  const cloud = new THREE.Mesh(new THREE.CylinderGeometry(R - 150, R - 150, L, 64, 1, true).rotateX(Math.PI / 2), paint(AIR + /* glsl */ `void main(){ vec2 p = vec2(atan(vWp.x, -vWp.y) * 270., vWp.z) * .0075; p.x *= .7; float n = fbm(p + vec2(uTime * .012, 0.)), k = smoothstep(.50, .74, n); float near = smoothstep(20., 190., length(vWp - cameraPosition)); gl_FragColor = vec4(air(mix(vec3(.10,.115,.125), vec3(.40,.27,.15), smoothstep(.5,.8,n)), vWp), k * .62 * near); }`, { side: THREE.DoubleSide, transparent: true, depthWrite: false })); cloud.frustumCulled = false; cloud.renderOrder = 3;
  // Houses and trees stand on the inside, so their "up" is the middle of the wheel
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  const place = (o: THREE.InstancedMesh, i: number, s: number, z: number, spin: number, k: number, tall = 1) => { const a = s / R; q.setFromAxisAngle(Z, a).multiply(turn.setFromAxisAngle(Y, spin)); o.setMatrixAt(i, m.compose(at.set(Math.sin(a) * R, -Math.cos(a) * R, z), q, size.set(k, k * tall, k))); };
  const roof = new THREE.CylinderGeometry(0, 7.4, 4, 4).rotateY(Math.PI / 4).scale(1, 1, 1.3).translate(0, 8, 0), house = mergeGeometries([new THREE.BoxGeometry(9, 6, 12).translate(0, 3, 0), roof].map((x) => x.toNonIndexed())), lit = /* glsl */ `vec3 n = normalize(vN), up = normalize(vec3(-vWp.xy, 0.)); float day = .34 + .30 * max(dot(n, up), 0.) + .75 * max(dot(n, normalize(vec3(0.,0.,-1.) + up * .55)), 0.);`;
  const walls = (home: boolean) => paint(AIR + `void main(){ ${lit} vec3 c = vLp.y > 6.02 ? vec3(.17,.105,.085) : vec3(.42,.38,.32); vec2 w = vec2(abs(n.z) > .5 ? vLp.x : vLp.z, vLp.y); float pane = step(vLp.y, 6.) * step(abs(fract(w.x / 4.) - .5), .17) * step(abs(w.y - 3.1), 1.); c = mix(c * day * .62, ${home ? 'vec3(2.4,1.25,.42)' : 'vec3(.03,.045,.05)'}, pane); gl_FragColor = vec4(air(c, vWp), 1.); }`);
  const many = light ? 420 : 1000, houses = new THREE.InstancedMesh(house, walls(false), many), towns = Array.from({ length: 34 }, () => [(r() - .5) * 2 * Math.PI * R, (r() - .5) * (L - 200)]); let i = 0;
  while (i < many) { const t = towns[Math.floor(r() * towns.length)], far = Math.sqrt(-2 * Math.log(1 - r() * .98)) * 46, a = r() * 6.28, s = t[0] + Math.cos(a) * far, z = t[1] + Math.sin(a) * far; if (Math.abs(s - BANK(z)) < 32 || Math.abs(z) > L / 2 - 20 || Math.hypot(s - HOME.s, z - HOME.z) < 190) continue; place(houses, i++, s, z, Math.round(r() * 3) * 1.57 + r() * .3, .7 + r() * .6); }
  const leaves = mergeGeometries([new THREE.CylinderGeometry(.35, .6, 4, 5).translate(0, 2, 0), new THREE.IcosahedronGeometry(3.4, 1).scale(1, 1.25, 1).translate(0, 7, 0), new THREE.IcosahedronGeometry(2.3, 1).translate(1.9, 5.6, .8)].map((x) => (x.index ? x.toNonIndexed() : x)).map((x) => { x.deleteAttribute('uv'); return x; })), woods = light ? 1500 : 4600;
  const trees = new THREE.InstancedMesh(leaves, paint(AIR + `void main(){ ${lit} float h = vnoise(vWp.xz * .02 + 7.); vec3 c = vLp.y < 3.4 ? vec3(.06,.04,.03) : mix(vec3(.018,.036,.016), vec3(.075,.050,.015), smoothstep(.45,.75,h)); gl_FragColor = vec4(air(c * day * 1.1 * (.55 + vLp.y * .075), vWp), 1.); }`), woods); let k = 0;
  while (k < woods) { const z = (r() - .5) * (L - 60), nearRiver = r() < .42, s = nearRiver ? BANK(z) + (r() < .5 ? -1 : 1) * (24 + r() * r() * 34) : (r() - .5) * 2 * Math.PI * R; if (!nearRiver && Math.sin(s * .021 + 1) * Math.sin(z * .017) < .25) continue; if (Math.hypot(s - HOME.s, z - HOME.z) < 24 || Math.abs(s - BANK(z)) < 22) continue; place(trees, k++, s, z, r() * 6, .7 + r() * 1.0, .85 + r() * .5); }
  const home = new THREE.InstancedMesh(house, walls(true), 1); place(home, 0, HOME.s, HOME.z, .4, 1.15);
  for (const o of [houses, trees, home]) o.frustumCulled = false; g.add(ground, cap, back, houses, trees, home, cloud); return g;
}

/** 5. The end of everything: what is left moves apart, faster and faster, until there is one point of light. */
function end(light: boolean): THREE.Group {
  const g = new THREE.Group(), r = rng(106), lanes = light ? 260 : 520, per = light ? 60 : 110, p: number[] = [], s: number[] = [];
  for (let i = 0; i < lanes; i++) { const a = r() * 6.283, d = 5 + Math.pow(r(), 0.6) * 150, bright = i < 6 ? 1 : 0, phase = r(); for (let j = 0; j < per; j++) { const w = (1 - bright) * (r() - 0.5) * 2.6; p.push(Math.cos(a) * d + w, Math.sin(a) * d + (1 - bright) * (r() - 0.5) * 2.6, ((j + phase) / per) * 900); s.push(bright, r()); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2));
  const dust = new THREE.Points(q, glow({ uniforms: { uPx: { value: 800 } }, vertexShader: 'attribute vec2 aS; uniform float uPx; varying float vA, vB; varying vec3 vC; void main(){ float k = -cameraPosition.z / 900., z = 900. - mod(position.z + cameraPosition.z * (1. + k), 900.); vec4 m = viewMatrix * vec4(position.xy * (1. + k * k * 5.), cameraPosition.z - z, 1.); gl_Position = projectionMatrix * m; float size = uPx * (.22 + aS.x * .42 + aS.y * aS.y * .16) / max(z, 1.); gl_PointSize = clamp(size, 1.5, 34.); vB = aS.x; float gone = smoothstep(.52, .76, k + aS.y * .10); vA = (.26 + .5 * aS.x) * smoothstep(900., 500., z) * smoothstep(2., 26., z) * (1. - gone) * min(1., .5 + size * .3); vC = mix(vec3(.82,.88,1.), vec3(1.,.72,.45), step(.82, aS.y)); }', fragmentShader: 'varying float vA, vB; varying vec3 vC; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float d = length(q); float s = exp(-d * d * 7.) + vB * exp(-q.x * q.y * 160.) * smoothstep(1., .0, d) * .6; gl_FragColor = vec4(vC * s * vA * step(d, 1.), 1.); }' })); dust.frustumCulled = false;
  const last = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow({ depthTest: false, vertexShader: 'varying vec2 vUv; varying float vK; void main(){ vUv = position.xy; vK = -cameraPosition.z / 900.; vec4 v = viewMatrix * vec4(cameraPosition + vec3(0., 0., -500.), 1.); v.y += 42. * smoothstep(.6, .9, vK); v.xy += position.xy * 60.; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 vUv; varying float vK; uniform float uTime; void main(){ float r = length(vUv), k = smoothstep(.55, .85, vK); vec3 c = vec3(.75,.86,1.) * (exp(-r * 120.) * 6. + exp(-r * 14.) * .16 + exp(-abs(vUv.x) * abs(vUv.y) * 5200.) * exp(-r * 7.) * .7); gl_FragColor = vec4(c * mix(.12, 1., k) * (.94 + .06 * sin(uTime * 2.)), 1.); }' })); last.frustumCulled = false;
  g.add(dust, last); return g;
}

export interface Trip { scene: THREE.Scene; ready: Promise<void>; show(leg: LegId): void; update(dt: number, time: number): void }
export function makeTrip(renderer: THREE.WebGLRenderer, camera: THREE.Camera, environment: THREE.Texture | null, light: boolean, calm: boolean): Trip {
  const scene = new THREE.Scene(); scene.environment = environment;
  // The same kinds of light as the city, so the car's materials do not have to be built again
  const a = new THREE.DirectionalLight('#ff9a4a', .55), b = new THREE.DirectionalLight('#58d6d0', .34), sky = new THREE.HemisphereLight('#35505c', '#3a1c0c', .9); a.position.set(.3, .55, -1); b.position.set(-.6, .5, .8); scene.add(a, b, sky);
  const time = hall(light), worlds: Record<LegId, THREE.Group> = { fall: fall(calm), time: time.group, red: red(light), world: land(light), end: end(light) }; for (const l of LEGS) scene.add(worlds[l.id]);
  const LIGHT: Record<LegId, [string, number, string, number]> = { fall: ['#ff8a3a', 1.1, '#a9c4d0', .7], time: ['#ffb070', 1.2, '#5a8cff', .8], red: ['#ff3a20', 1.6, '#9fc4d8', .5], world: ['#ffc98a', 2.2, '#8fb8c4', 1.1], end: ['#cfe0ff', .5, '#8fb0d8', .35] };
  // Shaders are made for the target they are drawn to: compile them against one like the composer's
  const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), was = renderer.getRenderTarget(); renderer.setRenderTarget(t); const built = renderer.compileAsync(scene, camera); renderer.setRenderTarget(was);
  const man = worlds.red.getObjectByName('man')!, spin = worlds.red.getObjectByName('station')!;
  return {
    scene, ready: Promise.all([built, time.load(renderer.capabilities.getMaxAnisotropy())]).then(() => t.dispose()),
    show(leg) { for (const l of LEGS) worlds[l.id].visible = l.id === leg; const [c0, i0, c1, i1] = LIGHT[leg]; a.color.set(c0); a.intensity = i0; b.color.set(c1); b.intensity = i1; },
    update(dt, now) { man.rotation.z = .42 + Math.sin(now * .22) * .10; man.rotation.y += dt * .035; spin.rotation.x = .32 + Math.sin(now * .05) * .02; },
  };
}

/** Where the car is and where it points at this moment. */
export function carAt(leg: LegId, k: number, lean: { x: number; y: number }, out: { at: V3; pitch: number; yaw: number }) {
  const p = pathOf(leg, k), q = pathOf(leg, Math.min(1, k + .012)), l = Math.max(Math.abs(q.z - p.z), .01);
  out.at.x = p.x + lean.x; out.at.y = p.y + lean.y; out.at.z = p.z; out.pitch = Math.atan2(q.y - p.y, l); out.yaw = Math.atan2(q.x - p.x, l); return out;
}
