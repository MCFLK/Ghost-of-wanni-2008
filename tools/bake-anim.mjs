// node tools/bake-anim.mjs <folder with the Mixamo .fbx files>  ->  src/anim-data.js
// Keeps only what the game rig needs (a few kB) instead of the 115 MB source files.
import fs from 'fs'; import path from 'path'; import * as THREE from 'three'; import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
globalThis.window = globalThis.self = globalThis; THREE.TextureLoader.prototype.load = () => new THREE.Texture(); console.warn = () => {};
const dir = process.argv[2] || '.', V = THREE.Vector3, Q = THREE.Quaternion;
function read(name) {
  const b = fs.readFileSync(path.join(dir, name + '.fbx')), o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  let skin; const bones = {}; o.traverse(x => { if (x.isSkinnedMesh) skin = x; if (x.isBone) bones[x.name.replace('mixamorig', '')] ||= x; });
  const snap = () => { o.updateMatrixWorld(true); const r = {}; for (const k in bones) { const p = new V(), q = new Q(); bones[k].matrixWorld.decompose(p, q, new V()); r[k] = { p: p.multiplyScalar(.01), q }; } return r; };
  skin.skeleton.pose(); const rest = snap(), clip = o.animations[0], mix = new THREE.AnimationMixer(o); mix.clipAction(clip).play();
  const n = Math.round(clip.duration * 30), f = []; for (let i = 0; i <= n; i++) { mix.setTime(Math.min(i / 30, clip.duration - 1e-4)); f.push(snap()); }
  const len = (a, b) => rest[a].p.distanceTo(rest[b].p);
  return { f, rest, leg: len('LeftUpLeg', 'LeftLeg') + len('LeftLeg', 'LeftFoot'), arm: len('LeftArm', 'LeftForeArm') + len('LeftForeArm', 'LeftHand') };
}
const r3 = a => a.map(v => Math.round(v * 1000) / 1000), inv = q => q.clone().invert();
const meanQ = qs => { const s = [0, 0, 0, 0]; for (const q of qs) { const d = Math.sign(q.dot(qs[0])) || 1; [q.x, q.y, q.z, q.w].forEach((v, i) => s[i] += v * d); } return new Q(...s).normalize(); };
const delta = (q, ref) => r3(q.clone().multiply(inv(ref)).toArray()); // rotation since the reference pose, character space
const footPitch = (f, S) => { const d = f[S + 'ToeBase'].p.clone().sub(f[S + 'Foot'].p); return Math.atan2(-d.y, Math.hypot(d.x, d.z)); };
const out = {};
{ // walk: one looping stride, made in-place, frame 0 = left heel strike
  const c = read('Walking'), f = c.f.slice(0, -1), n = f.length, z0 = c.f[0].Hips.p.z, dz = c.f[n].Hips.p.z - z0;
  const root = i => new V(f.reduce((s, x) => s + x.Hips.p.x, 0) / n, 0, z0 + dz * i / n);
  const hipY = f.reduce((s, x) => s + x.Hips.p.y, 0) / n, ground = Math.min(...f.map(x => Math.min(x.LeftFoot.p.y, x.RightFoot.p.y)));
  const qh = meanQ(f.map(x => x.Hips.q)), qc = meanQ(f.map(x => x.Spine2.q)), rp = { Left: footPitch(c.rest, 'Left'), Right: footPitch(c.rest, 'Right') };
  let s0 = 0, best = -9; f.forEach((x, i) => { const z = x.LeftFoot.p.z - x.Hips.p.z; if (z > best) { best = z; s0 = i; } });
  const fr = []; for (let k = 0; k < n; k++) { const i = (k + s0) % n, x = f[i], o = root(i), row = [x.Hips.p.y - hipY, x.Hips.p.x - o.x];
    for (const S of ['Left', 'Right']) { const p = x[S + 'Foot'].p; row.push(p.x - o.x, p.y - ground, p.z - o.z, footPitch(x, S) - rp[S]); }
    fr.push([...r3(row), ...delta(x.Hips.q, qh), ...delta(x.Spine2.q, qc)]); }
  out.walk = { leg: +c.leg.toFixed(3), stride: +dz.toFixed(3), f: fr };
}
{ // idle to run: feet and pelvis relative to the hips, lean relative to the first frame
  const c = read('Idle_To_Running'), f = c.f, ground = Math.min(...f.map(x => Math.min(x.LeftFoot.p.y, x.RightFoot.p.y))), y0 = f[0].Hips.p.y, rp = { Left: footPitch(c.rest, 'Left'), Right: footPitch(c.rest, 'Right') };
  const fr = f.map(x => { const row = [x.Hips.p.y - y0, 0]; for (const S of ['Left', 'Right']) { const p = x[S + 'Foot'].p; row.push(p.x - x.Hips.p.x, p.y - ground, p.z - x.Hips.p.z, footPitch(x, S) - rp[S]); } return [...r3(row), ...delta(x.Hips.q, f[0].Hips.q), ...delta(x.Spine2.q, f[0].Spine2.q)]; });
  const e = f[Math.round(f.length * .65)]; out.start = { leg: +c.leg.toFixed(3), dur: (f.length - 1) / 30, endPhase: e.LeftFoot.p.z > e.RightFoot.p.z ? 0 : .5, f: fr };
}
{ // reload: how the rifle and the support hand move, measured against the chest and the gun itself
  const c = read('Reloading'), f = c.f, a = f[0];
  const local = (x, k) => x[k].p.clone().sub(x.Spine2.p).applyQuaternion(inv(x.Spine2.q.clone().multiply(inv(a.Spine2.q))));
  const hand = x => inv(x.Spine2.q.clone().multiply(inv(a.Spine2.q))).multiply(x.RightHand.q);
  const G0 = new Q().setFromRotationMatrix(new THREE.Matrix4().lookAt(local(a, 'LeftHand').sub(local(a, 'RightHand')), new V(), new V(0, 1, 0)));
  const rel = x => inv(G0).multiply(hand(x).multiply(inv(hand(a)))).multiply(G0).normalize();
  const sup = x => local(x, 'LeftHand').sub(local(x, 'RightHand')).applyQuaternion(inv(rel(x).premultiply(G0)));
  const g0 = sup(a); let magI = 0, best = 9;
  const fr = f.map((x, i) => { const d = sup(x).sub(g0), t = i / (f.length - 1); if (t > .15 && t < .7) { const m = local(x, 'LeftHand').distanceTo(local(x, 'RightHand')); if (m < best) { best = m; magI = i; } }
    return [...r3(local(x, 'RightHand').sub(local(a, 'RightHand')).toArray()), ...r3(rel(x).toArray()), ...r3(d.toArray()), ...delta(x.Spine2.q, a.Spine2.q), ...delta(x.Head.q, a.Head.q)]; });
  out.reload = { mag: +(magI / (f.length - 1)).toFixed(3), f: fr };
}
{ // grenade throw: Mixamo throws right-handed; mirror it because our soldiers keep the gun in the right hand
  const c = read('Grenade_Throw'), A = 39, B = 75, release = 62, a = c.f[A];
  const mp = v => new V(-v.x, v.y, v.z), mq = q => new Q(q.x, -q.y, -q.z, q.w);
  const fr = c.f.slice(A, B + 1).map(x => { const d = x.Spine2.q.clone().multiply(inv(a.Spine2.q)), s = x.RightArm.p, rel = k => r3(mp(x[k].p.clone().sub(s).divideScalar(c.arm)).toArray());
    return [...rel('RightHand'), ...rel('RightForeArm'), ...r3(mq(d).toArray())]; });
  out.throw = { release: +((release - A) / (B - A)).toFixed(3), f: fr };
}
fs.writeFileSync('src/anim-data.js', '// generated by tools/bake-anim.mjs from Mixamo clips\nexport default ' + JSON.stringify(out) + ';\n');
console.log('src/anim-data.js', (fs.statSync('src/anim-data.js').size / 1024).toFixed(0) + ' kB', 'stride', out.walk.stride, 'magAt', out.reload.mag, 'release', out.throw.release, 'endPhase', out.start.endPhase);
