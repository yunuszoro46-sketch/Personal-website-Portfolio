import * as THREE from 'three';
import type { Box, City } from '../core/city';
import { MAZE_RECT } from '../core/maze';
import { CODE, HAZE, NOISE, shared } from './atmosphere';

/** The shape of light nearest to the visitor, which shines on the walls around it: where it is, how strong, what colour. */
export const lantern = { uLamp: { value: new THREE.Vector4(0, 0, 0, 0) }, uLampC: { value: new THREE.Color(0, 0, 0) } };

export function makeBuildings(city: City): THREE.Group {
  // Nearest to the boulevard first, so hidden walls fail the depth test
  const boxes = [...city.boxes, ...city.outer].sort((a, b) => Math.abs(a.x) + Math.abs(a.z) * 0.1 - Math.abs(b.x) - Math.abs(b.z) * 0.1);
  const material = facade(), group = new THREE.Group();
  const drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 36);
  for (const [list, base] of [[boxes.filter((b) => !b.round), new THREE.BoxGeometry(1, 1, 1)], [boxes.filter((b) => b.round), drum]] as [Box[], THREE.BufferGeometry][]) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    g.setAttribute('normal', base.attributes.normal);
    const pos = new Float32Array(list.length * 3), size = new Float32Array(list.length * 3), data = new Float32Array(list.length * 4);
    list.forEach((b, i) => {
      pos.set([b.x, (b.y0 + b.y1) / 2, b.z], i * 3);
      size.set([b.w, b.y1 - b.y0, b.d], i * 3);
      data.set([b.seed, b.style, b.round ? 1 : 0, b.y0], i * 4);
    });
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
    g.setAttribute('iSize', new THREE.InstancedBufferAttribute(size, 3));
    g.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 4));
    g.instanceCount = list.length;
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

