import * as THREE from 'three';
import { BOARD_H, BOARD_W, type Board } from '../core/tour';
import { profile, projects, stops } from '../data/profile';
import { HAZE, NOISE, glow, hazy, shared } from './atmosphere';
import { FACES, installation } from './installations';
import { H, MONO, W, poster, title, wrap, type Ctx } from './posters';


/** What a board says, as a few small lines of terminal: `$` asks, `>` answers, `#` is an aside. */
function term(x: Ctx, lines: string[], left: number, top: number, size = 34, maxW = 1300) {
  x.font = `400 ${size}px ${MONO}`; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; let y = top;
  for (const l of lines) { x.fillStyle = l[0] === '$' ? '#86d79a' : l[0] === '#' ? '#a39a8a' : l[0] === '>' ? '#f0b06a' : '#f4ead6'; y = l ? wrap(x, l, left, y, maxW, size * 1.42) + size * 0.12 : y + size * 0.6; }
}
/** Stars, always the same ones for the same board. */
function stars(x: Ctx, seed: number, n: number, w = W, h = H) { let k = seed; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { x.fillStyle = `rgba(255,${225 + Math.floor(r() * 30)},${190 + Math.floor(r() * 60)},${0.15 + r() * 0.7})`; const s = 1 + r() * r() * 3.4; x.fillRect(r() * w, r() * h, s, s); } }

const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = () => ok(null);
  i.src = import.meta.env.BASE_URL + src;
});

