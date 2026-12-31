import { CENTRE, CURVE, SAND } from '../core/planet';

/** Text that puts a surface under the sea where the land ends (`z` of the planet's plan, in metres from its centre). */
export const LAND_GLSL = `float fromCentre(vec2 q){ return distance(q, vec2(${CENTRE.x.toFixed(1)}, ${CENTRE.z.toFixed(1)})); } const float SHORE_IN = ${(SAND[0] - 100).toFixed(1)}, SHORE_OUT = ${SAND[1].toFixed(1)};`;
/** Put this in a vertex shader that belongs to another space, such as the trip: it stays as it is. */
export const FLAT = '/*FLAT*/';

const BEND = `
void main(){ onFlat();
  // The planet is round: what is far from the eye lies lower, along with the ground it stands on
  float w_ = gl_Position.w; vec3 up_ = viewMatrix[1].xyz, v_ = vec3((gl_Position.x + projectionMatrix[2][0] * w_) / projectionMatrix[0][0], (gl_Position.y + projectionMatrix[2][1] * w_) / projectionMatrix[1][1], -w_);
  float h_ = dot(v_, up_), s_ = sqrt(max(dot(v_, v_) - h_ * h_, 0.)) - ${CURVE.flat.toFixed(1)};
  if(s_ > 0. && projectionMatrix[2][3] < -.5) gl_Position -= projectionMatrix * vec4(up_ * (${CURVE.k.toExponential()} * s_ * s_), 0.);
}`;
/** The same picture on a round world. The sky (`.xyww`), flat screens and everything marked FLAT stay as they are. */
export const bend = (src: string) => (!src.includes('gl_Position') || !src.includes('projectionMatrix') || src.includes('.xyww') || src.includes(FLAT) || !/void\s+main\s*\(\s*\)/.test(src) ? src : src.replace(/void\s+main\s*\(\s*\)/, 'void onFlat()') + BEND);
/** Bends every vertex shader the game will ever make, so that no single thing can be forgotten and float over the horizon. */
export function roundWorld(gl: WebGLRenderingContext | WebGL2RenderingContext) { const load = gl.shaderSource.bind(gl); gl.shaderSource = (shader, src) => load(shader, bend(src)); }
