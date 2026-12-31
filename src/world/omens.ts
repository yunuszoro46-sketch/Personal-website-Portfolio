import * as THREE from 'three';
import { rng } from '../core/math';
import { NO_REFLECT } from './atmosphere';
import { plate, strands, TURN } from './skyplate';

/** Five more things for the sky, from pictures Yunus chose: a star that watches, a web of galaxies, clocks, a helix, a chain of eclipses. */

/** An eclipse that looks back: the moon is the pupil, a nebula is the lid. */
/**
 * A star, and only a star, at first. Its dust lies in two uneven drifts, one above and one below, there is one dark spot in the
 * middle of its face, and once in a long while the drifts come closer together. It never says so, but it is looking at you.
 */
export const WATCH = /* glsl */ `vec4 watch(vec2 p, float t){ float r = length(p), an = atan(p.y, p.x); vec2 d = p / max(r, .0001); vec3 c = vec3(0.); const float R = .085; float n = fbm(p * 3.1 + vec2(t * .012, 3.)), m = fbm(p * 7.3 + n * 1.6 - t * .01), slow = pow(.5 + .5 * sin(t * .11), 14.);
  float wide = max(1. - p.x * p.x / 1.7, 0.), top = p.y - (.52 - .20 * slow) * pow(wide, .7) - (n - .5) * .34, low = p.y + (.40 - .10 * slow) * pow(wide, .7) + (m - .5) * .30, dust = exp(-abs(top) * 7.) * (.4 + .6 * smoothstep(-1.2, .5, p.x)) + exp(-abs(low) * 6.) * .62 * smoothstep(1.3, -.4, p.x);
  c += mix(vec3(.42,.10,.030), vec3(.10,.16,.24), smoothstep(.35, 1.1, r)) * dust * pow(m, 1.8) * 1.5 * wide; c += vec3(.16,.055,.020) * exp(-r * 3.4) * (.4 + n);
  float ray = fbm(d * 3.2 + vec2(t * .018, r * 1.2 - t * .04)), fine = vnoise(d * 21. + vec2(r * 2. - t * .07, 0.)), out_ = max(r - R, 0.);
  c += vec3(1.7,.85,.34) * exp(-out_ * mix(30., 7.5, ray * ray * 1.4)) * (.25 + 1.1 * ray * (.55 + .45 * fine)) + vec3(2.,1.35,.75) * exp(-out_ * 48.);
  c += vec3(.95,.62,.34) * (exp(-abs(p.y) * 130.) * exp(-abs(p.x) * 5.) + exp(-abs(p.x) * 130.) * exp(-abs(p.y) * 8.)) * .55;
  float face = smoothstep(R, R - .006, r), mu = sqrt(max(1. - r * r / (R * R), 0.)), grain = vnoise(p * 150. + t * .12) * .5 + vnoise(p * 62. - t * .05) * .5; vec3 sun = mix(vec3(1.5,.55,.12), vec3(2.6,1.95,1.15), mu) * (.72 + .42 * grain); sun *= 1. - .86 * smoothstep(.026, .009, r + (grain - .5) * .012); c = mix(c, sun, face); return vec4(c, max(face, dust * m * .30)); }`;
export const eye = () => plate(1.5, 0.85, /* glsl */ `
  vec4 w = watch(p, t); c += w.rgb; a = w.a; vec2 g = floor(p * 46.); float s = hash2(g + 5.); c += vec3(.8,.9,1.) * step(.965, s) * smoothstep(.35, 0., length(fract(p * 46.) - .5)) * (.5 + .5 * sin(t + s * 90.)) * (1. - a);
`, WATCH);