function paint(x: Ctx, id: string, shots: Map<string, HTMLImageElement | null>) {
  const stop = stops.find((s) => s.id === id)!;
  x.fillStyle = stop.color; x.fillRect(0, 0, W, H);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  if (poster(x, id, shots)) return; const dark = '#0b0a0c';
  x.fillStyle = '#0a0b0e'; x.fillRect(0, 0, W, H);
  if (id === 'about') {
    stars(x, 28, 260); const me = shots.get('about'); if (me) x.drawImage(me, 110, 50, 870, 870, 720, 0, 880, 880);
    const g = x.createLinearGradient(700, 0, 1010, 0); g.addColorStop(0, '#0a0b0e'); g.addColorStop(1, 'rgba(10,11,14,0)'); x.fillStyle = g; x.fillRect(700, 0, 320, H); const f = x.createLinearGradient(0, 640, 0, 880); f.addColorStop(0, 'rgba(10,11,14,0)'); f.addColorStop(1, '#0a0b0e'); x.fillStyle = f; x.fillRect(0, 640, W, 360);
    x.strokeStyle = 'rgba(217,154,74,.45)'; x.lineWidth = 2; for (const R of [90, 150, 236, 330]) { x.beginPath(); x.arc(360, 360, R, 0, 7); x.stroke(); } x.fillStyle = '#f0b06a'; for (const [R, a, r] of [[0, 0, 26], [90, 1, 6], [150, 3.9, 10], [236, 5.4, 15], [330, 2.2, 9]]) { x.beginPath(); x.arc(360 + Math.cos(a) * R, 360 + Math.sin(a) * R, r, 0, 7); x.fill(); }
    title(x, profile.name.toUpperCase(), 60, 800, 820, 260); term(x, ['$ whoami', profile.role, `# ${profile.school}. Dhaka, Bangladesh`], 62, 854, 32, 1460);
  } else if (id === 'skills') {
    // Every skill is a star; the ones learned together make a constellation
    stars(x, 91, 420); const tint = ['#f0a070', '#e8b45c', '#7fc4c9', '#a9bfe0', '#e2d3ac'];
    profile.skills.forEach((g, i) => {
      const cx = 170 + i * 300, cy = i % 2 ? 560 : 300, pts = g.items.map((_, k) => [cx - 40 + (k % 2 ? 1 : -1) * (26 + ((k * 61 + i * 37) % 34)), cy + (k - (g.items.length - 1) / 2) * 80 + ((k * 29 + i * 17) % 22)]);
      x.strokeStyle = tint[i]; x.globalAlpha = 0.5; x.lineWidth = 2; x.beginPath(); pts.forEach((q, k) => (k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); x.globalAlpha = 1; x.font = `400 24px ${MONO}`; x.textAlign = 'left';
      pts.forEach((q, k) => { x.fillStyle = tint[i]; x.shadowColor = tint[i]; x.shadowBlur = 22; x.beginPath(); x.arc(q[0], q[1], 7 + (k % 3) * 3, 0, 7); x.fill(); x.shadowBlur = 0; x.fillStyle = '#e9e0cf'; x.fillText(g.items[k].replace(' APIs', '').replace(' API', ''), q[0] + 24, q[1] + 8); });
      x.fillStyle = tint[i]; x.fillText(`${g.group.toLowerCase()}/`, cx - 60, cy + (i % 2 ? 270 : -232));
    });
    term(x, ['$ ls ~/skills', '# each one is a star, the lines join what works together'], 60, 924, 30);
  } else if (id === 'wins') {
    const g = x.createRadialGradient(W / 2, 470, 60, W / 2, 470, 900); g.addColorStop(0, '#c8662c'); g.addColorStop(0.35, '#5c1d18'); g.addColorStop(1, '#0b0a0c'); x.fillStyle = g; x.fillRect(0, 0, W, H); stars(x, 5, 240, W, 420);
    // Two suns, one for each time it came first
    for (const [cx, cy, R] of [[690, 400, 190], [940, 330, 130]]) { const s = x.createLinearGradient(0, cy - R, 0, cy + R); s.addColorStop(0, '#ffe1a8'); s.addColorStop(1, '#d8562a'); x.fillStyle = s; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); }
    x.fillStyle = '#0b0a0c'; x.beginPath(); x.moveTo(0, 640); for (let i = 0; i <= 32; i++) x.lineTo(i * 50, 600 - ((i * 73) % 90) - (i > 13 && i < 19 ? 40 : 0)); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    title(x, profile.awards[0].place.toUpperCase(), 60, 800, 620, 260, '#ffe1a8'); term(x, ['$ grep champion life.log', ...profile.awards.map((a) => `> ${a.place.toLowerCase()}  ${a.event}`)], 700, 716, 25, 880);
  } else {
    stars(x, 77, 300, W, 600); const low = x.createRadialGradient(1080, 640, 10, 1080, 640, 760); low.addColorStop(0, '#f3d3a0'); low.addColorStop(0.2, '#d99a4a'); low.addColorStop(1, 'rgba(184,122,48,0)'); x.fillStyle = low; x.fillRect(0, 0, W, 640); x.fillStyle = dark; x.fillRect(0, 640, W, 360);
    x.strokeStyle = 'rgba(243,211,160,.5)'; x.lineWidth = 2; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(1080 - 260 + i * 34, 664 + i * 16); x.lineTo(1080 + 260 - i * 34, 664 + i * 16); x.stroke(); } x.fillStyle = dark; x.fillRect(1076, 566, 9, 74); x.beginPath(); x.arc(1080, 556, 11, 0, 7); x.fill();
    title(x, 'SAY HELLO', 60, 780, 620, 250); term(x, ['$ ping yunus', 'open to internships and hackathon teams', '> linkedin.com/in/yunus-been-hashem-7632b3444', '> github.com/yunuszoro46-sketch'], 62, 836, 32);
  }
}

export interface BoardSet { group: THREE.Group; faces: THREE.Mesh[]; highlight(id: string | null, dt: number, car: { x: number; y: number; z: number }): void }

