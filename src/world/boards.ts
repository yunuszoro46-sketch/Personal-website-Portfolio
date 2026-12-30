import * as THREE from 'three';
import { BOARD_H, BOARD_W, type Board } from '../core/tour';
import { profile, projects, stops } from '../data/profile';
import { HAZE, NOISE, glow, hazy, shared } from './atmosphere';
import { FACES, installation } from './installations';
import { DISPLAY } from './signs';

const W = 1600, H = 1000;
const BODY = '"B612"', MONO = '"B612 Mono"';
type Ctx = CanvasRenderingContext2D;

function big(x: Ctx, text: string, left: number, base: number, maxW: number, maxPx: number, color: string): number {
  x.font = `400 ${maxPx}px ${DISPLAY}`;
  const px = Math.min(maxPx, (maxPx * maxW) / x.measureText(text).width);
  x.font = `400 ${px}px ${DISPLAY}`; x.fillStyle = color; x.fillText(text, left, base);
  return px;
}

function wrap(x: Ctx, text: string, left: number, top: number, maxW: number, line: number): number {
  let row = '';
  for (const word of text.split(' ')) {
    if (row && x.measureText(row + ' ' + word).width > maxW) { x.fillText(row, left, top); top += line; row = word; } else row = row ? row + ' ' + word : word;
  }
  x.fillText(row, left, top);
  return top + line;
}

const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = () => ok(null);
  i.src = import.meta.env.BASE_URL + src;
});

/** Skyline cut from black paper, used as the shared graphic motif. */
function skyline(x: Ctx, base: number, seed: number, color: string, tall = 1) {
  x.fillStyle = color;
  let px = 0, k = seed;
  while (px < W) {
    k = (k * 73 + 41) % 997;
    const w = 34 + (k % 80), h = 50 + ((k * 7) % 250) * tall * (0.4 + 0.6 * Math.abs(Math.sin(px * 0.004 + seed)));
    x.fillRect(px, base - h, w, h + 4);
    if (k % 3 === 0) x.fillRect(px + w / 2 - 2, base - h - 60, 4, 62);
    px += w + (k % 5 === 0 ? 14 : 0);
  }
}

