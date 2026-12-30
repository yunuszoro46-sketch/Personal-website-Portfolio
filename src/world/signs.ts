import { onArt } from '../core/gallery';
import * as THREE from 'three';
import { rng } from '../core/math';
import { districtAt } from '../core/districts';
import { PITCH, isOpenBlock, type City } from '../core/city';
import { profile, projects } from '../data/profile';
import { HAZE, NOISE, shared, hazy } from './atmosphere';

export const DISPLAY = '"League Gothic"';

const MONO = '"B612 Mono", monospace';
/** Yunus wanted no words in the city: signs are shapes, and what must be said is a line or two of tiny terminal. */
const MARKS = 32;
const PICTURES = ['glass', 'bowl', 'fish', 'arrow', 'cup', 'moon', 'note', 'rain'];
const NOTES = [
  ['$ call home', 'they kept your number'], ['$ ls umbrellas/', 'lost  found  yours'], ['$ fix radio --old', 'done. still sad.'], ['$ next train', 'late'],
  ['$ uptime', '28 years, no reboot'], ['$ whoami', 'someone, driving'], ['$ kill light', 'permission denied'], ['$ git init', 'again, from zero'],
];
/** A few words of code under a shape, as small as a serial number. */
const TAGS = ['tail -f rain.log', '0x1F', 'sleep 1', ':wq', 'ping home', 'exit 0', '// todo', 'nil'];
const FISH = MARKS + PICTURES.indexOf('fish');
const CELLS = MARKS + PICTURES.length + NOTES.length, ROWS = CELLS / 4;
const COLS = 4;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, x: c.getContext('2d')! };
}

/** Red channel = tube, green = glow, blue = backing board. */
function signAtlas(): THREE.CanvasTexture {
  const { c, x } = canvas(2048, ROWS * 256);
  x.fillStyle = '#000'; x.fillRect(0, 0, 2048, ROWS * 256);
  x.globalCompositeOperation = 'lighter';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const cellAt = (i: number, draw: (w: number, h: number) => void) => {
    x.save(); x.translate((i % COLS) * 512, Math.floor(i / COLS) * 256); x.beginPath(); x.rect(0, 0, 512, 256); x.clip(); draw(512, 256); x.restore();
  };
  x.lineCap = x.lineJoin = 'round';
  const tube = (draw: () => void, w = 8) => { for (const [style, width, blur] of [['rgb(0,130,0)', w * 1.8, 30], ['rgb(255,0,0)', w, 0]] as const) { x.strokeStyle = x.fillStyle = style; x.lineWidth = width; x.shadowColor = 'rgb(0,255,0)'; x.shadowBlur = blur; draw(); } };
  const lineTo = (...p: number[]) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) x.lineTo(p[i], p[i + 1]); else x.moveTo(p[0], p[1]); x.stroke(); }, ring = (cx: number, cy: number, r: number, a = 0, b = 7) => { x.beginPath(); x.arc(cx, cy, r, a, b); x.stroke(); };
  const code = (t: string, px: number, py: number, size = 19) => { x.shadowBlur = 0; x.font = `400 ${size}px ${MONO}`; x.fillStyle = 'rgb(150,40,0)'; x.fillText(t, px, py); };
  const MARK: (() => void)[] = [
    () => lineTo(40, 128, 472, 128), () => { ring(256, 128, 84); ring(256, 128, 50); }, () => { for (let i = 0; i < 9; i++) lineTo(96 + i * 40, 60, 96 + i * 40, 60 + 30 + ((i * 53) % 100)); }, () => { for (let i = 0; i < 4; i++) lineTo(110 + i * 80, 58, 170 + i * 80, 128, 110 + i * 80, 198); },
    () => { ring(256, 164, 100, Math.PI, 0); lineTo(120, 188, 392, 188); }, () => { lineTo(60, 96, 452, 96); lineTo(60, 128, 340, 128); lineTo(60, 160, 408, 160); }, () => lineTo(256, 34, 364, 210, 148, 210, 256, 34), () => { x.beginPath(); for (let i = 0; i <= 60; i++) x.lineTo(56 + i * 6.7, 128 + Math.sin(i * .42) * 46); x.stroke(); },
    () => { for (let i = 0; i < 14; i++) if (i % 5 !== 3) lineTo(52 + i * 30, 128, 68 + i * 30, 128); }, () => { const p: number[] = []; for (let i = 0; i <= 6; i++) p.push(256 + Math.cos(i * 1.0472) * 92, 128 + Math.sin(i * 1.0472) * 92); lineTo(...p); ring(256, 128, 26); }, () => { ring(190, 128, 78); ring(322, 128, 78); }, () => { lineTo(150, 40, 90, 40, 90, 216, 150, 216); lineTo(362, 40, 422, 40, 422, 216, 362, 216); lineTo(236, 128, 276, 128); },
  ];
  for (let i = 0; i < MARKS; i++) cellAt(i, () => { tube(MARK[i % MARK.length], i % MARK.length ? 7 : 5); x.textAlign = 'right'; if (i % 4 === 1) code(TAGS[(i >> 2) % TAGS.length], 494, 238); });
  PICTURES.forEach((shape, i) => cellAt(MARKS + i, () => tube(() => { x.save(); x.translate(256, 128); x.stroke(new Path2D(SHAPES[shape])); x.restore(); })));
  NOTES.forEach((lines, i) => cellAt(MARKS + PICTURES.length + i, () => { x.fillStyle = 'rgb(0,0,110)'; x.fillRect(40, 62, 432, 132); x.textAlign = 'left'; code(lines[0], 70, 104, 28); code(lines[1], 70, 150, 24); }));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
