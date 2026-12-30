import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math';
import { NOISE, glow, shared } from './atmosphere';

/**
 * The first award Yunus ever won, standing over the wins board as a hologram made of code.
 * `shots/award.webp` is traced from a photo of it: red is what is bright on the real one, green its
 * solid shape, blue a 16 x 16 sheet of glyphs. The whole award is one picture, SIZE units square.
 */
const SIZE = 42, PLINTH = 11.85, LAYERS = 7, THICK = 2.4;

const GLYPH = /* glsl */ `
  uniform sampler2D tAward; uniform float uTime, uNear; ${NOISE}
  float glyph(vec2 f, float n, vec2 dx, vec2 dy){ n = floor(mod(n, 256.)); vec2 at = vec2(mod(n, 16.), 15. - floor(n / 16.));
    return textureGrad(tAward, (at + clamp(f, .04, .96)) / 16., dx / 16., dy / 16.).b; }`;

export interface Award { group: THREE.Group; update(): void }

export function makeAward(near: THREE.IUniform): Award {
  const tAward = { value: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}shots/award.webp`) };
  tAward.value.anisotropy = 8;
  // part: 0 the lit front, 1 the edge of the glass, 2 the plaque, 3 the rest of the plinth
  const tag = (g: THREE.BufferGeometry, part: (i: number) => number) => { g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).map((_, i) => part(i)), 1)); return g; };
  const plinth = tag(new THREE.BoxGeometry(SIZE - 0.2, PLINTH, 10).translate(0, PLINTH / 2, 0), (i) => (i >> 2 === 4 ? 2 : 3));
  const glass = Array.from({ length: LAYERS }, (_, i) => tag(new THREE.PlaneGeometry(SIZE, SIZE - PLINTH - 0.2).translate(0, (SIZE + PLINTH + 0.2) / 2, (i / (LAYERS - 1) - 0.5) * THICK), () => (i === LAYERS - 1 ? 0 : 1)));
  // Drawn back to front, and the dark parts dim the city behind them so the letters stay readable
  const blend = { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
  const body = new THREE.Mesh(mergeGeometries([plinth, ...glass]), glow({
    ...blend, uniforms: { tAward, uNear: near },
    vertexShader: `attribute float part; varying float vPart; varying vec3 vP, vN, vW; void main(){ vPart = part; vP = position; vN = normal; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */ `uniform float uDens; varying float vPart; varying vec3 vP, vN, vW; ${GLYPH}
      void main(){
        bool side = vPart > 2.5; vec2 p = side ? (abs(vN.x) > .5 ? vP.zy : abs(vN.y) > .5 ? vP.xz : vP.xy) : vP.xy;
        // A row slips now and then, less once somebody is there to look
        float slip = step(.988 + .008 * uNear, hash1(floor(vP.y * 1.4) + floor(uTime * 9.) * 3.7)) * (hash1(floor(uTime * 18.) + vP.y) - .5) * 1.6;
        vec2 uv = vec2(vP.x + slip, vP.y) / ${SIZE}. + vec2(.5, 0.);
        vec2 mask = side ? vec2(0., 1.) : texture2D(tAward, uv).rg;
        vec2 cp = p / vec2(.62, .82), dx = dFdx(cp), dy = dFdy(cp), id = floor(cp), f = fract(cp);
        float own = hash2(id + 3.1), fall = hash1(id.x * 3.7 + 9.);
        float ch = glyph(f, own * 256. + floor(uTime * (.3 + own * 2.) + own * 9.) * 37., dx, dy);
        // Streams run down every column; the head of each one is almost white
        float s = fract(id.y / 34. + uTime * (.10 + fall * .13) + fall * 7.), trail = pow(s, 2.6), head = smoothstep(.965, 1., s);
        float edge = 4. * mask.g * (1. - mask.g), rim = 4. * mask.r * (1. - mask.r);
        // From far away some of it is still missing; it falls into place from the top as you arrive
        float here = step(own, mix(.80, 1.4, smoothstep(0., .7, uNear * 1.5 - (1. - vP.y / ${SIZE}.) * .5)));
        vec3 g = vec3(.05, .95, .30), pale = vec3(.62, 1., .74), c; float a;
        if(vPart < .5 || (vPart > 1.5 && vPart < 2.5)){
          float text = vPart > 1. ? .72 : .24;
          c = g * mask.r * (text + ch * (.55 + trail * .9)) * mix(.35, 1., here) + pale * ch * head * mask.r * .9;
          c += g * (mask.g - mask.r) * ch * (.035 + trail * .20) + g * rim * .5 + mix(g, pale, .35) * edge * .9;
          a = mask.g * .80;
        } else if(vPart < 1.5){ c = g * edge * .30; a = 0.; }
        else {
          float ex = ${SIZE / 2 - 0.1} - abs(vP.x), ey = min(vP.y, ${PLINTH} - vP.y), ez = 5. - abs(vP.z);
          vec2 q = abs(vN.x) > .5 ? vec2(ez, ey) : abs(vN.y) > .5 ? vec2(ex, ez) : vec2(ex, ey);
          c = g * ch * (.05 + trail * .35) + mix(g, pale, .3) * smoothstep(.16, .04, min(q.x, q.y)) * .8; a = .25;
          if(vN.z < -.5) { c *= .3; a = 0.; }
        }
        float sweep = smoothstep(.9, 0., abs(fract(uTime * .09) * 60. - 8. - vP.y)); c += g * sweep * mask.g * .35 * step(vPart, 2.5) * (vPart > .5 && vPart < 1.5 ? 0. : 1.);
        c *= .94 + .06 * sin(vP.y * 9. - uTime * 5.);
        float air = exp(-distance(vW, cameraPosition) * .0011 * uDens);
        gl_FragColor = vec4(c * (.80 + .15 * uNear) * air, a * air);
      }`,
  }));
  // Loose glyphs drift down around it
  const N = 240, r = rng(19), seed = new Float32Array(N * 4).map(() => r()), at = new Float32Array(N * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const dust = new THREE.Points(g, glow({
    uniforms: { tAward, uNear: near, uPx: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uPx, uDens; varying float vK, vN; void main(){
      float t = fract(seed.x + uTime * (.02 + seed.y * .04)), a = seed.z * 6.283 + uTime * .05; vec3 q = vec3(cos(a) * (19. + seed.w * 9.), ${SIZE + 3}. * (1. - t), sin(a) * (7. + seed.w * 7.));
      vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; float px = uPx * .85 / -m.z; gl_PointSize = clamp(px, 2., 40.);
      vK = smoothstep(0., .12, t) * smoothstep(1., .75, t) * (.25 + .5 * seed.y) * min(1., px * px / 30.) * exp(m.z * .0011 * uDens); vN = floor(seed.w * 256. + floor(uTime * (1. + seed.y * 3.)) * 37.); }`,
    fragmentShader: `varying float vK, vN; ${GLYPH} void main(){ vec2 f = vec2(gl_PointCoord.x, 1. - gl_PointCoord.y); gl_FragColor = vec4(mix(vec3(.05,1.,.30), vec3(.6,1.,.72), .2) * glyph(f, vN, dFdx(f), dFdy(f)) * vK, 1.); }`,
  }));
  dust.frustumCulled = false;
  const group = new THREE.Group(); group.add(body, dust);
  return { group, update() { body.rotation.y = Math.sin(shared.uTime.value * 0.22) * 0.36; } };
}