function paint(x: Ctx, id: string, shots: Map<string, HTMLImageElement | null>) {
  const stop = stops.find((s) => s.id === id)!;
  x.fillStyle = stop.color; x.fillRect(0, 0, W, H);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  const p = projects.find((q) => q.id === id);
  if (p) {
    const dark = '#0b0a0c';
    skyline(x, 400, id.length * 31, dark); x.fillRect(0, 396, W, 40);
    x.fillStyle = stop.color; x.fillRect(0, 430, W, 600);
    const img = shots.get(id);
    x.fillStyle = dark; x.fillRect(812, 72, 740, 492);
    if (img) x.drawImage(img, 0, 0, img.width, img.height, 826, 86, 712, 445);
    x.font = `400 24px ${MONO}`; x.fillStyle = '#f4ead6'; x.fillText(p.links[0].url.replace(/^https:\/\/|\/$/g, '').slice(0, 46), 828, 555);
    big(x, p.name.toUpperCase(), 60, 690, 700, 400, stop.ink);
    x.fillStyle = stop.ink; x.font = `400 47px ${BODY}`;
    const end = wrap(x, p.tagline, 64, 772, 1080, 60);
    if (p.result) {
      x.font = `400 60px ${DISPLAY}`;
      const w = x.measureText(p.result.toUpperCase()).width;
      x.fillStyle = dark; x.fillRect(64, end - 32, w + 44, 82); x.fillStyle = '#f4ead6'; x.fillText(p.result.toUpperCase(), 86, end + 30);
    }
    x.fillStyle = stop.ink; x.font = `400 56px ${DISPLAY}`; x.textAlign = 'right';
    p.stack.slice(0, 5).forEach((s, i) => x.fillText(s.toUpperCase(), 1548, 648 + i * 66));
    return;
  }
  if (id === 'about') {
    x.fillStyle = '#d8331f'; x.beginPath(); x.arc(890, 330, 235, 0, 7); x.fill();
    skyline(x, 700, 17, '#15110f', 0.4); x.fillStyle = '#15110f'; x.fillRect(0, 696, W, 304);
    const me = shots.get('about');
    if (me) x.drawImage(me, 110, 50, 870, 870, 900, 0, 700, 700); else { x.fillStyle = '#15110f'; x.fillRect(900, 0, 700, 700); }
    big(x, 'YUNUS', 60, 330, 720, 380, stop.ink); big(x, 'BEEN HASHEM', 60, 530, 620, 230, stop.ink);
    x.fillStyle = '#e9dcc0'; x.font = `400 50px ${BODY}`;
    x.fillText(profile.role, 64, 792); x.fillText(profile.school, 64, 862);
    x.fillStyle = '#f0a01e'; x.fillText('Dhaka, Bangladesh', 64, 932);
  } else if (id === 'skills') {
    const cols = ['#e2492b', '#f0a01e', '#35b7a8', '#7fa7d9', '#e9dcc0'];
    profile.skills.forEach((g, i) => {
      const left = i * 320;
      x.fillStyle = cols[i]; x.fillRect(left, 0, 306, H);
      x.save(); x.translate(left + 268, H - 34); x.rotate(-Math.PI / 2); big(x, g.group.toUpperCase(), 0, 0, 640, 300, 'rgba(10,9,11,.16)'); x.restore();
      x.fillStyle = '#0b0a0c'; x.font = `400 78px ${DISPLAY}`; x.fillText(g.group.toUpperCase(), left + 24, 104); x.fillRect(left + 24, 128, 258, 8);
      g.items.forEach((s, k) => big(x, s.replace(' APIs', '').replace(' API', ''), left + 24, 226 + k * 92, 260, 66, '#0b0a0c'));
    });
  } else if (id === 'wins') {
    x.fillStyle = '#0b0a0c'; x.beginPath(); x.moveTo(0, 560); x.lineTo(W, 380); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    big(x, '2×', 50, 470, 460, 520, stop.ink); big(x, 'HACKATHON', 540, 250, 1000, 250, stop.ink); big(x, 'CHAMPION', 540, 450, 700, 230, stop.ink);
    profile.awards.forEach((a, i) => {
      const y = 680 + i * 110;
      x.fillStyle = '#f0a01e'; x.font = `400 66px ${DISPLAY}`; x.fillText(a.place.toUpperCase(), 64, y);
      x.fillStyle = '#f4ead6'; x.font = `400 40px ${BODY}`; x.fillText(a.event, 330, y - 4);
    });
  } else {
    x.fillStyle = '#0b0a0c'; x.fillRect(0, 610, W, 390);
    x.fillStyle = '#d8331f'; for (let i = 0; i < 9; i++) { x.save(); x.translate(1330, 610); x.rotate(-Math.PI * (0.08 + i * 0.105)); x.fillRect(150, -20, 560, 40); x.restore(); }
    x.fillStyle = '#0b0a0c'; x.beginPath(); x.arc(1330, 610, 130, Math.PI, 0); x.fill();
    big(x, "LET'S BUILD", 60, 300, 1000, 310, stop.ink); big(x, 'SOMETHING', 60, 560, 900, 270, stop.ink);
    x.fillStyle = '#f0a01e'; x.font = `400 74px ${DISPLAY}`; x.fillText('OPEN TO INTERNSHIPS AND HACKATHON TEAMS', 64, 726);
    x.fillStyle = '#f4ead6'; x.font = `400 38px ${MONO}`;
    x.fillText('linkedin.com/in/yunus-been-hashem-7632b3444', 64, 830); x.fillText('github.com/yunuszoro46-sketch', 64, 904);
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
    beam(BOARD_W + 4, 0.35, 3, 0, -BOARD_H / 2 - 1.6, 1);
    beam(BOARD_W + 4, 0.12, 0.12, 0, -BOARD_H / 2 - 0.2, 2.4);
    for (let i = 0; i < 5; i++) { beam(0.18, 0.18, 4.4, -18 + i * 9, BOARD_H / 2 + 1.8, 1.6); beam(1.6, 0.4, 0.7, -18 + i * 9, BOARD_H / 2 + 1.7, 3.8); }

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
