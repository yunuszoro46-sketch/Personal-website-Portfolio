import * as THREE from 'three';
import { HAZE, NOISE, shared } from './atmosphere';

/**
 * The whole sky in one shader: a blood moon in the west, a dark sun in the east, pulsars, a ringed planet,
 * the Milky Way, meteors, a thin green eclipse over the underground, and clouds. The district sets which sky it is: night, sunset, storm, snow or deep blue.
 */
export function makeSky(calm = false): THREE.Group {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...shared, uCalm: { value: calm ? 0.12 : 1 } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform float uTime, uStorm, uSnow, uCloud, uCalm; ${NOISE}${HAZE}
      /* Where a direction lands on the plane that touches the sky at c, in units of that plane; far away behind it. */
      vec2 at(vec3 d, vec3 c, float size){ vec3 x = normalize(cross(c, vec3(0,1,0))), y = cross(x, c); return dot(d, c) > 0. ? vec2(dot(d, x), dot(d, y)) / size : vec2(99.); }
      mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
      /* One layer of stars on the faces of a cube: position, seed */
      float stars(vec2 p, float dens, float cut, out float seed){
        vec2 i = floor(p * dens), f = fract(p * dens) - .5; seed = hash2(i + 7.);
        vec2 o = (vec2(hash2(i + 1.), hash2(i + 2.)) - .5) * .5; float m = pow(fract(seed * 531.), 6.);
        return step(cut, seed) * smoothstep(.12 + .26 * m, 0., length(f - o)) * (.22 + 3.4 * m) * (.78 + .22 * sin(uTime * uCalm * 3. + seed * 900.));
      }
      /* A dead star: a hard point, and two beams like a lighthouse */
      vec3 pulsar(vec3 d, vec3 c, float turn, float rate, vec3 tint){
        vec2 p = at(d, normalize(c), .20); float r = length(p); if(r > 1.6) return vec3(0.);
        float spin = uTime * rate * uCalm; vec2 q = rot(turn + sin(spin) * .5) * p;
        float open = .5 + .5 * cos(spin); // the beam swings toward us and away
        float beam = exp(-abs(q.y) / (.006 + abs(q.x) * .055)) * exp(-abs(q.x) * 2.3) * (.25 + .75 * open);
        float halo = exp(-r * 13.) * .8 + exp(-r * 90.) * 9. * (.5 + open);
        float ring = exp(-pow((length(q * vec2(1., 2.6)) - .20 - .02 * sin(spin)) * 38., 2.)) * .35;
        return tint * (beam * 1.5 + ring) + mix(tint, vec3(1.), .7) * halo;
      }
      void main(){
        vec3 d = normalize(vD), col = hazeColor(d);
        float up = smoothstep(40., 220., cameraPosition.y);
        float clear = smoothstep(.02, .42 - up * .3, d.y + .05) * (1. - uDusk * .72 * smoothstep(.9, .1, d.y));
        // Clouds first: they decide how much of space can be seen
        vec2 cp = d.xz / (max(d.y, 0.) + .16);
        float roll = uTime * uCalm * (.008 + .03 * uStorm);
        float c1 = fbm(cp * 1.1 + roll), c2 = fbm(cp * 2.6 - roll * 1.6 + 9. + c1 * uStorm * 1.6);
        float cloud = smoothstep(.64 - uCloud * .42, .92 - uCloud * .30, c1 * .72 + c2 * .42) * smoothstep(.0, .18, d.y);
        cloud *= 1. - up * .75 * (1. - uStorm * .7) * (1. - uSnow * .6);
        float open = clear * (1. - cloud);

        // Deep space
        vec3 sd = abs(d); vec2 sp = sd.y > max(sd.x, sd.z) ? d.xz / d.y : sd.x > sd.z ? d.yz / d.x : d.xy / d.z;
        float s1, s2, a = stars(sp, 74., .90, s1), b = stars(sp + 3., 190., .955, s2);
        vec3 space = a * mix(vec3(1.,.70,.46), vec3(.60,.78,1.), fract(s1 * 77.)) * 1.5 + b * vec3(.8,.88,1.) * .7;
        // The galaxy, a river of dust from the south-east over the top
        float band = dot(d, normalize(vec3(.62, .30, .55))), dust = fbm(sp * 3.2 + 3.), veil = fbm(sp * 2. + 11. + dust * .8);
        float river = exp(-band * band * 11.);
        space += river * (.35 + .65 * smoothstep(.2, .75, veil)) * mix(vec3(.17,.085,.055), vec3(.075,.13,.19), dust) * smoothstep(.72, .30, dust) * .95;
        space += river * stars(sp + 9., 330., .90, s2) * vec3(1.,.9,.8) * .5;
        // A nebula, amber heart and cyan edge
        vec2 np = at(d, normalize(vec3(.62, .62, -.75)), .52); float nr = length(np);
        if(nr < 1.6){ float w = fbm(np * 2.2 + 5.), v = fbm(np * 3.1 + w * 2.4 + uTime * uCalm * .006); float body = smoothstep(1.35, .1, nr + (w - .5) * 1.1);
          space += body * (mix(vec3(.05,.30,.36), vec3(.62,.20,.055), smoothstep(.35,.62,v)) * pow(v, 2.) * 1.5 + vec3(1.,.82,.62) * pow(max(v - .5, 0.), 2.) * 2.6) * smoothstep(.25,.55,w + .12); }
        // Andromeda over the coast, with its two small companions
        vec2 gp = rot(-.62) * at(d, normalize(vec3(.35, .55, .75)), .46); if(length(gp) < 1.6){ vec2 g = gp * vec2(1., 3.5); float r = length(g), an = atan(g.y, g.x), arm = .5 + .5 * sin(an * 2. + log(r + .05) * 5.2 + 1.), dust = fbm(vec2(r * 9., an * 1.3) + 3.), grain = fbm(gp * 15.);
          float disc = exp(-r * 2.7) * smoothstep(1.35, .5, r), lane = smoothstep(.42, .60, dust + arm * .16) * smoothstep(.10, .26, r); float s3; vec3 c = mix(vec3(1.,.83,.62), mix(vec3(.62,.42,.40), vec3(.30,.48,.95), smoothstep(.35,.8,r)), smoothstep(.02,.40,r)) * disc * (.45 + .75 * arm + grain * .5) * (1. - lane * .72) * 1.25;
          c += vec3(1.,.90,.74) * (exp(-r * 13.) * 1.1 + exp(-length(gp * vec2(1.,1.5)) * 5.) * .10); c += vec3(.95,.35,.30) * smoothstep(.70,.80,grain) * disc * arm * 1.2 + stars(sp + 5., 420., .84, s3) * disc * vec3(.7,.84,1.) * 1.3; c += vec3(.9,.86,.8) * (exp(-length((gp - vec2(.10,-.23)) * vec2(1.,1.4)) * 26.) * .55 + exp(-length((gp - vec2(-.26,.15)) * vec2(1.3,1.)) * 40.) * .45); space += c; }
        space += pulsar(d, vec3(-.50,.95,.66), 1.9, .9, vec3(.55,1.,.86));
        // Meteors: one of three lanes fires now and then
        for(int i = 0; i < 3; i++){
          float fi = float(i), t = uTime * (uCalm < .5 ? .02 : 1.) / (4.3 + fi * 2.1) + fi * .37, n = floor(t), f = fract(t) * 5.;
          if(f > 1.) continue;
          vec3 c = normalize(vec3(hash1(n * 3.1 + fi) * 2. - 1., .35 + .5 * hash1(n * 5.7 + fi), hash1(n * 9.3 + fi) * 2. - 1.));
          vec2 p = rot(.5 + hash1(n + fi) * .9) * at(d, c, .5); float x = p.x - 1. + f * 2.2;
          space += vec3(.85,.93,1.) * exp(-abs(p.y) * 420.) * smoothstep(0., .01, x) * exp(-x * 5.) * (1. - f) * 3.;
        }
        col += space * open * (.55 + .45 * up);

        // Blood moon, huge and low in the west, with the shadow of the earth across it
        float smog = exp(-max(d.y - .10, 0.) * 8.);
        vec2 mp = at(d, normalize(vec3(-1., .40, .12)), .135); float r = length(mp), disc = smoothstep(1.008, .992, r);
        if(r < 6.){
          float z = sqrt(max(1. - r * r, 0.)); vec2 q = mp / (1. + z) * 3.;
          float mare = smoothstep(.42, .64, fbm(q * 1.5 + 4.)), rough = fbm(q * 7.) - .5, crater = 0.;
          for(int i = 0; i < 9; i++){ vec2 c = vec2(hash1(float(i) * 3.1), hash1(float(i) * 7.7)) * 2.6 - 1.3; float s = .06 + .17 * hash1(float(i) * 5.3);
            float e = length(q * .75 - c) / s; crater += smoothstep(1.15, 1., e) * smoothstep(.75, 1., e) * .26 - smoothstep(1., .2, e) * .10; }
          float shade = smoothstep(-.9, 1.25, mp.x * .75 + mp.y * .66);
          vec3 moon = mix(vec3(.16,.010,.006), vec3(.86,.17,.055), shade) + vec3(1.,.62,.40) * pow(shade, 7.) * .75;
          moon *= (.88 - .42 * mare + crater + rough * .22) * (.42 + .58 * z);
          col = mix(col, moon, disc * (1. - smog * .5) * (1. - cloud * .82));
          col += vec3(.42,.055,.022) * exp(-max(r - 1., 0.) * 1.5) * (1. - disc) * .36 * (1. - cloud * .6);
        }
        // A thin second moon
        vec2 cr = at(d, normalize(vec3(-.72, .86, -.36)), .020); float cd = smoothstep(1.05, .95, length(cr));
        col = mix(col, vec3(.02,.03,.045), cd * open * .7); col += vec3(.80,.90,1.) * cd * smoothstep(.72, 1.02, length(cr - vec2(-.42, .30))) * open * 1.4;

        // At sunset two huge pale discs stand behind the dark sun
        vec2 gq = at(d, normalize(vec3(1., .30, -.30)), .30); float g1 = length(gq), g2 = length(gq + vec2(0., .22)) / .66, dusty = uDusk * smoothstep(-.02, .06, d.y);
        col = mix(col, mix(vec3(.85,.21,.045), vec3(1.05,.40,.10), smoothstep(-1., 1., gq.y)) * .62, smoothstep(1.006, .994, g1) * dusty * .72);
        col = mix(col, mix(vec3(1.1,.42,.14), vec3(1.15,.80,.38), smoothstep(-1., .6, gq.y)) * .78, smoothstep(1.008, .992, g2) * dusty * .75);
        // Dark sun in the east: an eclipse that never ends
        vec2 sq = at(d, normalize(vec3(1., .42, -.30)), .105); float sr = length(sq);
        if(sr < 9.){
          float sa = atan(sq.y, sq.x), tick = uTime * uCalm * .03; vec2 ring = vec2(cos(sa), sin(sa));
          float rays = vnoise(ring * 5. + vec2(tick, 7.)) * .6 + vnoise(ring * 14. - tick) * .4;
          float fine = vnoise(ring * 46. + sr * .3);
          float corona = exp(-(sr - 1.) * mix(3.4, .85, smoothstep(.30, .72, rays))) * (.65 + .55 * fine);
          float hole = smoothstep(.985, 1.01, sr);
          vec3 c = mix(vec3(1.,.50,.16), vec3(1.,.90,.74), exp(-(sr - 1.) * 4.)) * corona * 1.15;
          c += vec3(1.,.93,.85) * exp(-abs(sr - 1.015) * 60.) * 3.2;
          float prom = smoothstep(.62, .80, vnoise(ring * 6. + vec2(3., tick * 2.))) * exp(-abs(sr - 1.05 - .06 * vnoise(ring * 20. + tick * 4.)) * 26.);
          c += vec3(1.,.10,.05) * prom * 2.6;
          float bead = exp(-length(sq - vec2(.66, .76)) * 11.); c += vec3(1.,.95,.86) * bead * 5.;
          float seen = (1. - cloud * .85) * (1. - smog * .35);
          col = mix(col, vec3(.0007), (1. - hole) * seen) + c * hole * seen;
        }
        // Over the green air, a sun almost covered: one thin arc, its hottest part burnt orange
        if(uJade > .01){
          vec2 jp = rot(.20) * at(d, normalize(vec3(-.52, .47, -.80)), .165); float jr = length(jp), arc = max(dot(jp / max(jr, .001), vec2(0., 1.)), 0.);
          float limb = exp(-abs(jr - 1.) * mix(90., 34., arc)) * pow(arc, 1.5), glow_ = exp(-abs(jr - 1.) * 3.6) * pow(arc, 1.2);
          col = mix(col, vec3(.002,.040,.026), smoothstep(1.01, .97, jr) * .55 * uJade);
          col += (vec3(.10,.85,.36) * glow_ * .26 + mix(vec3(.30,1.,.52), vec3(1.5,1.02,.56), smoothstep(.72, .98, arc)) * limb * 1.7) * uJade * (1. - cloud * .6);
        }
        // A ringed planet in the south
        vec2 pp = rot(-.42) * at(d, normalize(vec3(.30, .52, 1.)), .11); float pr = length(pp);
        if(pr < 4.){
          float z = sqrt(max(1. - pr * pr, 0.)), day = smoothstep(-.25, .95, dot(vec3(pp, z), normalize(vec3(-.7,.45,.42))));
          float bands = fbm(vec2(pp.y * 6. + fbm(pp * 2.5) * .8, 3.)), body = smoothstep(1.01, .98, pr);
          vec3 ball = mix(vec3(.10,.23,.27), vec3(.68,.42,.24), bands) * (.012 + day * 1.05);
          vec2 rp = vec2(pp.x, pp.y * 4.2); float rr = length(rp), grain = vnoise(vec2(rr * 34., 2.)) * .6 + vnoise(vec2(rr * 90., 5.)) * .4;
          float gap = smoothstep(1.32, 1.36, rr) * smoothstep(2.55, 2.5, rr) * (1. - smoothstep(.03, .01, abs(rr - 2.05))), front = step(pp.y, 0.);
          float dark = 1. - .9 * smoothstep(1.05, .85, abs(dot(pp, normalize(vec2(.45,.7))))) * step(0., pp.x * .7 - pp.y * .45);
          vec3 rc = vec3(.70,.55,.40) * gap * (.25 + grain * .75) * dark * .8; float k = open;
          col = mix(col, ball, body * k); col = mix(col, rc, gap * (.35 + .5 * grain) * k * max(front, 1. - body));
          col += vec3(.20,.42,.50) * exp(-max(pr - 1., 0.) * 9.) * (1. - body) * day * .25 * k;
        }

        // The clouds themselves: city light under them, last sun or lightning inside them
        vec3 under = hazeColor(vec3(d.x, .02, d.z)) * .55 + vec3(.010,.013,.018);
        vec3 lit = under * (.35 + 1.0 * c2);
        float sunward = max(dot(d, normalize(vec3(1., .25, -.3))), 0.);
        lit = mix(lit, mix(vec3(.10,.028,.030), vec3(1.05,.34,.085), pow(sunward, 2.) * .8 + .2) * (.18 + 1.05 * pow(c2, 1.5)), uDusk);
        lit = mix(lit, vec3(.030,.037,.043) * (.18 + 1.7 * c2 * c2), uStorm);
        lit = mix(lit, mix(vec3(.075,.090,.102), vec3(.014,.070,.036), uJade) * (.55 + .6 * c2), uSnow * .8);
        col = mix(col, lit, cloud * (.84 + .14 * uStorm));
        // Lightning far away in the west is always there; close by, it takes the whole sky
        float beat = uTime * uCalm * .43, id = floor(beat), hit = step(.45, hash1(id * 7.7)) * exp(-fract(beat) * 9.) * (.6 + .4 * step(.5, fract(beat * 24.)));
        vec2 bp = at(d, normalize(vec3(-1., .16 + .12 * hash1(id), -.25 + .9 * hash1(id * 3.3))), .30);
        col += vec3(.42,.56,.95) * hit * uCalm * exp(-dot(bp, bp) * 1.5) * (.10 + .9 * c2) * (.35 + uStorm) * smoothstep(-.02, .1, d.y);
        float path = bp.x + (vnoise(vec2(bp.y * 2.6, id)) - .5) * .9 + (vnoise(vec2(bp.y * 11., id + 4.)) - .5) * .22, fork = bp.x - .15 - bp.y * .5 + (vnoise(vec2(bp.y * 5., id + 9.)) - .5) * .7;
        float bolt = exp(-abs(path) * 95.) * smoothstep(1.1, .5, abs(bp.y)) + exp(-abs(fork) * 120.) * smoothstep(.1, -.05, bp.y) * smoothstep(-.8, -.4, bp.y) * .5;
        col += vec3(.75,.85,1.) * bolt * hit * uCalm * (.8 + 3. * uStorm) * step(-.02, d.y);
        col += cloud * uFlash * vec3(.5,.6,1.) * (.4 + c2);
        col = mix(col, mix(vec3(.060,.074,.084), vec3(.014,.086,.040), uJade), uSnow * .5 * smoothstep(.7, 0., d.y));
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 10; // after the city, so hidden sky is never shaded
  group.add(dome);
  return group;
}
