import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { CHAMBER as C, NUT } from '../core/outland';
import { HAZE, NOISE, glow, shared } from './atmosphere';

/**
 * A stone hall in the blue desert. Its ceiling is a painted night sky, its walls are gold and written full, and one
 * beam of light comes in and ends on a star. Behind it the goddess of the sky stands on a wall of her own.
 */
const VERT = 'varying vec3 vWp, vN; varying vec2 vUv; void main(){ vUv = uv; vN = normal; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
/** A flat picture from a corner `o` along `u` and `v`. */
const sheet = (o: number[], u: number[], v: number[]) => { const g = new THREE.BufferGeometry(), a = new THREE.Vector3(...u as [number, number, number]).cross(new THREE.Vector3(...v as [number, number, number])).normalize(), p = [[0, 0], [1, 0], [1, 1], [0, 1]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([i, j]) => [0, 1, 2].map((k) => o[k] + u[k] * i + v[k] * j)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => a.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

export function makeChamber(anisotropy: number) {
  const group = new THREE.Group(), a = C.x - C.long / 2, b = C.x + C.long / 2, L = C.long, H = C.h, W = C.half, z = C.z, blank = new THREE.DataTexture(new Uint8Array([20, 16, 10, 255]), 1, 1); blank.needsUpdate = true;
  const maps = { ceiling: { value: blank as THREE.Texture }, gold: { value: blank as THREE.Texture }, relief: { value: blank as THREE.Texture }, nut: { value: blank as THREE.Texture } }, awake = { value: 0 };
  // The star the beam ends on, and the slot in the wall it comes through. Both are in the painting, so the beam carries on where the paint stops
  const star = new THREE.Vector3(a + 0.365 * L, H - 0.1, z - W + 0.545 * 2 * W), slot = new THREE.Vector3(a + 0.53 * L, H - 11, z + W);
  const lit = (tex: { value: THREE.Texture }, body: string) => new THREE.ShaderMaterial({ uniforms: { ...shared, tArt: tex, uOn: awake }, vertexShader: VERT, fragmentShader: `varying vec3 vWp, vN; varying vec2 vUv; uniform sampler2D tArt; uniform float uTime, uOn; ${NOISE}${HAZE}
    vec3 thin(vec3 c){ vec3 d = vWp - cameraPosition; float l = length(d); return mix(c, hazeColor(d / l) * vec3(.75,.9,1.2), 1. - exp(-max(l - 60., 0.) * .0005)); }
    void main(){ vec3 V = normalize(cameraPosition - vWp); float fire = .88 + .12 * vnoise(vec2(uTime * 1.7, vWp.x * .05)); ${body} gl_FragColor = vec4(thin(c), 1.); }` });
  const S = `vec3(${star.x.toFixed(2)}, ${star.y.toFixed(2)}, ${star.z.toFixed(2)})`;
  group.add(new THREE.Mesh(sheet([a, H, z - W], [L, 0, 0], [0, 0, 2 * W]), lit(maps.ceiling, `vec3 t = texture2D(tArt, vec2(vUv.y, 1. - vUv.x)).rgb; float edge = min(min(vUv.x, 1. - vUv.x) * ${L}., min(vUv.y, 1. - vUv.y) * ${2 * W}.); float gilt = smoothstep(.10, .30, t.r - t.b);
    vec3 c = t * (.62 + .25 * exp(-distance(vWp, ${S}) * .10)) * fire + t * gilt * vec3(1.,.75,.35) * (.7 + .5 * sin(uTime * .9 + vnoise(vWp.xz * .7) * 12.)); c *= .5 + .5 * smoothstep(0., 5., edge); c += vec3(1.,.72,.34) * exp(-distance(vWp, ${S}) * 1.1) * (1.6 + .4 * sin(uTime * 1.3));`)));
  // Gold leaf: the shine moves over the carving as you fly by
  const gold = (o: number[], u: number[]) => new THREE.Mesh(sheet(o, u, [0, H, 0]), lit(maps.gold, `vec2 q = vec2(mix(.034, .984, fract(vUv.x * 2.6)), vUv.y), dx = dFdx(vUv) * vec2(2.6 * .95, 1.), dy = dFdy(vUv) * vec2(2.6 * .95, 1.); vec3 t = textureGrad(tArt, q, dx, dy).rgb; vec2 e = vec2(1. / 736., 1. / 1309.) * 1.5; float h = dot(t, vec3(.4,.5,.1)), hx = textureGrad(tArt, q + vec2(e.x, 0.), dx, dy).g, hy = textureGrad(tArt, q + vec2(0., e.y), dx, dy).g;
    vec3 T = vec3(sign(vN.z), 0., 0.), N = normalize(vN - T * (hx - t.g) * 1.8 - vec3(0., (hy - t.g) * 1.8, 0.)); vec3 l = normalize(${S} - vec3(0., 6., 0.) - vWp); float sh = pow(max(dot(reflect(-V, N), l), 0.), 7.), up = exp(-vWp.y * .07);
    vec3 c = t * t * vec3(1.,.86,.62) * (.26 + .55 * up * fire) + t * vec3(1.,.72,.30) * sh * 1.25; c += vec3(1.,.42,.10) * up * .05 * fire;`));
  group.add(gold([a, 0, z - W], [L, 0, 0]), gold([b, 0, z + W], [-L, 0, 0]));
  group.add(new THREE.Mesh(sheet([NUT.x - 0.15, 0, NUT.z - NUT.w / 2], [0, 0, NUT.w], [0, NUT.h, 0]), lit(maps.nut, `vec3 t = texture2D(tArt, vUv).rgb; float up = exp(-vWp.y * .022), beam = .55 + .45 * smoothstep(.55, .0, abs(vUv.x - .5 + .12 * sin(uTime * .13))); vec3 c = t * vec3(1.,.84,.64) * (.16 + .85 * up * fire) * beam; float blue = smoothstep(.05, .22, t.b - t.r); c += t * blue * vec3(.35,.7,1.) * (.35 + .35 * sin(uTime * 1.1 + vWp.y * .8 + vWp.z * .3)); c += t * smoothstep(.12, .3, t.r - t.g) * vec3(1.2,.3,.1) * (.5 + .5 * sin(uTime * .7)) * .8;`)));
  // The stone round it all. The outside of the hall is carved, everything else is plain
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), o = W + C.wall, n = NUT;
  const stone = mergeGeometries([box(a, b, -4, H, z - o, z - W - 0.05), box(a, b, -4, H, z + W + 0.05, z + o), box(a - 1.5, b + 1.5, H + 0.1, H + C.roof, z - o - 1.5, z + o + 1.5), box(a - 3, b + 3, -4, 0.35, z - o - 3, z + o + 3), box(n.x, n.x + n.deep, -4, n.h + 1.4, n.z - n.w / 2 - 1.6, n.z + n.w / 2 + 1.6), box(n.x - 1.2, n.x + n.deep, n.h, n.h + 2.4, n.z - n.w / 2 - 2.4, n.z + n.w / 2 + 2.4)]);
  group.add(new THREE.Mesh(stone, lit(maps.relief, `vec3 N = normalize(vN); float wear = fbm(vWp.xy * .11 + vWp.z * .13), fine = vnoise(vWp.xz * 1.3 + vWp.y * 1.7); bool side = abs(N.z) > .5 && vWp.x < 940. && vWp.y < ${H}.; vec3 t = vec3(.42,.34,.25) * (.6 + .5 * fine);
    if(side){ vec2 q = vec2((vWp.x - ${a}.) / 50., fract(vWp.y / ${H / 1}. * 1.36)); t = textureGrad(tArt, q, dFdx(vWp.xy) * vec2(.02, .04), dFdy(vWp.xy) * vec2(.02, .04)).rgb; }
    vec3 c = t * (vec3(.030,.070,.17) * (.5 + max(dot(N, normalize(vec3(.9,.5,-.3))), 0.) * 1.5) + vec3(.75,.36,.11) * exp(-max(vWp.y, 0.) * .085) * .5 * fire * step(abs(N.y), .5)) * (.55 + .9 * wear); if(N.y > .5 && vWp.y < 2.){ vec2 d = abs(vWp.xz - vec2(${C.x}., ${z}.)); float in_ = smoothstep(${W}., ${W - 6}., d.y) * smoothstep(${L / 2 + 4}., ${L / 2 - 8}., d.x); c += t * vec3(1.,.62,.22) * in_ * .32 * fire + vec3(1.,.70,.32) * in_ * .05 * smoothstep(.45,.7,fine); }`)));
  // The beam and the dust in it
  const dir = star.clone().sub(slot), beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow({ side: THREE.DoubleSide, uniforms: { uOn: awake }, vertexShader: `uniform float uOn; varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec3 A = vec3(${slot.toArray().map((q) => q.toFixed(2))}), D = vec3(${dir.toArray().map((q) => q.toFixed(3))}); vec3 p = A + D * uv.y, s = normalize(cross(D, cameraPosition - p)); p += s * position.x * 2. * mix(3.4, 1.1, uv.y); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime, uOn; ${NOISE} void main(){ float x = abs(vUv.x - .5) * 2., d = .55 + .7 * fbm(vW.xy * .16 + vW.z * .1 + uTime * .05); gl_FragColor = vec4(vec3(1.,.74,.42) * pow(max(1. - x, 0.), 1.3) * d * (.30 + .25 * (1. - vUv.y)) * uOn, 1.); }` })); beam.frustumCulled = false; group.add(beam);
  const r = rng(1922), pos: number[] = [], sd: number[] = []; for (let i = 0; i < 520; i++) { const inBeam = r() < 0.6, u = r(), w = 3 * (1 - 0.6 * u); if (inBeam) pos.push(slot.x + dir.x * u + (r() - 0.5) * w * 2, slot.y + dir.y * u + (r() - 0.5) * w * 2, slot.z + dir.z * u); else pos.push(a + r() * L, 1 + r() * (H - 2), z + (r() - 0.5) * 2 * W); sd.push(r(), inBeam ? 1 : 0.35); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setAttribute('aS', new THREE.Float32BufferAttribute(sd, 2));
  const dust = new THREE.Points(dg, glow({ uniforms: { uPx: { value: 1 }, uOn: awake }, vertexShader: 'attribute vec2 aS; uniform float uPx, uTime, uOn; varying float vA; void main(){ vec3 p = position + vec3(sin(uTime * .21 + aS.x * 40.), sin(uTime * .17 + aS.x * 70.), cos(uTime * .19 + aS.x * 55.)) * 1.3; vec4 e = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; float s = uPx * (.035 + .05 * aS.x) / max(-e.z, 1.); gl_PointSize = clamp(s, 1.2, 7.); vA = aS.y * uOn * min(1., s / 1.2) * (.5 + .5 * sin(uTime + aS.x * 90.)) * smoothstep(1., 4., -e.z); }', fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(1.,.78,.45) * vA * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }' })); dust.frustumCulled = false; group.add(dust);
  let asked = false;
  const load = () => { asked = true; const l = new THREE.TextureLoader(); for (const [k, m] of Object.entries(maps)) l.loadAsync(`${import.meta.env.BASE_URL}art/${k}.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; m.value = t; awake.value = 1; }, () => { /* the wall stays plain */ }); };
  // The pictures are only fetched when somebody comes near
  return { group, update(eye: THREE.Vector3) { group.visible = eye.x > 380 && Math.hypot(eye.x - C.x, eye.z - z) < 1100; if (group.visible && !asked) load(); } };
}
