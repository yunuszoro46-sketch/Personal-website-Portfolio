import * as THREE from 'three';
import { CICADAS } from '../core/cipher';
import { rng } from '../core/math';
import { NOISE, glow, shared } from './atmosphere';

/** The big sign over the undercity, and the five small ones to find. */
export const SIGN = { x: -336, y: 182, z: -500, w: 132 };

/** A rough map of the world, one mark for each piece of land. */
const LAND = [
  '..............####..######..........................................', '......#####.######..######.....##...........####.....#######........', '..#################..####...........##..####################.######.', '.##################...##..#....####.##############################..', '....################.........#..##.############################.#...', '.....############.##.........#.#################################....', '......##############..........#################################.....', '......############............##.#####.########################.#....', '......###########.............###..####.####################..#.....', '.......#########.............##########.##################.#.#......', '........#######..............#################.############.........', '.........####.#.............#############.####..####.######.........', '..........###...............##############.##...###...###.#.........', '............###.............#############........##...#...#.........', '..............#####..........#############.......#.......#..........', '..............#######............########.........#..#.##...........', '..............#########..........#######...........##.###.###.......', '...............########...........######.............#.....###......', '...............########...........#######.#............#.##.........', '................######............######.##...........#######.......', '................######.............#####.#...........#########......', '................####...............####..............#########......', '...............####.................##................##..###..#....', '...............###...........................................#.#....', '...............##...................................................', '................#...................................................',
];