/** Every place in the web is a galaxy, and the web is what holds them. */
export function web(light: boolean): THREE.Object3D {
  const r = rng(1717), node: number[][] = [], n = light ? 70 : 130, pos: number[] = [], s: number[] = [], k: number[] = [], dot: number[] = [], ds: number[] = [], dk: number[] = [];
  const apart = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); node.push([0.1, 0.05, 0]);
  for (let tries = 0; node.length < n && tries < 9000; tries++) { const a = r() * 6.283, b = Math.pow(r(), 0.6) * 1.15, q = [Math.cos(a) * b * 1.35, Math.sin(a) * b * 0.8, (r() - 0.5) * 0.7]; if (node.every((o) => apart(o, q) > (light ? 0.17 : 0.13))) node.push(q); }
  node.forEach((q, i) => {
    const by = node.map((o, j) => [apart(q, o), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).filter(([, j], h) => h < 3 || j === 0 && h < 9);
    for (const [, j] of by) if (j > i || r() < 0.3) for (let c = 0; c < 3; c++) { // four loose threads for every tie
      const o = node[j], seed = r(), bow = [0, 1, 2].map(() => (r() - 0.5) * 0.13), at = (t: number) => [0, 1, 2].map((h) => q[h] + (o[h] - q[h]) * t + bow[h] * Math.sin(t * Math.PI)); for (let m = 0; m < 10; m++) { pos.push(...at(m / 10), ...at((m + 1) / 10)); s.push(m / 10, (m + 1) / 10); k.push(seed, seed); }
      for (let m = 0; m < 7; m++) { const w = at(r()); dot.push(w[0] + (r() - 0.5) * 0.02, w[1] + (r() - 0.5) * 0.02, w[2]); ds.push(0); dk.push(r()); }
    }
    dot.push(q[0], q[1], q[2]); ds.push(i ? 0.4 + r() * 0.6 : 1.6); dk.push(r());
  });
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, l = 0.5 + r() * 0.9, q = r(); pos.push(0.1, 0.05, 0, 0.1 + Math.cos(a) * l * 1.2, 0.05 + Math.sin(a) * l * 0.8, (r() - 0.5) * 0.4); s.push(2, 3); k.push(q, q); }
  const g = new THREE.Group(), turn = TURN('t * .021', 0.16);
  g.add(strands(pos, s, k, false, turn, 'float run = pow(max(sin((vS * 1.2 - t * .06 + vK * 9.) * 6.283), 0.), 10.); c = vS > 1.5 ? vec3(.55,.66,.85) * .22 * pow(3. - vS, 2.) : mix(vec3(.38,.52,.78), vec3(.85,.62,.42), step(.7, vK)) * (.10 + run * .42);'));
  g.add(strands(dot, ds, dk, true, `${turn} vC = (aK < .30 ? vec3(1.2,.62,.22) : aK < .52 ? vec3(.30,.70,1.3) : aK < .68 ? vec3(1.2,.24,.20) : aK < .84 ? vec3(.30,1.05,.72) : vec3(1.2,1.1,.95)) * (aS > 0. ? 1.15 : .42); gl_PointSize = aS > 0. ? ${light ? '5.' : '7.'} + aS * ${light ? '8.' : '15.'} : 1.5;`,
    'vec2 q = gl_PointCoord - .5; if(vS > 0.){ float a = vK * 40. + t * .05, u = sin(a), v = cos(a); q = mat2(v, -u, u, v) * q; q.y *= 1. + 1.6 * fract(vK * 13.); } float d = length(q), an = atan(q.y, q.x); c *= vS > 0. ? exp(-d * 9.) * (.45 + .9 * pow(.5 + .5 * cos(an * 2. + log(d + .02) * 5.), 2.)) * smoothstep(.5, .3, d) * 2.2 + exp(-d * 34.) * 2. : smoothstep(.5, .1, d);'));
  return g;
}

