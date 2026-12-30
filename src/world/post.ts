import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import type { Pass } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Bloom, then one film pass: speed blur, lens split, grade, tone curve, grain, vignette. */
export function makePost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number, cabin: Pass) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(cabin);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.75, 0.62);
  composer.addPass(bloom);
  const film = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSpeed: { value: 0 }, uShake: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1.6 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform float uTime, uSpeed, uShake, uFade, uAspect; varying vec2 vUv;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
      void main(){
        vec2 c = vUv - .5; float r2 = dot(c, c);
        float split = (.0022 + uShake * .012) * (r2 * 4. + .1);
        vec3 col = vec3(texture2D(tDiffuse, vUv + c * split).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - c * split).b);
        if(uSpeed > .02){
          vec3 acc = col; float jit = h(gl_FragCoord.xy + uTime);
          for(int i=1;i<8;i++){ float k = (float(i) - jit) * .013 * uSpeed * smoothstep(.02, .35, r2); acc += texture2D(tDiffuse, vUv - c * k).rgb; }
          col = acc / 8.;
        }
        col *= 1.28;
        col = aces(col);
        // Grade: teal shadows, warm highlights
        float l = dot(col, vec3(.2126,.7152,.0722));
        col = mix(vec3(l), col, .92);
        col = mix(col, col * vec3(.86,1.02,1.08), (1. - smoothstep(0., .5, l)) * .7);
        col = mix(col, col * vec3(1.05,1.,.90), smoothstep(.35, 1., l));
        col = max(col - .0012, 0.);
        col *= 1. - smoothstep(.16, .62, dot(c * vec2(1., .9), c * vec2(1., .9))) * .75;
        col = pow(max(col, 0.), vec3(1. / 2.2));
        col += (h(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .036;
        gl_FragColor = vec4(col * uFade, 1.);
      }`,
  }));
  film.renderToScreen = true;
  composer.addPass(film);
  return { composer, bloom, film: film.uniforms as Record<string, THREE.IUniform> };
}