/** Upright cicada seen from above. The right half is a drawing, the left half is only characters. */
function paint(c: HTMLCanvasElement, map: boolean) {
  const x = c.getContext('2d')!, W = c.width, H = c.height, r = rng(1033), t = document.createElement('canvas'); t.width = W; t.height = H; const q = t.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (map) { // coast in dotted red
    const on = (u: number, v: number) => { const X = u * 68, Y = v * 26, i = Math.floor(X), j = Math.floor(Y), g = (a: number, b: number) => (LAND[b]?.[a] === '#' ? 1 : 0), fx = X - i, fy = Y - j; return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy + 0.24 * Math.sin(X * 3.1 + Math.sin(Y * 2.3) * 2) * Math.sin(Y * 2.7 + X * 0.6) > 0.5; };
    for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) { const a = on(i / W, j / H); if (a !== on((i + 4) / W, j / H) || a !== on(i / W, (j + 4) / H)) { x.fillStyle = r() < 0.35 ? '#d4472c' : '#c91d57'; x.fillRect(i, j, 3, 3); } }
  }
  const S = map ? H / 620 : H / 520, cx = W / 2, cy = map ? H * 0.40 : H * 0.42; q.translate(cx, cy); q.scale(S, S); q.lineCap = q.lineJoin = 'round';
  const wing = (s: number, solid: boolean) => { q.save(); q.scale(s, 1);
    const fore = new Path2D('M16 -38 C70 -110 210 -190 330 -196 C372 -196 368 -150 330 -110 C270 -48 150 10 60 26 C30 30 14 10 16 -38 Z'), hind = new Path2D('M20 14 C80 10 170 -10 226 14 C254 40 226 96 170 122 C112 146 40 110 20 14 Z');
    if (solid) { q.fill(fore); q.fill(hind); } else { q.lineWidth = 7; q.stroke(fore); q.stroke(hind);
      for (const [shape, x0, y0, far, a0, a1, rays] of [[fore, 16, -28, 380, -0.72, -0.02, 9], [hind, 20, 16, 260, -0.12, 0.95, 8]] as const) { q.save(); q.clip(shape); q.lineWidth = 2.6; const at = (i: number, t: number) => { const a = a0 + (a1 - a0) * i / rays + 0.16 * Math.sin(t * 2.6) * (0.5 - i / rays); return [x0 + Math.cos(a) * far * t, y0 + Math.sin(a) * far * t] as const; };
        for (let i = 0; i <= rays; i++) { q.beginPath(); q.moveTo(x0, y0); for (let t = 0.05; t <= 1.1; t += 0.05) q.lineTo(...at(i, t)); q.stroke(); if (i < rays) for (let t = 0.22 + (i % 2) * 0.05; t < 1.05; t += 0.10 + r() * 0.06) { q.beginPath(); q.moveTo(...at(i, t)); q.lineTo(...at(i + 1, t + 0.035)); q.stroke(); } } q.restore(); } }
    q.restore(); };
  const body = (s: number, solid: boolean) => { q.save(); q.scale(s, 1); const b = new Path2D('M0 -96 C26 -98 44 -84 46 -64 C48 -40 40 -26 38 6 C36 60 26 130 0 188 Z'); if (solid) q.fill(b); else { q.fill(b); q.globalCompositeOperation = 'destination-out'; q.lineWidth = 4; for (let i = 0; i < 9; i++) q.stroke(new Path2D(`M4 ${16 + i * 17} Q${20 - i} ${22 + i * 17} ${36 - i * 3} ${12 + i * 17}`)); q.stroke(new Path2D('M0 -60 Q26 -52 44 -62 M4 -40 L22 -22 L10 -2 M34 -46 L30 -10')); q.beginPath(); q.arc(20, -78, 5, 0, 7); q.fill(); q.globalCompositeOperation = 'source-over'; q.beginPath(); q.arc(42, -84, 12, 0, 7); q.fill(); } q.restore(); };
  q.fillStyle = q.strokeStyle = '#19b9ec'; wing(1, false); body(1, false);
  // The other half: letters where the shape is
  const m = document.createElement('canvas'); m.width = W; m.height = H; const k = m.getContext('2d')!; q.save(); const keep = q; const shape = document.createElement('canvas'); shape.width = W; shape.height = H;
  { const z = shape.getContext('2d')!; const old = t; const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; tmp.getContext('2d')!.drawImage(old, 0, 0); keep.setTransform(1, 0, 0, 1, 0, 0); keep.clearRect(0, 0, W, H); keep.translate(cx, cy); keep.scale(S, S); wing(-1, true); body(-1, true); z.drawImage(t, 0, 0); keep.setTransform(1, 0, 0, 1, 0, 0); keep.clearRect(0, 0, W, H); keep.drawImage(tmp, 0, 0); }
  q.restore(); const px = map ? 11 : 15; k.font = `${px}px "B612 Mono", monospace`; k.fillStyle = '#1492c4'; for (let j = 0; j < H; j += px * 0.98) for (let i = 0; i < cx; i += px * 0.62) if (r() < 0.86) k.fillText('0123456789abcdef#=+/:.'[Math.floor(r() * 22)], i, j + px); k.globalCompositeOperation = 'destination-in'; k.drawImage(shape, 0, 0);
  x.drawImage(t, 0, 0); x.drawImage(m, 0, 0);
}
const canvas = (w: number, h: number, map: boolean) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c, map); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function makeCicadas(light: boolean) {
  const group = new THREE.Group(), uFound = { value: 0 }, big = light ? 1024 : 2048;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.w * 0.62), glow({ side: THREE.DoubleSide, uniforms: { uMap: { value: canvas(big, Math.round(big * 0.62), true) }, uFound }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform float uFound, uTime; ${NOISE} void main(){ float tear = step(.985, hash2(vec2(floor(vUv.y * 90.), floor(uTime * 5.)))) * .02; vec3 c = texture2D(uMap, vUv + vec2(tear, 0.)).rgb; float line = .82 + .18 * sin(vUv.y * 900.), left = step(vUv.x, .5), sweep = exp(-abs(fract(vUv.y + uTime * .05) - .5) * 40.);
    float k = c.b > c.r ? .55 + uFound * 1.0 + sweep * .5 : .75; k *= mix(1., .55 + .45 * step(.25, hash2(floor(vUv * vec2(120., 70.)) + floor(uTime * 2.))), left); vec2 e = smoothstep(vec2(0.), vec2(.05), min(vUv, 1. - vUv)); gl_FragColor = vec4((c * k * 1.25 * line + vec3(.010,.007,.008)) * e.x * e.y, 1.); }` }));
  sign.position.set(SIGN.x, SIGN.y, SIGN.z); group.add(sign);
  const tex = canvas(512, 512, false), small = CICADAS.map((p, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), glow({ uniforms: { uMap: { value: tex }, uGone: { value: 0 } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec4 v = modelViewMatrix * vec4(0,0,0,1); v.xy += position.xy; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 vUv; uniform sampler2D uMap; uniform float uTime, uGone; void main(){ float r = length(vUv - .5); vec3 c = texture2D(uMap, vUv).rgb * (1.5 + .5 * sin(uTime * 2.6)) + vec3(.02,.24,.34) * exp(-r * 8.) * .5 * smoothstep(.5,.3,r); gl_FragColor = vec4(c * (1. - uGone * .75), 1.); }' })); m.position.set(p.x, p.y, p.z); m.name = `cicada${i}`; group.add(m); return m; });
  return { group, update(t: number, cam: THREE.Vector3, found: ReadonlySet<number>) { uFound.value += (found.size / CICADAS.length - uFound.value) * 0.02; sign.visible = cam.distanceTo(sign.position) < 700; small.forEach((m, i) => { m.visible = cam.distanceTo(m.position) < 260; m.position.y = CICADAS[i].y + Math.sin(t * 1.1 + i) * 0.6; (m.material as THREE.ShaderMaterial).uniforms.uGone.value = found.has(i) ? 1 : 0; }); } };
}

/** An old green screen on a tower by the undercity. Three initials drift from wall to wall; now and then they hit a corner. */
export const SCREEN = { x: -384, y: 99, z: -166.2, w: 44, h: 33 };
export function makeScreen(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
    float tri(float t){ return abs(fract(t) * 2. - 1.); }
    float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
    float bow(vec2 p){ p.x = max(p.x, 0.); return abs(length(p) - .165); }
    float logo(vec2 p){ vec2 q = p - vec2(0., -.60); float disc = max(length(q * vec2(.34, 1.7)) - .34, .11 - length(q * vec2(.8, 2.4))); p.x -= p.y * .28;
      float y = min(min(seg(p, vec2(-.96,.36), vec2(-.70,.05)), seg(p, vec2(-.44,.36), vec2(-.70,.05))), seg(p, vec2(-.70,.05), vec2(-.70,-.30)));
      float b = min(seg(p, vec2(-.20,-.30), vec2(-.20,.36)), min(bow(p - vec2(.06,.195)), bow(p - vec2(.06,-.135)))); b = min(b, min(min(seg(p, vec2(-.20,.36), vec2(.06,.36)), seg(p, vec2(-.20,.03), vec2(.06,.03))), seg(p, vec2(-.20,-.30), vec2(.06,-.30))));
      float h = min(min(seg(p, vec2(.50,-.30), vec2(.50,.36)), seg(p, vec2(.94,-.30), vec2(.94,.36))), seg(p, vec2(.50,.03), vec2(.94,.03))); return min(disc, min(y, min(b, h)) - .085); }
    void main(){ vec2 c = vUv - .5; c *= 1. + dot(c, c) * .16; vec2 s = c * vec2(4. / 3., 1.) * 2.; float t = uTime * .055, ax = tri(t), ay = tri(t * 1.37 + .2); vec2 at = vec2(mix(-.92, .92, ax), mix(-.62, .62, ay)); float hit = smoothstep(.93, 1., abs(ax * 2. - 1.)) * smoothstep(.90, 1., abs(ay * 2. - 1.));
      float d = logo((s - at) / .40), in_ = smoothstep(.02, -.02, d), bars = .55 + .45 * step(.45, fract(gl_FragCoord.x * .0 + vUv.x * 118.)), px = fwidth(vUv.x * 118.); bars = mix(bars, .78, smoothstep(.3, .9, px));
      vec3 col = vec3(.0015,.012,.004) + vec3(.14,1.,.30) * in_ * bars * (1.05 + hit * 2.) + vec3(.03,.42,.12) * exp(-max(d, 0.) * 5.) * .30; col += vec3(.02,.22,.07) * hit; col *= .9 + .1 * step(.5, fract(vUv.y * 160. + uTime * 3.)); vec2 e = smoothstep(vec2(.5), vec2(.485), abs(c)); gl_FragColor = vec4(col * e.x * e.y * (1. - dot(c, c) * .8), 1.); }` }));
  m.position.set(SCREEN.x, SCREEN.y, SCREEN.z); const frame = new THREE.Mesh(new THREE.BoxGeometry(SCREEN.w + 3, SCREEN.h + 3, 1.6).translate(0, 0, -0.9), new THREE.MeshStandardMaterial({ color: '#0b0d0c', roughness: 0.5, metalness: 0.4 })); m.add(frame); return m;
}
