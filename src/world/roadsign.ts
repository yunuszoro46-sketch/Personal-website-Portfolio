import * as THREE from 'three';
import { hang, nearer, wrap, WIDE, type SignKind } from '../core/roadsign';
import { FLAT } from './planet';
import { DISPLAY } from './signs';

/** What a sign needs to know about this frame. `open` says if the way from the eye to a point is clear. */
export interface SignView { camera: THREE.PerspectiveCamera; calm: boolean; cut: boolean; inside: boolean; open: (p: THREE.Vector3) => boolean }
export interface SignText { head: string; body: string; /** Shown as a key cap or, on a phone, a finger's ring. */ key?: string; plate?: string; ink?: string; code?: boolean }

const W = 1024, H = 640, BODY = '"B612", sans-serif';

/** Everything the city has to say is on a road sign: a small enamel plate between two lamps, which flies ahead of
 *  the car, lets itself be read, and is passed. Nothing is written over the picture. */
export class RoadSign {
  readonly group = new THREE.Group();
  private c = document.createElement('canvas'); private x = this.c.getContext('2d')!; private tex: THREE.CanvasTexture;
  private plate: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private body: THREE.Group; private bars: THREE.Mesh[] = []; private lamps: THREE.Mesh[] = [];
  private tall = 0.3; private t = 0; private life = 0; private going = -1; private size = 1; private check = 0; private q = new THREE.Quaternion(); private fresh = true;
  /** Where it is on the screen: middle and size, 0..1 from the top left. */
  readonly at = { x: 0.5, y: 0.5, w: 0, h: 0 };

