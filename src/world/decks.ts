import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { City } from '../core/city';
import { onArt } from '../core/gallery';
import { rng } from '../core/math';
import { hazy } from './atmosphere';

/** Saucer-shaped landing decks bolted to towers, with a few people watching the traffic. */
export function makeDecks(city: City): THREE.Group {
  const r = rng(52), g = new THREE.Group();
  const towers = city.boxes.filter((b) => b.solid && b.y0 === 0 && b.y1 > 48 && Math.abs(b.x) < 480).sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || b.z - a.z);
  const at: THREE.Vector3[] = [];
  for (const b of towers) {
    if (at.length >= 26) break;
    if (r() < 0.5) continue;
    const s = b.x > 0 ? -1 : 1; if (onArt(b.x + (s * b.w) / 2, 60, b.z, 12)) continue;
    at.push(new THREE.Vector3(b.x + (s * b.w) / 2, 34 + r() * Math.min(60, b.y1 - 40), b.z + (r() - 0.5) * b.d * 0.4));
  }
  const pts = [[0, -7], [2.2, -6.6], [3.4, -4.4], [7.6, -2.6], [10.4, -0.9], [10.8, 0], [10.2, 0.5], [9.7, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const dish = new THREE.InstancedMesh(new THREE.LatheGeometry(pts, 28), hazy(new THREE.MeshStandardMaterial({ color: '#1c1a19', roughness: 0.5, metalness: 0.65, side: THREE.DoubleSide })), at.length);
  const torus = (rad: number, th: number, y: number) => { const t = new THREE.TorusGeometry(rad, th, 4, 36); t.rotateX(Math.PI / 2); t.translate(0, y, 0); return t; };
  const rail = new THREE.InstancedMesh(mergeGeometries([torus(9.9, 0.07, 1.7), torus(9.9, 0.05, 1.1), torus(6, 0.3, -3.3)])!, hazy(new THREE.MeshStandardMaterial({ color: '#2b2724', roughness: 0.4, metalness: 0.8 })), at.length);
  const strips = [[4.6, 0.7, 0.16], [3.4, 1.7, 0.5], [0.2, 1.7, 2.2]].map((c) => new THREE.Color().setRGB(c[0], c[1], c[2]));
  const edge = new THREE.InstancedMesh(torus(10.5, 0.13, -0.75), new THREE.MeshBasicMaterial(), at.length);
  const M = new THREE.Matrix4();
  at.forEach((p, i) => {
    M.makeTranslation(p.x, p.y, p.z);
    dish.setMatrixAt(i, M); rail.setMatrixAt(i, M);
    edge.setMatrixAt(i, M); edge.setColorAt(i, strips[i % 3]);
  });
  const coat = new THREE.CylinderGeometry(0.24, 0.44, 1.35, 8); coat.translate(0, 0.72, 0);
  const head = new THREE.SphereGeometry(0.17, 8, 8); head.translate(0, 1.62, 0);
  const chest = new THREE.SphereGeometry(0.3, 8, 6); chest.scale(1, 0.7, 0.7); chest.translate(0, 1.28, 0);
  const people = new THREE.InstancedMesh(mergeGeometries([coat, head, chest])!, hazy(new THREE.MeshStandardMaterial({ color: '#070707', roughness: 0.9 })), at.length * 3);
  at.forEach((p, i) => {
    for (let k = 0; k < 3; k++) {
      const a = r() * 6.28, d = 6 + r() * 3.2, s = 1.05 + r() * 0.2;
      people.setMatrixAt(i * 3 + k, M.makeScale(s, s, s).setPosition(p.x + Math.cos(a) * d, p.y + 0.2, p.z + Math.sin(a) * d));
    }
  });
  for (const m of [dish, rail, people, edge]) { m.frustumCulled = false; g.add(m); }
  return g;
}
