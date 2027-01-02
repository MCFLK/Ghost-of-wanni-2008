// Bakes MakeHuman CC0 base mesh + game_engine rig into a compact skinned soldier body.
import fs from 'fs'; import { MeshoptSimplifier as S } from 'meshoptimizer';
const R = new URL('../ref/mh/', import.meta.url), rd = f => fs.readFileSync(new URL(f, R), 'utf8');
const base = [], faces = []; let grp = '';
for (const l of rd('base.obj').split('\n')) { const p = l.trim().split(/\s+/);
  if (p[0] === 'v') base.push([+p[1], +p[2], +p[3]]); else if (p[0] === 'g') grp = p[1]; else if (p[0] === 'f') faces.push({ g: grp, v: p.slice(1).map(s => parseInt(s) - 1) }); }
const target = f => rd(f + '.target').split('\n').filter(l => /^\d/.test(l)).map(l => l.trim().split(/\s+/).map(Number));
const morph = mix => { const v = base.map(p => [...p]); for (const [f, w] of mix) for (const [i, x, y, z] of target(f)) { v[i][0] += x * w; v[i][1] += y * w; v[i][2] += z * w; } return v; };
const A = morph([['asian-male-young', .35], ['african-male-young', .3], ['caucasian-male-young', .35], ['universal-male-young-maxmuscle-averageweight', .45]]);
const B = morph([['asian-male-old', .45], ['african-male-young', .25], ['caucasian-male-young', .3], ['universal-male-young-maxmuscle-averageweight', .25], ['universal-male-old-averagemuscle-maxweight', .35]]);
const groups = JSON.parse(rd('basemesh_vertex_groups.json')), rig = JSON.parse(rd('rig.game_engine.json')), W = JSON.parse(rd('weights.game_engine.json')).weights;
const names = []; (function add(p) { for (const k in rig) if (rig[k].parent === p && !names.includes(k)) { names.push(k); add(k); } })('');
const expand = r => r.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
function joint(v, h) { let ids = h.strategy === 'CUBE' ? expand(groups[h.cube_name]) : h.vertex_indices || [h.vertex_index]; const s = [0, 0, 0]; for (const i of ids) for (let k = 0; k < 3; k++) s[k] += v[i][k] / ids.length; return s; }
const wt = base.map(() => []); for (const k in W) { const b = names.indexOf(k); if (b > 0) for (const [i, w] of W[k]) wt[i].push([b, w]); }
for (const w of wt) { w.sort((a, b) => b[1] - a[1]); w.length = Math.min(4, w.length); const s = w.reduce((a, b) => a + b[1], 0) || 1; w.forEach(x => x[1] /= s); }
const bone = i => wt[i][0] ? names[wt[i][0][0]] : 'pelvis';
const J = {}; for (const k of names) J[k] = joint(A, rig[k].head);
console.log('tights y range', Math.min(...A.slice(15328, 18002).map(p => p[1])), Math.max(...A.slice(15328, 18002).map(p => p[1])), 'x', Math.max(...A.slice(15328, 18002).map(p => p[0])));
console.log('neck', J.neck_01, 'head', J.head, 'hand', J.hand_l, 'pelvis', J.pelvis, 'foot', J.foot_l, 'weights on tights', wt.slice(15328, 18002).filter(w => w.length).length);
// --- parts: 0 skin(head,neck,hands) 1 cloth shell(tights) 2 eyes
const out = { id: [], part: [] }, idx = [], remap = new Map();
const vid = (i, part) => { const k = i + '_' + part; if (!remap.has(k)) { remap.set(k, out.id.length); out.id.push(i); out.part.push(part); } return remap.get(k); };
const isSkin = f => f.v.every(i => { const b = bone(i); if (/head/.test(b)) return true; if (/hand|thumb|index|middle|ring|pinky/.test(b)) return true; if (/neck/.test(b)) return true; if (/lowerarm/.test(b)) { const s = Math.sign(A[i][0]), e = J[s > 0 ? 'lowerarm_l' : 'lowerarm_r'], h = J[s > 0 ? 'hand_l' : 'hand_r']; let t = 0, L = 0; for (let k = 0; k < 3; k++) { t += (A[i][k] - e[k]) * (h[k] - e[k]); L += (h[k] - e[k]) ** 2; } return t / L > .62; } return A[i][1] > J.neck_01[1] - .75 && Math.abs(A[i][0]) < 1.35; });
const parts = [[], [], []];
for (const f of faces) { let p = -1; if (f.g === 'body' && isSkin(f)) p = 0; else if (f.g === 'helper-tights') p = 1; else if (/helper-[lr]-eye$/.test(f.g)) p = 2; if (p < 0) continue; const q = f.v.map(i => vid(i, p)); for (let k = 2; k < q.length; k++) parts[p].push(q[0], q[k - 1], q[k]); }
const n = out.id.length; console.log('verts', n, 'tris', parts.map(p => p.length / 3));
const pos = v => { const a = new Float32Array(n * 3); out.id.forEach((i, k) => { for (let c = 0; c < 3; c++) a[k * 3 + c] = v[i][c] * .1; }); return a; };
const PA = pos(A), PB = pos(B); await S.ready;
const lod = (r, e) => parts.map(p => [...S.simplify(new Uint32Array(p), PA, 3, Math.max(36, Math.floor(p.length * r / 3) * 3), e, [])[0]]);
const L0 = parts, L1 = lod(.3, .02), L2 = lod(.07, .08); console.log('L1', L1.map(p => p.length / 3), 'L2', L2.map(p => p.length / 3));
// quantise
const fy = Math.min(...PA.filter((_, i) => i % 3 === 1)), q16 = P => { const a = new Int16Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.round((P[i] - (i % 3 === 1 ? P.fy : 0)) * 16000); return a; };
PA.fy = fy; PB.fy = Math.min(...PB.filter((_, i) => i % 3 === 1));
const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); out.id.forEach((i, k) => { let l = wt[i]; if (!l.length) l = [[names.indexOf(out.part[k] === 2 ? 'head' : 'pelvis'), 1]]; let r = 255; l.forEach(([b, w], c) => { si[k * 4 + c] = b; const q = Math.round(w * 255); sw[k * 4 + c] = q; r -= q; }); sw[k * 4] += r; });
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), jn = (v, f) => names.map(k => joint(v, rig[k].head).map((c, i) => +(c * .1 - (i === 1 ? f : 0)).toFixed(4)));
const data = { n, names, parent: names.map(k => names.indexOf(rig[k].parent)), jA: jn(A, fy), jB: jn(B, PB.fy), A: b64(q16(PA)), B: b64(q16(PB)), part: b64(new Uint8Array(out.part)), si: b64(si), sw: b64(sw), lods: [L0, L1, L2].map(l => l.map(p => b64(new Uint16Array(p)))) };
fs.writeFileSync(new URL('../src/human-data.js', import.meta.url), 'export default ' + JSON.stringify(data)); console.log('size', JSON.stringify(data).length, 'height', Math.max(...PA.filter((_, i) => i % 3 === 1)) - fy);