/** Clocks that lie on bent space. The closer to the hole, the slower they go, and the last one has begun to come apart. */
export const gears = () => plate(1.45, 0.95, /* glsl */ `
  // The grid sinks where the weight is
  vec2 h = p - vec2(.30, -.30); float well = .42 / (1. + dot(h, h) * 9.), y = p.y + .10 + well * smoothstep(.5, -.5, p.y), dist = .55 / max(.30 - y, .02); vec2 g = vec2((p.x - .1) * dist * 3.4 + (p.x - .3) * well * 3., dist * 5. - t * .05), w = fwidth(g) * 1.3 + .015, l = smoothstep(w, vec2(0.), abs(fract(g) - .5)); float floor_ = smoothstep(.24, -.1, y) * smoothstep(9., 2.5, dist);
  c += vec3(.10,.42,.60) * max(l.x, l.y) * floor_ * (.30 + 1.4 * well); c += vec3(.03,.10,.18) * well * floor_ * 2.;
  vec2 dusty = floor(p * 60.); float ds = hash2(dusty); c += vec3(1.1,.75,.42) * step(.95, ds) * smoothstep(.4, 0., length(fract(p * 60.) - .5)) * (.3 + .7 * sin(t * .8 + ds * 80.)) * .8;
  for(int i = 0; i < 5; i++){ float f = float(i), R = i == 0 ? .40 : i == 1 ? .23 : i == 2 ? .165 : i == 3 ? .125 : .10; vec2 at = i == 0 ? vec2(-.52,.20) : i == 1 ? vec2(.34,.44) : i == 2 ? vec2(.93,.06) : i == 3 ? vec2(-.02,-.36) : vec2(.52,-.34);
    vec2 q = rot(.3 - f * .47 + .05 * sin(t * .2 + f)) * (p - at - vec2(0., .012 * sin(t * .5 + f * 2.))) / R; q.y *= 1. + f * .13; float d = length(q), an = atan(q.y, q.x), px = 2.2 / R * .004; if(d > 1.7) continue;
    // The right side of the great one breaks into star dust
    float broke = i == 0 ? smoothstep(.15, .95, q.x * .8 - q.y * .35 + (fbm(q * 5. + 3.) - .5) * 1.3) : 0., crumb = step(.55 + broke * .4, hash2(floor(q * 26.) + f)); float keep = mix(1., crumb * .8, smoothstep(.1, .5, broke));
    float face = smoothstep(1., .985, d), rim = smoothstep(.07, .03, abs(d - .94)), rim2 = smoothstep(.018, .008, abs(d - .80)), hours = smoothstep(.10, .06, abs(d - .87)) * smoothstep(.10, .05, abs(fract(an / 6.2832 * 12.) - .5) * (1. - .4 * step(.5, fract(an / 6.2832 * 6.)))), mins = smoothstep(.02, .01, abs(d - .80)) * step(.7, fract(an / 6.2832 * 60.));
    float teeth = step(d, .54 + .035 * smoothstep(-.2, .2, sin((an + t * .10) * 26.))) * step(.41, d) + step(d, .115), spokes = step(abs(sin((an + t * .10) * 2.5)), .10 / max(d, .1) * .5) * step(d, .45); vec2 g2 = q - vec2(.34,-.28); float a2 = atan(g2.y, g2.x) - t * .19, d2 = length(g2), small = step(d2, .24 + .02 * smoothstep(-.2,.2,sin(a2 * 15.))) * step(.15, d2) + step(d2, .05);
    float slow = t * (i == 4 ? .02 : i == 3 ? .05 : .16), ha = 1.1 + f * 1.9 - slow * .083, ma = 2.4 + f - slow; vec2 hv = vec2(cos(ha), sin(ha)), mv = vec2(cos(ma), sin(ma)); float hand = step(0., dot(q, hv)) * smoothstep(.045, .03, abs(q.x * hv.y - q.y * hv.x)) * step(d, .5) + step(0., dot(q, mv)) * smoothstep(.030, .018, abs(q.x * mv.y - q.y * mv.x)) * step(d, .74);
    float light = .45 + .75 * smoothstep(-1., 1., q.x * -.5 + q.y * .8), grain = .7 + .5 * vnoise(q * 14. + f * 9.); vec3 copper = vec3(1.35,.56,.20) * light * grain; vec3 k = vec3(.045,.020,.012) * (1. + fbm(q * 4.)); k = mix(k, copper * .34, clamp(teeth + spokes, 0., 1.) * .9); k = mix(k, copper * .55, small * .9); k += copper * (rim * 1.1 + rim2 * .5) + vec3(1.6,.95,.45) * (hours + mins * .4); k = mix(k, vec3(2.,1.45,.85), clamp(hand, 0., 1.));
    float dim = 1. - f * .10; c = mix(c, k * dim, face * keep * .96); a = max(a, face * keep * .96); c += vec3(1.1,.42,.10) * exp(-max(d - 1., 0.) * 9.) * (1. - face) * .32 * dim;
    if(i == 0){ vec2 e = q - vec2(.75, -.2); float fly = step(.86, hash2(floor((q + vec2(-t * .015, t * .006)) * 22.))) * exp(-abs(length(e) - .45) * 2.6) * smoothstep(.1, .6, q.x) * smoothstep(1.65, 1.1, d); c += mix(vec3(1.5,.8,.35), vec3(.5,.9,1.3), step(.5, hash2(floor(q * 22.)))) * fly * 1.1; } }
`);

