import * as THREE from 'three';

/**
 * Building the city's 300 shaders takes ten seconds on a slow laptop. What `first` holds is built before the curtain opens;
 * the rest stays dark and lights up piece by piece while the title is on screen, always what is nearest to the eye.
 */
export function makeWarm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget, first: THREE.Object3D[]) {
  type Job = { material: THREE.Material; object: THREE.Object3D; at: THREE.Sphere[]; must: boolean };
  const jobs = new Map<THREE.Material, Job>(); scene.updateMatrixWorld();
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material, g = (o as THREE.Mesh).geometry; if (!m || !g) return;
    if (!g.boundingSphere) g.computeBoundingSphere(); const ball = g.boundingSphere!.clone().applyMatrix4(o.matrixWorld);
    for (const material of Array.isArray(m) ? m : [m]) { if (!material.visible) continue; const was = jobs.get(material); if (was) was.at.push(ball); else jobs.set(material, { material, object: o, at: [ball], must: false }); }
  });
  for (const f of first) f.traverse((o) => { const m = (o as THREE.Mesh).material; for (const q of m ? (Array.isArray(m) ? m : [m]) : []) { const j = jobs.get(q); if (j) j.must = true; } });
  const list = [...jobs.values()], waiting: Job[] = []; let turn = 0; for (const j of list) j.material.visible = false;
  const far = (j: Job) => { let d = Infinity; for (const s of j.at) { const q = s.center.distanceTo(camera.position) - s.radius; if (!(q > 0)) return 0; if (q < d) d = q; } return d; };
  const sort = () => { const k = new Map(list.map((j) => [j, j.must ? -1 : far(j)])); list.sort((a, b) => k.get(b)! - k.get(a)!); };
  const ready = (m: THREE.Material) => { const p = (renderer.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram; return !p || p.isReady(); };
  return {
    get left() { return list.length + waiting.length; },
    /** Everything in `first` is ready. */
    get open() { return !list.some((j) => j.must) && !waiting.some((j) => j.must); },
    /** Builds for about this many milliseconds, with this many under way at once, and shows what is done. */
    work(ms: number, atOnce = 8) {
      if (turn++ % 12 === 0) sort(); const end = performance.now() + ms, was = renderer.getRenderTarget(); renderer.setRenderTarget(target);
      try {
        while ((list.length || waiting.length) && performance.now() < end) {
          while (waiting.length && ready(waiting[0].material)) waiting.shift()!.material.visible = true;
          if (waiting.length >= atOnce || !list.length) break; // the chip is still busy with these
          const j = list.pop()!, kept = j.object.children; j.object.children = []; // this one alone, not what hangs under it
          try { renderer.compile(j.object, camera, scene); } catch { /* built when it is drawn */ } finally { j.object.children = kept; }
          waiting.push(j);
        }
      } finally { renderer.setRenderTarget(was); }
    },
  };
}
