// Planar reflections: the scene mirrored in the lagoon (y = 0), or in rain puddles around the player when no open water is near.
import * as THREE from 'three'; import { G, V3, damp, height, HALF, CH } from './core.js';
export const REFL_LAYER = 2; // objects on this layer are seen by the main camera only
export const RU = { tRef: { value: null }, uRM: { value: new THREE.Matrix4() }, uRK: { value: 0 }, uRY: { value: 0 } };
let rt, black; const vc = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), n = new V3(0, 1, 0), p = new V3(), look = new V3(), tgt = new V3(), pv = new THREE.Matrix4(), t4 = new THREE.Vector4();
let k = 0, py = 0, want = 0, on = false, scan = 0, frame = 0;
export function initReflect() { const d = new Uint8Array([0, 0, 0, 255]); black = new THREE.DataTexture(d, 1, 1); black.needsUpdate = true; RU.tRef.value = black; }
export function sizeReflect(w, h) { const s = G.q.reflScale || .5; rt?.dispose(); rt = null; if (!G.q.refl) return; rt = new THREE.WebGLRenderTarget(Math.max(2, w * s | 0), Math.max(2, h * s | 0), { type: THREE.HalfFloatType, samples: 0 }); }
// decide which plane is worth mirroring: visible open water first, then wet ground
function choose(cam, chunks) {
  pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let near = 1e9, any = false;
  for (const c of chunks.values()) { if (!c.wet?.length) continue; const cx = (c.cx + .5) * CH - HALF, cz = (c.cz + .5) * CH - HALF; if (Math.hypot(cx - cam.position.x, cz - cam.position.z) > 520) continue; for (let i = 0; i < c.wet.length; i += 2) { t4.set(c.wet[i], 0, c.wet[i + 1], 1).applyMatrix4(pv); if (t4.w < .5 || Math.abs(t4.x) > t4.w * 1.15 || Math.abs(t4.y) > t4.w * 1.3) continue; any = true; near = Math.min(near, t4.w); } }
  const P = G.player.pos, wet = G.uni.uWet.value > .25 && G.q.refl > 1 && G.mode !== 'cut';
  if (any && (near < 130 || !wet)) { on = true; want = 0; } else if (wet) { on = true; want = Math.max(.02, height(P.x, P.z)); } else on = false;
}
export function renderReflect(r, scene, cam, chunks, dt) {
  if (!rt || G.scoped || cam.position.y < .05) { RU.uRK.value = k = 0; return; }
  if ((scan -= dt) <= 0) { scan = .2; choose(cam, chunks); }
  const swap = Math.abs(want - py) > .35; k = damp(k, on && !swap ? 1 : 0, 7, dt); if (swap && k < .06) py = want; else if (!swap) py = damp(py, want, 6, dt); if (!want && py < .01) py = 0;
  RU.uRK.value = k; RU.uRY.value = py; if (k < .02) { RU.uRK.value = 0; return; } if (G.q.reflEvery > 1 && frame++ % G.q.reflEvery) return;
  // mirror the camera about the plane
  const cp = cam.position; p.set(cp.x, 2 * py - cp.y, cp.z); cam.getWorldDirection(look); tgt.copy(cp).add(look); tgt.y = 2 * py - tgt.y; vc.position.copy(p); vc.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(n); vc.lookAt(tgt); vc.near = cam.near; vc.far = Math.min(cam.far, 900); vc.layers.set(0); vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  RU.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  // oblique near plane so nothing below the surface is drawn
  plane.setFromNormalAndCoplanarPoint(n, p.set(0, py - .04, 0)).applyMatrix4(vc.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = vc.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
  const au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; RU.tRef.value = black; const kk = RU.uRK.value; RU.uRK.value = 0;
  r.setRenderTarget(rt); r.clear(); r.render(scene, vc); r.setRenderTarget(null); RU.tRef.value = rt.texture; RU.uRK.value = kk; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu;
}
export const reflInfo = () => ({ k: +k.toFixed(2), y: +py.toFixed(2), on, rt: rt ? [rt.width, rt.height] : null });
