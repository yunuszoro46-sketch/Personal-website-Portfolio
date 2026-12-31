import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beyond, DOORS, gatesSeen, leads, outlet } from '../core/doors';
import type { V3 } from '../core/math';
import { HAZE, NOISE, NO_REFLECT, glow, hazy } from './atmosphere';

/**
 * The portals of the knot. Each is a round window in a slow ring of dark stone, with light circling it like the
 * edge of a black hole: come close and it shows, rippling, the place on its other side. A thin line of light
 * stands over it, to be found by from far away. Amber leads somewhere new, blue is one you have been through.
 */
const FOV = 100, SEE = 300, POOL = 6;
interface Pane { mesh: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>; gate: number; way: number; /** Where it led when its picture was taken. */ to: number; u: number; shot: Shot | null }
interface Shot { target: THREE.WebGLRenderTarget; used: number; pane: Pane | null }

/** A thin ring of dark curved stones, four of them larger, with a few gaps. */
function ring(R: number) {
  const parts = Array.from({ length: 40 }, (_, i) => { const big = i % 10 === 0, thick = big ? 1.5 : 0.7; return new THREE.BoxGeometry(((Math.PI * 2) / 40) * (R + 1.4) * (i % 10 === 9 ? 0.5 : 0.97), thick, big ? 3.2 : 2).translate(0, R + 0.9 + thick / 2, 0).rotateZ((i / 40) * Math.PI * 2); });
  return mergeGeometries(parts);
}
/** The lines of light over the portals, all in one draw. None on the canal, where the black hole stands. */
function beams() {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  DOORS.forEach((d) => { if (Math.abs(d.x) < 60 && d.z < 800) return; const n = pos.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(d.x, d.y + d.h / 2 + 3, d.z); uv.push(u, v); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  const m = new THREE.Mesh(g, glow({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vFar; void main(){ vUv = uv; vec3 p = position; vec2 to = p.xz - cameraPosition.xz; float l = max(length(to), 1.); vFar = l; p.xz += vec2(-to.y, to.x) / l * uv.x * (1.1 + l * .0035); p.y += uv.y * 210.; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; varying float vFar; void main(){ float x = exp(-vUv.x * vUv.x * 5.), y = pow(max(1. - vUv.y, 0.), 1.6), run = .75 + .25 * sin(vUv.y * 34. - uTime * 1.6); gl_FragColor = vec4(vec3(1.,.62,.30) * x * y * run * .42 * smoothstep(20., 120., vFar) * exp(-vFar * .0009), 1.); }',
  }));
  m.frustumCulled = false; m.layers.set(NO_REFLECT); return m;
}

/** `picture` draws the city from a place into a target, in that place's own weather and universe. */
export function makeGates(light: boolean, picture: (cam: THREE.PerspectiveCamera, target: THREE.WebGLRenderTarget, universe: number) => void) {
  const group = new THREE.Group(), stone = hazy(new THREE.MeshStandardMaterial({ color: '#14161a', roughness: 0.55, metalness: 0.35 })), panes: Pane[] = [], rings: { stones: THREE.Mesh; halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; gate: number; /** 1 while the car drives by it without going in: the window clears. */ open: number }[] = [], shots: Shot[] = [], cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 5000);
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; cam.layers.enable(NO_REFLECT);
  DOORS.forEach((d, gate) => {
    const o = new THREE.Group(), R = d.w / 2; o.position.set(d.x, d.y, d.z); o.rotation.y = -d.yaw;
    const stones = new THREE.Mesh(ring(R), stone), halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 4, R * 4), glow({
      side: THREE.DoubleSide, uniforms: { uR: { value: R }, uSeed: { value: gate * 3.7 }, uKnown: { value: 0 } },
      vertexShader: 'varying vec2 vQ; varying vec3 vWp; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime, uR, uSeed, uKnown; varying vec2 vQ; varying vec3 vWp; ${NOISE}
        void main(){ float r = length(vQ) / uR, a = atan(vQ.y, vQ.x), o = max(r - 1., 0.); vec2 turn = vec2(cos(a - uTime * .22 + o * 2.4), sin(a - uTime * .22 + o * 2.4));
          float streak = fbm(turn * 3.2 + vec2(o * 9., uSeed)), rim = exp(-abs(r - 1.) * 46.), veil = exp(-o * 5.5) * smoothstep(.96, 1.02, r) * smoothstep(.30, .78, streak);
          float side = .62 + .38 * sin(a + uTime * .22 + uSeed); vec3 ink = mix(vec3(1.,.50,.17), vec3(.16,.72,.95), uKnown);
          vec3 c = mix(ink, vec3(1.,.95,.88), .16) * rim * 1.5 * side + ink * veil * 1.1 * side; float fog = exp(-distance(vWp, cameraPosition) * .0016);
          gl_FragColor = vec4(c * fog * smoothstep(2., 1.5, r), 1.); }`,
    }));
    halo.renderOrder = 1; o.add(stones, halo); rings.push({ stones, halo, gate, open: 0 });
    for (const way of [1, -1]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(R, 48), glow({
        blending: THREE.NormalBlending, uniforms: { tShot: { value: none }, uOn: { value: 0 }, uF: { value: new THREE.Vector3(Math.sin(d.yaw) * way, 0, -Math.cos(d.yaw) * way) }, uR: { value: new THREE.Vector3(Math.cos(d.yaw) * way, 0, Math.sin(d.yaw) * way) }, uRad: { value: R }, uClear: { value: 0 }, uSeed: { value: gate * 3.7 } },
        vertexShader: 'varying vec2 vQ; varying vec3 vWp; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D tShot; uniform float uTime, uOn, uSeed, uRad, uClear; uniform vec3 uF, uR; varying vec2 vQ; varying vec3 vWp; ${NOISE}${HAZE}
          vec3 seen(vec3 V){ float f = max(dot(V, uF), .05); return min(texture2D(tShot, clamp(.5 + .5 * vec2(dot(V, uR), V.y) / f / ${Math.tan((FOV * Math.PI) / 360).toFixed(4)}, .004, .996)).rgb, vec3(3.)); }
          void main(){ vec2 q = vQ; vec3 V = normalize(vWp - cameraPosition); float edge = uRad - length(q), t = uTime * .5 + uSeed;
            vec2 rip = vec2(vnoise(q * .35 + t) - .5, vnoise(q * .35 - t + 40.) - .5); float soft = .16 * exp(-edge * .5) + .035;
            vec3 a = seen(normalize(V + (uR * rip.x + vec3(0., rip.y, 0.)) * soft)), b = seen(normalize(V - (uR * rip.y + vec3(0., rip.x, 0.)) * soft)), c = seen(normalize(V + (uR * rip.y - vec3(0., rip.x, 0.)) * soft * 1.6)), pic = vec3(a.r, b.g, c.b) * .5 + (a + b + c) / 6.;
            float swirl = fbm(q * .12 + vec2(t * .3, -t * .4)); vec3 dim = mix(uLow, uWarm, swirl) * (1. + swirl * 2.);
            vec3 col = mix(dim, pic * 1.12, uOn);
            gl_FragColor = vec4(applyHaze(col, vWp), 1. - uClear); }`,
      }));
      m.material.depthWrite = true; m.renderOrder = -1; if (way < 0) m.rotation.y = Math.PI; o.add(m); panes.push({ mesh: m, gate, way, to: gate, u: 0, shot: null });
    }
    group.add(o);
  });
  group.add(beams());
  const u = (p: Pane) => p.mesh.material.uniforms;
  function drop(p: Pane) { if (p.shot) p.shot.pane = null; p.shot = null; u(p).tShot.value = none; u(p).uOn.value = 0; }
  function draw(p: Pane, now: number) {
    let s = shots.find((q) => q.pane === null);
    if (!s && shots.length < POOL) shots.push(s = { target: new THREE.WebGLRenderTarget(light ? 224 : 384, light ? 224 : 384, { type: THREE.HalfFloatType }), used: 0, pane: null });
    if (!s) s = shots.reduce((a, b) => (a.used < b.used ? a : b));
    if (s.pane) drop(s.pane);
    p.to = leads(p.gate, p.way); p.u = beyond(p.gate, p.way); const { pos, yaw } = outlet(p.to, p.way), y = Math.max(pos.y, 6);
    cam.position.set(pos.x, y, pos.z); cam.lookAt(pos.x + Math.sin(yaw) * 10, y, pos.z - Math.cos(yaw) * 10); cam.updateMatrixWorld();
    group.visible = false; picture(cam, s.target, p.u); group.visible = true;
    s.pane = p; s.used = now; p.shot = s; u(p).tShot.value = s.target.texture;
  }
  return {
    group,
    /** Fills in the windows you are coming up to, one a frame at most. `busy` puts it off. */
    update(eye: THREE.Vector3, dt: number, now: number, busy: boolean, car: V3, entering: boolean) {
      const known = gatesSeen();
      for (const q of rings) {
        const d = DOORS[q.gate], nx = Math.sin(d.yaw), nz = -Math.cos(d.yaw), side = (p: V3) => (p.x - d.x) * nx + (p.z - d.z) * nz, a = side(car), b = side(eye), u = q.halo.material.uniforms;
        // Driving on through without a yes: the window clears, so the car is never hidden behind it
        const by = !entering && Math.hypot(car.x - d.x, car.y - d.y, car.z - d.z) < 40 && (a * b < 0 || Math.abs(a) < 9);
        q.open += (Number(by) - q.open) * (1 - Math.exp(-dt * 11)); q.stones.rotation.z = now * 0.03 + q.gate; u.uKnown.value += (Number(known.includes(q.gate)) - u.uKnown.value) * (1 - Math.exp(-dt * 1.5));
        for (const p of panes) if (p.gate === q.gate) { p.mesh.material.uniforms.uClear.value = q.open; p.mesh.material.depthWrite = q.open < 0.02; p.mesh.visible = q.open < 0.98; }
      }
      let next: Pane | null = null, best = SEE;
      for (const p of panes) {
        if (p.shot && !busy && (p.to !== leads(p.gate, p.way) || p.u !== beyond(p.gate, p.way))) drop(p); // the knot has moved on
        const d = DOORS[p.gate], f = u(p).uF.value as THREE.Vector3, away = eye.distanceTo(p.mesh.parent!.position), front = (d.x - eye.x) * f.x + (d.z - eye.z) * f.z > 0;
        if (p.shot) { if (front && away < SEE) p.shot.used = now; u(p).uOn.value = Math.min(1, u(p).uOn.value + dt / 1.2); }
        else if (front && away < best) { best = away; next = p; }
      }
      if (next && !busy) draw(next, now);
    },
    /** Pictures for the way through a gate: what is behind it first, then other places seen lately. */
    mirrors(gate = -1, way = 1) { const first = panes.find((p) => p.gate === gate && p.way === way)?.shot; return shots.filter((s) => s.used > 0).sort((a, b) => Number(b === first) - Number(a === first) || b.used - a.used).map((s) => s.target.texture); },
  };
}