/** One material for every wall in the city: shops, homes, offices, concrete, metal, pyramids. */
function facade(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lantern },
    vertexShader: /* glsl */ `
      attribute vec3 iPos, iSize; attribute vec4 iData;
      /* centroid: without it a wall seen edge-on reads past its own border and returns infinity */
      centroid varying vec3 vWp, vL; varying vec3 vN, vS; varying vec4 vD;
      void main(){
        vL = position * iSize; vS = iSize; vWp = iPos + vL; vN = normal; vD = iData;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.);
      }`,
    fragmentShader: /* glsl */ `
      centroid varying vec3 vWp, vL; varying vec3 vN, vS; varying vec4 vD;
      uniform float uTime; uniform vec4 uLamp; uniform vec3 uLampC;
      ${NOISE}${HAZE}${CODE}
      /* The Labyrinth has its own light, and its colour drifts from one part of it to the next. */
      const vec4 MAZE = vec4(${[MAZE_RECT.x0, MAZE_RECT.z0, MAZE_RECT.x1, MAZE_RECT.z1].map((n) => n.toFixed(1)).join(', ')});
      float mazeAt(vec2 p){ vec2 a = smoothstep(MAZE.xy - 24., MAZE.xy - 8., p) * smoothstep(MAZE.zw + 24., MAZE.zw + 8., p); return a.x * a.y; }
      vec3 mazeInk(vec2 p){
        float a = vnoise(p * .0042 + 3.), b = vnoise(p * .0036 + 41.);
        return mix(mix(vec3(.05,.62,.80), vec3(.10,.80,.36), smoothstep(.35, .62, a)), mix(vec3(1.,.42,.10), vec3(.92,.12,.13), smoothstep(.45, .72, a)), smoothstep(.42, .60, b));
      }
      /* Mostly warm rooms, some daylight tubes, a rare cyan. */
      vec3 lamp(float h){
        vec3 c = mix(vec3(1.,.47,.15), vec3(1.,.70,.38), fract(h*7.));
        if(h > .74) c = vec3(.62,.86,1.);
        if(h > .93) c = vec3(.10,.72,.85);
        return c;
      }
      void main(){
        vec3 n = normalize(vN);
        vec3 V = normalize(vWp - cameraPosition);
        float seed = vD.x, style = vD.y;
        float dist = length(vWp - cameraPosition);
        bool roof = abs(n.y) > .5, round_ = vD.z > .5;
        vec3 T = round_ ? normalize(vec3(-n.z, 0., n.x)) : abs(n.x) > .5 ? vec3(0,0,1) : vec3(1,0,0);
        float u = round_ ? atan(n.z, n.x) * vS.x * .5 : dot(vL, T), halfW = round_ ? vS.x * 1.5708 : dot(vS, T) * .5;
        float v = vWp.y, face = round_ ? 1. : n.x * 3. + n.z * 7.;
        vec4 zone = zones(vWp); float maze_ = mazeAt(vWp.xz);

        // Concrete: grime, streaks
        float g = vnoise(vec2(u + seed*90., v) * .16) * .6 + vnoise(vec2(u + seed*70., v) * .61) * .4;
        float streak = vnoise(vec2((u + seed*40.) * 1.3, v * .05));
        // What it is built of: dark panels, raw concrete, tile, or oxidised metal, each with its own stains
        float stuff = fract(seed * 83.);
        vec3 raw = stuff < .34 ? vec3(.030,.034,.038) : stuff < .66 ? vec3(.058,.055,.050) : stuff < .86 ? vec3(.046,.036,.030) : vec3(.030,.042,.042);
        float drip = smoothstep(.35, .85, streak) * smoothstep(.2, .8, vnoise(vec2(u * .21 + seed * 9., v * .021)));
        float fine_ = dist < 90. ? (vnoise(vec2(u, v) * 7.3 + seed) - .5) * .30 * smoothstep(90., 20., dist) : 0.;
        vec3 wall = raw * (.42 + .75 * g + fine_) * (1. - .55 * drip);
        if(style > .5 && style < 1.5) wall *= .5;
        if(zone.x > .5 && style < .5) wall *= mix(vec3(1.3,.95,.72), vec3(.9,1.,1.05), step(.6, fract(seed * 19.)));
        vec3 col = wall * (.06 + 2.4 * hazeColor(vec3(n.x, .12, n.z)));
        // Light spilling up from the street
        vec3 spill = streetGlow(vWp);
        col += (wall * .8 + .002) * spill * (2.0 * exp(-v / 8.) + .22 * exp(-v / 46.));
        // A few towers have floodlights at the foot, raking up between the piers
        float pier = abs(fract((u + halfW) / 6.2) - .5) * 2.;
        float flood = exp(-max(v - 9., 0.) / 26.) * (.15 + pow(pier, 5.) * 1.4) * step(.72, fract(seed * 57.)) * smoothstep(560., 60., abs(vWp.x)) * (1. - zone.z);
        if(!roof) col += (wall * 3. + .012) * AMBER * flood * 2.4;
        // Rim from the sunset
        col += wall * AMBER * max(-n.z, 0.) * uWarm.r * 4.;

        bool shop = !roof && v < 7. && vD.w < .1 && style < 3.5 && vS.y > 8. && min(vS.x, vS.z) > 9. && abs(vWp.x) < 660.;
        if(roof){
          float pud = smoothstep(.5,.62, fbm(vWp.xz * .13));
          vec3 R = reflect(V, vec3(0,1,0));
          col = wall * .10 + hazeColor(R) * mix(.04, .5, pud) * (.3 + .7 * pow(max(1. - abs(V.y), 0.), 3.));
        } else if(shop){
          // Shopfronts: a lit fascia, glass with a room behind it, or a shutter
          float bays = max(1., floor(halfW * 2. / 7.)), bw = halfW * 2. / bays;
          float bx = (u + halfW) / bw, id = floor(bx), f = fract(bx) * bw, h = hash2(vec2(id + face * 5., seed * 311.));
          float openTo = dot(vec4(.42, .06, .10, .30), zone) + (1. - min(zone.x + zone.y + zone.z + zone.w, 1.)) * .66;
          float lit = step(h, openTo), hh = fract(h * 37.7), kind = fract(h * 91.3);
          vec3 lc = zone.z > .5 ? vec3(.35,1.,.6) : zone.x > .5 ? lamp(hh * .7) : lamp(hh * .97);
          float aa = fwidth(u) + .01, jamb = smoothstep(.35, .35 + aa, f) * smoothstep(.35, .35 + aa, bw - f);
          float band = smoothstep(4.55, 4.55 + aa, v) * smoothstep(5.75, 5.75 - aa, v) * jamb;
          float win = smoothstep(.55, .55 + aa, v) * smoothstep(4.1, 4.1 - aa, v) * jamb;
          col += band * lit * (kind > .45 ? lc * (.75 + .25 * step(.12, fract(f * .8))) * 1.35 : lc * .12);
          if(win > .01){
            vec3 inside = vec3(.004);
            if(lit > .5){
              vec3 rd = vec3(dot(V, T), V.y, max(dot(V, -n), .03)), ro = vec3(f, v, 0.);
              vec3 lo = vec3(0.), hi = vec3(bw, 4.4, 6.), tt = (mix(lo, hi, step(0., rd)) - ro) / (rd + 1e-5 * (step(0., rd) * 2. - 1.));
              float t = min(min(tt.x, tt.y), tt.z); vec3 q = ro + rd * t;
              float back = step(5.95, q.z), ceil_ = step(4.35, q.y);
              float shelf = back * step(.35, fract(q.y * 1.1)) * (.35 + .65 * hash2(floor(vec2(q.x * 3., q.y * 1.1)) + h * 50.));
              inside = lc * (.16 + .30 * q.y / 4.4 + .45 * shelf) * (1. - .06 * q.z);
              inside += ceil_ * lc * 2.4 * step(.6, fract(q.x * .7)) * step(.3, fract(q.z * .5));
              // Somebody at the counter, somebody by the glass
              for(int i=0;i<2;i++){
                float zc = i == 0 ? 3.4 : 1.1, tz = zc / rd.z; vec3 c = ro + rd * tz;
                float hx = bw * (.2 + .6 * hash1(h * 70. + float(i) * 9.)) + sin(uTime * .25 + h * 40.) * .15;
                vec2 m = vec2(c.x - hx, c.y);
                float body = step(abs(m.x), .30 - .06 * smoothstep(.9, 1.5, m.y)) * step(m.y, 1.48) + step(length(m - vec2(0., 1.66)), .16);
                if(tz < t && fract(h * 53. + float(i) * .37) > .35) inside *= 1. - .93 * min(body, 1.);
              }
              if(kind > .86) inside = mix(inside, lc * .5 * (.5 + .5 * step(.5, fract(v * 4.))), .8);
            } else inside = wall * (.15 + .5 * step(.4, fract(v * 3.2))) * (.4 + spill * .5);
            vec3 R = reflect(V, n);
            inside += hazeColor(R) * pow(max(1. - abs(dot(V, n)), 0.), 4.) * .5;
            col = mix(col, inside * smoothstep(420., 60., dist) + lc * lit * .22 * smoothstep(60., 420., dist), win);
          }
        } else if(style > 4.5){
          col = AMBER * .5 * (zone.z > .5 ? .1 : 1.);
        } else if(style > 3.5){
          // Monolith: cast panels, deep joints, a slot of light here and there
          vec2 p = vec2(u + halfW, v) / vec2(9., 12.), id = floor(p), f = abs(fract(p) - .5);
          float joint = smoothstep(.485, .497, max(f.x, f.y)) * (1. - smoothstep(.02, .10, max(fwidth(p.x), fwidth(p.y))));
          col *= 1. - .75 * joint;
          col *= .8 + .35 * hash2(id + seed * 77.);
          float slot = step(.965, hash2(vec2(id.x * 3. + face, seed * 50.))) * step(.12, fract(v / 12.));
          float sx = abs(fract(p.x) - .5) * 9., sw = fwidth(u) * .7;
          float s = smoothstep(.34 + sw, .34 - min(sw, .3), sx) * slot * step(hash2(vec2(id.y, id.x * 7. + seed)), .72);
          col += lamp(fract(seed * 13.) * .8) * s * .55;
          float ledge = step(.988, hash2(vec2(id.y, seed * 61.))) * smoothstep(.6, .4, abs(fract(p.y) * 12. - .8));
          col += lamp(fract(seed * 31.) * .8) * ledge * .22;
        } else if(style < .5 || style > 1.5){
          // Windows: punched, ribbon, narrow or wide, by building
          float type = fract(seed * 43.);
          bool glassy = style > 1.5 && style < 2.5, pyr = style > 2.5;
          vec2 cell = pyr ? vec2(2.4, 3.0) : glassy ? vec2(type > .5 ? 3.1 : 1.6, 3.5) : zone.x > .5 ? vec2(2.7 + type, 3.6) : type < .3 ? vec2(4.6, 3.3) : type < .6 ? vec2(1.7, 3.3) : vec2(2.4, 4.1);
          vec2 p = vec2(u + halfW, v) / cell;
          vec2 id = floor(p), f = fract(p);
          vec2 fw = fwidth(p);
          float lod = smoothstep(.22, .85, max(fw.x, fw.y));
          vec2 lo = glassy ? vec2(.10,.36) : type < .3 ? vec2(.16,.46) : type < .6 ? vec2(.30,.30) : vec2(.28,.32);
          vec2 hi = glassy ? vec2(.90,.78) : type < .3 ? vec2(.84,.70) : type < .6 ? vec2(.70,.74) : vec2(.72,.70);
          vec2 aa = fw * .7 + .004;
          vec2 e = smoothstep(lo - aa, lo + aa, f) * (1. - smoothstep(hi - aa, hi + aa, f));
          float win = e.x * e.y, close_ = smoothstep(150., 70., dist), face_ = max(dot(V, -n), .06), bar = 0.;
          vec2 slope = vec2(dot(V, T), V.y) / face_, pane = f; float side = 0., sill = 0., head_ = 0.;
          if(close_ > 0. && !pyr){
            // The glass sits back in the wall: follow the eye through the opening, and see where it meets the reveal
            float deep_ = glassy ? .16 : .42; pane = f + slope * deep_ / cell * close_;
            vec2 bb = (min(cell.x, cell.y) * .02 + .02) / cell, in0 = smoothstep(lo - aa, lo + aa, pane), in1 = 1. - smoothstep(hi - aa, hi + aa, pane);
            side = 1. - in0.x * in1.x; sill = 1. - in0.y; head_ = 1. - in1.y;
            // Frames, one upright bar in the wide ones
            vec2 q0 = smoothstep(lo + bb, lo + bb + aa, pane), q1 = 1. - smoothstep(hi - bb - aa, hi - bb, pane); bar = 1. - q0.x * q0.y * q1.x * q1.y;
            float w = (hi.x - lo.x) * cell.x; if(w > 1.5) bar = max(bar, smoothstep(bb.x * .5 + aa.x, bb.x * .5, abs(pane.x - (lo.x + hi.x) * .5)));
            bar *= close_ * (1. - lod);
          }
          float h = hash2(id + seed * 731. + face);
          float bandy = hash2(vec2(id.y, seed * 91. + face));
          // Lights gather on a few floors and leave the rest of the tower dark
          float busy = pyr ? .34 : mix(.030, .46, pow(vnoise(vec2(id.x*.13, id.y*.22) + seed*50.), 2.6)) * (.45 + 1.1 * fract(seed * 7.7)) + step(.94, bandy) * (glassy ? .42 : .26);
          busy *= 1. + 1.6 * maze_;
          busy *= 1. - .3 * zone.z - .55 * zone.y;
          float on = step(h, busy);
          float hh = hash2(id * 1.7 + seed * 37.);
          vec3 lc = pyr ? mix(vec3(1.,.44,.12), vec3(1.,.68,.34), hh) : lamp(glassy ? .74 + .22 * fract(seed*13.) * step(.4, type) - .5 * step(type, .4) : hh * (zone.x > .5 ? .74 : .86) + .08 * seed);
          if(zone.z > .5) lc = mix(hh < .5 ? vec3(.22,1.,.42) : hh < .8 ? vec3(.7,1.,.3) : vec3(.2,.9,.9), lc, .12);
          float flick = hh > .988 ? step(.3, hash1(floor(uTime * 9.) + hh * 100.)) : 1.;
          float power = (.16 + 1.25 * pow(hash2(id + 9.1 + seed), 2.)) * flick;
          vec3 room = lc * power * .42;
          if(dist < 170. && win > .01 && on > .5){
            // Rooms with real depth: trace the view ray into a box behind the glass
            vec3 rd = vec3(dot(V, T) / cell.x, V.y / cell.y, max(dot(V, -n), .02) / 4.6);
            vec3 ro = vec3(pane, 0.);
            vec3 tt = (step(0., rd) - ro) / (rd + sign(rd) * 1e-5 + 1e-6);
            float t = min(min(tt.x, tt.y), tt.z);
            vec3 q = ro + rd * t;
            float shade = q.y > .97 ? 2.2 : q.y < .03 ? .28 : .62 + .5 * q.y;
            shade *= 1. - .45 * q.z;
            float shelf = step(q.y, .16 + .5 * hash2(vec2(floor(q.x * 5.), h * 90.))) * step(.96, q.z);
            shade *= 1. - .8 * shelf;
            // Now and then somebody is home, looking out at the rain
            float who = hash2(id + 21. + seed), tz = .10 / rd.z; vec3 c = ro + rd * tz;
            vec2 m = vec2((c.x - .3 - .4 * fract(who * 31.)) * cell.x, (c.y - lo.y) * cell.y);
            float body = min(1., step(abs(m.x), .30) * step(m.y, .78) + step(length(m - vec2(0., 1.0)), .17));
            shade *= 1. - .96 * body * step(.80, who) * step(tz, t);
            float blind = step(.72, hash2(id + 3.3 + seed)) * step(hash2(id + 5.) , f.y) * step(who, .8);
            vec3 deep = lc * power * shade * .62;
            deep = mix(deep, lc * power * .20 * (.7 + .3 * step(.5, fract(f.y * 14.))), blind);
            room = mix(deep, room, smoothstep(100., 170., dist));
          }
          vec3 R = reflect(V, n);
          float fres = pow(max(1. - abs(dot(V, n)), 0.), 4.);
          vec3 glass = vec3(.0015,.0028,.004) + hazeColor(R) * (.06 + .75 * fres);
          // The wall between the windows: floors cast in one piece, piers standing proud, a sill that throws a line of shadow and drips below
          if(!pyr && close_ > 0.){
            float k = close_ * (1. - lod); vec2 mid = (lo + hi) * .5;
            float pierK = smoothstep(.045, .02, min(f.x, 1. - f.x)), floorK = smoothstep(.05, .035, f.y), under = smoothstep(lo.y - .14, lo.y - .02, f.y) * step(f.y, lo.y) * step(lo.x - .03, f.x) * step(f.x, hi.x + .03);
            float lip = smoothstep(.035, .02, abs(f.y - lo.y + .025)) * step(lo.x - .04, f.x) * step(f.x, hi.x + .04);
            col *= 1. + k * (.35 * pierK - .5 * floorK + 1.1 * lip - .35 * under);
            float rust = smoothstep(.02, .0, abs(f.x - lo.x - .02)) + smoothstep(.02, .0, abs(f.x - hi.x + .02)); col *= 1. - .35 * k * rust * step(f.y, lo.y) * smoothstep(0., lo.y, f.y);
          }
          vec3 pane_ = mix(glass, room + glass * .4, on);
          pane_ = mix(pane_, wall * (.10 + spill * exp(-v / 12.)) + lc * power * on * .03, bar);
          // The reveal catches the light of the room it belongs to
          vec3 reveal = col * mix(.42, 1.25, sill) * (1. - .55 * head_) + wall * lc * power * on * (1.6 + 2.2 * sill);
          pane_ = mix(pane_, reveal, clamp(side + sill + head_, 0., 1.) * close_);
          vec3 near_ = mix(col, pane_, win);
          // Far away the grid would shimmer, so blend to its average brightness
          vec3 far_ = mix(col, lc * busy * .30 + glass * .35, .42);
          col = mix(near_, far_, lod);
          // Lived-in: air conditioners and balconies on the homes
          if(style < .5 && !pyr && lod < .9){
            float ac = step(.80, hash2(id + 71. + seed)) * step(f.y, .20) * step(.02, f.y) * step(.3, f.x) * step(f.x, .62);
            col = mix(col, wall * (.6 + spill * exp(-v / 20.)) * (.5 + .5 * step(.4, fract(f.y * 30.))), ac * (1. - lod));
          }
          // One vertical line of light on a few towers
          if(!pyr && !round_ && fract(seed * 17.) > .965) col += lamp(.75 + fract(seed*29.)*.25) * smoothstep(.34, .20, abs(halfW - abs(u) - .5)) * mix(.12, .8, smoothstep(30., 170., dist)) * (1. - zone.z);
        } else if(vS.x < 1. && vS.y > 8.){
          float top = smoothstep(1.1, .4, vS.y*.5 - vL.y);
          col += vec3(1.,.05,.03) * top * 9. * step(.5, fract(uTime * .55 + seed * 5.));
        } else {
          float rib = smoothstep(.1, .0, abs(fract(v * .8) - .5) - .38);
          col *= .6 + .4 * rib;
          if(vS.y > 11. && min(vS.x, vS.z) > 10.) col += AMBER * .9 * step(.93, hash2(floor(vec2(u / 5., v / 6.)) + seed * 40.)) * smoothstep(.22, .12, length(vec2(fract(u / 5.) - .5, (fract(v / 6.) - .5) * 1.2)));
        }
        // Towers there wear neon frames: tubes down the corners, rings around the floors, each in one colour
        if(zone.z > .01 && !roof && v > 7. && vS.y > 14. && vS.x > 5. && fract(seed * 23.) > .38){
          float gap = 7. + floor(fract(seed * 71.) * 4.) * 5., k = fract(seed * 47.), su = fwidth(u), sv = fwidth(v), floor_ = floor(v / gap);
          float edge = smoothstep(.16 + su, .16 - min(su, .1), abs(halfW - abs(u) - .7)) * step(.22, hash2(vec2(floor_, seed * 19. + face)));
          float ring = smoothstep(.16 + sv, .16 - min(sv, .1), abs(mod(v, gap) - .6)) * step(.45, hash2(vec2(floor_ * 3., seed * 29.))) * step(abs(u), halfW - .7);
          vec3 tube = k < .45 ? vec3(.10,.90,.34) : k < .68 ? vec3(.66,.95,.16) : k < .88 ? vec3(.08,.80,.74) : vec3(.12,.62,.95);
          float near_ = exp(-abs(halfW - abs(u) - .7) * .9) * .05, pulse = hash2(vec2(floor_, seed * 5.)) > .93 ? step(.3, hash1(floor(uTime * 11.) + floor_)) : 1.;
          col += tube * (max(edge, ring) * pulse * 1.5 + near_) * zone.z;
        }
        // The Labyrinth: light rises from the water, runs along the walls in thin lines, and falls on them from whatever hangs ahead
        if(maze_ > .01){
          vec3 ink = mazeInk(vWp.xz); float grain = .55 + .9 * g;
          col += ink * maze_ * grain * (.075 * exp(-v / 13.) + .026 * exp(-v / 62.)) * (roof ? .3 : 1.);
          if(!roof){
            float w = abs(n.x) > .5 ? vWp.z : vWp.x, sv = fwidth(v), id = floor(v / 34.), y = mod(v, 34.) - 6.5, own = hash2(vec2(id, seed * 17.));
            float on = id < .5 ? 1. : step(.52, own), wide = max(.13, sv * .7), line = smoothstep(wide + sv, wide, abs(y)) * (.13 / wide) * on;
            float run = fract(w / 96. * (own > .5 ? 1. : -1.) - uTime * .14 + own * 3.), pulse = pow(run, 9.);
            col += ink * maze_ * (line * (.55 + 3.4 * pulse) + on * exp(-abs(y) * .55) * (.035 + .16 * pulse)) * exp(-v / 150.);
          }
          vec3 to = uLamp.xyz - vWp; float ld = length(to);
          if(uLamp.w > .001) col += uLampC * uLamp.w * maze_ * grain * (.25 + .75 * max(dot(to / ld, n), 0.)) / (1. + ld * ld / 700.) * .2;
        }
        // The underground: walls lose their surface and the code shows through
        float code = roof ? 0. : dissolve(vWp);
        if(code > .01){ vec2 c = codeRain(vec2(u + halfW, v), seed * 90. + face); col = mix(col, col * .35 + mix(GREEN, vec3(.6,1.,.75), c.y) * c.x * (.75 + c.y), code); }
        col += wall * uFlash * vec3(3.,4.,6.) * max(n.y*.6 + .4, 0.);
        gl_FragColor = vec4(applyHaze(clamp(col, 0., 24.), vWp), 1.);
      }`,
  });
}
