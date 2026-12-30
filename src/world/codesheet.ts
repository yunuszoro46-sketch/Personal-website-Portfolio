import * as THREE from 'three';
import { glow, shared } from './atmosphere';
import holeSource from './blackhole.ts?raw';
import tripSource from '../core/journey.ts?raw';

/** This game's own source code, printed on a long sheet. Reads across; runs down. Repeats. */
let sheet: THREE.CanvasTexture | null = null;
export function codeSheet(): THREE.CanvasTexture {
  if (sheet) return sheet;
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!, H = 1024 / 44;
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.font = '400 17px "B612 Mono", monospace'; x.textBaseline = 'middle';
  const lines = (tripSource + holeSource).split('\n').flatMap((l) => l.match(/.{1,92}/g) ?? []).slice(0, 44);
  lines.forEach((l, i) => {
    let at = 14; const word = /(\/\/.*|\/\*.*|'[^']*'|\b(?:const|let|return|export|import|from|for|while|if|class|interface|type|new)\b|\b\d[\d.]*\b)/g;
    for (const part of l.split(word)) { if (!part) continue; x.fillStyle = /^\/[/*]/.test(part) ? '#4B9B65' : /^'/.test(part) ? '#d8894f' : /^\d/.test(part) ? '#e8b36a' : /^(const|let|return|export|import|from|for|while|if|class|interface|type|new)$/.test(part) ? '#4fb3c6' : '#e9dfcb'; x.fillText(part, at, (i + .5) * H); at += x.measureText(part).width; }
  });
  sheet = new THREE.CanvasTexture(c); sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping; sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8; return sheet;
}

/** A sheet of code pulled off the harbour and up into the black hole, burning as it arrives. The hole never gets closer, so neither does its end. */
export function makeStream(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(1, 1, 6, 160).translate(.5, .5, 0);
  const m = new THREE.Mesh(g, glow({ side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...shared, tCode: { value: codeSheet() } },
    vertexShader: /* glsl */ `varying vec2 vUv; uniform float uTime;
      vec3 way(float t){ vec3 a = vec3(0.,3.,-650.), b = vec3(-130.,-60.,-1500.), c = cameraPosition + normalize(vec3(-.075,.305,-1.)) * 3800.; return mix(mix(a, b, t), mix(b, c, t), t); }
      void main(){ vUv = uv; float t = uv.y; vec3 p = way(t), f = normalize(way(t + .01) - p), s = normalize(cross(f, vec3(0.,1.,0.)));
        float tw = sin(t * 7. - uTime * .11) * .55; s = s * cos(tw) + vec3(0.,1.,0.) * sin(tw);
        p += s * (uv.x - .5) * mix(26., 230., t * t) * (1. - .8 * smoothstep(.8, 1., t)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tCode; uniform float uTime;
      void main(){ float t = vUv.y, l = pow(t, .62); vec3 c = texture2D(tCode, vec2(vUv.x, -l * 34. + uTime * .06)).rgb; float ink = max(c.r, c.g);
        c = mix(c * .30, vec3(1.5,.62,.16) * (ink * .8 + .10), smoothstep(.45, .97, t)); gl_FragColor = vec4(c * smoothstep(0., .07, t) * smoothstep(1., .96, t) * smoothstep(0.,.04,vUv.x) * smoothstep(1.,.96,vUv.x), 1.); }` }));
  m.frustumCulled = false; m.renderOrder = 2; return m;
}
