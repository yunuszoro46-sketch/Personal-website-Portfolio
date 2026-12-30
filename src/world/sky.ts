import * as THREE from 'three';
import { HAZE, NOISE, shared } from './atmosphere';

export function makeSky(): THREE.Group {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...shared },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform float uTime; ${NOISE}${HAZE}
      void main(){
        vec3 d = normalize(vD);
        vec3 col = hazeColor(d);
        // Moon: huge, low, seen through smog
        vec3 md = normalize(vec3(-1., .40, .12));
        vec3 rx = normalize(cross(md, vec3(0,1,0))), ry = cross(rx, md);
        vec2 mp = vec2(dot(d, rx), dot(d, ry)) / .085;
        float r = length(mp);
        float disc = smoothstep(1.01, .985, r) * step(0., dot(d, md));
        float z = sqrt(max(1. - r*r, 0.));
        vec2 sp = mp / (1. + z) * 3.;
        float mare = smoothstep(.42,.64, fbm(sp * 1.5 + 4.));
        float crater = 0.;
        for(int i=0;i<9;i++){ vec2 c = vec2(hash1(float(i)*3.1), hash1(float(i)*7.7)) * 2.6 - 1.3; float s = .07 + .2*hash1(float(i)*5.3);
          float q = length(sp*.75 - c) / s; crater += smoothstep(1.15, 1., q) * smoothstep(.75, 1., q) * .3 - smoothstep(1., .2, q) * .10; }
        vec3 moon = mix(vec3(.80,.46,.22), vec3(.40,.18,.075), mare) * (.72 + crater) * (.45 + .55 * z);
        float smog = exp(-max(d.y - .14, 0.) * 7.);
        float glowM = exp(-max(r - 1., 0.) * 2.1) * (1. - disc);
        // Two cloud decks lit from below by the city
        vec2 cp = d.xz / (max(d.y, 0.) + .16);
        float c1 = fbm(cp * 1.1 + uTime * .008), c2 = fbm(cp * 2.6 - uTime * .013 + 9.);
        float cloud = smoothstep(.40, .78, c1 * .7 + c2 * .42) * smoothstep(.02, .2, d.y);
        // Climb out of the smog and the sky opens up: stars, then the Milky Way
        float up = smoothstep(60., 230., cameraPosition.y), clear = smoothstep(.65 - up * .55, .95 - up * .5, d.y + .12);
        cloud *= 1. - up * .75;
        vec3 sd = abs(d); vec2 sp2 = sd.y > max(sd.x, sd.z) ? d.xz / d.y : sd.x > sd.z ? d.yz / d.x : d.xy / d.z;
        vec2 si = floor(sp2 * 150.), sf = fract(sp2 * 150.) - .5; float sh = hash2(si + 7.);
        float star = step(.965, sh) * smoothstep(.34, .0, length(sf - (vec2(hash2(si + 1.), hash2(si + 2.)) - .5) * .5)) * (.25 + 2.2 * pow(fract(sh * 531.), 5.));
        star *= .75 + .25 * sin(uTime * 3. + sh * 900.);
        float band = dot(d, normalize(vec3(.62, .30, .55))); float dust = fbm(sp2 * 3.2 + 3.);
        float milky = exp(-band * band * 16.) * smoothstep(.22, .75, fbm(sp2 * 2. + 11.) + .12);
        col += (star * mix(vec3(1.,.74,.5), vec3(.62,.78,1.), fract(sh * 77.)) * 1.1 + milky * mix(vec3(.10,.055,.10), vec3(.085,.10,.17), dust) * smoothstep(.75, .35, dust)) * clear * (1. - cloud) * (.35 + .65 * up);
        col = mix(col, moon, disc * (1. - smog * .55) * (1. - cloud * .55));
        col += vec3(.34,.115,.032) * glowM * .55;
        vec3 lit = hazeColor(vec3(d.x, .02, d.z)) * .55 + vec3(.012,.016,.022);
        col = mix(col, lit * (.35 + 1.0 * c2), cloud * .8 * (1. - disc * .5));
        col += cloud * uFlash * vec3(.5,.6,1.) * (.4 + c2);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 10; // after the city, so hidden sky is never shaded
  group.add(dome);

  return group;
}