/** Space round a turning black hole, with the oldest spiral we know going up out of it and one wave of light crossing. */
export function helix(light: boolean): THREE.Object3D {
  const pos: number[] = [], s: number[] = [], k: number[] = [], dot: number[] = [], ds: number[] = [], dk: number[] = [], r = rng(38), line = (n: number, f: (t: number) => number[], kind: number) => { for (let i = 0; i < n; i++) { pos.push(...f(i / n), ...f((i + 1) / n)); s.push(i / n, (i + 1) / n); k.push(kind, kind); } };
  const U = light ? 26 : 44, V = light ? 12 : 18, tor = (u: number, v: number) => { const R = 0.50 + 0.30 * Math.cos(v); return [Math.cos(u) * R, 0.20 * Math.sin(v) - 0.34, Math.sin(u) * R]; };
  for (let i = 0; i < U; i++) line(20, (t) => tor((i / U) * 6.2832 + Math.sin(t * 6.2832) * 0.25, t * 6.2832), 0); for (let j = 0; j < V; j++) line(72, (t) => tor(t * 6.2832, (j / V) * 6.2832), 0); // the frame, dragged round by the hole
  for (let j = 0; j < 9; j++) line(80, (t) => { const R = 0.9 + j * 0.09; return [Math.cos(t * 6.2832) * R, -0.36 + 0.02 * Math.sin(j * 2), Math.sin(t * 6.2832) * R]; }, 1);
  const turn = (t: number, side: number) => { const a = t * 15 + side * Math.PI, w = 0.11; return [Math.cos(a) * w, -0.34 + t * 1.25, Math.sin(a) * w]; };
  for (const side of [0, 1]) for (let c = 0; c < 3; c++) line(150, (t) => { const q = turn(t, side); return [q[0] * (1 + c * 0.05), q[1] + c * 0.006, q[2] * (1 + c * 0.05)]; }, 2);
  for (let i = 0; i < 46; i++) { const t = (i + 0.5) / 46, a = turn(t, 0), b = turn(t, 1); pos.push(...a, ...b); s.push(t, t); k.push(3, 3); dot.push(...a, ...b); ds.push(t, t); dk.push(0.1, 0.1); }
  const wave = (t: number, up: boolean) => { const x = -1.25 + t * 2.5, q = Math.sin(t * 38) * 0.13 * Math.sin(t * Math.PI); return [x, 0.36 + x * -0.30 + (up ? q : 0), up ? 0.1 : 0.1 + q]; };
  for (const up of [true, false]) { line(190, (t) => wave(t, up), up ? 4 : 5); for (let i = 0; i < 95; i++) { const t = i / 95, a = wave(t, up); pos.push(a[0], 0.36 + a[0] * -0.30, 0.1, ...a); s.push(t, t); k.push(up ? 4.4 : 5.4, up ? 4.4 : 5.4); } }
  for (let i = 0; i < (light ? 700 : 1700); i++) { const q = Math.pow(r(), 0.7), a = Math.floor(r() * 2) * Math.PI + q * 7 + (r() - 0.5) * 0.8, R = 0.03 + q * 0.30; dot.push(0.82 + Math.cos(a) * R, 0.58 + Math.sin(a) * R * 0.5, Math.sin(a) * R * 0.8); ds.push(q); dk.push(0.5 + r() * 0.5); }
  const g = new THREE.Group(), tilt = TURN('t * .05', 0.42);
  const hole = plate(0.7, 0.7, 'vec2 q = p - vec2(0., -.30); float r = length(q); a = smoothstep(.135, .125, r); c += vec3(1.9,1.1,.45) * exp(-abs(r - .142) * 70.) * 1.2 + vec3(.9,.35,.08) * exp(-max(r - .14, 0.) * 13.) * .5; c *= 1. - a;'); g.add(hole);
  g.add(strands(pos, s, k, false, `if(aK < 3.5){ ${tilt} } if(aK > .5 && aK < 1.5) p.y += .018 * sin(length(p.xz) * 40. - t * 1.6);`, `float run = pow(max(sin((vS * 2. - t * .12) * 6.283), 0.), 12.); c = vK < .5 ? vec3(.05,.42,.46) * (.30 + run * .5) : vK < 1.5 ? vec3(.05,.30,.36) * .30 : vK < 2.5 ? vec3(1.35,.78,.22) * (.75 + run * 1.2) : vK < 3.5 ? vec3(.10,.62,.60) * .8 : (vK < 4.9 ? vec3(.16,.50,1.5) : vec3(1.4,.20,.12)) * (fract(vK) > .2 ? .22 : .95 + run); if(vK > 3.5) c *= sin(vS * 3.1416);`));
  g.add(strands(dot, ds, dk, true, `if(aK < .3){ ${tilt} } vC = aK < .3 ? vec3(.25,1.2,1.1) * 1.4 : mix(vec3(1.3,.95,.6), vec3(.35,.62,1.3), aS) * .8; gl_PointSize = aK < .3 ? 3.4 : 1.6;`, 'c *= smoothstep(.5, .1, length(gl_PointCoord - .5));'));
  g.traverse((o) => { if (o !== hole) o.layers.set(NO_REFLECT); }); hole.layers.set(NO_REFLECT); return g;
}