/** Neon tube drawings, centred on 0,0 inside about 200 px. */
const SHAPES: Record<string, string> = {
  glass: 'M-72-80 L72-80 L0 6 Z M0 6 L0 78 M-40 82 L40 82 M-44-48 L44-48 M18-52 L52-104',
  bowl: 'M-88-6 L88-6 C84 46 48 76 0 76 C-48 76-84 46-88-6 Z M-30-20 C-44-44-16-54-30-82 M6-20 C-8-44 20-54 6-82 M40-14 L96-88 M58-14 L108-74',
  fish: 'M-92 0 C-52-58 28-58 60 0 C28 58-52 58-92 0 Z M60 0 L100-42 L100 42 Z M-58-10 L-57-10 M-20-34 C-4-12-4 12-20 34 M12-30 C24-10 24 10 12 30',
  arrow: 'M-34-92 L34-92 L34 6 L76 6 L0 90 L-76 6 L-34 6 Z M0-70 L0 50',
  cup: 'M-70-14 L46-14 L38 62 C36 74 26 80 14 80 L-38 80 C-50 80-60 74-62 62 Z M46 0 C92-2 92 50 40 46 M-36-32 C-50-54-22-62-36-90 M6-32 C-8-54 20-62 6-90',
  moon: 'M20-86 C-70-86-96 62 22 84 C-32 40-34-40 20-86 Z M62-34 L62-6 M48-20 L76-20 M84 22 L84 40 M75 31 L93 31',
  note: 'M-34 58 L-34-70 L62-88 L62 40 M-34-40 L62-58 M-34 58 C-34 84-84 84-84 60 C-84 38-34 34-34 58 M62 40 C62 66 12 66 12 42 C12 20 62 16 62 40',
  rain: 'M-88 0 C-80-110 80-110 88 0 C70-20 46-20 30 0 C14-20-14-20-30 0 C-46-20-70-20-88 0 Z M0-14 L0 66 C0 92 36 92 36 66',
};

// Burnt amber leads, cyan answers, crimson is rare
const TINTS = [[1, 0.36, 0.08], [1, 0.36, 0.08], [1, 0.55, 0.2], [1, 0.74, 0.44], [0.10, 0.72, 0.86], [0.10, 0.72, 0.86], [0.62, 0.86, 1], [1, 0.10, 0.07]];

// Under the slab it is all jade: mostly green, some lime, some cold cyan
const JADE = [[0.10, 0.85, 0.34], [0.10, 0.85, 0.34], [0.30, 0.95, 0.42], [0.62, 0.95, 0.16], [0.80, 0.92, 0.22], [0.08, 0.82, 0.72], [0.10, 0.66, 0.90]];

