import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { clamp, damp } from '../core/math';
import { NOISE, NO_REFLECT, shared } from './atmosphere';
import { CLUSTER, Kit, LEATHER, MIRROR, NAV, PANEL, RADIO, RUBBER, STATUS, lever, shell, yoke } from './cockpit';

/** The driver's eye, in cabin metres. The windscreen is a plane that leans back over it. */
const EYE = new THREE.Vector3(-0.31, 0.055, 0.04), SILL = new THREE.Vector3(0, -0.215, -0.97), LEAN = 0.86;
const PIVOTS = [-0.5, 0.12], ARM = 0.62, SWEEP = 1.95;

/** Looks a direction up in the shrunken street picture. */
const CITY = /* glsl */ `uniform sampler2D tCity; uniform vec2 uTan;
  vec3 city(vec3 d){ vec3 p = mat3(viewMatrix) * d; vec2 q = p.xy / max(-p.z, .3) / uTan; return texture2D(tCity, clamp(q * .5 + .5, .03, .97)).rgb * smoothstep(-.9, .4, -p.z); }`;

export interface CabinState {
  speed: number; steer: number; throttle: number; boost: boolean; accel: number; side: number; rain: number; dist: number; north: number;
  /** 0 flying, 1 on the road. `jolt` is a fresh knock, 0..1. */ ground: number; jolt: number; calm: boolean;
  /** Where the driver looks: yaw right, pitch up, lean right, in radians. */
  look: { yaw: number; pitch: number; roll: number };
}

/**
 * The inside of the car, drawn over the finished city picture in its own small scene.
 * The glass pass bends that picture through the raindrops, so the drops show the real street.
 */
