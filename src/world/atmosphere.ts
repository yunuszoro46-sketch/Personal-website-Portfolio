import * as THREE from 'three';
import type { DistrictId } from '../core/districts';
import { rng } from '../core/math';
import { KEYS, seasonAt, skyOf, type Sky } from '../core/weather';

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
  /** The sky over the car, each 0..1: see `core/weather.ts`. `uWet` is the ground, which dries slowly. */
  uRain: { value: 0 }, uWet: { value: 0.3 }, uSnow: { value: 0 }, uStorm: { value: 0 }, uDusk: { value: 0 }, uBlue: { value: 0 }, uCloud: { value: 0.12 }, uJade: { value: 0 },
  /** The season here, 0..1 each: leaves, blossom, fireflies, sand. */
  uLeaf: { value: 0 }, uBloom: { value: 0 }, uFly: { value: 0 }, uSand: { value: 0 },
  /** How far out along the coast the camera is, 0..1. Set by `world/shore.ts`. */
  uShore: { value: 0 },
};

export interface Mood { low: number[]; warm: number[]; dens: number }
export const MOODS: Record<DistrictId, Mood> = {
  boulevard: { low: [0.0150, 0.0235, 0.0285], warm: [0.150, 0.056, 0.019], dens: 1.0 },
  memory: { low: [0.150, 0.056, 0.020], warm: [0.27, 0.098, 0.030], dens: 1.3 },
  machine: { low: [0.0190, 0.0235, 0.0265], warm: [0.066, 0.036, 0.020], dens: 1.5 },
  underground: { low: [0.012, 0.072, 0.030], warm: [0.020, 0.105, 0.040], dens: 1.55 },
  skyline: { low: [0.0110, 0.034, 0.062], warm: [0.085, 0.048, 0.036], dens: 0.85 },
};
let held: Partial<Sky> = {};
/** For checks: hold some of the weather still, or let go with `null`. */
export const holdWeather = (s: Partial<Sky> | null) => { held = s ?? {}; };
const tint = new THREE.Color();
/** Eases the air toward a mix of districts (see `airAt`); returns how hard it rains. `rate` is how quickly. */
export function setMood(air: Partial<Record<DistrictId, number>>, dt: number, rate = 0.7): number {
  const k = 1 - Math.exp(-dt * rate), sky = Object.fromEntries(KEYS.map((n) => [n, 0])) as Sky, low = [0, 0, 0], warm = [0, 0, 0]; let dens = 0;
  for (const [id, a] of Object.entries(air) as [DistrictId, number][]) {
    if (a <= 0) continue; const m = MOODS[id], s = skyOf(id, shared.uTime.value); dens += m.dens * a;
    for (let i = 0; i < 3; i++) { low[i] += m.low[i] * a; warm[i] += m.warm[i] * a; } for (const n of KEYS) sky[n] += s[n] * a;
  }
  Object.assign(sky, held);
  shared.uLow.value.lerp(tint.setRGB(low[0], low[1], low[2]), k);
  shared.uWarm.value.lerp(tint.setRGB(warm[0], warm[1], warm[2]), k);
  shared.uDens.value += (dens - shared.uDens.value) * k;
  const u = { rain: shared.uRain, snow: shared.uSnow, storm: shared.uStorm, dusk: shared.uDusk, blue: shared.uBlue, cloud: shared.uCloud, jade: shared.uJade };
  for (const n of KEYS) u[n].value += (sky[n] - u[n].value) * k;
  const wet = Math.min(1, 0.3 + shared.uRain.value * 1.2), w = shared.uWet;
  w.value += (wet - w.value) * (1 - Math.exp(-dt * (wet > w.value ? 0.4 : 0.035)));
  return shared.uRain.value;
}
setMood({ boulevard: 1 }, 100);
/** Turns the season toward the one at this place. */
export function setSeason(p: { x: number; z: number }, dt: number, rate: number) {
  const s = seasonAt(p.x, p.z), k = 1 - Math.exp(-dt * rate), to: [{ value: number }, number][] = [[shared.uLeaf, s.leaf], [shared.uBloom, s.bloom], [shared.uFly, s.fly], [shared.uSand, s.sand]];
  for (const [u, v] of to) u.value += (v - u.value) * k;
}
/** Runs `fn` in the air of another place, then puts everything back. */
export function elsewhere(air: Partial<Record<DistrictId, number>>, fn: () => void) {
  const all = [shared.uDens, shared.uRain, shared.uWet, shared.uSnow, shared.uStorm, shared.uDusk, shared.uBlue, shared.uCloud, shared.uJade, shared.uShore, shared.uFlash], was = all.map((u) => u.value), low = shared.uLow.value.clone(), warm = shared.uWarm.value.clone();
  shared.uFlash.value = 0; setMood(air, 1000); try { fn(); } finally { all.forEach((u, i) => { u.value = was[i]; }); shared.uLow.value.copy(low); shared.uWarm.value.copy(warm); }
}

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
uniform float uFlash, uDens, uDusk, uBlue, uJade, uShore; uniform vec3 uLow, uWarm;
const vec3 AMBER = vec3(1.,.40,.10), CYAN = vec3(.06,.62,.80), CRIMSON = vec3(1.,.07,.06), GREEN = vec3(.05,.80,.26);
vec3 hazeColor(vec3 d){
  float north = smoothstep(.05, 1., dot(normalize(d.xz + 1e-4), vec2(.06, -.998)));
  vec3 low = mix(uLow, uWarm, north * north);
  vec3 high = mix(vec3(.0012,.0032,.0062), vec3(.010,.0065,.0085), north);
  // The other skies glow over the rooftops: sunset in the east, blue in the north-east, storm grey in the west
  float e = smoothstep(.2, 1., d.x), w = smoothstep(.2, 1., -d.x);
  low = mix(low, mix(vec3(.095,.030,.011), vec3(.006,.026,.070), smoothstep(.1,-.5,d.z)), e * .5 * (1. - uDusk) * (1. - uBlue));
  low *= 1. - .35 * w;
  low *= mix(.22, 1., smoothstep(-.6, .02, d.y));
  high = mix(high, mix(vec3(.030,.011,.022), vec3(.010,.009,.024), smoothstep(.25,.9,d.y)), uDusk);
  high = mix(high, vec3(.0016,.0085,.030), uBlue);
  high = mix(high, vec3(.0010,.0165,.0135), uJade);
// Out on the coast the sky is a painting: a red line, then red, plum and navy up to black
  float sh = uShore * smoothstep(-.3, .3, normalize(d).z); vec3 dawn = mix(vec3(.42,.045,.012), vec3(.085,.010,.016), smoothstep(0., .07, d.y)); dawn = mix(dawn, vec3(.006,.009,.034), smoothstep(.05, .24, d.y));
  low = mix(low, dawn, sh); high = mix(high, vec3(.0012,.0018,.0060), sh);
  float h = exp(-max(d.y, 0.) * mix(4.6, 2.3, max(max(uDusk, uJade), uBlue * .8)));
  return mix(high, low, h) + vec3(.10,.17,.26) * uFlash * (.2 + .5 * h);
}
vec3 applyHaze(vec3 col, vec3 wp){
  vec3 d = wp - cameraPosition; float L = length(d); d /= max(L, .001);
  float y0 = max(cameraPosition.y, 0.), y1 = max(wp.y, 0.);
  float dens = (.00055 + .0020 * exp(-.5 * (y0 + y1) * .014)) * uDens;
  float k = 1. - exp(-max(L - 14., 0.) * dens);
  // The smog is lit from below: every lamp in the street hangs in it, and it thins out upward
  vec3 air = hazeColor(d); air += air * vec3(2.1,1.5,1.05) * exp(-(y1 + .35 * y0) * .026);
  return mix(col, air, k);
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
  c = mix(c, mix(GREEN * .55, vec3(.02,.85,.62) * .55, smoothstep(.40,.62,b)), z.z);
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
