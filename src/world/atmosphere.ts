import * as THREE from 'three';
import type { DistrictId } from '../core/districts';
import { rng } from '../core/math';

const N = 256;
function noiseTexture(): THREE.DataTexture {
  const r = rng(12), d = new Uint16Array(N * N);
  for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(r());
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** Uniforms shared by every material, updated once per frame. */
export const shared = {
  /** One tap of this replaces four hashes per octave, which matters on laptop GPUs. */
  tNoise: { value: noiseTexture() },
  uTime: { value: 0 },
  uFlash: { value: 0 },
  /** Haze of the district the car is in: far side, sunset side, thickness. Set by `setMood`. */
  uLow: { value: new THREE.Color() },
  uWarm: { value: new THREE.Color() },
  uDens: { value: 1 },
};

export interface Mood { low: number[]; warm: number[]; dens: number; rain: number }
export const MOODS: Record<DistrictId, Mood> = {
  boulevard: { low: [0.0045, 0.015, 0.024], warm: [0.150, 0.045, 0.014], dens: 1, rain: 1 },
  memory: { low: [0.040, 0.021, 0.012], warm: [0.170, 0.068, 0.028], dens: 1.7, rain: 0.35 },
  machine: { low: [0.014, 0.0095, 0.006], warm: [0.085, 0.026, 0.008], dens: 1.35, rain: 0.8 },
  underground: { low: [0.0022, 0.010, 0.006], warm: [0.006, 0.019, 0.010], dens: 1.5, rain: 0.55 },
  skyline: { low: [0.0045, 0.014, 0.027], warm: [0.190, 0.058, 0.018], dens: 0.7, rain: 0.6 },
};
let rainNow = 1;
/** Eases the air toward the district; returns how hard it rains there. */
export function setMood(id: DistrictId, dt: number): number {
  const m = MOODS[id], k = 1 - Math.exp(-dt * 0.7);
  shared.uLow.value.lerp(new THREE.Color().setRGB(m.low[0], m.low[1], m.low[2]), k);
  shared.uWarm.value.lerp(new THREE.Color().setRGB(m.warm[0], m.warm[1], m.warm[2]), k);
  shared.uDens.value += (m.dens - shared.uDens.value) * k;
  return (rainNow += (m.rain - rainNow) * k);
}
setMood('boulevard', 100);

export const NOISE = /* glsl */ `
uniform sampler2D tNoise;
float hash1(float p){ p = fract(p * .1031); p *= p + 33.33; return fract(p * (p + p)); }
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return texture2D(tNoise, (i + f + .5) / 256.).r; }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03+17.; a *= .5; } return s; }
`;

/**
 * One haze model for sky, city and street, so distant towers melt into the sky.
 * North burns amber; the rest of the sky takes the colour of the district.
 */
export const HAZE = /* glsl */ `
uniform float uFlash, uDens; uniform vec3 uLow, uWarm;
const vec3 AMBER = vec3(1.,.40,.10), CYAN = vec3(.06,.62,.80), CRIMSON = vec3(1.,.07,.06), GREEN = vec3(.05,.80,.26);
vec3 hazeColor(vec3 d){
  float north = smoothstep(.05, 1., dot(normalize(d.xz + 1e-4), vec2(.06, -.998)));
  vec3 low = mix(uLow, uWarm, north * north);
  vec3 high = mix(vec3(.0012,.0032,.0062), vec3(.010,.0065,.0085), north);
  low *= mix(.22, 1., smoothstep(-.6, .02, d.y));
  float h = exp(-max(d.y, 0.) * 4.6);
  return mix(high, low, h) + vec3(.10,.17,.26) * uFlash * (.2 + .5 * h);
}
vec3 applyHaze(vec3 col, vec3 wp){
  vec3 d = wp - cameraPosition; float L = length(d); d /= max(L, .001);
  float y0 = max(cameraPosition.y, 0.), y1 = max(wp.y, 0.);
  float dens = (.00055 + .0020 * exp(-.5 * (y0 + y1) * .014)) * uDens;
  return mix(col, hazeColor(d), 1. - exp(-max(L - 14., 0.) * dens));
}
/* Same borders as core/districts.ts: x memory, y machine, z underground, w skyline. */
vec4 zones(vec3 wp){
  float w = smoothstep(-140., -160., wp.x), n = smoothstep(-140., -160., wp.z), e = smoothstep(140., 160., wp.x) * (1. - n);
  return vec4(e, w * (1. - n), w * n, (1. - w) * (1. - e) * smoothstep(-225., -255., wp.z));
}
/* Coloured light pooled in the streets, by district. */
vec3 streetGlow(vec3 wp){
  vec4 z = zones(wp);
  float a = vnoise(wp.xz * .0095 + 3.), b = vnoise(wp.xz * .013 + 40.);
  vec3 c = mix(AMBER, CYAN, smoothstep(.44,.60,a));
  c = mix(c, CRIMSON * .8, smoothstep(.68,.78,b));
  c = mix(c, vec3(1.,.50,.20) * .8, z.x);
  c = mix(c, mix(AMBER * .5, CRIMSON * .45, smoothstep(.5,.62,b)), z.y);
  c = mix(c, GREEN * .38, z.z);
  return mix(c, CYAN * .5, z.w * .7);
}
`;

/** Green code, for the underground only. Needs `uTime`, NOISE and HAZE first. */
export const CODE = /* glsl */ `
/* Streaming glyphs on any surface: x across, y down the stream. Returns brightness, and head in y. */
vec2 codeRain(vec2 at, float seed){
  vec2 p = at / vec2(1.1, 1.5); vec2 id = floor(p), f = fract(p);
  float fall = hash1(id.x * 3.1 + seed), head = fract(id.y / 26. + uTime * (.08 + fall * .13) + fall * 7.);
  float tail = pow(head, 3.) * step(.22, fall);
  vec2 q = floor(f * vec2(5., 7.));
  float ch = step(.5, hash2(q + id * 13.7 + floor(uTime * (.6 + fall * 4.) + fall * 20.))) * step(.5, q.x) * step(.5, q.y);
  float lod = smoothstep(.25, .8, max(fwidth(p.x), fwidth(p.y)));
  return vec2(tail * mix(ch, .36, lod) * .62, smoothstep(.96, 1., head));
}
/* Where the underground is losing its surface. */
float dissolve(vec3 wp){ return zones(wp).z * smoothstep(.50, .66, vnoise(wp.xz * .017 + wp.y * .011) * .65 + vnoise(wp.xz * .06 + wp.y * .05 + 9.) * .35 + clamp((-wp.z - 200.) / 2600., 0., .14)); }
`;

/** Adds the shared haze to a built-in lit material. */
export function hazy<T extends THREE.Material>(m: T, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vLp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 hw = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          hw = instanceMatrix * hw;
        #endif
        vWp = (modelMatrix * hw).xyz; vLp = position;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying vec3 vLp; uniform float uTime;\n${NOISE}\n${HAZE}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vWp);');
    extra?.(s);
  };
  m.customProgramCacheKey = () => 'hazy' + (extra ? extra.toString().length : 0);
  return m;
}

export function glow(params: THREE.ShaderMaterialParameters): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...params, uniforms: { ...shared, ...params.uniforms } });
}

/** Objects on this layer are left out of the water reflection. */
export const NO_REFLECT = 1;