  constructor(private kind: SignKind) {
    this.c.width = W; this.c.height = H; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, uniforms: { uMap: { value: this.tex }, uLit: { value: 0 }, uFade: { value: 1 }, uTall: { value: 0.3 } },
      vertexShader: `${FLAT} varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // The lamps above wash the enamel from the top; the letters are painted in something that gives light back
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform float uLit, uFade, uTall; void main(){
        vec4 c = texture2D(uMap, vec2(vUv.x, 1. - (1. - vUv.y) * uTall * ${(W / H).toFixed(4)}));
        float wash = .62 + .5 * exp(-(1. - vUv.y) * 2.6) * (.6 + .4 * cos((vUv.x - .5) * 7.));
        float bright = dot(c.rgb, vec3(.3, .6, .1));
        gl_FragColor = vec4(c.rgb * wash * mix(.12, 1.05 + bright * .5, uLit), c.a * uFade); }`,
    }));
    this.plate.renderOrder = 6;
    const metal = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.8, roughness: 0.45, transparent: true }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.72), transparent: true });
    this.body = new THREE.Group(); this.body.add(this.plate);
    const bar = (w: number, h: number, d: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal); this.body.add(m); this.bars.push(m); return m; };
    bar(1.02, 0.012, 0.03); bar(0.01, 0.09, 0.02); bar(0.01, 0.09, 0.02); bar(0.13, 0.016, 0.05); bar(0.13, 0.016, 0.05);
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.006, 0.03), lamp); this.body.add(m); this.lamps.push(m); }
    this.group.add(this.body); this.group.visible = false; this.group.traverse((o) => { o.frustumCulled = false; });
  }

  get shown() { return this.group.visible && this.going < 0; }

  /** Hang it up. `secs` of 0 keeps it until `drop`. A sign already hanging only changes its words. */
  show(s: SignText, secs = 0, keep = false) {
    this.paint(s); this.life = secs;
    if (!(keep && this.shown)) { this.t = 0; this.fresh = true; this.size = 1; }
    this.t = Math.min(this.t, keep ? 1 : 0); this.going = -1; this.group.visible = true;
  }
  /** Its lights go out and it lifts away. */
  drop() { if (this.shown) this.going = 0; }
  clear() { this.group.visible = false; this.going = -1; }

  private paint(s: SignText) {
    const x = this.x, ask = this.kind === 'ask', pad = 46, plate = s.plate ?? '#14191d', ink = s.ink ?? '#f4ead6';
    const headSize = ask ? 124 : 78, bodySize = ask ? 74 : 55, line = bodySize * 1.24, left = pad + (s.key ? 178 : 0), max = W - left - pad;
    x.clearRect(0, 0, W, H); x.textBaseline = 'alphabetic';
    x.font = `400 ${bodySize}px ${BODY}`; const rows = s.body ? wrap(s.body, max, (t) => x.measureText(t).width) : [];
    const h = Math.min(H, Math.max(s.key ? 210 : 0, pad * 1.7 + (s.head ? headSize * 0.98 : 0) + rows.length * line)); this.tall = h / W;
    x.fillStyle = plate; x.beginPath(); x.roundRect(3, 3, W - 6, h - 6, 26); x.fill();
    x.strokeStyle = s.code ? '#4B9B65' : ink; x.globalAlpha = 0.75; x.lineWidth = 5; x.beginPath(); x.roundRect(15, 15, W - 30, h - 30, 17); x.stroke(); x.globalAlpha = 1;
    let y = pad * 0.85 + (s.head ? headSize * 0.84 : 0);
    if (!rows.length || s.key) y = (h - (headSize * 0.98 + rows.length * line)) / 2 + headSize * 0.86;
    if (s.head) {
      x.fillStyle = s.plate ? ink : s.code ? '#6fd3f2' : '#e39a5e'; let at = left;
      // 10^12 is written with a small raised 12
      for (const [i, part] of s.head.toUpperCase().split(/\^(\d+)/).entries()) { const up = i % 2; x.font = `400 ${up ? headSize * 0.6 : headSize}px ${DISPLAY}`; const room = W - pad - at; x.fillText(part, at, y - (up ? headSize * 0.32 : 0), room); at += Math.min(room, x.measureText(part).width) + (up ? 4 : 0); }
    } else y -= bodySize * 0.1;
    x.fillStyle = s.code ? '#8fe8b0' : ink; x.font = `400 ${bodySize}px ${BODY}`;
    rows.forEach((r, i) => x.fillText(r, left, y + (i + (s.head ? 0.98 : 0.9)) * line));
    if (s.key) {
      const m = h / 2, r = 56; x.strokeStyle = x.fillStyle = ink; x.lineWidth = 7; x.beginPath();
      if (s.key === 'tap') { x.arc(pad + 66, m, r, 0, 7); x.stroke(); x.beginPath(); x.arc(pad + 66, m, 25, 0, 7); x.fill(); }
      else { x.roundRect(pad + 10, m - r, r * 2, r * 2, 20); x.stroke(); x.font = `700 72px ${BODY}`; x.textAlign = 'center'; x.fillText(s.key, pad + 66, m + 26); x.textAlign = 'left'; }
    }
    this.tex.needsUpdate = true;
    const t = this.tall, [top, a, b, c, d] = this.bars; this.plate.scale.set(1, t, 1); this.plate.material.uniforms.uTall.value = t;
    top.position.set(0, t / 2 + 0.05, 0); a.position.set(-0.32, t / 2 + 0.02, 0); b.position.set(0.32, t / 2 + 0.02, 0); c.position.set(-0.32, t / 2 + 0.05, 0.02); d.position.set(0.32, t / 2 + 0.05, 0.02);
    this.lamps[0].position.set(-0.32, t / 2 + 0.039, 0.03); this.lamps[1].position.set(0.32, t / 2 + 0.039, 0.03);
  }

  private want = new THREE.Vector3(); private look = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ');
  /** Call once a frame, after the camera has moved. */
  update(dt: number, v: SignView) {
    if (!this.group.visible) return;
    this.t += dt; if (this.life && this.t > this.life && this.going < 0) this.going = 0;
    if (this.going >= 0 && (this.going += dt) > 0.9) { this.clear(); return; }
    // It hangs level whatever the camera does, and follows a turn a little late, as a thing with weight would
    this.e.setFromQuaternion(v.camera.quaternion); this.e.z = 0; this.look.setFromEuler(this.e);
    if (this.fresh || v.cut) this.q.copy(this.look); else { this.q.slerp(this.look, 1 - Math.exp(-7 * dt)); const off = this.q.angleTo(this.look), most = v.camera.aspect < 1 ? 0.025 : 0.09; if (off > most) this.q.slerp(this.look, 1 - most / off); }
    const p = hang(this.kind, v.camera.aspect, v.camera.fov, this.tall, v.inside), tan = Math.tan((v.camera.fov * Math.PI) / 360), out = Math.max(0, this.going), come = v.calm ? 1 : nearer(this.t, this.life || 30);
    const sway = v.calm ? 0 : Math.sin(this.t * 1.1) * 0.006, place = (d: number) => this.want.set((p.x * tan * v.camera.aspect) * d, (p.y + sway + (v.calm ? 0 : out * out * 0.9)) * tan * d, -d).applyQuaternion(this.q).add(v.camera.position);
    // Something stands in the way: hang it nearer and smaller, so it reads the same and never sticks in a wall
    if (this.fresh || (this.check += dt) > 0.08) {
      this.check = 0; let s = 1; while (s > 0.22 && !v.open(place(p.d * come * s))) s *= 0.8;
      this.size = this.fresh || s < this.size ? s : Math.min(s, this.size + 0.04);
    }
    this.fresh = false;
    this.group.position.copy(place(p.d * come * this.size)); this.group.quaternion.copy(this.q); this.group.scale.setScalar(WIDE[this.kind] * this.size);
    const u = this.plate.material.uniforms, on = this.t - 0.25, lit = out > 0 ? Math.max(0, 1 - out * 3) : v.calm ? 1 : on < 0 ? 0 : on < 0.1 ? 0.8 : on < 0.17 ? 0.25 : Math.min(1, 0.6 + (on - 0.17) * 2);
    u.uLit.value = lit; const fade = Math.min(1, this.t / 0.35) * (out > 0.3 ? Math.max(0, 1 - (out - 0.3) / 0.6) : 1); u.uFade.value = fade;
    for (const m of [this.bars[0], this.lamps[0]]) (m.material as THREE.Material).opacity = fade;
    (this.lamps[0].material as THREE.MeshBasicMaterial).color.setRGB(2.6 * lit, 1.5 * lit, 0.72 * lit);
    const n = this.want.copy(this.group.position).project(v.camera), w = WIDE[this.kind] / (2 * tan * v.camera.aspect * p.d * come);
    this.at.x = n.x / 2 + 0.5; this.at.y = 0.5 - n.y / 2; this.at.w = w; this.at.h = w * this.tall * v.camera.aspect;
  }
}
