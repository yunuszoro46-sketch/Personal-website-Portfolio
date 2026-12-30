import * as THREE from 'three';
import { ARTS, normalOf, type Art } from '../core/gallery';
import { clamp, rng, type V3 } from '../core/math';
import { HAZE, NOISE, glow, hazy, shared } from './atmosphere';

/** Yunus's paintings, shown tower-sized on screens of lit slats. Each one wakes in its own way when the car comes near. */

const TOOLS = /* glsl */ `
uniform sampler2D tArt, tTwo, tThree; uniform float uTime, uNear, uAspect; uniform vec2 uLook;
varying vec2 vUv; varying vec3 vWp;
vec3 tex(vec2 p){ return texture2D(tArt, clamp(p, .002, .998)).rgb; }
/* An iris that slides toward the car. */
void eye(inout vec2 uv, vec2 c, float r){ vec2 d = (uv - c) * vec2(uAspect, 1.); float k = smoothstep(r, r * .15, length(d)); uv -= uLook * vec2(1. / uAspect, 1.) * r * .42 * k * (.25 + .75 * uNear); }
mat2 turn(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
`;
/** GLSL per painting: starts from `uv`, leaves the colour in `c`; `L` adds light of its own. */
const WAKE: Record<string, string> = {
  // The water moves, the red sky drifts, the moon breathes, the eyes in the rock look at you
  cliff: `eye(uv, vec2(.581,.206), .055); eye(uv, vec2(.77,.093), .055); float w = smoothstep(.47,.38,vUv.y) * (1. - uNear * .4);
    uv += w * vec2(.006 * sin(vUv.y * 90. + uTime * 1.6), .003 * sin(vUv.x * 40. - uTime));
    float s = smoothstep(.70,.82,vUv.y); uv.x += s * .010 * sin(vUv.y * 30. + uTime * .35); uv.y += s * .006 * (vnoise(vUv * 9. + uTime * .12) - .5);
    c = tex(uv); float m = length((vUv - vec2(.068,.944)) * vec2(uAspect, 1.)); L = vec3(1.,.55,.38) * exp(-m * 13.) * (.55 + .35 * sin(uTime * .8)) + c * s * .5;`,
  // The river runs out of the picture
  river: `float r = smoothstep(.62,.45,vUv.x) * smoothstep(.34,.08,vUv.y); uv += r * vec2(.008 * sin(vUv.y * 60. + uTime * 2.4), .016 * (vnoise(vec2(vUv.x * 26., vUv.y * 9. + uTime * 1.4)) - .5));
    eye(uv, vec2(.28,.55), .06); c = tex(uv); float tear = smoothstep(.36,.30,vUv.x) * smoothstep(.55,.50,vUv.y) * smoothstep(.2,.3,vUv.y);
    float run = pow(vnoise(vec2(vUv.x * 38., vUv.y * 7. + uTime * .9)), 5.); L = c * (tear * run * 7. + r * run * 5.);`,
  // Wind in the feathers, and two eyes that never leave the car
  crow: `float k = smoothstep(.1,.5,distance(vUv, vec2(.67,.677))); uv += k * .007 * vec2(sin(vUv.y * 50. + uTime * 2.), sin(vUv.x * 44. - uTime * 1.5)); eye(uv, vec2(.354,.686), .05); eye(uv, vec2(.67,.677), .085);
    c = tex(uv); float red = smoothstep(.08,.3, c.r - max(c.g, c.b)); L = c * red * (1.4 + sin(uTime * 3.)) + c * exp(-distance(vUv, vec2(.67,.677)) * 12.) * uNear * 2.;`,
  // It melts while nobody looks and pulls itself together for you
  mask: `float a = (1. - uNear) * .055 + .006; vec2 q = vec2(fbm(vUv * 3.4 + uTime * .07), fbm(vUv * 3.4 + 40. - uTime * .06)) - .47; uv += q * a * 2.4; uv.y += a * .9 * vnoise(vec2(vUv.x * 13., uTime * .15)) * smoothstep(1.,.1,vUv.y);
    eye(uv, vec2(.54,.51), .05); eye(uv, vec2(.73,.61), .05); c = tex(uv); L = c * (.25 + .3 * sin(uTime * .6 + vUv.y * 6.));`,
  // Everything turns around the white sun
  swirl: `vec2 d = (vUv - vec2(.81,.74)) * vec2(uAspect,1.); float R = length(d), away = smoothstep(.05,.22,distance(vUv, vec2(.61,.46)));
    d = turn((.05 + .13 * (1. - uNear)) * sin(uTime * .32 - R * 9.) * away * smoothstep(1.1,.2,R)) * d; uv = vec2(.81,.74) + d / vec2(uAspect,1.); c = tex(uv);
    L = vec3(1.,.96,.86) * exp(-R * 15.) * (1.1 + .3 * sin(uTime * 1.3)) + c * pow(max(sin(R * 46. - uTime * 1.6), 0.), 6.) * .7 * away;`,
  // A little wind
  poppies: `float s = smoothstep(.05,.5,vUv.y); uv.x += .010 * s * sin(uTime * .9 + vUv.y * 7. + vUv.x * 3.); c = tex(uv); float red = smoothstep(.10,.35, c.r - max(c.g, c.b)); L = c * red * (.9 + .5 * sin(uTime * 1.1 + vUv.x * 12.));`,
  // Broken glass that finds its places as you arrive
  shards: `vec2 g = vUv * vec2(7. * uAspect, 7.); vec2 id = floor(g), f = fract(g); float up = step(f.x, f.y), h = hash2(id + up * 31.), away = 1. - uNear, t = smoothstep(h * .6, h * .6 + .4, away);
    vec2 cen = (id + mix(vec2(.66,.33), vec2(.33,.66), up)) / vec2(7. * uAspect, 7.), o = vec2(hash2(id + 3. + up) - .5, hash2(id + 9. + up) - .5);
    uv = cen + turn(t * (h - .5) * 2.6 + .03 * sin(uTime * .7 + h * 30.)) * (uv - cen) + o * t * .30; c = tex(uv);
    float edge = min(min(up > .5 ? f.x : f.y, up > .5 ? 1. - f.y : 1. - f.x), abs(f.x - f.y) * .7); L = c * t * (.3 + .8 * step(.8, fract(h * 9. + uTime * .13))) + vec3(.5,.8,.9) * smoothstep(.03,.0,edge) * t * .35; c *= 1. - .5 * t * step(.75, h);`,
  // One drawing at three ages. It keeps growing up and starting over
  scroll: `float T = uTime * .05, n = fbm(vUv * vec2(4., 11.)) * .75 + (1. - vUv.y) * .25, a = smoothstep(.1,.30,fract(T)), b = smoothstep(.36,.56,fract(T)), z = smoothstep(.93,1.,fract(T));
    float e1 = smoothstep(n - .06, n + .02, a * 1.1), e2 = smoothstep(n - .06, n + .02, b * 1.1);
    if(b > .9){ eye(uv, vec2(.525,.922), .030); eye(uv, vec2(.71,.565), .030); eye(uv, vec2(.32,.40), .028); eye(uv, vec2(.245,.244), .028); eye(uv, vec2(.695,.269), .028); eye(uv, vec2(.435,.111), .028); }
    vec3 A = texture2D(tTwo, uv).rgb, B = texture2D(tThree, uv).rgb, C = tex(uv); c = mix(mix(A, B, e1), C, e2); c = mix(c, A, z);
    float burn = e1 * (1. - e1) + e2 * (1. - e2); L = vec3(1.,.55,.22) * burn * 5. * (1. - z);`,
};

