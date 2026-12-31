import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHESS, TURNED, type Piece } from '../core/forms';
import { glow, shared } from './atmosphere';
import { SKIN } from './forms';

/** Chess pieces as tall as towers: dark bronze with people living in them. The light at the foot shows how each one may move. */
const plain = (g: THREE.BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };
const turned = (piece: Piece, round: number) => {
  // Soft shoulders, but keep the sharp rims: points are split where the outline turns hard
  const p = TURNED[piece].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, round);
};
/** A flat outline made round: the edge bulges, so it reads as carved. */
const carved = (s: THREE.Shape, deep: number, round: number) => new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: round, bevelSize: round * .75, bevelSegments: 6, curveSegments: 14 }).translate(0, 0, -deep / 2);
const outline = (p: number[][], round = .5) => { const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', round); return new THREE.Shape(c.getPoints(p.length * 7).map((q) => new THREE.Vector2(q.x, q.y))); };
const around = (n: number, r: number, y: number, make: () => THREE.BufferGeometry) => Array.from({ length: n }, (_, i) => make().translate(r, y, 0).rotateY((i / n) * Math.PI * 2));

function shape(piece: Piece, light: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [turned(piece, light ? 32 : 64)], box = (w: number, h: number, d: number, x: number, y: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
  if (piece === 'king') parts.push(box(.024, .098, .022, 0, .944), box(.078, .024, .022, 0, .955));
  if (piece === 'queen') parts.push(...around(9, .112, .912, () => new THREE.SphereGeometry(.017, 12, 8)), new THREE.SphereGeometry(.028, 16, 12).translate(0, .965, 0));
  if (piece === 'bishop') parts.push(new THREE.SphereGeometry(.026, 16, 12).translate(0, .968, 0));
  if (piece === 'rook') parts.push(...around(6, .158, .925, () => new THREE.BoxGeometry(.044, .10, .108)));
  if (piece === 'wizard') { const s = new THREE.Shape(); s.absarc(0, 0, .13, .62, Math.PI * 2 + .12, false); s.absarc(.048, .026, .098, -.22, 1.02, true); parts.push(carved(s, .022, .014).rotateZ(.55).translate(0, .862, 0)); }
  if (piece === 'knight') parts.push(carved(outline([[-.125, .17], [.125, .17], [.118, .24], [.06, .34], [.03, .45], [.055, .535], [.115, .575], [.18, .575], [.222, .605], [.226, .66], [.186, .74], [.122, .85], [.092, .905], [.072, .985], [.036, .925], [-.02, .915], [-.10, .85], [-.158, .73], [-.176, .58], [-.166, .42], [-.142, .27]], .4), .085, .046),
    ...[-1, 1].map((s) => new THREE.SphereGeometry(.017, 12, 8).scale(1, 1, .6).translate(.095, .765, s * .088)));
  if (piece === 'chameleon') {
    // A stem that rolls up into a golden spiral
    const pts: THREE.Vector3[] = [], cx = .02, cy = .73; for (let i = 0; i <= 90; i++) { const a = -.35 + i / 90 * 13.4, r = .235 * Math.pow(1.618, -a / 3.4); pts.push(new THREE.Vector3(cx - Math.cos(a) * r, cy + Math.sin(a) * r, 0)); } pts.unshift(new THREE.Vector3(-.02, .16, 0), new THREE.Vector3(-.075, .3, 0), new THREE.Vector3(-.155, .47, 0));
    const n = light ? 110 : 200, side = light ? 10 : 18, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 1, side), at = new THREE.CatmullRomCurve3(pts), q = g.attributes.position; for (let i = 0; i <= n; i++) { const o = at.getPointAt(i / n), w = .092 * Math.pow(Math.max(1 - i / n, 0), .8) + .010; for (let j = 0; j <= side; j++) { const k = i * (side + 1) + j; q.setXYZ(k, o.x + (q.getX(k) - o.x) * w, o.y + (q.getY(k) - o.y) * w, (q.getZ(k) - o.z) * w * 1.15); } } parts.push(g);
  }
  return mergeGeometries(parts.map(plain));
}

const TINTS = ['vec3(.10,.72,.86)', 'vec3(1.,.50,.12)', 'vec3(.14,.80,.34)', 'vec3(.95,.10,.12)'];
/** Which way the light runs at the foot: along the ranks, the diagonals, both, one step, or a knight's leap. */
const MOVES: Record<Piece, string> = { king: 'max(line, diag) * step(max(abs(p.x), abs(p.y)), .62)', queen: 'max(line, diag)', rook: 'line', bishop: 'diag', knight: 'leap', pawn: 'line * step(abs(p.x), .1) * step(0., p.y) * step(p.y, .8)', wizard: 'max(diag * step(length(p), .7), leap)', chameleon: 'max(line, leap)' };

export function makeChess(light: boolean) {
  const group = new THREE.Group(), kinds = new Map<Piece, THREE.BufferGeometry>(), list = CHESS.map((c) => {
    const g = kinds.get(c.piece) ?? shape(c.piece, light); kinds.set(c.piece, g); const flat = c.piece === 'knight' || c.piece === 'chameleon', one = new THREE.Group(); one.position.set(c.x, 0, c.z);
    const body = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared }, vertexShader: 'varying vec3 vN, vP, vWp; void main(){ vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime; varying vec3 vN, vP, vWp; ${SKIN} void main(){ vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; const vec3 T = ${TINTS[c.tint]}; ${c.piece === 'bishop' ? 'float cut = vP.y - .80 - vP.x * 1.1; if(abs(cut) < .010 && vP.x > -.02 && vP.y > .745 && vP.y < .93) discard;' : ''}
        float y = vP.y * ${c.h.toFixed(1)}, around = ${flat ? `vP.x * ${c.h.toFixed(1)}` : `atan(vP.z, vP.x) * ${(c.h * .09).toFixed(2)}`}; vec2 at = vec2(around / 1.7, y / 3.1), id = floor(at), f = fract(at), w = fwidth(at); w.x = min(w.x, .9); float wall = smoothstep(.75, .35, abs(N.y));
        float on = step(${flat ? '.86' : '.80'}, hash2(id + ${c.x}.)) * (.4 + .6 * step(.25, fract(hash2(id + 5.) * 8. + uTime * .015))), win = mix(step(.24, f.x) * step(f.x, .76) * step(.22, f.y) * step(f.y, .78), .30, smoothstep(.3, .8, max(w.x, w.y))) * wall;
        float seam = mix(smoothstep(.05, .0, min(f.y, 1. - f.y)), .06, smoothstep(.1, .5, w.y)) * wall; vec3 V = normalize(cameraPosition - vWp); float rim = pow(max(1. - abs(dot(N, V)), 0.), 3.5);
        vec3 o = skin(N, vWp, vec3(.105,.064,.040) * (1. - seam * .5), .95) + vec3(1.,.70,.38) * on * win * .62 + T * (exp(-vP.y * 7.) * .16 * (.6 - .4 * N.y) + rim * (.10 + .22 * exp(-vP.y * 2.6))); gl_FragColor = vec4(applyHaze(o, vWp), 1.); }` })); body.scale.setScalar(c.h);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glow({ vertexShader: 'varying vec2 vP; varying vec3 vWp; void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `uniform float uTime; varying vec2 vP; varying vec3 vWp; void main(){ vec2 p = vP; float l = length(p), run = .55 + .45 * sin(max(abs(p.x), abs(p.y)) * 22. - uTime * 1.6); vec2 a = abs(p), d = abs(vec2(p.x + p.y, p.x - p.y)) * .7071; float line = exp(-min(a.x, a.y) * 60.), diag = exp(-min(d.x, d.y) * 60.); vec2 k = min(abs(a - vec2(.4,.8)), 9.), m = min(abs(a - vec2(.8,.4)), 9.); float leap = max(smoothstep(.085, .06, length(k)), smoothstep(.085, .06, length(m)));
      float s = (${MOVES[c.piece]}) * run * smoothstep(1., .55, l * .8) + exp(-l * 4.) * .30; gl_FragColor = vec4(${TINTS[c.tint]} * s * .62 * exp(-distance(vWp, cameraPosition) * .0032), 1.); }` })); beam.scale.setScalar(52); beam.position.y = .26;
    one.add(body, beam); body.rotation.y = c.yaw; group.add(one); return { c, one, body };
  });
  return { group, update(t: number, eye: THREE.Vector3) { const far = light ? 460 : 720; for (const { c, one, body } of list) { one.visible = Math.hypot(eye.x - c.x, eye.z - c.z) < far; body.rotation.y = c.yaw + t * .035 * (c.tint % 2 ? 1 : -1); } } };
}