/**
 * The way between two places: a corridor of mirrors with six walls. Each pane holds another part of the city,
 * reflected in its neighbours for ever, tied together by threads of light. At the end the new place opens.
 */
export function makeTunnel() {
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true;
  const uniforms = { uWarp: { value: 0 }, uMix: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uDepth: { value: 20 }, uFront: { value: 0 }, uAspect: { value: 1.6 }, uRun: { value: 0 }, uTurn: { value: 0 }, tA: { value: none as THREE.Texture }, tB: { value: none as THREE.Texture }, tC: { value: none as THREE.Texture } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow({
    blending: THREE.NormalBlending, uniforms,
    vertexShader: 'uniform float uDepth; varying vec2 vP; void main(){ vP = position.xy; vec4 c = projectionMatrix * vec4(0., 0., -uDepth, 1.); gl_Position = vec4(position.xy, c.z / c.w, 1.); }',
    fragmentShader: `uniform float uTime, uWarp, uMix, uAspect, uRun, uTurn, uFront; uniform vec3 uA, uB; uniform sampler2D tA, tB, tC; varying vec2 vP; ${NOISE}
      vec2 fold(vec2 p, float n, float turn){ float s = 6.28318 / n, a = atan(p.y, p.x) + turn; a = abs(mod(a, s) - s * .5); return length(p) * vec2(cos(a), sin(a)); }
      vec3 place(vec2 uv, float k){ uv = clamp(uv, .01, .99); k = mod(k, 3.); return min(k < .5 ? texture2D(tA, uv).rgb : k < 1.5 ? texture2D(tB, uv).rgb : texture2D(tC, uv).rgb, vec3(4.)); }
      vec3 hue(float x){ x = fract(x) * 4.; vec3 a = vec3(1.,.36,.07), b = vec3(.08,.95,.52), c = vec3(.07,.55,1.15), d = vec3(1.1,.12,.16); return x < 1. ? mix(a, b, x) : x < 2. ? mix(b, c, x - 1.) : x < 3. ? mix(c, d, x - 2.) : mix(d, a, x - 3.); }
      /* The corridor seen in one fold: x is how far off the wall is, y / x where along the pane we look */
      vec3 hall(vec2 q, float wide, float shift){
        float z = .62 / max(q.x, .012), u = q.y / max(q.x, .001) / wide, s = z + uRun * 1.5 + shift, cell = floor(s), f = fract(s), m = abs(f * 2. - 1.), blur = clamp(fwidth(z) * 1.2, 0., 1.), side = mod(cell, 2.) < .5 ? 1. : -1.;
        vec2 uv = vec2(.5 + u * .47 * side, .10 + .80 * m); float d = .006 + .012 * u;
        vec3 pic = vec3(place(uv + vec2(d, 0.), cell).r, place(uv, cell).g, place(uv - vec2(d, 0.), cell).b); vec3 ink = hue(cell * .23 + uTurn * .21);
        float l = dot(pic, vec3(.33)); pic = max(mix(vec3(l), pic, 1.5), 0.) / (.62 + l * 1.5) * .95 * smoothstep(0., .16, l) + l / (.9 + l) * ink * .22 + ink * .008; pic *= .55 + .45 * smoothstep(0., .3, m);
        vec3 c = mix(pic, ink * .10, blur);
        float seam = exp(-min(f, 1. - f) * 34.) * (1. - blur) + exp(-(1. - u) * 26.) * .8; c += mix(ink, vec3(1.,.95,.88), .25) * seam * .55;
        // The threads that tie every universe to every other
        for(int i = 0; i < 3; i++){ float k = float(i) * 2.094, x = .5 + .40 * sin(s * 1.15 + k + uTurn), g = exp(-abs(u - x) * 46.) * (.35 + .65 * pow(.5 + .5 * sin(s * 5. - uRun * 9. + k), 4.)); c += hue(float(i) * .27 + s * .06) * g * .85 * (1. - blur); }
        return c * exp(-z * .13) * smoothstep(0., .07, q.x);
      }
      void main(){
        vec2 p = vP * vec2(uAspect, 1.); float r = length(p) + 1e-3, turn = uRun * .10 + uTurn;
        vec3 c = hall(fold(p, 6., turn), .5774, 0.) * .80 + hall(fold(p, 12., -turn * .7), .2680, 1.5) * .26;
        // Stars caught between the mirrors
        vec2 q = fold(p, 6., turn); float lz = log(q.x + .001) * 5. - uRun * 1.1; vec2 g = vec2(q.y / max(q.x, .01) * 9., lz * 2.), i = floor(g), o = fract(g) - .5; float h = hash2(i + 3.);
        c += step(.84, h) * smoothstep(.12, 0., length(o)) * mix(vec3(1.,.8,.55), vec3(.55,.85,1.2), fract(h * 91.)) * 1.1;
        // The end of the corridor: a small sun, then the place itself
        c += mix(uA, uB, uMix) * exp(-r * 5.) * .22 + mix(mix(uA, uB, uMix), vec3(1.,.93,.82), .5) * exp(-r * 16.) * .9;
        float rim = mix(2.6, -.35, uWarp), edge = r + .10 * (abs(fract((atan(p.y, p.x) + turn) / 1.0472) - .5) * 2. - .5); // it opens as a hexagon
        c += hue(uTurn * .21 + r * .3) * exp(-abs(edge - rim) * 9.) * .7;
        c = max(c, 0.); c /= 1. + .7 * max(c.r, max(c.g, c.b)); gl_FragDepth = uFront > .5 && length(p + vec2(0., .14)) > .52 ? 0. : gl_FragCoord.z; /* in front of the walls, but behind the car */
        gl_FragColor = vec4(c * .85, smoothstep(rim - .12, rim + .12, edge) * smoothstep(0., .12, uWarp)); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 60; mesh.layers.set(NO_REFLECT); mesh.visible = false;
  return {
    mesh, uniforms,
    /** The places that stand in the mirrors: the one ahead first. */
    show(shots: THREE.Texture[], turn: number) { const t = shots.length ? shots : [none]; uniforms.tA.value = t[0]; uniforms.tB.value = t[1 % t.length]; uniforms.tC.value = t[2 % t.length]; uniforms.uTurn.value = turn; },
    set(warp: number, depth: number, dt: number, aspect: number, front = false) { uniforms.uFront.value = front ? 1 : 0; mesh.visible = warp > 0.005; uniforms.uWarp.value = warp; uniforms.uDepth.value = depth; uniforms.uAspect.value = aspect; uniforms.uRun.value += dt * (0.35 + warp * 0.85); },
  };
}