export async function makeBoards(boards: Board[], scale: number, anisotropy: number): Promise<BoardSet> {
  const shots = new Map(await Promise.all(projects.map(async (p) => [p.id, await load(p.shot)] as const)));
  shots.set('about', await load(profile.photo));
  const group = new THREE.Group(), faces: THREE.Mesh[] = [];
  const steel = hazy(new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.55, metalness: 0.7 }));
  const beams: THREE.Matrix4[] = [];
  const lit: { u: THREE.IUniform; id: string; it: ReturnType<typeof installation> }[] = [];
  for (const b of boards) {
    const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
    const x = c.getContext('2d')!; x.scale(scale, scale);
    paint(x, b.id, shots);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
    const near = { value: 0 };
    const it = installation(b); group.add(it.group);
    lit.push({ u: near, id: b.id, it });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W, BOARD_H), new THREE.ShaderMaterial({
      uniforms: { ...shared, tMap: { value: t }, uNear: near, uSeed: { value: b.pos.z } },
      vertexShader: `varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vWp = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWp,1.); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform float uTime, uNear, uSeed; varying vec2 vUv; varying vec3 vWp; ${NOISE}${HAZE}
        vec3 tex(vec2 p){ return texture2D(tMap, clamp(p, .001, .999)).rgb; }
        void main(){
          vec2 uv = vUv; float wild = 1. - uNear; vec3 c;
          // Signal faults only while nobody is reading
          float burst = step(.985, hash1(floor(uTime*2.5) + uSeed)) * wild;
          uv.x += burst * (hash1(floor(uv.y*30.) + floor(uTime*24.)) - .5) * .08;
          { ${FACES[b.id] ?? 'c = tex(uv);'} }
          vec2 px = vUv * vec2(${BOARD_W}., ${BOARD_H}) * 7.; float w = fwidth(px.x); vec2 q = abs(fract(px) - .5);
          c *= mix(1., .80 + .34 * smoothstep(.5,.25,max(q.x,q.y)), 1. - smoothstep(.12,.45,w));
          c *= .97 + .05 * sin(uv.y*7. - uTime*1.7);
          c *= mix(.62, .74, uNear);
          gl_FragColor = vec4(applyHaze(c, vWp), 1.);
        }`,
    }));
    face.position.set(b.pos.x, b.pos.y, b.pos.z); face.rotation.y = b.yaw; face.userData.id = b.id;
    faces.push(face); group.add(face);

    const M = new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.pos.x, b.pos.y, b.pos.z);
    const beam = (w: number, h: number, d: number, x0: number, y: number, z: number, rz = 0) => beams.push(M.clone().multiply(new THREE.Matrix4().makeRotationZ(rz).setPosition(x0, y, z)).multiply(new THREE.Matrix4().makeScale(w, h, d)));
    beam(BOARD_W + 1.6, BOARD_H + 1.6, 0.9, 0, 0, -0.75);
    for (const s of [-1, 1]) {
      beam(1.7, 34, 1.7, s * 14, -BOARD_H / 2 - 14, -2.2); beam(0.7, 0.7, 5, s * 14, -BOARD_H / 2 + 1, -2.4);
      beam(0.5, 22, 0.5, s * 7, -BOARD_H / 2 - 9, -2.2, s * 0.62);
      beam(0.6, BOARD_H + 4, 0.6, s * (BOARD_W / 2 + 0.9), 0, -0.4);
    }
    // Behind the picture: ribs, a walkway, cooling boxes and the cable down to the street
    for (let i = 0; i < 8; i++) { const a = -20.3 + i * 5.8; beam(0.34, BOARD_H, 0.9, a, 0, -1.6); if (i < 7) for (let j = 0; j < 4; j++) beam(0.18, 9, 0.18, a + 2.9, -10.6 + j * 7.1, -1.9, (i + j) % 2 ? 0.68 : -0.68); }
    for (const y of [-12.6, -4.6, 4.6, 12.6]) beam(BOARD_W, 0.4, 0.7, 0, y, -1.8);
    beam(BOARD_W - 2, 0.16, 2.6, 0, -8.6, -3.2); for (const y of [-7.6, -6.8]) beam(BOARD_W - 2, 0.09, 0.09, 0, y, -4.4); for (let i = 0; i < 12; i++) beam(0.1, 1.9, 0.1, -21.4 + i * 3.89, -7.7, -4.4);
    for (let i = 0; i < 5; i++) { beam(4.2, 2.9, 1.7, -17 + i * 8.5, i % 2 ? 9 : 0.4, -2.6); beam(3.4, 2.1, 0.3, -17 + i * 8.5, i % 2 ? 9 : 0.4, -3.6); } for (const s of [-1, 1]) beam(0.42, 40, 0.42, s * 15.4, -BOARD_H / 2 - 9, -3.1);
    beam(BOARD_W + 4, 0.35, 3, 0, -BOARD_H / 2 - 1.6, 1);
    beam(BOARD_W + 4, 0.12, 0.12, 0, -BOARD_H / 2 - 0.2, 2.4);
    for (let i = 0; i < 5; i++) { beam(0.18, 0.18, 4.4, -18 + i * 9, BOARD_H / 2 + 1.8, 1.6); beam(1.6, 0.4, 0.7, -18 + i * 9, BOARD_H / 2 + 1.7, 3.8); }

    // The lit side of the machinery: work lamps, vents, and small lights that say the panels are alive
    const back = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W + 1.4, BOARD_H + 1.4), new THREE.ShaderMaterial({
      uniforms: { ...shared, uC: { value: new THREE.Color(stops.find((s) => s.id === b.id)!.color) } },
      vertexShader: 'varying vec2 vP; varying vec3 vWp; void main(){ vP = position.xy; vWp = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }',
      fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uTime; varying vec2 vP; varying vec3 vWp; ${NOISE}${HAZE}
        void main(){ vec2 cell = floor(vP / vec2(5.8, 4.6) + .5), f = abs(fract(vP / vec2(5.8, 4.6) + .5) - .5); float k = hash2(cell + 9.), px = fwidth(vP.y);
          float seam = smoothstep(.485, .47, max(f.x, f.y)), vent = k > .55 ? mix(.55 + .45 * step(.5, fract(vP.y * 2.4)), .78, smoothstep(.15, .5, px * 2.4)) : 1.;
          float rust = fbm(vP * vec2(.35, .12) + 3.); vec3 base = mix(vec3(.016,.018,.021), vec3(.034,.021,.013), smoothstep(.45, .75, rust)) * seam * vent;
          float lamp = 0.; for(int i = 0; i < 4; i++){ vec2 q = vP - vec2(-17. + float(i) * 11.3, 11.6); lamp += exp(-length(q * vec2(1., .55)) * .20) * step(q.y, 1.) * (i == 2 ? .35 + .65 * step(.12, hash1(floor(uTime * 9.))) : 1.); }
          vec3 c = base * (.5 + lamp * vec3(5.6, 3.6, 2.0)) + base * uC * 2.;
          vec2 led = vP - (cell * vec2(5.8, 4.6) + vec2(2.1, 1.6)); float on = step(.35, fract(uTime * (.3 + k * .6) + k * 9.)); c += (k > .8 ? vec3(1.,.25,.08) : vec3(.12,.75,.42)) * smoothstep(.17, .08, length(led)) * on * 1.1 * step(.35, k);
          gl_FragColor = vec4(applyHaze(c, vWp), 1.); }`,
    })); back.position.set(b.pos.x - b.normal.x * 1.24, b.pos.y, b.pos.z - b.normal.z * 1.24); back.rotation.y = b.yaw + Math.PI; group.add(back);

    // The board throws its own colour into the haze
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W * 2.1, BOARD_H * 2.3), glow({
      uniforms: { uC: { value: new THREE.Color(stops.find((s) => s.id === b.id)!.color) } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy / vec2(${(BOARD_W * 1.05).toFixed(1)}, ${(BOARD_H * 1.15).toFixed(1)}); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 uC; varying vec2 vP; void main(){ vec2 q = max(abs(vP) - vec2(.44,.40), 0.); float d = length(q*vec2(1.6,1.4)); gl_FragColor = vec4(uC * exp(-d*6.) * smoothstep(.72,.2,d) * .26, 1.); }`,
    }));
    halo.position.set(b.pos.x - b.normal.x * 1.6, b.pos.y, b.pos.z - b.normal.z * 1.6); halo.rotation.y = b.yaw;
    group.add(halo);
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, beams.length);
  beams.forEach((m, i) => im.setMatrixAt(i, m));
  im.frustumCulled = false;
  group.add(im);
  return {
    group, faces,
    highlight(id, dt, car) { for (const l of lit) { l.u.value += ((l.id === id ? 1 : 0) - l.u.value) * Math.min(1, dt * 1.9); if (l.id === id && l.u.value > 0.995) l.u.value = 1; l.it.update(l.u.value, car); } },
  };
}
