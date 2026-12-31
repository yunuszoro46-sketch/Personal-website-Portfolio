import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import type { Pass } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Bloom, then one film pass: speed blur, lens split, grade, tone curve, grain, vignette. */
export function makePost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number, cabin: Pass) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }));
  const world = new RenderPass(scene, camera); composer.addPass(world);
  composer.addPass(cabin);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.30, 0.82, 0.85);
  // One broken pixel (infinity, or not a number) would be spread over the whole screen by the bloom, so it is dropped here and in the film pass
  const bright = bloom.materialHighPassFilter; bright.fragmentShader = bright.fragmentShader.replace(/65504\.0 \);/, '65504.0 ); if(!(texel.r + texel.g + texel.b < 200.)) texel = vec4(0., 0., 0., 1.);');
  if (!bright.fragmentShader.includes('< 200.')) console.warn('Bloom guard not applied: three.js changed its shader');
  composer.addPass(bloom);
  const film = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSpeed: { value: 0 }, uShake: { value: 0 }, uFade: { value: 1 }, uWhite: { value: 0 }, uAspect: { value: 1.6 }, uIris: { value: 9 }, uOpen: { value: 1 }, uMid: { value: 0.6 }, uDark: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform float uTime, uSpeed, uShake, uFade, uWhite, uAspect, uIris, uOpen, uMid, uDark; varying vec2 vUv;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
      vec3 pix(vec2 p){ vec3 t = texture2D(tDiffuse, p).rgb; return t.r + t.g + t.b < 200. ? t : vec3(0.); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      float n3(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 7.) * .3 + n2(p * 4.3 + 3.) * .15; }
      // The opening: everything is dark except one eclipse, and the city is seen through it, bent as light is bent round a heavy star
      vec3 opening(){
        vec2 d = (vUv - vec2(.5, uMid)) * vec2(uAspect, 1.); float r = length(d), R = uIris, s = r / R, px = fwidth(r), shut = 1. - uOpen, rim = max(r - R, 0.); vec2 u = d / max(r, .0001), one = min(uAspect, 1.) / vec2(uAspect, 1.);
        float inside = smoothstep(px, -px, r - R); vec2 at = s < 1. ? .5 + u * s * (.72 + .28 * pow(s, 7.)) * .5 * one : .5 + u / (s * s) * .5 * one; at = clamp(mix(at, vUv, s < 1. ? uOpen : 0.), .002, .998);
        vec3 city = pix(at) * uFade, o = city * mix(1., .30 + .70 * smoothstep(1., .55, s), shut) * inside + city * vec3(.8,.55,.38) * .26 * exp(-(s - 1.) * 7.) * (1. - inside);
        // Its corona: long uneven threads of light that breathe
        float t = uTime, thread = n3(u * 3.6 + vec2(t * .03, r * 1.5 - t * .05)), fine = n2(u * 31. + vec2(0., r * 5. - t * .08)), reach = mix(26., 5.5, thread * thread * 1.5) * .27 / min(R, .27); float k = 1. - inside, quiet = 1. - .80 * smoothstep(R * .95, R * 1.5, -d.y); // the words stand under it
        o += k * shut * quiet * (vec3(1.25,.62,.26) * exp(-rim * reach) * thread * (.35 + .55 * fine) + vec3(.20,.42,.50) * exp(-rim * 6.) * thread * .22) + vec3(1.8,1.2,.72) * exp(-abs(r - R) / (px + .0022)) * (.35 + .9 * n2(u * 4. + t * .06)) * (.35 + .65 * shut);
        // One bead of sun goes round it like the hand of a clock, once in 71 seconds; the twelve hours are only scratches
        float a = t * .0885 + .62; vec2 b = vec2(sin(a), cos(a)); float q = length(d - b * R); o += vec3(2.6,2.,1.35) * (exp(-q * 85.) * 2. + exp(-q * 17.) * .30) * shut;
        float w = atan(d.x, d.y) / 6.2831853 * 12., m = abs(fract(w + .5) - .5) * 6.2831853 / 12. * r; o += vec3(.62,.44,.28) * smoothstep(px * 1.6, 0., m) * smoothstep(px, -px, abs(s - 1.17) - .022) * shut * .55;
        vec2 g = d * 34., id = floor(g); float e = h(id + 11.); o += vec3(.75,.85,1.) * step(.93, e) * smoothstep(.10, 0., length(fract(g) - .2 - .6 * vec2(h(id + 2.), h(id + 5.)))) * (.45 + .35 * sin(t * (.4 + e) + e * 90.)) * smoothstep(1.15, 1.6, s) * shut;
        return o;
      }
      void main(){
        vec2 c = vUv - .5; float r2 = dot(c, c);
        float split = (.0007 + uShake * .012) * (r2 * 4. + .05);
        vec3 col = vec3(pix(vUv + c * split).r, pix(vUv).g, pix(vUv - c * split).b);
        if(uSpeed > .02){
          vec3 acc = col; float jit = h(gl_FragCoord.xy + uTime);
          for(int i=1;i<8;i++){ float k = (float(i) - jit) * .013 * uSpeed * smoothstep(.02, .35, r2); acc += pix(vUv - c * k); }
          col = acc / 8.;
        }
        bool shut = uOpen < .999; if(shut) col = opening();
        // Where the light is being taken away, what is left keeps only its edges
        if(uDark > .001){ float g = dot(col, vec3(.3,.6,.1)); col = mix(col, vec3(g) * vec3(.80,.90,1.), uDark * .55) * (1. - uDark * (.42 + .75 * smoothstep(.02, .30, r2))); col = max(col, 0.); }
        col *= 1.28;
        col = aces(col);
        // Grade: teal shadows, warm highlights
        float l = dot(col, vec3(.2126,.7152,.0722));
        // The brightest colours give way to white, as they do on film, and the shadows keep a trace of cold
        col = max(mix(vec3(l), col, .98 - .22 * smoothstep(.45, 1., l)), 0.);
        col = mix(col, col * vec3(.90,1.01,1.05), (1. - smoothstep(0., .4, l)) * .7);
        col = mix(col, col * vec3(1.05,1.,.91), smoothstep(.30, 1., l));
        col = max(col - .0010, 0.);
        col *= 1. - smoothstep(.16, .62, dot(c * vec2(1., .9), c * vec2(1., .9))) * .75;
        col = pow(max(col, 0.), vec3(1. / 2.2));
        col += (h(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .026 * (1. - .5 * l);
        gl_FragColor = vec4(mix(col * (shut ? 1. : uFade), vec3(1.,.97,.92), uWhite), 1.);
      }`,
  }));
  film.renderToScreen = true;
  composer.addPass(film);
  return { composer, bloom, /** its `scene` is what gets drawn */ world, film: film.uniforms as Record<string, THREE.IUniform> };
}