export class Cabin extends Pass {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.03, 6);
  /** Goes into the street scene: marks the pixels the dashboard will cover, so nothing is drawn behind it. */
  readonly mask = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, uniforms: { uM: { value: new THREE.Matrix4() } },
    vertexShader: 'uniform mat4 uM; void main(){ gl_Position = uM * vec4(position, 1.); gl_Position.z = -gl_Position.w * .9999; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' }));
  private quad: FullScreenQuad; private glass: THREE.ShaderMaterial; private skin: THREE.ShaderMaterial;
  private yoke = new THREE.Group(); private stick = new THREE.Group(); private push = 0; private bob = { y: 0, v: 0 };
  /** The street picture shrunk to a handful of pixels: this is the light that falls into the cabin. */
  private city = new THREE.WebGLRenderTarget(32, 18, { type: THREE.HalfFloatType, depthBuffer: false }); private shrink: FullScreenQuad; private charm = new THREE.Group(); private arms: THREE.Group[] = [];
  private dials: THREE.CanvasTexture; private signal: THREE.CanvasTexture; private aux: THREE.CanvasTexture; private blink = 0; private fresh = true;
  private feed!: THREE.IUniform; private phase = 0; private swing = { a: 0, v: 0, b: 0, w: 0 }; private sway = new THREE.Vector3(); private turn = 0;

  constructor(dials: HTMLCanvasElement, signal: HTMLCanvasElement, aux: HTMLCanvasElement) {
    super();
    this.enabled = false; this.needsSwap = true;
    this.glass = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { ...shared, tDiffuse: { value: null }, uRot: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector3() }, uPhase: { value: 0 }, uRain: { value: 1 }, uWind: { value: 0 }, uSlide: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform mat3 uRot; uniform vec2 uTan; uniform vec3 uEye; uniform float uTime, uPhase, uRain, uWind, uSlide; varying vec2 vUv;
        ${NOISE}
        const vec3 SILL = vec3(0., ${SILL.y}, ${SILL.z}); const float LEAN = ${LEAN};
        // Seconds since a wiper last crossed this point, as a share of its cycle
        float since(vec2 g, float px){
          vec2 q = g - vec2(px, .0); float r = length(q), a = atan(q.y, -q.x) - .12;
          if(r > ${ARM.toFixed(2)} || r < .07 || a < 0. || a > ${SWEEP.toFixed(2)}) return 1.;
          float p1 = .36 * acos(1. - 2. * a / ${SWEEP.toFixed(2)}) / 6.2832, p2 = .36 - p1;
          return uPhase >= p2 ? uPhase - p2 : uPhase >= p1 ? uPhase - p1 : uPhase + 1. - p2;
        }
        // Beads that sit still: offset toward the centre in xy, coverage in z
        vec3 beads(vec2 g, float cell, float seed, float age){
          vec2 q = g / cell, i = floor(q), f = fract(q) - .5; float h = hash2(i + seed), h2 = hash2(i + seed + 19.);
          vec2 o = f - (vec2(h, h2) - .5) * .55; o.x += (vnoise(q * 3. + seed) - .5) * .16;
          float k = hash2(i + seed + 41.), size = (.09 + .25 * h2 * h2 * h2) * smoothstep(h * .9, h * .9 + .14, age) * step(k, .012 + uRain * .38);
          float d = length(o * vec2(1., .86));
          return vec3(o, step(.02, size) * (1. - smoothstep(size * .62, size + .001, d)));
        }
        // Drops that let go and run, down when parked and up the glass at speed
        vec3 runs(vec2 g, float age){
          float w = .03, col = floor(g.x / w), h = hash1(col * 1.7 + 3.); g.x += sin(g.y * 34. + h * 30.) * .0035;
          vec2 q = vec2(fract(g.x / w) - .5, g.y * 2.4 + h * 9. - uSlide * (.6 + h)); float id = floor(q.y), k = hash2(vec2(col, id)), y = fract(q.y) - .5;
          vec2 o = vec2(q.x - (k - .5) * .5, y * 9.); float on = step(k, .26 * uRain) * smoothstep(.1, .5, age);
          float drop = smoothstep(.22, .12, length(o * vec2(1., .55)));
          float side = uWind > .5 ? -y : y; float trail = smoothstep(.10, .03, abs(o.x)) * smoothstep(.0, .05, side) * smoothstep(.42, .1, side) * .55;
          return vec3(o * vec2(1., .5), max(drop, trail) * on);
        }
        void main(){
          vec3 d = uRot * vec3((vUv * 2. - 1.) * uTan, -1.);
          vec3 up = vec3(0., cos(LEAN), sin(LEAN)), n = vec3(0., -sin(LEAN), cos(LEAN));
          float t = dot(SILL - uEye, n) / dot(d, n); vec3 hit = uEye + d * t; vec2 g = vec2(hit.x, dot(hit - SILL, up)); float age, front = 1.;
          if(t < 0. || abs(hit.x) > .80 - g.y * .2){ // side windows
            t = (sign(d.x) * .8 - uEye.x) / d.x; hit = uEye + d * t; g = vec2(hit.z * 1.7 - uSlide * .06, hit.y + 3.); age = .75; front = 0.;
          } else age = min(since(g, ${PIVOTS[0]}), since(g, ${PIVOTS[1]}));
          vec3 a = beads(g, .017, 1., age), b = beads(g + 7.3, .0078, 5., age * 1.3), c = runs(g, age);
          vec2 bend = a.xy * a.z * 1.0 + b.xy * b.z * .8 * (1. - a.z) + c.xy * c.z * .9;
          float wet = max(max(a.z, b.z * .8), c.z);
          vec2 uv = vUv - bend * vec2(.15, .22);
          vec3 col = texture2D(tDiffuse, clamp(uv, .002, .998)).rgb;
          // A drop gathers light from a wide patch of street: soften and lift it, dark at the rim
          if(wet > .02){ vec3 wide = (texture2D(tDiffuse, clamp(uv + vec2(.012, .02), .002, .998)).rgb + texture2D(tDiffuse, clamp(uv - vec2(.014, .016), .002, .998)).rgb) * .5;
            col = mix(col, min(mix(col, wide, .6), vec3(4.)) * 1.12 + .004, wet); col *= 1. - .5 * wet * smoothstep(.16, .42, length(bend)); }
          // Film left behind the blade, and faint reflections of the dash in the glass
          col *= mix(1., .93, front * smoothstep(.5, 0., age) * .5) * vec3(.93, .97, .97);
          float low = smoothstep(.30, 0., g.y); col += front * vec3(.011,.0050,.0015) * low * (.5 + .5 * vnoise(g * vec2(26., 5.)));
          // The marker lamps and the screen, seen a second time in the glass; and the headlights coming back off the rain
          col += front * vec3(.05,.10,.12) * .30 * (exp(-pow((g.x + .65) * 15., 2.)) + .8 * exp(-pow((g.x - .13) * 9., 2.))) * exp(-pow((g.y - .15) * 34., 2.));
          col += front * vec3(.030,.034,.036) * uRain * exp(-pow((g.x + .02) * 2.1, 2.)) * smoothstep(.36, .05, g.y) * (.6 + .8 * vnoise(vec2(g.x * 9., g.y * 14. + uTime * 2.5)));
          col *= 1. - front * .55 * smoothstep(.60, .95, g.y);
          gl_FragColor = vec4(col, 1.);
        }`,
    });
    this.quad = new FullScreenQuad(this.glass);
    this.skin = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...shared, tCity: { value: this.city.texture }, uTan: this.glass.uniforms.uTan, uPass: { value: 0 }, uGear: { value: 0 }, uSig: { value: [0, 0, 0, 0, 0, 0] } },
      vertexShader: 'attribute vec3 color; attribute vec2 kind; varying vec3 vC, vN, vP, vE, vO; varying vec2 vK; void main(){ vC = color; vK = kind; vO = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        uniform float uPass, uGear, uFlash, uTime, uSig[6]; uniform vec3 uLow, uWarm; varying vec3 vC, vN, vP, vE, vO; varying vec2 vK; ${NOISE}${CITY}
        vec3 D = vec3(0.), S = vec3(0.); float gloss, spec;
        void light(vec3 n, vec3 v, vec3 l, vec3 c){ float nl = max(dot(n, l), 0.); D += c * nl; S += c * nl * pow(max(dot(n, normalize(l + v)), 0.), gloss) * spec; }
        /* A lit screen or lamp inside the cabin: r is how wide it is. */
        void near(vec3 n, vec3 v, vec3 at, vec3 c, float r){ vec3 l = at - vP; float d = dot(l, l); light(n, v, l / sqrt(d), c * r * r / (d + r * r)); }
        void main(){
          float m = floor(vK.x + .5);
          if(vK.y > .001){ float k = vK.y; if(k > 9.5){ int i = int(k - 9.5); float q = i == 0 ? uSig[0] : i == 1 ? uSig[1] : i == 2 ? uSig[2] : i == 3 ? uSig[3] : i == 4 ? uSig[4] : uSig[5]; k = .06 + q * 2.2; } gl_FragColor = vec4(vC * k, 1.); return; }
          vec3 v = normalize(vE), n = normalize(vN), base = vC; if(dot(n, v) < 0.) n = -n;
          float wear = vnoise(vO.xz * 9. + vO.y * 7.), fine = vnoise(vO.xy * 60. + vO.z * 50.); gloss = 14.; spec = .10;
          vec3 mirror = vec3(.02);
          if(m < .5){ // leather: fine pores, polished where hands and sun reach it
            vec2 g = abs(n.y) > .6 ? vO.xz : vO.xy; float a = vnoise(g * 330.), b = vnoise(g * 330. + 91.), c2 = vnoise(g * 90.);
            n = normalize(n + vec3(a - .5, 0., b - .5) * .20 + (c2 - .5) * .06); base *= .75 + .5 * wear; base *= mix(.72, 1.1, smoothstep(.25, .6, a)); gloss = 10. + 16. * wear; spec = .16; mirror = vec3(.012 + .02 * wear);
          } else if(m < 1.5){ // brushed aluminium: long hairs of light across it
            float h = vnoise(vec2(vO.x * 14., (vO.y + vO.z) * 900.)); n = normalize(n + vec3(0., h - .5, 0.) * .16); base *= .8 + .35 * h; base = mix(base, vec3(.09,.085,.08), smoothstep(.70, .80, fine) * smoothstep(.45, .7, wear) * .5); gloss = 30.; spec = .9; mirror = base * 2.6 + .02;
          } else if(m < 2.5){ base *= .8 + .4 * wear; gloss = 22.; spec = .09; mirror = vec3(.012);
          } else if(m < 3.5){ base = mix(base, base * vec3(.35,.45,.42), smoothstep(.5, .72, wear) * .6); gloss = 46.; spec = 2.2; mirror = base * 1.1;
          } else { gloss = 120.; spec = .5; mirror = vec3(.05); }
          float fres = pow(max(1. - max(dot(n, v), 0.), 0.), 4.);
          // The street itself: whatever is bright outside falls in through the glass
          float open = smoothstep(-.42, -.18, vP.y), deep = smoothstep(-.52, -.24, vP.y);
          vec3 sky = city(normalize(n + vec3(0., .25, -1.1))) * max(dot(n, normalize(vec3(0., .62, -.78))) * .62 + .38, 0.) + city(vec3(0., .1, -1.)) * .10;
          D += sky * 1.25 * mix(.12, 1., open);
          S += city(reflect(-v, n)) * (mirror + fres * .10 * (m == 0. ? .5 : 1.)) * mix(.25, 1.1, open);
          // Street lamps slide over the cabin one after another
          float at = uPass * 2.8 - 1.7; vec3 lamp = normalize(vec3(.5, 1.0, at) - vP); light(n, v, lamp, vec3(1.,.50,.18) * .85 * exp(-pow(at - vP.z - .1, 2.) * 3.2) * open);
          // The instruments
          near(n, v, vec3(-.31, -.245, -.50), vec3(1.,.44,.13) * .42, .10); near(n, v, vec3(-.64, -.255, -.52), vec3(.18,.72,.85) * .34, .07); near(n, v, vec3(.12, -.215, -.47), vec3(.18,.70,.82) * .40, .08); near(n, v, vec3(.13, -.325, -.53), vec3(1.,.42,.12) * .30, .05);
          // Copper light under the dash and along the doors, and a small map lamp above
          D += vec3(1.,.36,.10) * .20 * smoothstep(-.36, -.50, vP.y) * (.45 - .55 * n.y) * smoothstep(-1., -.45, vP.z + .2);
          near(n, v, vec3(.1, .36, -.3), vec3(1.,.62,.34) * .16, .14);
          vec3 c = base * D * 1.9 + S * (.5 + .5 * deep) + base * (uLow * 2. + vec3(.07,.078,.088)) * deep;
          c += (base * .5 + mirror * .2) * vec3(.45,.62,.8) * uFlash * max(n.y, 0.);
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.dials = new THREE.CanvasTexture(dials); this.signal = new THREE.CanvasTexture(signal); this.aux = new THREE.CanvasTexture(aux);
    this.shrink = new FullScreenQuad(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++) for(int j=0;j<4;j++) c += min(texture2D(t, clamp(vUv + (vec2(float(i), float(j)) - 1.5) * vec2(.016, .028), .002, .998)).rgb, vec3(3.)); gl_FragColor = vec4(c / 16., k); }' }));
    this.build();
  }

  private build() {
    const s = this.scene, sh = shell(), wheel = yoke();
    const print = (g: THREE.BufferGeometry, sheet: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(sheet); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: t } }, vertexShader: 'attribute float gain; varying vec2 vUv; varying float vG; void main(){ vUv = uv; vG = gain; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 vUv; varying float vG; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb * vG, 1.); }' })); };
    this.mask.geometry = sh.body; this.mask.frustumCulled = false; this.mask.renderOrder = -1000; this.mask.layers.set(NO_REFLECT); this.mask.visible = false;
    s.add(new THREE.Mesh(sh.body, this.skin), print(sh.print, sh.sheet));
    this.yoke.add(new THREE.Mesh(wheel.body, this.skin), print(wheel.print, wheel.sheet)); this.yoke.position.set(EYE.x, -0.281, -0.462); this.yoke.rotation.order = 'YXZ'; this.yoke.rotation.x = -0.5; s.add(this.yoke);
    this.stick.add(new THREE.Mesh(lever(), this.skin)); this.stick.position.set(-0.035, -0.41, -0.44); s.add(this.stick);

    // Screens: a tube picture under dark glass that catches the street
    const lit = (t: THREE.Texture, k: number, cut = [0, 1]) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      return new THREE.ShaderMaterial({ uniforms: { t: { value: t }, uTime: shared.uTime, k: { value: k }, cut: { value: new THREE.Vector2(...cut) }, tCity: { value: this.city.texture }, uTan: this.glass.uniforms.uTan }, vertexShader: 'varying vec2 vUv; varying vec3 vP, vN; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D t; uniform float uTime, k; uniform vec2 cut; varying vec2 vUv; varying vec3 vP, vN; ${CITY} void main(){ vec2 u = vUv, q = u - .5; float roll = exp(-pow((fract(uTime * .07) * 1.8 - .4 - u.y) * 16., 2.)); u.x += roll * .002; vec2 w = vec2(u.x, mix(cut.x, cut.y, u.y)); vec3 c = texture2D(t, w).rgb; c = c * c * .35 + c * .8; float f = fwidth(vUv.y * 130.); c *= mix(.80 + .30 * step(.35, fract(vUv.y * 130.)), 1., smoothstep(.3, .7, f)); vec2 e = smoothstep(vec2(0.), vec2(.015), u) * smoothstep(vec2(0.), vec2(.015), 1. - u);
          c = (c * k * (1. + roll * .25) + vec3(.0025,.005,.006)) * e.x * e.y * (1. - dot(q, q) * .7); vec3 d = normalize(vP - cameraPosition); c += city(reflect(d, normalize(vN))) * .035; gl_FragColor = vec4(c, 1.); }` }); };
    const panel = new THREE.Group(); panel.position.set(...PANEL.pos); panel.rotation.set(...PANEL.rot, 'YXZ'); s.add(panel);
    const put = (to: THREE.Object3D, r: { x: number; y: number; z: number; w: number; h: number }, m: THREE.Material) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), m); q.position.set(r.x, r.y, r.z); to.add(q); return q; };
    put(panel, CLUSTER, lit(this.dials, .8)); put(panel, STATUS, lit(this.aux, 1.0, [128 / 480, 1])); put(panel, RADIO, lit(this.aux, 1.25, [0, 128 / 480]));
    put(s, { x: NAV.pos[0], y: NAV.pos[1], z: NAV.pos[2], w: NAV.w, h: NAV.h }, lit(this.signal, 1.1)).rotation.set(...NAV.rot, 'YXZ');
    // The mirror is a camera feed: the street you came from, your own tail lights on the wet road
    const mirror = put(s, { x: MIRROR.pos[0], y: MIRROR.pos[1], z: MIRROR.pos[2], w: MIRROR.w, h: MIRROR.h }, new THREE.ShaderMaterial({ uniforms: { ...shared, uDist: { value: 0 }, uSig: this.skin.uniforms.uSig }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime, uDist, uSig[6]; uniform vec3 uLow, uWarm; varying vec2 vUv; ${NOISE} void main(){ vec2 p = (vUv - vec2(.5, .46)) * vec2(4.7, 1.); vec3 c = uLow * 1.6 + vec3(.004,.007,.009);
        float side = abs(p.x), road = step(p.y, 0.); vec3 d = vec3(p, 1.); // walls of the street, then the wet road
        float zw = .62 / max(side, .02), top = .30 + .9 * hash1(floor(zw * 1.4 + uDist * .06) + step(0., p.x) * 40.); float hw = p.y * zw * 2.2;
        if(p.y > 0. && hw < top * 2.2 && side > .10){ vec2 g = vec2(zw * 5. + uDist * .13, hw * 16.); float on = step(.80, hash2(floor(g) + step(0., p.x) * 71.)) * step(.2, fract(g.x)) * step(.35, fract(g.y)); c = vec3(.006,.008,.010) + mix(vec3(1.,.55,.22), vec3(.3,.75,.9), step(.93, hash2(floor(g) + 7.))) * on * .30 * smoothstep(9., 1., zw); }
        if(p.y < 0.){ float z = .10 / -p.y, x = p.x * z * 6.; c = uLow * .8 + mix(vec3(.5,.2,.06), vec3(.05,.25,.32), vnoise(vec2(x * 1.4, 3.))) * vnoise(vec2(x * 3., z * .6 + uDist * .05)) * .22; c += vec3(.6,.45,.25) * smoothstep(.10, .03, abs(x)) * step(.5, fract(z * .5 + uDist * .06)) * .25; c += vec3(1.,.05,.03) * (.35 + uSig[1]) * exp(-pow((p.y + .46) * 7., 2.)) * (exp(-pow((p.x - .75) * 2.6, 2.)) + exp(-pow((p.x + .75) * 2.6, 2.))); }
        for(int i=0;i<5;i++){ float f = float(i), z = 1. - fract(hash1(f * 3.7) + uTime * .035); float lane = (hash1(f + 2.) - .5) * 1.5; for(int k=0;k<2;k++){ vec2 q = vec2((lane + (float(k) - .5) * .13) / (z * 3. + .4), -.05 / (z * 1.3 + .22)); c += vec3(1.,.82,.58) * exp(-dot(p - q, p - q) * (500. + 5000. * z)) * .9 * smoothstep(0., .2, z) ; } }
        c *= .78 + .22 * step(.4, fract(vUv.y * 46.)); vec2 e = smoothstep(vec2(0.), vec2(.01,.04), vUv) * smoothstep(vec2(0.), vec2(.01,.04), 1. - vUv);
        c += vec3(.3,.8,.9) * .35 * step(abs(p.y + .30), .012) * step(.94, abs(vUv.x - .5) * 2.) ; gl_FragColor = vec4(c * e.x * e.y, 1.); }` }));
    mirror.rotation.set(...MIRROR.rot, 'YXZ'); this.feed = (mirror.material as THREE.ShaderMaterial).uniforms.uDist;

    // A photograph tucked into the dash, and a paper moth on a thread
    const snap = new THREE.CanvasTexture(photo()); snap.colorSpace = THREE.SRGBColorSpace;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.082), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: snap }, uPass: this.skin.uniforms.uPass, uWarm: shared.uWarm }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(uv.x * 2.4) * .006; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform sampler2D t; uniform float uPass; uniform vec3 uWarm; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb * (vec3(.11,.085,.065) + uWarm * .5 + vec3(1.,.6,.3) * .32 * exp(-pow((uPass - .42) * 6., 2.))), 1.); }' }));
    pic.position.set(0.31, -0.176, -0.655); pic.rotation.set(-0.24, -0.45, 0.06); s.add(pic);
    const paper = new Kit(), tri = (...v: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); paper.add(g, '#a9a294', LEATHER); };
    for (const k of [-1, 1]) { const x = 0.008; tri(x, -0.092, 0, x + k * 0.036, -0.074, 0.012, x + k * 0.03, -0.098, 0.01); tri(x, -0.096, 0, x + k * 0.03, -0.099, 0.01, x + k * 0.016, -0.121, 0.006); tri(x, -0.09, 0, x + k * 0.007, -0.078, 0.002, x + k * 0.005, -0.09, 0.001); }
    paper.box(0.004, 0.024, 0.004, 0.008, -0.1, 0, '#8d8678', LEATHER);
    paper.box(0.0012, 0.09, 0.0012, 0.008, -0.045, 0, '#5a5148', RUBBER); this.charm.add(new THREE.Mesh(paper.merge(), this.skin)); this.charm.scale.setScalar(0.8); this.charm.position.set(0.02, 0.238, -0.5); s.add(this.charm);

    // Wipers lie on the glass
    const pane = new THREE.Group(); pane.position.copy(SILL); pane.rotation.x = LEAN; s.add(pane);
    for (const x of PIVOTS) { const a = new THREE.Group(); a.position.set(x, 0, -0.012); const w = new Kit(); w.box(ARM * 0.55, 0.007, 0.005, -ARM * 0.27, 0.003, 0, '#0b0b0c'); w.box(ARM - 0.08, 0.004, 0.009, -ARM * 0.5 - 0.04, -0.004, 0.004, '#050505'); w.turn(0.012, 0.009, 0.012, 0, 0, -0.004, '#1a1c1e'); a.add(new THREE.Mesh(w.merge(), this.skin)); pane.add(a); this.arms.push(a); }
  }

  setSize(w: number, h: number) { this.camera.aspect = w / h; }

  update(dt: number, s: CabinState) {
    const g = this.glass.uniforms, k = this.skin.uniforms, sp = clamp(Math.abs(s.speed) / 100, 0, 1);
    // Dry: the wipers finish their stroke and rest
    if (s.rain > 0.06 || this.phase < 0.36) this.phase = (this.phase + dt / (s.rain < 0.5 ? 4.6 : 2.7 - sp * 0.7)) % 1;
    const sweep = this.phase < 0.36 ? SWEEP * (0.5 - 0.5 * Math.cos((this.phase / 0.36) * Math.PI * 2)) : 0;
    this.arms.forEach((a) => (a.rotation.z = -(0.12 + sweep)));
    g.uPhase.value = this.phase; g.uRain.value = s.rain; g.uWind.value = sp > 0.3 ? 1 : 0; g.uSlide.value += dt * (sp * 5 - 0.22);
    k.uPass.value = ((s.dist / 32) % 1 + 1) % 1; k.uGear.value = sp;
    this.feed.value = s.dist; this.blink = (this.blink + dt * 1.5) % 1; const turning = Math.abs(s.steer) > 0.25 && this.blink < 0.5, sig = k.uSig.value as number[];
    sig[0] = damp(sig[0], s.boost ? 1 : 0.12, 10, dt); sig[1] = damp(sig[1], s.throttle < 0 ? 1 : 0, 12, dt); sig[2] = turning && s.steer < 0 ? 1 : 0; sig[3] = turning && s.steer > 0 ? 1 : 0; sig[4] = 1 - s.ground; sig[5] = this.blink < 0.12 ? 1 : 0.1;
    this.turn = damp(this.turn, s.steer, 6, dt); this.push = damp(this.push, s.boost ? 1 : s.throttle * 0.7, 5, dt); this.stick.rotation.x = 0.25 - this.push * 0.5;
    this.yoke.rotation.z = -this.turn * 0.62; this.yoke.position.z = -0.468 - this.push * 0.006;
    // The driver is held by a seat, not bolted to the car: pushed back by power, leaning into corners, bounced by the road
    const live = s.calm ? 0.25 : 1, bob = this.bob, road = s.ground * sp * (Math.sin(s.dist * 0.9) + Math.sin(s.dist * 2.3 + 1) * 0.6) * 0.35; bob.v += (-150 * bob.y - 13 * bob.v + (road - s.jolt * 3) * live) * dt; bob.y = clamp(bob.y + bob.v * dt, -0.02, 0.02);
    this.sway.x = damp(this.sway.x, clamp(-s.side * 0.0009, -0.03, 0.03) * live, 4, dt); this.sway.z = damp(this.sway.z, clamp(s.accel * 0.0010, -0.03, 0.04) * live, 3.5, dt); this.sway.y = bob.y;
    const q = this.swing; for (let i = 0; i < 2; i++) { const h = dt / 2; q.v += (-60 * q.a - 1.6 * q.v - s.side * 0.9) * h; q.a = clamp(q.a + q.v * h, -0.7, 0.7); q.w += (-60 * q.b - 1.6 * q.w + s.accel * 0.8) * h; q.b = clamp(q.b + q.w * h, -0.6, 0.6); }
    this.charm.rotation.set(q.b, 0.5 + q.a * 0.6, q.a);
    const c = this.camera; c.position.copy(EYE).add(this.sway); c.rotation.set(s.look.pitch, -s.look.yaw, -s.look.roll, 'YXZ');
    c.updateProjectionMatrix(); c.updateMatrixWorld(); (this.mask.material as THREE.ShaderMaterial).uniforms.uM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
  /** Whether the driver can see the whole screen that carries the city's words: looking up at the sky takes it out of view. */
  reads(): boolean { const b = this.seat(); return b.left > -0.01 && b.right < 1.01 && b.bottom < 1.015; }
  /** Where that screen is in the window right now, in parts of its width and height from the top left: it moves with the driver's head. */
  seat() {
    const b = { left: 9, right: -9, top: 9, bottom: -9 }, v = this.spot;
    for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) {
      v.set(i * NAV.w, j * NAV.h, 0).applyEuler(this.lean); v.x += NAV.pos[0]; v.y += NAV.pos[1]; v.z += NAV.pos[2]; v.project(this.camera);
      const x = (v.x + 1) / 2, y = (1 - v.y) / 2; b.left = Math.min(b.left, x); b.right = Math.max(b.right, x); b.top = Math.min(b.top, y); b.bottom = Math.max(b.bottom, y);
    }
    return b;
  }
  private spot = new THREE.Vector3(); private lean = new THREE.Euler(...NAV.rot, 'YXZ');
  /** Call after the canvases were redrawn. */
  refresh(aux: boolean) { this.dials.needsUpdate = true; this.signal.needsUpdate = true; if (aux) this.aux.needsUpdate = true; }

  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const c = this.camera, g = this.glass.uniforms; c.updateProjectionMatrix(); c.updateMatrixWorld();
    g.tDiffuse.value = read.texture; g.uRot.value.setFromMatrix4(c.matrixWorld); g.uEye.value.copy(c.position);
    const t = Math.tan((c.fov * Math.PI) / 360); g.uTan.value.set(t * c.aspect, t);
    const auto = renderer.autoClear; renderer.autoClear = false;
    const small = this.shrink.material as THREE.ShaderMaterial; small.uniforms.t.value = read.texture; small.uniforms.k.value = this.fresh ? 1 : 0.16; this.fresh = false; renderer.setRenderTarget(this.city); this.shrink.render(renderer);
    renderer.setRenderTarget(write); renderer.clear(); this.quad.render(renderer); renderer.render(this.scene, c);
    renderer.autoClear = auto;
  }
}

/** Two people on a sea wall, watching the light go. Nobody in particular. */
function photo(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 170; c.height = 210; const x = c.getContext('2d')!;
  x.fillStyle = '#e9dfc9'; x.fillRect(0, 0, 170, 210);
  const g = x.createLinearGradient(0, 12, 0, 160); g.addColorStop(0, '#5b3a35'); g.addColorStop(0.6, '#d9803f'); g.addColorStop(1, '#f2c27c'); x.fillStyle = g; x.fillRect(12, 12, 146, 146);
  x.fillStyle = '#ffe9bd'; x.beginPath(); x.arc(100, 112, 19, 0, 7); x.fill();
  x.fillStyle = '#8a4a2d'; x.fillRect(12, 126, 146, 32); x.fillStyle = '#f6cf93'; for (let i = 0; i < 6; i++) x.fillRect(88 + (i % 2) * 5, 129 + i * 5, 26 - i * 2, 2);
  x.fillStyle = '#1c1210'; x.fillRect(12, 146, 146, 12);
  for (const [px, h] of [[62, 1], [82, 0.9]]) { x.beginPath(); x.arc(px, 146 - 40 * h, 6.5, 0, 7); x.fill(); x.beginPath(); x.moveTo(px - 9, 148); x.quadraticCurveTo(px - 10, 146 - 33 * h, px, 146 - 33 * h); x.quadraticCurveTo(px + 10, 146 - 33 * h, px + 9, 148); x.fill(); }
  x.fillStyle = '#4a3a30'; x.font = 'italic 17px Georgia, serif'; x.fillText('before the rain', 28, 187);
  return c;
}
