import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CODE, HAZE, NOISE, shared } from './atmosphere';

/** `now` asks for a fresh picture in the next frame, whatever the pace. */
export const mirrorPace = { every: 2, now: false };
/** Street level: wet asphalt, pavements and puddles, and the harbour in the north. One planar mirror, broken up by the surface. */
export function makeGround(resolution: number): Reflector {
  const water = new Reflector(new THREE.PlaneGeometry(4200, 4200), {
    textureWidth: resolution, textureHeight: Math.round(resolution * 0.5625), clipBias: 0.01, multisample: 0,
    shader: {
      name: 'WetGround',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...Object.fromEntries(Object.keys(shared).map((k) => [k, { value: null }])) },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWp;
        void main(){ vUv = textureMatrix * vec4(position, 1.); vWp = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform float uTime, uRain, uWet, uSnow; varying vec4 vUv; varying vec3 vWp;
        ${NOISE}${HAZE}${CODE}
        float soft(vec2 p){ return .55*vnoise(p) + .28*vnoise(p*2.03+17.) + .14*vnoise(p*4.1+51.); }
        vec2 swell(vec2 p){
          float e = .35;
          p = p*.22 + uTime*.12; float a = soft(p), b = soft(p + vec2(e,0.)), c = soft(p + vec2(0.,e));
          return vec2(a-b, a-c);
        }
        vec2 drops(vec2 p){
          vec2 s = vec2(0.);
          for(int k=0;k<2;k++){
            vec2 q = p * (k==0 ? .55 : .9) + float(k)*7.3, i = floor(q), f = fract(q) - .5;
            float h = hash2(i + float(k)*31.);
            float t = fract(uTime * (.8 + h*.5) + h*9.);
            vec2 o = (vec2(hash2(i+2.), hash2(i+5.)) - .5) * .5;
            float d = length(f - o);
            float ring = sin((d - t*.45) * 60.) * smoothstep(.07, 0., abs(d - t*.45)) * (1. - t);
            s += normalize(f - o + 1e-4) * ring;
          }
          return s;
        }
        float line(float d, float w){ float a = fwidth(d) * .8 + .01; return smoothstep(w + a, w - a, abs(d)); }
        void main(){
          vec3 V = vWp - cameraPosition; float L = length(V); V /= L;
          vec2 P = vWp.xz;
          // Which street is this? Distance from the middle of the nearest ones
          vec2 st = (fract(P / 96.) - .5) * 96.;
          float mid = 1. - step(65., abs(P.x)), harbour = max(mid * step(P.y, -447.), step(766., max(abs(P.x), abs(P.y))));
          bool nsRoad = mid > .5 ? abs(P.x) < 53.5 : abs(st.x) < 12.8, ewRoad = abs(st.y) < 12.8 && (mid < .5 || abs(P.x) > 53.5);
          bool cross_ = nsRoad && abs(st.y) < 17.;
          float road = nsRoad || ewRoad ? 1. : 0.;
          float grit = hash2(floor(P * 9.)), wear = vnoise(P * .12), blot = vnoise(P * .035 + 7.);
          float near_ = exp(-L * .016);
          // Asphalt, darker where tyres run; pavements in slabs with a pale kerb
          vec3 base = vec3(.0105,.0115,.0130) * (.55 + .7 * wear) * (1. + (grit - .5) * .6 * near_);
          vec2 slab = abs(fract(P / 2.4) - .5);
          float joint = smoothstep(.47, .495, max(slab.x, slab.y)) * exp(-L * .03);
          vec3 pave = vec3(.026,.026,.027) * (.6 + .6 * wear) * (1. - joint * .7);
          base = mix(pave, base, road);
          float kerb = mid > .5 ? line(abs(P.x) - 53.6, .16) : (road > .5 ? 0. : max(line(abs(st.x) - 13., .16) * step(17., abs(st.y)), line(abs(st.y) - 13., .16) * step(17., abs(st.x))));
          base += vec3(.05,.045,.038) * kerb;
          // Paint: lanes, stop lines, crossings, worn away in places
          float paint = 0., amberPaint = 0.;
          if(nsRoad && !cross_){
            float dash = step(.55, fract(P.y / 9.));
            if(mid > .5){ amberPaint = line(abs(P.x) - .45, .12); float lx = abs(P.x); paint = (line(lx - 11.5, .11) + line(lx - 23., .11) + line(lx - 34.5, .11)) * dash + line(lx - 46.5, .10); }
            else amberPaint = line(st.x, .10) * dash;
            float dz = abs(st.y) - 20.5; paint += step(abs(dz), 2.) * step(.5, fract(P.x / 1.3));
          } else if(ewRoad && abs(st.x) > 17.){
            amberPaint = line(st.y, .10) * step(.55, fract(P.x / 9.));
            float dx = abs(st.x) - 20.5; paint += step(abs(dx), 2.) * step(.5, fract(P.y / 1.3));
          }
          float worn = smoothstep(.22, .55, vnoise(P * .9) * .6 + wear * .5);
          base += (vec3(.13,.135,.14) * min(paint, 1.) + vec3(.20,.10,.025) * amberPaint) * worn * .55;
          // Water lies in the hollows
          float pud = smoothstep(.46, .62, blot * .62 + vnoise(P * .17) * .38 + (kerb > .5 ? .1 : 0.));
          pud = max(pud * mix(.75, 1., road), harbour);
          float wet = mix(uWet * .5 * mix(.6, 1., road), mix(.55, 1., max(uWet, harbour)), pud);
          vec2 n = mix((vec2(vnoise(P * 2.1), vnoise(P * 2.1 + 31.)) - .5) * .30 * near_ + (vec2(vnoise(P * .5), vnoise(P * .5 + 11.)) - .5) * .10, swell(P) * mix(.12, .9, harbour), pud);
          if(L < 110. && uRain > .03) n += drops(P * 1.5) * .15 * min(uRain, 1.) * exp(-L * .03) * mix(.35, 1., pud);
          vec2 uv = vUv.xy / vUv.w + n * vec2(.050, .085) / (1. + L * .006);
          // Long vertical smear, the way lights stretch on wet streets
          float len = mix(1.9, 1., pud);
          vec3 r = vec3(0.); float w = 0.;
          for(int i=0;i<7;i++){ float k = (float(i) - 2.) * .0085 * len; float g = exp(-float(i)*.24);
            r += min(texture2D(tDiffuse, clamp(uv + vec2(n.x * k * 2., k), .001, .999)).rgb, vec3(6.)) * g; w += g; }
          r /= w;
          float fres = .10 + .90 * pow(max(1. - abs(V.y), 0.), 2.6);
          base = mix(base, vec3(.0012,.004,.006), max(pud * .7, harbour));
          vec3 col = base * (1.2 + streetGlow(vWp) * 5.) + r * fres * wet * vec3(.94,.97,1.);
          // Snow lies where nothing drives, and in the ruts it turns to ice
          float cold = max(zones(vWp).z, uSnow * .5) * (1. - harbour);
          if(cold > .01){ float lie = smoothstep(.34, .62, vnoise(P * .22) * .6 + vnoise(P * 1.3) * .25 + (1. - road) * .32) * cold; col = mix(col, vec3(.050,.060,.067) * (.7 + .5 * vnoise(P * .6)) + streetGlow(vWp) * .035, lie * .85); }
          // and in the sunset streets it is always autumn
          if(zones(vWp).x > .01 && L < 170. && harbour < .5){ vec2 g = P * 1.7, id = floor(g), f = fract(g) - .5; float h = hash2(id + 7.), a = h * 40.; f -= (vec2(hash2(id + 3.), hash2(id + 9.)) - .5) * .5; f = vec2(cos(a) * f.x - sin(a) * f.y, sin(a) * f.x + cos(a) * f.y);
            float lie = smoothstep(.42, .66, vnoise(P * .16) * .55 + (1. - road) * .3 + vnoise(P * .9) * .2), leaf = smoothstep(.17, .12, length(f * vec2(1., 2.1))) * step(1. - lie * .8, hash2(id + 21.)); col = mix(col, mix(vec3(.10,.018,.005), vec3(.20,.075,.012), h) * (.5 + streetGlow(vWp)), leaf * zones(vWp).x * smoothstep(170., 60., L)); }
          float code = harbour > .5 ? 0. : dissolve(vWp);
          if(code > .01){ vec2 c = codeRain(P, 4.); col = mix(col, col * .5 + mix(GREEN, vec3(.6,1.,.75), c.y) * c.x * .55, code); }
          gl_FragColor = vec4(applyHaze(col, vWp), 1.);
        }`,
    },
  });
  water.rotation.x = -Math.PI / 2;
  const u = (water.material as THREE.ShaderMaterial).uniforms;
  Object.assign(u, shared);
  // The mirror is redrawn every second frame, less often on a slow machine. It is projected onto the ground, so it stays in place in between.
  const mirror = water.onBeforeRender; let turn = 0;
  water.onBeforeRender = function (...a) {
    // The mirror's camera is a copy of the eye, layers and all: without this it also draws everything marked NO_REFLECT
    (water as unknown as { getReflectionCamera(eye: THREE.Camera): THREE.Camera }).getReflectionCamera(a[2]).layers.set(0);
    if (turn++ % mirrorPace.every === 0 || mirrorPace.now) { mirrorPace.now = false; mirror.apply(this, a); }
  };
  return water;
}