/** One eclipse, seven moments of it, climbing the sky. */
export const chain = () => plate(0.85, 1.35, /* glsl */ `
  for(int i = 0; i < 7; i++){ float f = float(i), way = f - 3., R = .150; vec2 at = vec2(.30 * (mod(f, 2.) * 2. - 1.) + way * .05, way * .305), q = (p - at) / R; float d = length(q); if(d > 3.6) continue;
    vec2 m = q - vec2(.94, .34) * way * .345 * (1. + .02 * sin(t * .4)); float an = atan(q.y, q.x), sun = smoothstep(1.02, .98, d), moon = smoothstep(1.0, .955, length(m)), full = exp(-way * way * 2.), n = fbm(q * 2.6 + f * 7.), rays = fbm(vec2(cos(an), sin(an)) * 3. + vec2(d * .8 - t * .06, f));
    vec3 k = mix(vec3(1.5,.62,.13), vec3(2.,1.35,.55), sqrt(max(1. - d * d, 0.))) * (.72 + .5 * n); c = mix(c, k * (1. - moon), sun); c = mix(c, vec3(.018,.012,.012) * (1. + n), sun * moon); a = max(a, sun);
    c += (vec3(1.35,.56,.13) * exp(-max(d - 1., 0.) * mix(5.5, 2.6, full)) * (.30 + .75 * full) * (.35 + 1.1 * rays) + vec3(2.2,1.5,.8) * exp(-abs(d - 1.02) * 26.) * full) * (1. - sun) * mix(1., .75, step(.5, abs(way))); }
`);
