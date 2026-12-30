import * as THREE from 'three';
import { NOISE, shared } from './atmosphere';

/**
 * A black hole over the end of the canal.
 *
 * Light paths are integrated once, at load, around a non-rotating (Schwarzschild) hole:
 * for every pixel we keep where the bent ray crosses the disc, first and second time.
 * Each frame then only paints moving gas at those points, so it costs a few texture reads.
 * Lengths are in event-horizon radii. The disc starts at 3, the last stable orbit.
 */
const TRACE = /* glsl */ `
  precision highp float; varying vec2 vUv; uniform float uWhat;
  void main(){
    vec2 s = (vUv * 2. - 1.) * vec2(.80, .50);
    float tilt = .145;
    mat3 R = mat3(1.,0.,0., 0.,cos(tilt),-sin(tilt), 0.,sin(tilt),cos(tilt));
    vec3 p = R * vec3(0., 0., 24.), v = R * normalize(vec3(s, -1.));
    vec3 c = cross(p, v); float h2 = dot(c, c);
    vec4 hits = vec4(0.); int n = 0; float shadow = 0., near = 99.;
    for(int i=0;i<900;i++){
      float r = length(p); near = min(near, r);
      if(r < 1.0){ shadow = 1.; break; }
      if(r > 30.) break;
      float dt = clamp(r * .035, .012, .5);
      // Leapfrog on the photon orbit equation
      v += -1.5 * h2 * p / pow(r, 5.) * dt * .5;
      vec3 q = p + v * dt; float rq = length(q);
      v += -1.5 * h2 * q / pow(rq, 5.) * dt * .5;
      if(p.y * q.y < 0.){
        vec3 x = mix(p, q, p.y / (p.y - q.y)); float d = length(x);
        if(d > 2.7 && d < 12.5){ if(n == 0) hits.xy = x.xz; else if(n == 1) hits.zw = x.xz; n++; if(n > 1 && uWhat < .5) break; }
      }
      p = q;
    }
    gl_FragColor = uWhat < .5 ? hits : vec4(shadow, near, 0., 1.);
  }`;

export function makeBlackHole(renderer: THREE.WebGLRenderer, width: number): THREE.Mesh {
  const quad = new THREE.PlaneGeometry(2, 2), cam = new THREE.Camera(), scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ uniforms: { uWhat: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: TRACE });
  scene.add(new THREE.Mesh(quad, mat));
  const [paths, shade] = [0, 1].map((what) => {
    const t = new THREE.WebGLRenderTarget(width, Math.round(width * 0.625), { type: THREE.HalfFloatType, depthBuffer: false });
    mat.uniforms.uWhat.value = what;
    renderer.setRenderTarget(t); renderer.render(scene, cam);
    return t.texture;
  });
  renderer.setRenderTarget(null); mat.dispose(); quad.dispose();

  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.25), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...shared, tPath: { value: paths }, tShade: { value: shade } },
    // Pinned to the sky: it turns with the view but never gets closer
    vertexShader: `varying vec2 vUv; varying float vY; void main(){ vUv = uv; vec3 d = mat3(modelMatrix) * position + modelMatrix[3].xyz; vY = normalize(d).y; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(d, 1.)).xyww; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tPath, tShade; uniform float uTime; varying vec2 vUv; varying float vY; ${NOISE}
      float gas(float r, float a, float t){
        // Inner gas orbits faster (Kepler), which winds the noise into streaks
        float w = a + t * 7. / pow(r, 1.5);
        vec2 q = vec2(cos(w), sin(w));
        return .5 * vnoise(vec2(r * 5.5, 0.) + q * 3.) + .3 * vnoise(vec2(r * 14., 9.) + q * 5.) + .2 * vnoise(vec2(r * 31., 4.) + q * 9.);
      }
      vec3 disc(vec2 x){
        float r = length(x);
        float body = smoothstep(2.85, 3.3, r) * smoothstep(12., 6.5, r);
        if(body < .001) return vec3(0.);
        float a = atan(x.y, x.x);
        // Two overlapping clocks, so the shear never winds up forever
        float p = uTime * .05, f1 = fract(p), f2 = fract(p + .5);
        float n = mix(gas(r, a, f1 * 20.), gas(r, a + 2., f2 * 20.), abs(f1 * 2. - 1.));
        n = smoothstep(.22, .82, n);
        // Doppler beaming: the side turning toward us is brighter and hotter
        float beta = .62 / sqrt(r - 1.), g = sqrt(1. - 1. / r) / (1. - beta * -x.x / r * .98);
        float heat = pow(3.2 / r, 1.1) * g;
        vec3 c = mix(vec3(1.,.20,.035), vec3(1.,.52,.16), smoothstep(.25, .75, heat)); c = mix(c, vec3(1.,.86,.66), smoothstep(.75, 1.45, heat));
        return c * body * (.10 + 1.5 * n) * pow(g, 3.) * pow(3.4 / r, 1.25) * 1.55;
      }
      void main(){
        vec4 h = texture2D(tPath, vUv); vec2 s = texture2D(tShade, vUv).xy;
        vec3 c = disc(h.xy) + disc(h.zw) * .75;
        // Photon ring: rays that skim 1.5 radii wrap around before escaping
        float ring = exp(-abs(s.y - 1.56) * 22.) * (1. - s.x);
        c += vec3(1.,.66,.36) * ring * .7;
        vec2 e = abs(vUv * 2. - 1.); float edge = smoothstep(1., .72, e.x) * smoothstep(1., .72, e.y);
        float l = length((vUv * 2. - 1.) * vec2(1., .8));
        c += vec3(.55,.17,.04) * exp(-l * 4.2) * .22 * (1. - s.x);
        float smog = smoothstep(.02, .30, vY);
        gl_FragColor = vec4(c * edge * mix(.25, 1., smog), max(s.x * .97, clamp(dot(c, vec3(.4)), 0., 1.)) * edge * mix(.4, 1., smog));
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = -5; // over the sky, under every neon glow
  const d = new THREE.Vector3(0.0, 0.335, -1).normalize();
  m.position.copy(d); m.lookAt(0, 0, 0); m.rotateZ(-0.24); m.scale.setScalar(0.56);
  return m;
}
