import { createRoot, extend, useFrame, type RootState } from '@react-three/fiber';
import * as THREE from 'three';

// Only what the components use, so the rest of Three.js can still be left out of the build
extend({ DirectionalLight: THREE.DirectionalLight, HemisphereLight: THREE.HemisphereLight });

/**
 * React Three Fiber holds the stage: the canvas, the size, the lights and the frame loop, and everything written as a component.
 * The city itself is plain Three.js and is drawn by its own film (`post.ts`), so nothing here renders behind its back.
 */
export interface Engine { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; /** One picture: move everything, then draw it. */ step(now: number): void }

function Lights() {
  return <>
    <directionalLight color="#ff9a4a" intensity={0.6} position={[0.3, 0.55, -1]} />
    <directionalLight color="#7fb4c4" intensity={0.3} position={[-0.6, 0.5, 0.8]} />
    <hemisphereLight args={['#3d5058', '#3a1f10', 1]} />
  </>;
}
/** Any priority above 0 tells the stage that we draw the picture ourselves. */
function Loop({ step }: Pick<Engine, 'step'>) { useFrame(() => step(performance.now()), 1); return null; }

export interface Stage { size(w: number, h: number, ratio: number): void; run(on: boolean): void }
export function mountStage(canvas: HTMLCanvasElement, engine: Engine): Stage {
  const { renderer, scene, camera, step } = engine, root = createRoot(canvas);
  void root.configure({ gl: renderer, scene, camera, flat: true, frameloop: 'never', dpr: 1, size: { width: innerWidth, height: innerHeight, top: 0, left: 0 } });
  const state = () => store.getState() as RootState, store = root.render(<><Lights /><Loop step={step} /></>);
  return {
    size(w, h, ratio) { const s = state(); if (s.viewport.dpr !== ratio) s.setDpr(ratio); if (s.size.width !== w || s.size.height !== h) s.setSize(w, h); },
    run(on) { state().setFrameloop(on ? 'always' : 'never'); if (on) state().invalidate(); },
  };
}