const VERT = `varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export interface Gallery { group: THREE.Group; load(): Promise<void>; update(dt: number, car: V3, near: string | null): void }

export function makeGallery(light: boolean, anisotropy: number): Gallery {
  const group = new THREE.Group(), blank = new THREE.DataTexture(new Uint8Array([12, 12, 14, 255]), 1, 1); blank.needsUpdate = true;
  const pics: { a: Art; near: THREE.IUniform<number>; look: THREE.IUniform<THREE.Vector2>; maps: Record<string, THREE.IUniform> }[] = [];
  const steel = hazy(new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.6, metalness: 0.7 })), frames: THREE.Matrix4[] = [], bulbs: number[] = [];
  for (const a of ARTS) {
    const near = { value: 0 }, look = { value: new THREE.Vector2() }, maps = { tArt: { value: blank as THREE.Texture }, tTwo: { value: blank as THREE.Texture }, tThree: { value: blank as THREE.Texture } };
    pics.push({ a, near, look, maps }); if (!a.wall) continue;
    const g = new THREE.Group(), n = normalOf(a); g.position.set(a.x, a.y, a.z); g.rotation.y = a.yaw; g.updateMatrixWorld(); group.add(g);
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), new THREE.ShaderMaterial({
      uniforms: { ...shared, ...maps, uNear: near, uLook: look, uAspect: { value: a.w / a.h } }, vertexShader: VERT,
      fragmentShader: `${TOOLS}${NOISE}${HAZE} void main(){ vec2 uv = vUv; vec3 c = vec3(0.), L = vec3(0.); { ${WAKE[a.id]} }
        // Lit slats: seen as lines from close by, as one picture from far away
        vec2 m = vUv * vec2(${a.w.toFixed(1)}, ${a.h.toFixed(1)}); float fw = fwidth(m.y / .42), s = abs(fract(m.y / .42) - .5) * 2., post = abs(fract(m.x / 5.2) - .5) * 5.2;
        float slat = mix(.35 + .95 * smoothstep(.95,.5,s), .92, smoothstep(.25,.7,fw)); c *= slat * mix(.86, 1., smoothstep(.04,.12,post));
        float sweep = exp(-pow((vUv.y - fract(uTime * .045) * 1.4 + .2) * 26., 2.)); c = c * (.50 + .28 * uNear) + c * sweep * .5 + L * slat * (.5 + .5 * uNear);
        gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`,
    })));
    // Its colours spill over the wall and onto the ground
    const spill = (w: number, h: number, power: number, lod: number) => glow({
      uniforms: { tArt: maps.tArt, uNear: near }, vertexShader: VERT, side: THREE.DoubleSide,
      fragmentShader: `uniform sampler2D tArt; uniform float uNear; varying vec2 vUv; varying vec3 vWp; void main(){ vec2 q = (vUv - .5) * vec2(${w.toFixed(2)}, ${h.toFixed(2)}); vec2 o = max(abs(q) - .5, 0.); vec3 c = textureLod(tArt, clamp(q + .5, .06, .94), ${lod.toFixed(1)}).rgb;
        float e = exp(-length(o) * 6.) * smoothstep(${(w / 2 - 0.5).toFixed(2)}, 0., max(o.x, o.y)); gl_FragColor = vec4(c * e * ${power} * (.7 + .6 * uNear) * exp(-length(vWp - cameraPosition) * .0016), 1.); }`,
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(a.w * 2, a.h * 2), spill(2, 2, 0.22, 6)); halo.position.z = -0.35; halo.renderOrder = -1; g.add(halo);
    if (a.y - a.h / 2 < 40) { const pool = new THREE.Mesh(new THREE.PlaneGeometry(a.w * 2, 44), spill(2, 1.4, 0.13, 7)); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.14 - a.y, 17); g.add(pool); }
    const put = (w: number, h: number, d: number, x: number, y: number, z: number) => frames.push(g.matrixWorld.clone().multiply(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z)));
    for (const s of [-1, 1]) { put(0.7, a.h + 1.4, 1.6, s * (a.w / 2 + 0.35), 0, -0.4); put(a.w + 1.4, 0.7, 1.6, 0, s * (a.h / 2 + 0.35), -0.4); }
    for (const s of [-1, 1]) for (let y = -a.h / 2; y <= a.h / 2; y += 2.6) { const x = s * (a.w / 2 + 0.35), z = 0.55; bulbs.push(a.x + n.z * x + n.x * z, a.y + y, a.z - n.x * x + n.z * z); }
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, frames.length); frames.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; group.add(im);
  const points = (pos: number[], extra: Record<string, [number[], number]>, vert: string, frag: string, uniforms = {}) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const [k, [v, n]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
    const p = new THREE.Points(g, glow({ uniforms: { uPx: { value: 700 }, ...uniforms }, vertexShader: vert, fragmentShader: frag })); p.frustumCulled = false; group.add(p); return p;
  };
  points(bulbs, {}, `uniform float uPx; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float s = uPx * .42 / -mv.z; vA = min(1., s / 1.6) * exp(mv.z * .0012); gl_PointSize = clamp(s, 1.6, 22.); }`,
    `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1.4,1.05,.66) * vA * smoothstep(1.,.0,d) * .9, 1.); }`);

  // The river leaves its frame, falls to the street and runs over the pavement
  const river = ARTS.find((a) => a.id === 'river')!, fall = pics.find((p) => p.a === river)!, foot = river.y - river.h / 2, wide = river.w * 0.55;
  const bend = new THREE.PlaneGeometry(wide, 1, 1, 40), bp = bend.attributes.position, run = foot + 16;
  for (let i = 0; i < bp.count; i++) { const s = (0.5 - bp.getY(i)) * run, over = Math.max(0, s - foot + 2); bp.setXYZ(i, river.x + (over ? 0.4 + over * (1 + over * 0.02) : 0.3), Math.max(0.16, foot - s), river.z - bp.getX(i) + (river.w - wide) / 2 * 1); }
  bend.computeVertexNormals();
  const water = new THREE.Mesh(bend, glow({ side: THREE.DoubleSide, uniforms: { tArt: fall.maps.tArt, uNear: fall.near }, vertexShader: VERT,
    fragmentShader: `uniform sampler2D tArt; uniform float uTime, uNear; varying vec2 vUv; varying vec3 vWp; ${NOISE} void main(){ float y = (1. - vUv.y) * ${run.toFixed(1)}; vec3 c = textureLod(tArt, vec2(vUv.x * .55, .03 + .10 * vnoise(vec2(vUv.x * 9., y * .1 - uTime * .5))), 3.).rgb;
      float n = vnoise(vec2(vUv.x * 46., y * .30 - uTime * 2.1)) * vnoise(vec2(vUv.x * 17. + 9., y * .11 - uTime * 1.2)); float side = smoothstep(0.,.10,vUv.x) * smoothstep(1.,.86,vUv.x);
      gl_FragColor = vec4(c * (.25 + n * 3.4) * side * smoothstep(0.,.45,vUv.y) * (.8 + uNear) * exp(-length(vWp - cameraPosition) * .003), 1.); }` }));
  water.frustumCulled = false; group.add(water);
  // The poppies grow on the pavement under their picture
  const pop = ARTS.find((a) => a.id === 'poppies')!, r = rng(303), fp: number[] = [], fs: number[] = [];
  for (let i = 0; i < 420; i++) { const d = r() * r() * 9; fp.push(pop.x + (r() - 0.5) * (pop.w + 8), 0.35 + r() * 0.75, pop.z - 0.8 - d); fs.push(r()); }
  points(fp, { aS: [fs, 1] }, `attribute float aS; uniform float uPx, uTime; varying float vS, vA; void main(){ vS = aS; vec3 p = position; p.x += sin(uTime * .8 + aS * 30.) * .12; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * (.34 + .3 * aS) / -mv.z, 1., 60.); vA = exp(mv.z * .006) * (.6 + .4 * sin(uTime * 1.2 + aS * 50.)); }`,
    `varying float vS, vA; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float a = atan(q.y, q.x), d = length(q) / (.72 + .2 * cos(a * 4. + vS * 9.)); float c = smoothstep(1.,.5,d); gl_FragColor = vec4(mix(vec3(.9,.09,.05), vec3(.30,.02,.03), smoothstep(.45,.1,d)) * c * vA, 1.); }`);

  // The face with no wall: a cloud of light that turns to the car and lets it through
  const face = pics.find((p) => p.a.id === 'face')!, fu = { uCar: { value: new THREE.Vector3() }, uNear: face.near, uYaw: { value: 0 } };
  function cloud(img: HTMLImageElement) {
    const c = document.createElement('canvas'), h = 300, w = Math.round((h * img.width) / img.height); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, q = rng(9), pos: number[] = [], col: number[] = [], sd: number[] = [], want = light ? 11500 : 27000, a = face.a;
    for (let tries = 0; pos.length < want * 3 && tries < want * 30; tries++) {
      const u = q(), v = q(), i = (Math.floor(v * h) * w + Math.floor(u * w)) * 4; if (d[i + 3] < 200 || (u > 0.8 && v > 0.86)) continue;
      const l = (d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1) / 255; if (q() > 0.16 + l * 1.2) continue;
      pos.push((u - 0.5) * a.w, (0.5 - v) * a.h, (l - 0.4) * 5 + Math.cos((u - 0.5) * 3) * 5); col.push((d[i] / 255) ** 2.2, (d[i + 1] / 255) ** 2.2, (d[i + 2] / 255) ** 2.2); sd.push(q());
    }
    const p = points(pos, { aC: [col, 3], aS: [sd, 1] }, `attribute vec3 aC; attribute float aS; uniform vec3 uCar; uniform float uPx, uTime, uNear, uYaw; varying vec3 vC; varying float vA; ${NOISE}
      void main(){ vec3 p = position; float t = fract(uTime * .05 + aS); float loose = step(.90, aS) ; p += loose * vec3(sin(aS * 90. + t * 6.), t * 1.6 - .5, cos(aS * 70. + t * 5.)) * 5. * t; p.xy += (1. - uNear) * .5 * vec2(sin(uTime * .8 + p.y * .4), 0.);
        float s = sin(uYaw), c = cos(uYaw); vec3 w = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) + vec3(${a.x.toFixed(1)}, ${a.y.toFixed(1)}, ${a.z.toFixed(1)});
        vec3 d = w - uCar; float L = length(d); w += d / max(L, .1) * 11. * exp(-L * L / 90.);
        vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mv; float px = uPx * (.13 + .07 * aS) / -mv.z; gl_PointSize = clamp(px, 1.3, 16.); vC = aC; vA = min(1., px / 1.3) * (1. - loose * t) * (.65 + .35 * sin(uTime * 2. + position.y * 1.5)) * exp(mv.z * .0012) * smoothstep(1., 5., -mv.z); }`,
      `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4((vC * 1.7 + vec3(.015,.05,.06)) * vA * smoothstep(1.,.3,d), 1.); }`, fu);
    (p.material as THREE.ShaderMaterial).blending = THREE.CustomBlending; (p.material as THREE.ShaderMaterial).blendEquation = THREE.MaxEquation;
  }

  const loader = new THREE.TextureLoader(), get = (id: string) => loader.loadAsync(`${import.meta.env.BASE_URL}art/${id}.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t; }, () => null);
  return {
    group,
    // One after another, so the first minutes of driving stay smooth. A picture that fails to load stays dark.
    async load() {
      for (const p of pics) {
        if (p.a.id === 'face') { const t = await get('face'); if (t) { cloud(t.image as HTMLImageElement); t.dispose(); } continue; }
        if (p.a.id === 'scroll') { const [c, a, b] = [await get('scroll3'), await get('scroll1'), await get('scroll2')]; if (a && b && c) Object.assign(p.maps.tTwo, { value: a }), Object.assign(p.maps.tThree, { value: b }), Object.assign(p.maps.tArt, { value: c }); continue; }
        const t = await get(p.a.id); if (t) p.maps.tArt.value = t;
      }
    },
    update(dt, car, near) {
      for (const { a, near: u, look } of pics) {
        u.value += ((near === a.id ? 1 : 0) - u.value) * (1 - Math.exp(-dt * 1.3));
        const n = normalOf(a), dx = car.x - a.x, dz = car.z - a.z, out = Math.max(8, Math.abs(dx * n.x + dz * n.z)), k = 1 - Math.exp(-dt * 5);
        look.value.x += (clamp((dx * n.z - dz * n.x) / out, -1, 1) - look.value.x) * k; look.value.y += (clamp((car.y - a.y) / out, -1, 1) - look.value.y) * k;
      }
      fu.uCar.value.set(car.x, car.y, car.z); const to = Math.atan2(car.x - face.a.x, car.z - face.a.z); fu.uYaw.value += Math.atan2(Math.sin(to - fu.uYaw.value), Math.cos(to - fu.uYaw.value)) * (1 - Math.exp(-dt * 0.9));
    },
  };
}