export function makeSigns(city: City): THREE.Mesh {
  const r = rng(404);
  const items: number[][] = [];
  const put = (px: number, py: number, pz: number, rx: number, rz: number, w: number, h: number, vertical: boolean) => {
    if (onArt(px, py, pz)) return;
    const zone = districtAt(px, pz), tint = zone === 'underground' ? JADE[Math.floor(r() * JADE.length)] : zone === 'memory' ? TINTS[Math.floor(r() * 4)] : TINTS[Math.floor(r() * TINTS.length)];
    items.push([px, py, pz, rx, rz, w, h, vertical ? Math.floor(r() * MARKS) : zone === 'underground' && r() < 0.22 ? FISH : Math.floor(r() * CELLS), vertical ? 1 : 0, ...tint, r()]);
  };
  for (const b of city.boxes) {
    if (!b.solid || b.y0 > 0 || b.y1 < 9) continue;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hw = nx ? b.w / 2 : b.d / 2, along = nx ? b.d : b.w;
      // Only faces that look onto a street or the canal
      const fx = b.x + nx * (hw + 20), fz = b.z + nz * (hw + 20);
      const i = Math.round(fx / PITCH), j = Math.round(fz / PITCH);
      const inStreet = Math.abs(fx - i * PITCH) > PITCH / 2 - 17 || Math.abs(fz - j * PITCH) > PITCH / 2 - 17 || isOpenBlock(i, j);
      if (!inStreet) continue;
      const zone = districtAt(fx, fz), many = { boulevard: 4, memory: 2, machine: 1, underground: 7, skyline: 2 }[zone], jade = zone === 'underground';
      const n = r() < (zone === 'boulevard' ? 0.12 : 0.5) ? 0 : 1 + Math.floor(r() * many);
      for (let k = 0; k < n; k++) {
        if (r() < (jade ? 0.12 : 0.6)) continue; // an almost silent city: one sign where there could be three
        const s = 2.2 + r() * r() * 4.6;
        const y = Math.min(b.y1 - s, 7.5 + s / 2 + r() * r() * (jade ? 74 : 46));
        if (y < 7) continue;
        const off = (r() - 0.5) * (along - s * 2.2);
        if (r() < 0.6) {
          // Blade sign: sticks out over the street, readable while flying past
          const vert = r() < 0.65, w = vert ? s * 2.2 : s * 2, h = w / 2, reach = (vert ? h : w) / 2 + 0.7;
          put(b.x + nx * (hw + reach) + (nx ? 0 : off), y + (vert ? w / 2 : 0), b.z + nz * (hw + reach) + (nz ? 0 : off), nx, nz, w, h, vert);
        } else put(b.x + nx * (hw + 0.5) + (nx ? 0 : off), y, b.z + nz * (hw + 0.5) + (nz ? 0 : off), nz, -nx, s * 2, s, false);
      }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const attr = (name: string, from: number, n: number) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((v) => v.slice(from, from + n))), n));
  attr('iPos', 0, 3); attr('iRight', 3, 2); attr('iSize', 5, 2); attr('iCell', 7, 2); attr('iTint', 9, 3); attr('iSeed', 12, 1);
  g.instanceCount = items.length;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: true, uniforms: { ...shared, tMap: { value: signAtlas() } },
    vertexShader: /* glsl */ `
      attribute vec3 iPos, iTint; attribute vec2 iRight, iSize, iCell; attribute float iSeed;
      varying vec2 vUv; varying vec3 vWp, vT; varying float vS; varying vec2 vC;
      void main(){
        vec2 p = position.xy * iSize; if(iCell.y > .5) p = vec2(p.y, -p.x);
        vWp = iPos + vec3(iRight.x, 0., iRight.y) * p.x + vec3(0, p.y, 0);
        vUv = uv; vT = iTint; vS = iSeed; vC = vec2(mod(iCell.x, 4.), floor(iCell.x / 4.));
        // Turn the text around when seen from behind
        vec3 nrm = vec3(-iRight.y, 0., iRight.x);
        if(dot(cameraPosition - iPos, nrm) < 0.) { if(iCell.y > .5) vUv.y = 1. - vUv.y; else vUv.x = 1. - vUv.x; }
        gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap; uniform float uTime; varying vec2 vUv, vC; varying vec3 vWp, vT; varying float vS;
      ${NOISE}${HAZE}
      void main(){
        vec2 uv = (vC + vec2(vUv.x, 1. - vUv.y)) / vec2(4., ${ROWS}.); uv.y = 1. - uv.y;
        vec3 t = texture2D(tMap, uv).rgb;
        if(t.b < .05 && t.g < .03 && t.r < .03) discard;
        float f = 1.;
        if(vS > .86) f = .25 + .75 * step(.35, hash1(floor(uTime * 14.) + vS * 300.));
        vec3 c = vT * (t.g * .55 + .012) + (vT * 1.5 + .10) * t.r;
        gl_FragColor = vec4(applyHaze(c * f + vec3(.004), vWp), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** Tower-sized posters, one per project, on LED walls across the wider city. */
export function posterAtlas(): THREE.CanvasTexture {
  const W = 512, H = 768;
  const { c, x } = canvas(W * projects.length, H);
  projects.forEach((p, i) => {
    const ox = i * W;
    x.save(); x.beginPath(); x.rect(ox, 0, W, H); x.clip(); x.translate(ox, 0);
    // A dark wall with one breath of the project's colour
    x.fillStyle = '#07080a'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W * (0.3 + 0.1 * i), 300, 10, W * 0.5, 320, 430); g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(7,8,10,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#e8dcc6'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    // One figure for each project, drawn with one line
    x.save(); x.translate(W / 2, 320); x.strokeStyle = 'rgba(240,226,200,.72)'; x.lineWidth = 1.6; const n = 5 + i * 2;
    x.beginPath(); for (let k = 0; k <= 720; k++) { const a = (k / 720) * Math.PI * 2 * n, R = 178 * Math.cos((n / (n + 2)) * a * .5) ; x.lineTo(Math.cos(a) * R, Math.sin(a) * R); } x.stroke(); for (const R of [184, 192, 224]) { x.beginPath(); x.arc(0, 0, R, 0, 7); x.stroke(); } x.restore();
    x.font = `400 17px ${MONO}`; x.fillText(`~/projects/${p.id}`, 26, 716); x.fillStyle = 'rgba(232,220,198,.55)'; x.fillText(p.stack.slice(0, 3).join(' ').toLowerCase(), 26, 740);
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function makeScreens(city: City, map: THREE.Texture): THREE.Mesh {
  const r = rng(12);
  const list: number[][] = [];
  const towers = city.boxes.filter((b) => b.solid && b.y0 === 0 && b.y1 > 62 && Math.min(b.w, b.d) > 24);
  const canalFirst = towers.sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || a.z - b.z);
  let n = 0;
  for (const b of canalFirst) {
    if (n >= 7) break;
    const canal = Math.abs(b.x) < PITCH * 1.4;
    if (r() < (canal ? 0.35 : 0.8)) continue;
    const south = r() < 0.55;
    const nx = south ? 0 : -Math.sign(b.x), nz = south ? 1 : 0;
    const w = Math.min(south ? b.w : b.d, 34) * 0.82, h = Math.min(w * 1.5, b.y1 - 16);
    if (onArt(b.x + nx * (b.w / 2 + 1.2), 40, b.z + nz * (b.d / 2 + 1.2), 8)) continue;
    list.push([b.x + nx * (b.w / 2 + 1.2), Math.min(b.y1 - h / 2 - 3, 24 + h / 2 + r() * 14), b.z + nz * (b.d / 2 + 1.2), nz, -nx, h / 1.5, h, n % projects.length, r()]);
    n++;
  }
  const g = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const attr = (name: string, from: number, k: number) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((v) => v.slice(from, from + k))), k));
  attr('iPos', 0, 3); attr('iRight', 3, 2); attr('iSize', 5, 2); attr('iD', 7, 2);
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...shared, tMap: { value: map } },
    vertexShader: `attribute vec3 iPos; attribute vec2 iRight, iSize, iD; varying vec2 vUv, vD, vSz; varying vec3 vWp;
      void main(){ vec2 p = position.xy * iSize; vWp = iPos + vec3(iRight.x,0.,iRight.y)*p.x + vec3(0,p.y,0); vUv = uv; vD = iD; vSz = iSize; gl_Position = projectionMatrix * viewMatrix * vec4(vWp,1.); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap; uniform float uTime; varying vec2 vUv, vD, vSz; varying vec3 vWp; ${NOISE}${HAZE}
      void main(){
        vec2 uv = vUv; float t = uTime * .5 + vD.y * 20.;
        float roll = step(.965, hash1(floor(t * 3.)));
        uv.x += roll * (hash1(floor(uv.y * 24.) + floor(t * 30.)) - .5) * .16; uv = clamp(uv, .004, .996);
        float ca = .004 + roll * .02;
        vec2 k = vec2(1. / ${projects.length}., 1.); vec2 o = vec2(vD.x * k.x, 0.);
        vec3 c = vec3(texture2D(tMap, clamp(uv + vec2(ca,0.), .004, .996) * k + o).r, texture2D(tMap, uv * k + o).g, texture2D(tMap, clamp(uv - vec2(ca,0.), .004, .996) * k + o).b);
        vec2 px = uv * vSz * 3.2; float fade = 1. - smoothstep(.2, .7, fwidth(px.x));
        vec2 q = abs(fract(px) - .5);
        c *= mix(.72, 1.25 * smoothstep(.5, .3, max(q.x, q.y)), fade);
        c *= .92 + .16 * sin(uv.y * 9. - uTime * 2.2);
        c *= smoothstep(0., .01, min(min(vUv.x, 1.-vUv.x), min(vUv.y, 1.-vUv.y)));
        gl_FragColor = vec4(applyHaze(c * 1.15, vWp), 1.);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Who lives here: one thin line of terminal across the canal, on a steel gantry. */
export function makeNameSign(): THREE.Group {
  const { c, x } = canvas(4096, 160);
  x.fillStyle = '#000'; x.fillRect(0, 0, 4096, 160);
  x.globalCompositeOperation = 'lighter'; x.textBaseline = 'middle'; x.font = `400 62px ${MONO}`;
  const parts: [string, string][] = [['$ whoami  ', 'rgb(0,0,255)'], [profile.name.toLowerCase(), 'rgb(255,0,0)'], ['  # software engineer ', 'rgb(0,0,150)'], ['_', 'rgb(255,0,0)']];
  let left = 2048 - parts.reduce((w, [t]) => w + x.measureText(t).width, 0) / 2;
  for (const [t, color] of parts) { x.shadowColor = 'rgb(0,90,0)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(t, left, 82); left += x.measureText(t).width; }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16;

  const g = new THREE.Group();
  const W = 124, H = 4.84;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared, tMap: { value: t } },
    vertexShader: `varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vWp = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWp,1.); }`,
    fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform float uTime; varying vec2 vUv; varying vec3 vWp; ${NOISE}${HAZE}
      void main(){ vec2 uv = vUv; if(!gl_FrontFacing) uv.x = 1.-uv.x; vec3 t = texture2D(tMap, uv).rgb;
        float letter = floor(uv.x * 17.);
        float f = letter == 9. ? .35 + .65 * step(.25, hash1(floor(uTime*11.))) : 1.;
        vec3 c = vec3(1.,.10,.03) * t.g * .34 * f + vec3(2.3,.42,.14) * t.r * f + vec3(.1,.8,.75) * t.b;
        float L = length(vWp - cameraPosition); gl_FragColor = vec4(c * exp(-L * .0011), 1.); }`,
  }));
  g.add(face);
  const steel = hazy(new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.6, metalness: 0.7 }));
  const bars: THREE.Matrix4[] = [];
  const bar = (ax: number, ay: number, bx: number, by: number, z: number, thick = 0.45) => {
    const len = Math.hypot(bx - ax, by - ay);
    bars.push(new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(by - ay, bx - ax)), new THREE.Vector3(len, thick, thick)));
  };
  for (const z of [-1.2, -3]) {
    bar(-W / 2, H / 2, W / 2, H / 2, z, 0.4); bar(-W / 2, -H / 2, W / 2, -H / 2, z, 0.4);
    for (let i = 0; i < 18; i++) {
      const a = -W / 2 + (i * W) / 18, b = a + W / 18;
      bar(a, i % 2 ? H / 2 : -H / 2, b, i % 2 ? -H / 2 : H / 2, z, 0.16);
    }
    for (const s of [-1, 1]) bar(s * (W / 2 + 0.5), H / 2 + 2, s * (W / 2 + 0.5), -62, z, 2.2);
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, bars.length);
  bars.forEach((m, i) => im.setMatrixAt(i, m));
  im.frustumCulled = false;
  g.add(im);
  g.position.set(0, 80, 392);
  return g;
}

/** Thin lines of light running down the towers, with tiny code beside them. */
export function makeColumns(city: City): THREE.Mesh {
  const N = 12, CW = 160, CH = 2048;
  const { c, x } = canvas(CW * N, CH);
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, CH);
  x.globalCompositeOperation = 'lighter'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const q = rng(15);
  for (let i = 0; i < N; i++) {
    // A thin tube of light with a column of tiny figures running beside it
    x.save(); x.translate(i * CW, 0); x.lineCap = 'round'; x.shadowColor = 'rgb(0,255,0)';
    for (let y = 30; y < CH - 40;) { const h = 60 + q() * 420, e = Math.min(CH - 30, y + h); for (const [st, w, bl] of [['rgb(0,110,0)', 12, 24], ['rgb(235,0,0)', 5, 0]] as const) { x.strokeStyle = st; x.lineWidth = w; x.shadowBlur = bl; x.beginPath(); x.moveTo(44, y); x.lineTo(44, e); x.stroke(); } y = e + 24 + q() * 150; }
    x.font = `400 21px ${MONO}`; for (let k = 0; k < 76; k++) for (let n = 0; n < 2; n++) if (q() < .72) { x.fillStyle = `rgb(${50 + Math.floor(q() * 130)},20,0)`; x.fillText(q() < .5 ? '0' : '1', 84 + n * 26, 30 + k * 26); }
    x.restore();
  }
  const map = new THREE.CanvasTexture(c); map.anisotropy = 8;
  const r = rng(88), d: number[][] = [];
  for (const b of city.boxes) {
    if (!b.solid || b.y0 > 0 || b.y1 < 46) continue;
    for (const [nx, nz] of [[-Math.sign(b.x), 0], [0, 1]]) {
      if (r() < 0.9 || districtAt(b.x, b.z) === 'memory') continue;
      const h = Math.min(b.y1 - 8, 30 + r() * 46), w = (h * CW) / CH * 1.25;
      const off = (r() < 0.5 ? -1 : 1) * ((nx ? b.d : b.w) / 2 - w * 0.8);
      const reach = r() < 0.4 ? w / 2 + 0.4 : 0.6, blade = reach > 0.6;
      const px = b.x + nx * (b.w / 2 + reach) + (nx ? 0 : off), pz = b.z + nz * (b.d / 2 + reach) + (nz ? 0 : off);
      if (onArt(px, 50, pz, 8)) continue;
      d.push([px, b.y1 - h / 2 - 3 - r() * (b.y1 - h - 6) * 0.5, pz, blade ? nx : nz, blade ? nz : -nx, w, h, Math.floor(r() * N), r()]);
    }
  }
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1);
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const attr = (n: string, a: number, k: number) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(d.flatMap((v) => v.slice(a, a + k))), k));
  attr('iPos', 0, 3); attr('iRight', 3, 2); attr('iSize', 5, 2); attr('iD', 7, 2); g.instanceCount = d.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, tMap: { value: map } },
    vertexShader: `attribute vec3 iPos; attribute vec2 iRight, iSize, iD; varying vec2 vUv, vD; varying vec3 vWp;
      void main(){ vec2 p = position.xy*iSize; vWp = iPos + vec3(iRight.x,0.,iRight.y)*p.x + vec3(0.,p.y,0.); vUv = uv; vD = iD; if(dot(cameraPosition - iPos, vec3(-iRight.y,0.,iRight.x)) < 0.) vUv.x = 1.-vUv.x; gl_Position = projectionMatrix*viewMatrix*vec4(vWp,1.); }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uTime; varying vec2 vUv, vD; varying vec3 vWp; ${NOISE}${HAZE}
      void main(){ vec3 t = texture2D(tMap, vec2((vD.x + vUv.x) / ${N}., vUv.y)).rgb; float cell = floor(vUv.y*9.);
        float f = step(.985, hash1(cell + floor(uTime*3.) + vD.y*77.)) > .5 ? .2 : 1.; float L = length(vWp - cameraPosition);
        vec3 tint = vD.x > 10.5 ? vec3(.05,.8,.26) : vD.y > .72 ? vec3(.10,.72,.86) : vD.y > .5 ? vec3(1.,.09,.06) : vec3(1.,.36,.08);
        gl_FragColor = vec4((tint*t.g*.4 + (tint*1.5 + .08)*t.r) * f * exp(-L*.0019) * mix(.3, 1., smoothstep(25., 130., L)), 1.); }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
