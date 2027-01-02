// Articulated soldiers: MakeHuman CC0 body + skinned uniform/gear, analytic IK gait and weapon poses, verlet ragdoll.
<<<<<<< HEAD
import * as THREE from 'three'; import HD from './human-data.js'; import ANIM from './anim-data.js'; import { G, V3, clamp, lerp, sat, smooth, damp, rng, height, floorAt, normalAt, mudAt, pushOut } from './core.js'; import { Kit } from './structures.js';
=======
import * as THREE from 'three'; import HD from './human-data.js'; import { G, V3, clamp, lerp, sat, smooth, damp, rng, height, floorAt, normalAt, mudAt, pushOut } from './core.js'; import { Kit } from './structures.js';
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
const Q = THREE.Quaternion, dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const NM = HD.names, BI = Object.fromEntries(NM.map((n, i) => [n, i])), N0 = HD.n, part = dec(HD.part, Uint8Array), SI = dec(HD.si, Uint8Array), SW = dec(HD.sw, Uint8Array), LOD = HD.lods.map(l => l.map(s => dec(s, Uint16Array)));
const isArm = b => /clav|arm|hand|thumb|index|middle|ring|pinky/.test(b);
function body(v) { const q = dec(HD[v], Int16Array), P = new Float32Array(N0 * 3); for (let i = 0; i < N0 * 3; i++) P[i] = q[i] / 16000; const Nn = new Float32Array(N0 * 3), a = new V3(), b = new V3(), c = new V3(); for (const t of LOD[0]) for (let i = 0; i < t.length; i += 3) { a.fromArray(P, t[i] * 3); b.fromArray(P, t[i + 1] * 3).sub(a); c.fromArray(P, t[i + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const o = t[i + k] * 3; Nn[o] += b.x; Nn[o + 1] += b.y; Nn[o + 2] += b.z; } } for (let i = 0; i < N0; i++) { a.fromArray(Nn, i * 3).normalize().toArray(Nn, i * 3); } return { P, N: Nn, J: HD['j' + v].map(p => new V3(...p)) }; }
const BODY = {}; const dom = Array.from({ length: N0 }, (_, i) => NM[SI[i * 4]]);
const n3 = (x, y, z) => { const f = (a, b) => Math.sin(a * 1.7 + b * 2.3) * Math.sin(b * 1.9 - a * 1.1); return f(x * 9, y * 13) * .5 + f(y * 23 + 4, z * 17) * .3 + f(x * 31, z * 29 + y * 11) * .2; };
// ---- build one soldier geometry (all gear skinned into a single mesh)
function build(o) {
  const Bd = BODY[o.body] ||= body(o.body), P = [], N = [], C = [], A = [], I = [[], [], []], si = [], sw = [], eye = new V3(); let ne = 0; for (let i = 0; i < N0; i++) if (part[i] === 2 && Bd.P[i * 3] > 0) { eye.x += Bd.P[i * 3]; eye.y += Bd.P[i * 3 + 1]; eye.z += Bd.P[i * 3 + 2]; ne++; } eye.divideScalar(ne); const J = n => Bd.J[BI[n]], ey = eye.y, r = rng(o.seed || 1);
  const shell = (pt, keep, fx, mat, tint, lods = [0, 1, 2]) => { const map = new Map(), p = new V3(), n = new V3(); const get = i => { let k = map.get(i); if (k !== undefined) return k; k = P.length / 3; map.set(i, k); p.fromArray(Bd.P, i * 3); n.fromArray(Bd.N, i * 3); fx?.(p, n, dom[i], i); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); const t = tint ? tint(p, n, dom[i]) : 1; C.push(...(Array.isArray(t) ? t : [t, t, t])); A.push(mat); for (let c = 0; c < 4; c++) { si.push(SI[i * 4 + c]); sw.push(SW[i * 4 + c] / 255); } return k; }; for (const l of lods) { const t = LOD[l][pt]; for (let i = 0; i < t.length; i += 3) { const q = [t[i], t[i + 1], t[i + 2]], y = (Bd.P[q[0] * 3 + 1] + Bd.P[q[1] * 3 + 1] + Bd.P[q[2] * 3 + 1]) / 3, x = Math.abs(Bd.P[q[0] * 3] + Bd.P[q[1] * 3] + Bd.P[q[2] * 3]) / 3; if (keep(y, x, dom[q[0]])) I[l].push(...q.map(get)); } } };
  const add = (geo, bone, mat, tint = 1, lods = [0, 1]) => { const g = geo.index ? geo : geo, p = g.attributes.position, n = g.attributes.normal, b = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(tint, tint, tint); A.push(mat); si.push(BI[bone], 0, 0, 0); sw.push(1, 0, 0, 0); } const ix = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i); for (const l of lods) for (const i of ix) I[l].push(b + i); };
  const wr = J('hand_l'), el = J('lowerarm_l'), fore = p => { const s = p.x > 0 ? 1 : -1; const dx = wr.x - el.x, dy = wr.y - el.y, dz = wr.z - el.z; return ((p.x * s - el.x) * dx + (p.y - el.y) * dy + (p.z - el.z) * dz) / (dx * dx + dy * dy + dz * dz); };
  // skin: painted brows, lips, stubble and hair by landmark
  const scalp = p => p.y > ey + .062 - .35 * Math.max(0, .06 - p.z) || (p.z < .012 && p.y > ey - .035) || (p.z < -.03 && p.y > ey - .07);
  shell(0, () => true, (p, n) => { if (p.y > ey - .1 && Math.abs(p.x) < .11) { if (scalp(p) && !o.bald) p.addScaledVector(n, .006 + .003 * n3(p.x * 9, p.y * 9, p.z * 9)); else if (o.stache && Math.abs(p.x) < .031 && p.y < ey - .049 && p.y > ey - .066 && p.z > eye.z) p.addScaledVector(n, .0045); } }, 0, (p, n, b) => { if (!/head|neck/.test(b)) return /hand|arm/.test(b) ? 1 : .9; const x = Math.abs(p.x), g = o.grey || 0, H = [.075 + g * .3, .062 + g * .3, .055 + g * .3]; if (scalp(p) && p.y > ey - .1) return o.bald ? [.9, .9, .9] : H; if (x > .012 && x < .052 && p.y > ey + .015 - x * .04 && p.y < ey + .030 - x * .12 && p.z > eye.z - .02) return [.2 + g * .2, .17 + g * .2, .15 + g * .2]; if (o.stache && x < .031 && p.y < ey - .049 && p.y > ey - .066 && p.z > eye.z) return H; if (x < .024 && p.y < ey - .064 && p.y > ey - .083 && p.z > eye.z) return [.80, .55, .50]; const beard = smooth(ey - .04, ey - .068, p.y) * smooth(-.02, .02, p.z) * smooth(ey - .155, ey - .13, p.y) * (o.beard ?? .3); const soc = Math.exp(-((x - eye.x) ** 2 + (p.y - ey) ** 2) / .0004) * .28; const t = 1 - soc; return [t * (1 - beard * .72), t * (1 - beard * .72), t * (1 - beard * .68)]; });
  shell(2, () => true, null, 5, p => { const d = Math.hypot(Math.abs(p.x) - eye.x, p.y - ey); return p.z > eye.z && d < .0065 ? .05 : .85; }, [0, 1]);
  const hand = b => /hand|thumb|index|middle|ring|pinky/.test(b), slv = o.sleeve ?? .93;
  shell(1, (y, x, b) => y > .17 && y < 1.08 && !isArm(b), (p, n) => { const bl = Math.exp(-((p.y - .285) ** 2) / .0035), f = n3(p.x, p.y * 1.6, p.z); p.y = clamp(p.y, .19, 1.06); p.addScaledVector(n, (.016 + .02 * bl + .012 * f + .014 * Math.exp(-((p.y - .52) ** 2) / .004) * f) * (o.bare ? .8 : 1)); n.y += f * .35; n.normalize(); }, 2, p => .8 + .2 * smooth(.2, .5, p.y));
  shell(1, (y, x, b) => (y > .90 || isArm(b)) && y < 1.53 && !(isArm(b) && x > .3 && (hand(b) || 0)), (p, n, b) => { const arm = /upperarm|lowerarm|hand/.test(b); if (arm) { const t = fore(p); if (/lower|hand/.test(b) && t > slv) { const s = p.x > 0 ? 1 : -1, d = t - slv; p.x -= s * (wr.x - el.x) * d; p.y -= (wr.y - el.y) * d; p.z -= (wr.z - el.z) * d; } } else p.y = clamp(p.y, .925, 1.515); const f = n3(p.x * 1.2, p.y * 1.5, p.z + 3); p.addScaledVector(n, .017 + .013 * f + (arm ? .006 : .012 * smooth(1.06, .93, p.y))); n.y += f * .4; n.normalize(); }, 1, p => .86 + .14 * smooth(1.0, 1.2, p.y));
  shell(1, (y, x, b) => y < .235 && !isArm(b), (p, n) => { p.y = Math.min(p.y, .235); if (p.y < .035) { p.y = .012; n.y *= .2; p.addScaledVector(n.normalize(), .02); } else p.addScaledVector(n, .013); }, o.bare ? 0 : 3, p => p.y < .04 ? .45 : 1);
  const chest = J('spine_03'), front = y => { let z = 0; for (let i = 0; i < N0; i++) if (part[i] === 1 && Math.abs(Bd.P[i * 3 + 1] - y) < .025 && Math.abs(Bd.P[i * 3]) < .05) z = Math.max(z, Bd.P[i * 3 + 2]); return z; }, back = y => { let z = 0; for (let i = 0; i < N0; i++) if (part[i] === 1 && Math.abs(Bd.P[i * 3 + 1] - y) < .025 && Math.abs(Bd.P[i * 3]) < .05) z = Math.min(z, Bd.P[i * 3 + 2]); return z; };
  const bx = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d, 2, 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < .001 && Math.abs(p.getY(i)) < h * .4) p.setZ(i, p.getZ(i) * 1.12); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
  if (o.vest) { shell(1, (y, x, b) => y > 1.05 && y < 1.44 && !/upperarm|lowerarm|hand/.test(b) && x < .17, (p, n) => { p.y = clamp(p.y, 1.08, 1.43); p.x = clamp(p.x, -.165, .165); p.addScaledVector(n, .036); }, 4, p => p.y < 1.1 || p.y > 1.41 ? .6 : 1); const zf = front(1.15) + .058; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .076, a = x * 1.9; add(bx(.068, .15, .046, x, 1.145, zf - Math.abs(x) * .28, 0, a), 'spine_02', 4, .82 + r() * .3); add(bx(.07, .05, .05, x, 1.215, zf + .003 - Math.abs(x) * .28, 0, a), 'spine_02', 4, .68); } add(bx(.10, .075, .035, .08, 1.33, front(1.33) + .05, -.12, .15), 'spine_03', 4, .75); add(bx(.05, .13, .035, -.1, 1.34, front(1.33) + .045, -.1, -.2), 'spine_03', 8, .8); add(new THREE.CylinderGeometry(.004, .003, .24, 4).translate(-.12, 1.5, front(1.33) + .03), 'spine_03', 8, .8); }
  { const g = new THREE.TorusGeometry(.158, .021, 5, 22); g.rotateX(Math.PI / 2); g.scale(1.04, 1.5, .83); g.translate(0, 1.0, (front(1) + back(1)) / 2); add(g, 'pelvis', 4, .7); } if (o.belt) { add(bx(.085, .12, .06, .17, .985, .02, 0, 1.5), 'pelvis', 4, .8); add(bx(.09, .12, .07, .1, .98, back(1) - .035), 'pelvis', 4, .9); add(new THREE.CylinderGeometry(.045, .045, .15, 9).translate(-.08, .98, back(1) - .04), 'pelvis', 4, 1.1); add(bx(.045, .19, .10, -.205, .80, .015, .05), 'thigh_r', 4, .55); add(bx(.03, .08, .05, -.212, .91, .0, .25), 'thigh_r', 8, .7); }
  if (o.pack) { const zb = back(1.25) - .11; add(bx(.30, .36, .15, 0, 1.24, zb), 'spine_03', 6, .95); add(bx(.31, .10, .17, 0, 1.41, zb), 'spine_03', 6, .8); for (const s of [-1, 1]) add(bx(.075, .17, .11, s * .175, 1.17, zb + .01), 'spine_03', 6, .85); const c = new THREE.CylinderGeometry(.055, .055, .36, 10); c.rotateZ(Math.PI / 2); c.translate(0, 1.04, zb); add(c, 'spine_03', 6, .7); }
  const top = 1.735, hz = eye.z - .076, lathe = (pts, sx, sz, y, wob = 0, z0 = hz) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], .0001), p[1])).reverse(), 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), R = Math.hypot(x, z); p.setXYZ(i, x * sx, p.getY(i) + (R > .11 ? Math.sin(a * 2 + 1) * wob * (R - .1) * 6 + Math.sin(a * 3) * wob * (R - .1) * 3 : 0), z * sz); } g.translate(0, y, z0); g.computeVertexNormals(); return g; }, all = [0, 1, 2];
  let hatGeo = null, hatAnchor = null;
  if (o.hat === 'boonie') {
    const hP = [], hN = [], hC = [], hA = [], hI = [];
    const pushPart = (g, mat, tint = 1) => {
      const p = g.attributes.position, n = g.attributes.normal, b = hP.length / 3;
      for (let i = 0; i < p.count; i++) { hP.push(p.getX(i), p.getY(i), p.getZ(i)); hN.push(n.getX(i), n.getY(i), n.getZ(i)); hC.push(tint, tint, tint); hA.push(mat); }
      const ix = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i);
      for (let i = 0; i < ix.length; i++) hI.push(b + ix[i]);
    };
    pushPart(lathe([[0, .095], [.050, .094], [.083, .086], [.096, .071], [.101, .042], [.104, .012], [.108, .005], [.136, -.004], [.166, -.016], [.173, -.021], [.171, -.025], [.136, -.010], [.104, -.004]], .905, 1.09, 0, .032, 0), 6, .95);
    pushPart(lathe([[.105, .007], [.107, .022], [.105, .037]], .905, 1.09, 0, 0, 0), 4, .55);
    hatGeo = new THREE.BufferGeometry();
    hatGeo.setAttribute('position', new THREE.Float32BufferAttribute(hP, 3));
    hatGeo.setAttribute('normal', new THREE.Float32BufferAttribute(hN, 3));
    hatGeo.setAttribute('color', new THREE.Float32BufferAttribute(hC, 3));
    hatGeo.setAttribute('aM', new THREE.Float32BufferAttribute(hA, 1));
    hatGeo.setIndex(hI);
    hatGeo.computeBoundingSphere();
    const jH = J('head');
    hatAnchor = new V3(0, (ey + .035) - jH.y, hz - jH.z);
  } else if (o.hat === 'cap') { add(lathe([[0, .098], [.06, .094], [.092, .075], [.099, .04], [.1, .0], [.097, -.004]], .97, 1.12, ey + .055), 'head', 6, 1, all); const g = new THREE.CylinderGeometry(.1, .1, .006, 14, 1, false, -1.1, 2.2); g.scale(.95, 1, 1.05); g.rotateX(.16); g.translate(0, ey + .053, hz + .068); add(g, 'head', 6, .8); } else if (o.hat === 'beret') { const g = new THREE.SphereGeometry(.12, 20, 10); g.scale(1, .38, 1.12); g.rotateZ(.26); g.translate(-.022, ey + .094, hz); add(g, 'head', 6, 1, all); add(lathe([[.099, 0], [.1015, .012], [.099, .026]], .96, 1.1, ey + .058), 'head', 6, .6); add(bx(.026, .03, .006, .045, ey + .10, hz + .116, -.2, .3), 'head', 9, 1.2); } else if (o.hat === 'band') add(lathe([[.097, 0], [.1, .018], [.097, .037]], .965, 1.11, ey + .038), 'head', 6, .8, all);
  if (o.scarf) { const g = new THREE.TorusGeometry(.074, .024, 6, 18); g.rotateX(Math.PI / 2 - .25); g.scale(1.05, 1.1, 1.1); g.translate(0, 1.497, .012); add(g, 'neck_01', 6, .85); }
  const base = {}; base.position = new THREE.Float32BufferAttribute(P, 3); base.normal = new THREE.Float32BufferAttribute(N, 3); base.color = new THREE.Float32BufferAttribute(C, 3); base.aM = new THREE.Float32BufferAttribute(A, 1); base.skinIndex = new THREE.Uint16BufferAttribute(si, 4); base.skinWeight = new THREE.Float32BufferAttribute(sw, 4); const geos = I.map(ix => { const g = new THREE.BufferGeometry(); for (const k in base) g.setAttribute(k, base[k]); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.6); return g; }); return { geos, J: Bd.J, eye, hatGeo, hatAnchor };
}
const pal = a => a.map(h => new THREE.Color(h));
const LOOK = {
  player: { body: 'A', vest: 1, belt: 1, pack: 1, hat: 'boonie', scarf: 1, beard: .55, sleeve: .5, stripe: 1, cam: pal([0x3f4a28, 0x20291a, 0x5d5336, 0x0f120d]), skin: 0x80604a, gear: 0x2f3322, hatc: 0x3a4227, seed: 1 },
  cadre: { body: 'A', vest: 1, belt: 1, hat: 'cap', beard: .3, stache: 1, sleeve: .9, stripe: 0, cam: pal([0x4a5138, 0x343b2a, 0x5b5c44, 0x272c20]), skin: 0x6a4c39, gear: 0x3f3524, hatc: 0x3d432e, seed: 2 },
  cadre2: { body: 'A', vest: 1, belt: 1, pack: 0, hat: 'band', beard: .5, sleeve: .45, stripe: 0, cam: pal([0x47442f, 0x35321f, 0x5a553d, 0x26241a]), skin: 0x77573f, gear: 0x282a20, hatc: 0x2a2a22, seed: 3 },
  heavy: { body: 'B', vest: 1, belt: 1, pack: 1, hat: 'boonie', beard: .8, stache: 1, sleeve: .55, stripe: 0, cam: pal([0x3b4030, 0x23271c, 0x4d4d38, 0x15170f]), skin: 0x604433, gear: 0x22241b, hatc: 0x2f3324, seed: 4 },
  officer: { body: 'A', belt: 1, vest: 0, hat: 'beret', stache: 1, beard: .25, grey: .25, sleeve: .93, stripe: 0, cam: pal([0x565640, 0x4c4d39, 0x5e5d47, 0x41422f]), skin: 0x735440, gear: 0x2c2117, hatc: 0x54201a, seed: 5 },
  commander: { body: 'B', belt: 1, vest: 1, hat: 'beret', beard: 1, stache: 1, grey: .75, scarf: 1, sleeve: .93, stripe: 0, cam: pal([0x2f3430, 0x1c201e, 0x3e443c, 0x101312]), skin: 0x6c4f3e, gear: 0x1a1a17, hatc: 0x1c2422, seed: 6 },
  hostage: { body: 'A', hat: '', beard: .9, sleeve: .4, bare: 1, stripe: 0, cam: pal([0x6b6656, 0x57523f, 0x787261, 0x4a4536]), skin: 0x785a46, gear: 0x4a4536, hatc: 0x333333, seed: 7 },
};
const cache = {};
function material(l) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { cA: { value: l.cam }, cSkin: { value: new THREE.Color(l.skin) }, cGear: { value: new THREE.Color(l.gear) }, cHat: { value: new THREE.Color(l.hatc) }, stripe: { value: l.stripe }, uWet: G.uni.uWet });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aM; flat varying float vM; varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM; vB=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vM; varying vec3 vB; uniform vec3 cA[4]; uniform vec3 cSkin,cGear,cHat; uniform float stripe,uWet; float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);} float ff3(vec3 p){return nn(p)*.55+nn(p*2.1+3.)*.3+nn(p*4.3+7.)*.15;}
vec3 camo(vec3 p){ vec3 q=stripe>.5?vec3(p.x*7.,p.y*34.+nn(p*9.)*5.,p.z*7.):p*vec3(15.,11.,15.); vec3 c=cA[0]; c=mix(c,cA[2],smoothstep(.52,.56,ff3(q*.8+11.))); c=mix(c,cA[1],smoothstep(.52,.55,ff3(q+3.))); c=mix(c,cA[3],smoothstep(.60,.63,ff3(q*1.25+31.))); return c; } float gRo; float gBu;`)
    .replace('#include <map_fragment>', `int mi=int(vM+.5); vec3 al; float fn2=ff3(vB*60.); gRo=.85; float weave=nn(vB*900.); gBu=0.; if(mi==0){ al=cSkin*(.82+.34*fn2); gRo=.62; al=mix(al,al*vec3(1.08,.95,.9),nn(vB*24.)*.4);} else if(mi==1||mi==2){ al=camo(vB)*(.8+.3*fn2)*(.88+.24*weave); gRo=.92; float mud=smoothstep(.75,.0,vB.y)*smoothstep(.25,.7,fn2+.2*nn(vB*9.)); al=mix(al,vec3(.085,.055,.032),mud*.8);} else if(mi==3){ al=vec3(.022,.019,.016)*(.7+.8*fn2); al=mix(al,vec3(.09,.06,.035),smoothstep(.45,.7,fn2)*.8); gRo=.6;} else if(mi==4){ al=cGear*(.7+.5*fn2)*(.85+.3*weave); gRo=.88;} else if(mi==5){ al=vec3(.75); gRo=.12;} else if(mi==6){ al=(stripe>.5?camo(vB*1.0):cHat)*(.75+.4*fn2)*(.88+.24*weave); gRo=.93;} else if(mi==8){ al=vec3(.03); gRo=.45;} else { al=vec3(.55,.42,.16); gRo=.35;} 
 bool cl=mi!=0&&mi!=5&&mi<8; al*=mix(1.,cl?.62:.92,uWet); gRo=mix(gRo,gRo*(cl?.62:.7),uWet); diffuseColor.rgb=al;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;')
    .replace('#include <normal_fragment_maps>', `{ float am=mi==0?.0005:(mi==1||mi==2)?.0042:.0016; vec3 p1=vB*(mi==0?210.:38.); float h0=ff3(p1)*am; vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); float hx=dFdx(h0),hy=dFdy(h0); vec3 R1=cross(dpy,normal),R2=cross(normal,dpx); float dt=dot(dpx,R1); vec3 gr=sign(dt)*(hx*R1+hy*R2); normal=normalize(abs(dt)*normal-gr*clamp(1.6-length(vViewPosition)*.12,0.,1.)); }`)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n if(mi==0) reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.022,.012,.008);'); }; return m; }
// ---- weapons, origin at pistol grip, +z = muzzle
export const GUN = {}; // stock: squeezes everything behind the grip so the buttplate stops at the front of the shoulder instead of passing through it
function gunKit(f, stock = 1) { const k = new Kit(null, 2); f(k); if (stock < 1) for (const l of Object.values(k.g)) for (const g of l) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < -.07) p.setZ(i, -.07 + (z + .07) * stock); } } return k.done(); }
const rb = (k, m, w, h, d, x, y, z, rx = 0, t = 1) => k.put(m, new THREE.BoxGeometry(w, h, d), x, y, z, 0, rx, 0, 1, t), rod = (k, m, r, L, y, z, t = 1, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, L, 12); g.rotateX(Math.PI / 2); k.put(m, g, 0, y, z, 0, 0, 0, 1, t); };
// bevelled side profile: pts are [z, y] pairs, w is the thickness across the gun
const side = (k, m, pts, w, t = 1, hole, bv = .0035) => {
  const path = (P, p) => { p.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) P[i].length > 2 ? p.quadraticCurveTo(P[i][2], P[i][3], P[i][0], P[i][1]) : p.lineTo(P[i][0], P[i][1]); return p; };
  const sh = path(pts, new THREE.Shape()); if (hole) sh.holes.push(path(hole, new THREE.Path()));
  const b = Math.min(bv, w * .3), g = new THREE.ExtrudeGeometry(sh, { depth: w - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(w - b * 2) / 2); g.rotateY(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 6);
  k.put(m, g, 0, 0, 0, 0, 0, 0, 1, t);
};
// turned part along +z from z0 to z1
const tube = (k, m, r, y, z0, z1, t = 1, r1 = r) => { const L = z1 - z0, c = Math.min(r * .18, L * .2); const g = new THREE.LatheGeometry([[0, -L / 2], [r - c, -L / 2], [r, -L / 2 + c], [r1, L / 2 - c], [r1 - c, L / 2], [0, L / 2]].map(p => new THREE.Vector2(...p)), 28).toNonIndexed(); g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) if (Math.abs(n.getY(i)) < .5) { const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z) || 1; n.setXYZ(i, x / l, 0, z / l); } g.rotateX(Math.PI / 2); k.put(m, g, 0, y, (z0 + z1) / 2, 0, 0, 0, 1, t); };
export function initGuns() {
  const trigger = (k, z) => { side(k, 'gunmetal', [[z - .032, .022], [z - .03, -.018, z - .034, -.016], [z + .03, -.014], [z + .036, .022], [z + .029, .022], [z + .025, -.008], [z - .025, -.01], [z - .025, .022]], .012, 1, null, .002); side(k, 'gunmetal', [[z - .002, .022], [z + .004, -.004, z - .006, .008], [z + .009, -.002], [z + .008, .022]], .006, 1.6, null, .001); };
  const curved = (k, z0, y0, len, wid, bend) => { side(k, 'gunmetal', [[z0, y0], [z0 + bend, y0 - len, z0 + .004, y0 - len * .6], [z0 + bend + wid * .85, y0 - len + .03], [z0 + wid, y0, z0 + wid + .008, y0 - len * .5]], .028, 1.15); for (const o of [.3, .66]) side(k, 'gunmetal', [[z0 + wid * o - .003, y0 - .01], [z0 + bend + wid * o * .85 - .003, y0 - len + .035, z0 + wid * o, y0 - len * .55], [z0 + bend + wid * o * .85 + .004, y0 - len + .037], [z0 + wid * o + .004, y0 - .01, z0 + wid * o + .009, y0 - len * .55]], .031, .7, null, .001); };
  GUN.rifle = { f: k => {
    side(k, 'gunmetal', [[-.08, .02], [.19, .02], [.19, .082], [-.07, .082], [-.085, .065]], .036, 1);
    side(k, 'gunmetal', [[-.07, .08], [.15, .08], [.15, .094], [.13, .103, .15, .103], [-.04, .103], [-.07, .08, -.07, .102]], .03, 1.35, null, .008);
    for (const z of [-.02, .02, .06, .10]) rb(k, 'gunmetal', .031, .003, .006, 0, .102, z, 0, .7);
    for (const z of [-.05, .0, .12, .17]) for (const x of [-.018, .018]) rb(k, 'gunmetal', .002, .007, .007, x, .036, z, 0, 2);
    rb(k, 'gunmetal', .006, .01, .09, .019, .062, .03, 0, 2.2);
    side(k, 'wood', [[-.078, .075], [-.34, .048], [-.345, -.065], [-.315, -.072], [-.14, .0, -.19, -.008], [-.078, .022]], .034, .95, null, .009);
    side(k, 'gunmetal', [[-.342, .05], [-.356, .048], [-.36, -.064], [-.346, -.068]], .036, .9);
    side(k, 'wood', [[-.035, .022], [-.062, -.07], [-.022, -.078], [.008, .022, -.012, -.02]], .028, .75, null, .008);
    trigger(k, .04); curved(k, .085, .022, .19, .065, .062);
    side(k, 'wood', [[.19, .024], [.375, .03], [.375, .066], [.19, .07]], .044, 1.05, null, .012);
    for (const x of [-.022, .022]) rb(k, 'wood', .003, .008, .13, x, .05, .28, 0, .5);
    side(k, 'wood', [[.215, .082], [.365, .082], [.36, .108, .375, .108], [.22, .108], [.215, .082, .205, .106]], .03, .9, null, .009);
    for (const z of [.19, .375]) rb(k, 'gunmetal', .046, .058, .012, 0, .055, z, 0, 1.4);
    side(k, 'gunmetal', [[.13, .1], [.2, .1], [.2, .116], [.185, .116], [.14, .108]], .018, 1);
    tube(k, 'gunmetal', .0085, .058, .37, .665, 1.3); tube(k, 'gunmetal', .008, .093, .375, .50, 1); rb(k, 'gunmetal', .018, .05, .025, 0, .075, .49, 0, 1.2);
    side(k, 'gunmetal', [[.595, .062], [.605, .108], [.62, .108], [.64, .062]], .012, 1.2);
    { const g = new THREE.TorusGeometry(.012, .0028, 8, 20, Math.PI * 1.5); g.rotateZ(-Math.PI / 4); k.put('gunmetal', g, 0, .117, .612, 0, 0, 0, 1, 1.2); }
    rb(k, 'gunmetal', .003, .016, .003, 0, .113, .612, 0, 2); tube(k, 'gunmetal', .012, .058, .655, .70, 1); tube(k, 'polymer', .006, .058, .70, .701);
    tube(k, 'gunmetal', .0035, .037, .38, .66, 1.8);
  }, fore: new V3(0, .032, .225), muz: .70, mag: new V3(0, -.09, .14), stock: .6 };
  GUN.sniper = { f: k => {
    side(k, 'wood', [[-.36, .075], [-.20, .078], [-.07, .045, -.11, .075], [.02, .022], [.40, .032], [.41, .056], [.0, .06], [-.02, .02, .0, .03], [-.03, -.07], [-.07, -.066], [-.085, -.005, -.06, -.025], [-.18, -.015], [-.36, -.06]], .038, .9, [[-.30, .03], [-.13, .03], [-.12, .012, -.11, .03], [-.17, .006], [-.30, -.018]], .009);
    side(k, 'polymer', [[-.358, .078], [-.378, .076], [-.378, -.062], [-.358, -.062]], .042);
    side(k, 'polymer', [[-.27, .078], [-.14, .08], [-.15, .098, -.14, .098], [-.25, .098], [-.27, .078, -.272, .096]], .032, 1, null, .009);
    side(k, 'gunmetal', [[-.05, .052], [.22, .052], [.22, .092], [-.03, .092], [-.05, .08]], .036, 1.1, null, .008);
    trigger(k, .03); side(k, 'gunmetal', [[.085, .03], [.092, -.055], [.17, -.045], [.168, .03]], .028);
    tube(k, 'gunmetal', .013, .064, .22, .42, 1); tube(k, 'gunmetal', .0095, .064, .42, .95, 1.2); tube(k, 'gunmetal', .015, .064, .93, 1.02, .9);
    for (const z of [.95, .97, .99]) rb(k, 'polymer', .032, .006, .007, 0, .064, z);
    for (const z of [-.005, .13]) { side(k, 'gunmetal', [[z, .09], [z + .025, .09], [z + .025, .128], [z, .128]], .016); tube(k, 'gunmetal', .021, .138, z, z + .025, .8); }
    tube(k, 'gunmetal', .016, .138, -.055, .18, 1.1); tube(k, 'gunmetal', .016, .138, .175, .22, 1.1, .027); tube(k, 'gunmetal', .027, .138, .22, .255, 1); tube(k, 'gunmetal', .022, .138, -.11, -.055, 1); tube(k, 'glass', .022, .138, .255, .2565, 3); tube(k, 'glass', .018, .138, -.1115, -.11, 3);
    tube(k, 'gunmetal', .009, .165, .05, .075, 1.4); rb(k, 'gunmetal', .016, .016, .022, .022, .138, .062, 0, 1.4);
    rb(k, 'gunmetal', .034, .008, .008, .03, .072, -.01, 0, 1.5); k.put('gunmetal', new THREE.SphereGeometry(.009, 14, 10), .048, .072, -.01, 0, 0, 0, 1, 1.8);
  }, fore: new V3(0, .032, .24), muz: 1.02, mag: new V3(0, -.05, .14), stock: .6 };
  GUN.pistol = { f: k => {
    side(k, 'gunmetal', [[-.038, .034], [.142, .034], [.148, .042], [.148, .056], [.14, .064], [-.03, .064], [-.038, .056]], .027, 1.15);
    for (let i = 0; i < 6; i++) for (const x of [-.0135, .0135]) rb(k, 'gunmetal', .0015, .022, .0028, x, .049, -.028 + i * .0065, .25, .45);
    rb(k, 'polymer', .0015, .012, .036, -.0135, .055, .045); rb(k, 'gunmetal', .016, .003, .034, -.003, .0642, .045, 0, 2.2);
    for (const x of [-.0065, .0065]) rb(k, 'gunmetal', .006, .009, .008, x, .068, -.027, 0, .7);
    side(k, 'gunmetal', [[.128, .064], [.133, .073], [.139, .073], [.139, .064]], .004, .7, null, .001);
    side(k, 'polymer', [[-.035, .034], [.14, .034], [.14, .02], [.132, .014], [.03, .012], [-.02, .012], [-.048, .034, -.028, .022]], .025, 1.3);
    side(k, 'polymer', [[-.026, .016], [-.052, -.078], [-.006, -.086], [.012, -.03, .004, -.056], [.022, .016, .012, .004]], .026, 1.2, null, .007);
    side(k, 'rubber', [[-.022, .002], [-.043, -.068], [-.012, -.074], [.008, .0]], .0295, 2.2, null, .002);
    side(k, 'gunmetal', [[-.055, -.078], [-.006, -.087], [-.008, -.096], [-.056, -.087]], .03, .9);
    trigger(k, .042);
    side(k, 'gunmetal', [[-.038, .048], [-.052, .06], [-.046, .065], [-.036, .058]], .007, 1.5, null, .001);
    for (const x of [-.0135, .0135]) { rb(k, 'gunmetal', .002, .006, .02, x, .027, .012, 0, 2); rb(k, 'gunmetal', .002, .006, .006, x, .026, .09, 0, 2.2); }
    tube(k, 'gunmetal', .0075, .048, .146, .166, 2); tube(k, 'gunmetal', .0172, .048, .163, .32, .85);
    for (const z of [.166, .176, .306]) tube(k, 'gunmetal', .0178, .048, z, z + .006, 1.7);
    tube(k, 'polymer', .006, .048, .32, .321);
  }, fore: new V3(.012, -.035, -.025), muz: .33, mag: new V3(0, -.1, 0), one: 1 };
  GUN.knife = { f: k => { const g = new THREE.CylinderGeometry(.016, .015, .115, 9); g.scale(1, 1, .75); g.rotateX(Math.PI / 2); k.put('rubber', g, 0, 0, 0, 0, 0, 0, 1, 2); rb(k, 'steel', .012, .055, .012, 0, 0, .062, 0, 1.6); const b = new THREE.BoxGeometry(.004, .032, .19, 1, 1, 4), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getZ(i) + .095) / .19; if (p.getY(i) < 0) p.setY(i, lerp(-.016, .012, t ** 4)); } b.computeVertexNormals(); k.put('steel', b, 0, 0, .16, 0, 0, 0, 1, 9); }, fore: null, muz: .26, mag: new V3(), one: 1 };
}
export const gunMesh = k => { const d = GUN[k]; d.m ||= gunKit(d.f, d.stock); const g = d.m.clone(); return g; };

// ---------------------------------------------------------------- pose solving & terrain/mud IK
const a1 = new V3(), a2 = new V3(), a3 = new V3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = new Q(), q2 = new Q();
const _vS = new V3(), _vD = new V3(), _vN = new V3(), _vP = new V3(), _vK = new V3(), _r1 = new V3(), _r2 = new V3(), _qA = new Q(), _qB = new Q(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const _fOut = { y: 0, p: 0, r: 0, mud: 0 }, _fT = new V3(), _handT = new V3(), _hd = new V3(), _hp = new V3(), _pole = new V3(), _pNorm = new V3(), _qSlope = new Q(), _eSlope = new THREE.Euler(0, 0, 0, 'YXZ');
const basis = (d, p, o) => { const z = a1.copy(d).normalize(), x = a2.crossVectors(p, z); if (x.lengthSq() < 1e-8) x.set(1, 0, 0); x.normalize(); const y = a3.crossVectors(z, x); return o.makeBasis(x, y, z); };
const mapQ = (rd, rp, d, p, out) => { basis(rd, rp, m1); basis(d, p, m2); q1.setFromRotationMatrix(m1).invert(); return out.setFromRotationMatrix(m2).multiply(q1); };
const E = (x, y, z, out = new Q()) => out.setFromEuler(_eu.set(x, y, z, 'YXZ'));
// Critically-damped spring smoother (unconditionally stable, smooth acceleration & settle, zero overshoot)
const sDamp = (s, key, tgt, smoothT, dt) => {
  const vk = key + '_v', cur = s[key] ?? tgt;
  let v = s[vk] || 0;
  if (dt <= 0 || !Number.isFinite(v)) { s[vk] = 0; s[key] = cur; return cur; }
  const w = 2 / Math.max(.015, smoothT), x = w * dt;
  const e = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
  const ch = cur - tgt, tmp = (v + w * ch) * dt;
  s[vk] = (v - w * tmp) * e;
  return s[key] = tgt + (ch + tmp) * e;
};
// Sample foot height, pitch/roll slope, and mud softness at ankle world coordinates
export function sampleFoot(px, py, pz, bodyYaw, footLocal, footYawOff = 0, out = { y: 0, p: 0, r: 0, mud: 0 }) {
  const c = Math.cos(bodyYaw), sn = Math.sin(bodyYaw);
  const fx = px + footLocal.x * c + footLocal.z * sn;
  const fz = pz - footLocal.x * sn + footLocal.z * c;
  const fy = bodyYaw + footYawOff, fc = Math.cos(fy), fs = Math.sin(fy);
  // Local +Z is forward (toe), local +X is left side
  const cl = y => clamp(y - py, -.30, .34);
  const midRaw = floorAt(fx, fz, py + .14, .42, .06);
  const mid = cl(midRaw);
  const heel = cl(floorAt(fx - fs * .085, fz - fc * .085, py + .14, .42, .04));
  const toe = cl(floorAt(fx + fs * .135, fz + fc * .135, py + .14, .42, .04));
  const side = cl(floorAt(fx + fc * .055, fz - fs * .055, py + .14, .42, .04));
  const span = Math.abs(toe - heel);
  // Blend toe/heel average with center height so sharp step edges don't lift the whole foot unrealistically
  const stepBlend = smooth(.10, .24, span);
  out.y = lerp(heel * .42 + toe * .58, mid, stepBlend * .55);
  // Positive X rotation tilts +Z (toe) down; positive Z rotation tilts +X (left) up
  out.p = clamp(Math.atan2(heel - toe, .22), -.52, .52) * (1 - stepBlend * .45);
  out.r = clamp(Math.atan2(side - mid, .055), -.34, .34) * (1 - smooth(.08, .18, Math.abs(side - mid)));
  const th = height(fx, fz);
  out.mud = midRaw > th + .085 ? 0 : mudAt(fx, fz);
  return out;
}
// Compute prone terrain slope (pitch & roll) in character root space
export function sampleSlope(px, pz, bodyYaw, out = { p: 0, r: 0 }) {
  normalAt(px, pz, _pNorm);
  const c = Math.cos(bodyYaw), s = Math.sin(bodyYaw);
  const nx = _pNorm.x * c - _pNorm.z * s;
  const nz = _pNorm.x * s + _pNorm.z * c;
  const ny = Math.max(.2, _pNorm.y);
  out.p = clamp(Math.atan2(nz, ny), -.42, .42);
  out.r = clamp(Math.atan2(-nx, ny), -.38, .38);
  return out;
}
const FN = ['thumb', 'index', 'middle', 'ring', 'pinky'], YUP = new V3(0, 1, 0), FWD = new V3(0, 0, 1), ARM_POLE = new V3(0, -.35, -1);
<<<<<<< HEAD
// ---- mocap sampling (data from tools/bake-anim.mjs)
const _mo = { walk: [], start: [], reload: [], throw: [] }, _mq = new Q(), _iq = new Q();
function sample(name, u, loop) {
  const f = ANIM[name].f, n = f.length, x = loop ? ((u % 1) + 1) % 1 * n : sat(u) * (n - 1), i = Math.min(n - 1, x | 0), a = f[i], b = f[loop ? (i + 1) % n : Math.min(n - 1, i + 1)], t = x - i, out = _mo[name];
  for (let k = 0; k < a.length; k++) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}
const mq = (r, i, w) => _iq.identity().slerp(_mq.set(r[i], r[i + 1], r[i + 2], r[i + 3]).normalize(), w); // weighted clip rotation
const TOSS_TIME = .8; export const TOSS_RELEASE = ANIM.throw.release * TOSS_TIME;
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
// white silhouette drawn through cover on enemies who have spotted the player
const glowMat = () => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 }, px: { value: .001 } }, vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float px; varying vec3 vN, vP; varying float vF; void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 m = modelViewMatrix * vec4(transformed, 1.); vN = normalize(normalMatrix * objectNormal); float w = px * -m.z; vF = smoothstep(.07, .22, w); m.xyz += vN * (.006 + w * 1.3); vP = m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: 'uniform float a; varying vec3 vN, vP; varying float vF; void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(vec3(1.7), a * mix(smoothstep(.45, .85, f) + .10, .85, vF)); }' });
export class Soldier {
  constructor(kind, scale = 1) { const l = LOOK[kind], c = cache[kind] ||= { ...build(l), mat: material(l) }; this.kind = kind; this.c = c; this.root = new THREE.Group(); this.root.scale.setScalar(scale); const J = this.J = c.J; this.b = NM.map((n, i) => { const b = new THREE.Bone(); b.name = n; const p = HD.parent[i]; b.position.copy(J[i]); if (p >= 0) b.position.sub(J[p]); return b; }); NM.forEach((n, i) => { const p = HD.parent[i]; if (p >= 0) this.b[p].add(this.b[i]); }); const inv = J.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); this.mesh = new THREE.SkinnedMesh(c.geos[0], c.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = true; this.root.add(this.b[0], this.mesh); this.mesh.bind(new THREE.Skeleton(this.b, inv), new THREE.Matrix4()); this.mesh.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.9);
    this.Q = NM.map(() => new Q()); this.P = J.map(p => p.clone());
    this.st = { crouch: 0, prone: 0, aim: 0, pitch: 0, yaw: 0, vx: 0, vz: 0, phase: Math.random(), rec: 0, reload: 0, reloadW: 0, swing: 0, toss: 0, use: 0, kneel: 0, swim: 0, air: 0, hit: 0, climb: 0, bound: 0, breath: Math.random() * 9, run: 0, sprint: 0, vault: 0, vaultP: 0, vaultH: .75, vaultType: 'speed', land: 0, swap: 0, mud: 0, pelvG: 0, prP: 0, prR: 0, gl: 0, gr: 0, fpl: 0, fpr: 0, frl: 0, frr: 0, mudl: 0, mudr: 0, hatP: .05, hatR: 0, hatY: 0, hatZ: 0 };
    if (c.hatGeo && c.hatAnchor) {
      this.hatBase = c.hatAnchor.clone();
      this.hatPivot = new THREE.Group();
      this.hatPivot.name = 'booniePivot';
      this.hatPivot.position.copy(this.hatBase);
      this.hatPivot.rotation.set(.05, 0, 0);
      this.hat = new THREE.Mesh(c.hatGeo, c.mat);
      this.hat.castShadow = this.hat.receiveShadow = true;
      this.hat.frustumCulled = true;
      this.hatPivot.add(this.hat);
      this.b[BI.head].add(this.hatPivot);
    }
    this.lens = {}; for (const s of ['l', 'r']) { const L = (a, b) => J[BI[a]].distanceTo(J[BI[b]]); this.lens[s] = [L('upperarm_' + s, 'lowerarm_' + s), L('lowerarm_' + s, 'hand_' + s), L('thigh_' + s, 'calf_' + s), L('calf_' + s, 'foot_' + s)]; const h = J[BI['hand_' + s]], d = a1.subVectors(J[BI['middle_01_' + s]], h).clone().normalize(), t = a2.subVectors(J[BI['index_01_' + s]], J[BI['pinky_01_' + s]]).clone(), palm = (s === 'r' ? new V3().crossVectors(t, d) : new V3().crossVectors(d, t)).normalize(); this['hr' + s] = { d, palm, ax: new V3().crossVectors(d, palm).normalize() }; } this.gunT = { p: new V3(-.1, 1.1, .3), q: new Q() }; this.gp = new V3(); this.gq = new Q(); this.curl('l', .5); this.curl('r', .5); this.lod = 0; }
  hold(k) { if (this.gunK === k) return; const had = this.gunK !== undefined; if (this.gun) this.root.remove(this.gun); this.gunK = k; this.gun = null; if (k) { this.gun = gunMesh(k); this.root.add(this.gun); } this.curl('r', k ? 1 : .35, !!k); this.curl('l', k && k !== 'knife' ? (GUN[k]?.one ? .85 : .75) : .35); if (had) this.st.swap = 1; }
  curl(s, a, trig) { for (const f of FN) for (let i = 1; i <= 3; i++) { const b = this.b[BI[`${f}_0${i}_${s}`]], h = this['hr' + s]; let k = f === 'thumb' ? a * (i === 1 ? .28 : .42) : a * (i === 1 ? .95 : 1.15); if (trig && f === 'index') k *= .45; if (f === 'thumb') b.quaternion.setFromAxisAngle(h.d, (s === 'r' ? -1 : 1) * k * .85); else b.quaternion.setFromAxisAngle(h.ax, k); } }
  glow(a, px) { if (a < .02) { if (this.gl) this.gl.visible = false; return; } if (!this.gl) { const m = this.gl = new THREE.SkinnedMesh(this.c.geos[this.lod], glowMat()); m.frustumCulled = false; m.renderOrder = 40; this.root.add(m); m.bind(this.mesh.skeleton, this.mesh.bindMatrix); } this.gl.visible = true; this.gl.material.uniforms.a.value = a; this.gl.material.uniforms.px.value = px; }
  setLod(l) { if (l !== this.lod) { this.lod = l; this.mesh.geometry = this.c.geos[l]; if (this.gl) this.gl.geometry = this.c.geos[l]; } }
  put(n, wq) { const i = BI[n], p = HD.parent[i]; this.Q[i].copy(wq); this.b[i].quaternion.copy(q2.copy(this.Q[p]).invert().multiply(wq)); } // set a bone's root-space rotation
  fk(n) { const i = BI[n], p = HD.parent[i]; return this.P[i].copy(this.b[i].position).applyQuaternion(this.Q[p]).add(this.P[p]); }
  limb(up, lo, end, LA, LB, tgt, pole, restPole, soft) {
    const S = this.fk(up), J = this.J;
    _vS.copy(S); _vD.subVectors(tgt, _vS);
    let L = _vD.length();
    const mx = (LA + LB) * .998, mn = Math.abs(LA - LB) + .055;
    if (soft) { const s0 = mx * .95, w = mx - s0; if (L > s0) { const n = s0 + w * (1 - Math.exp((s0 - L) / w)); _vD.multiplyScalar(n / L); L = n; } }
    if (L > mx) { _vD.multiplyScalar(mx / L); L = mx; }
    if (L < mn) { _vD.multiplyScalar(mn / (L || 1)); L = mn; }
    _vN.copy(_vD).divideScalar(L);
    const a = (LA * LA - LB * LB + L * L) / (2 * L), h = Math.sqrt(Math.max(0, LA * LA - a * a));
    _vP.copy(pole).addScaledVector(_vN, -pole.dot(_vN));
    if (_vP.lengthSq() < 1e-6) _vP.copy(restPole).addScaledVector(_vN, -restPole.dot(_vN));
    if (_vP.lengthSq() < 1e-6) _vP.set(1, 0, 0).addScaledVector(_vN, -_vN.x);
    _vP.normalize();
    _vK.copy(_vS).addScaledVector(_vN, a).addScaledVector(_vP, h);
    _r1.subVectors(J[BI[lo]], J[BI[up]]); _r2.subVectors(J[BI[end]], J[BI[lo]]);
    this.put(up, mapQ(_r1, restPole, _vN.copy(_vK).sub(_vS), _vP, _qA));
    this.fk(lo);
    this.put(lo, mapQ(_r2, restPole, _vN.copy(_vS).add(_vD).sub(_vK), _vP, _qB));
    this.fk(end);
  }
  // main pose update; o = target state
  pose(dt, o, near = true) {
    dt = clamp(dt || 0, 0, 1 / 30);
    const s = this.st, k = (n, r) => { if (o[n] !== undefined) s[n] = damp(s[n], o[n], r, dt); };
    // Critically damped transitions for stances, aim, vault, and locomotion speeds
    if (o.crouch !== undefined) sDamp(s, 'crouch', o.crouch, o.crouch > s.crouch ? .20 : .17, dt);
    if (o.prone !== undefined) sDamp(s, 'prone', o.prone, o.prone > s.prone ? .34 : .28, dt);
    if (o.aim !== undefined) sDamp(s, 'aim', o.aim, o.aim > s.aim ? .11 : .15, dt);
    if (o.vault !== undefined) sDamp(s, 'vault', o.vault, o.vault > s.vault ? .075 : .14, dt);
    if (o.vaultP !== undefined && (o.vault || 0) > 0) s.vaultP = o.vaultP;
    if (o.vaultType && (o.vault || 0) > 0) s.vaultType = o.vaultType;
    if (o.vaultH !== undefined && (o.vault || 0) > 0) s.vaultH = o.vaultH;
    if (o.land) s.land = Math.max(s.land, clamp(o.land, 0, 1));
    k('pitch', 22); k('yaw', 14); k('vx', 12); k('vz', 12); k('kneel', 7); k('swim', 5); k('air', 11); k('use', 9); k('climb', 9); k('bound', 9);
    s.rec = damp(s.rec, 0, 16, dt); s.hit = damp(s.hit, 0, 6, dt);
    s.land = damp(s.land, 0, 7.5, dt);
    s.swap = Math.max(0, s.swap - dt * 3.1);
    const hasRel = (o.reload || 0) > 0;
    s.reloadW = damp(s.reloadW || 0, hasRel ? 1 : 0, hasRel ? 12 : 9, dt);
    if (hasRel) s.reload = o.reload;
<<<<<<< HEAD
    s.swing = Math.max(0, s.swing - dt * 2.6); s.toss = Math.max(0, s.toss - dt / TOSS_TIME); s.breath += dt;
=======
    s.swing = Math.max(0, s.swing - dt * 2.6); s.toss = Math.max(0, s.toss - dt * 2); s.breath += dt;
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab

    // Smooth locomotion & gait weights (walk -> run -> sprint)
    const v = Math.hypot(s.vx, s.vz);
    const mv = smooth(.04, .85, v);
    const runTarget = smooth(2.1, 4.1, v) * (1 - s.crouch * .75) * (1 - s.prone) * (1 - s.aim * .55);
    const sprTarget = (o.sprint !== undefined ? o.sprint : sat((v - 4.0) / 2.4)) * smooth(2.8, 4.6, v) * (1 - s.crouch) * (1 - s.prone) * (1 - s.aim * .7) * (1 - s.vault);
    s.run = damp(s.run || 0, runTarget, 9, dt);
    s.sprint = sDamp(s, 'sprint', sprTarget, .18, dt);
    const run = s.run, sprint = s.sprint;
    const crS = smooth(0, 1, s.crouch), prS = smooth(0, 1, s.prone);
    const low = Math.max(crS, s.kneel), pr = prS, vw = smooth(0, 1, s.vault), vp = clamp(s.vaultP || 0, 0, 1);
    const aimW = smooth(0, 1, s.aim) * (1 - vw * .85);
    const mudK = s.mud || 0;
    if (v > .05) { const e = 1 - Math.exp(-14 * dt); s.dx = lerp(s.dx ?? 0, s.vx / v, e); s.dz = lerp(s.dz ?? 1, s.vz / v, e); }
    const dl = Math.hypot(s.dx ?? 0, s.dz ?? 1), D = dl > .05 ? [(s.dx ?? 0) / dl, (s.dz ?? 1) / dl] : [0, 1];

    // Gait: sf = share of cycle foot is planted, SL = ground covered while planted (mud shortens stride slightly)
    const airG = 1 - s.air;
    const onGnd = (1 - pr) * (1 - vw) * airG * (1 - s.swim) * (1 - s.climb);
    const sf = lerp(lerp(.64, .58, sat(v / 2)), lerp(.34, .26, sprint), run);
    const SL = lerp(Math.min(.84, .42 + .25 * v), lerp(.88, 1.06, sprint), run) * lerp(1, .90, low) * lerp(1, .56, pr) * lerp(1, .92, mudK * .6);
    const p0 = s.phase;
<<<<<<< HEAD
    // Mocap layers: walk cycle at low speed, idle-to-run push-off when setting off from a standstill
    const legK = (this.lens.l[2] + this.lens.l[3]) / ANIM.walk.leg, upright = (1 - crS) * (1 - s.kneel) * (1 - pr) * airG * (1 - vw) * (1 - s.swim) * (1 - s.climb);
    const want = o.want ?? 0, dur = ANIM.start.dur;
    if (want < .3 && v < .6) s.still = (s.still || 0) + dt;
    else { if (want > 2.8 && s.still > .25 && upright > .9 && aimW < .3) s.go = 0; if (want >= .3) s.still = 0; }
    if (s.go !== undefined) { s.go += dt * 1.15; s.goT = s.go; if (s.go >= dur || want < 2 || aimW > .5 || upright < .8 || (s.go > .15 && D[1] < .5)) s.go = undefined; }
    s.stW = damp(s.stW || 0, s.go === undefined ? 0 : smooth(0, .12, s.go) * smooth(dur, dur - .3, s.go), 16, dt);
    const wkT = smooth(.12, .5, v) * (1 - smooth(2.15, 2.8, v)) * upright * (1 - aimW * .25) * smooth(.55, .85, Math.abs(D[1])) * (1 - (s.turn || 0));
    s.wk = damp(s.wk || 0, wkT, 8, dt);
    const wk = s.wk, stW = s.stW;
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    // Freeze gait cycle while airborne so hips/legs don't wiggle mid-jump
    const ry = this.root.rotation.y, wy = dt > 0 && s.ry !== undefined ? clamp(Math.atan2(Math.sin(ry - s.ry), Math.cos(ry - s.ry)) / dt, -6, 6) : 0;
    s.ry = ry; s.wy = damp(s.wy || 0, wy, 14, dt);
    s.turn = damp(s.turn || 0, smooth(.35, 1.5, Math.abs(wy)) * (1 - smooth(.25, .9, v)) * onGnd * (1 - aimW * .25), Math.abs(wy) > .35 ? 12 : 5, dt);
    const settle = mv > .015 && v < .75 ? .85 * smooth(.75, .2, v) : 0, turnRate = s.turn * 1.45;
<<<<<<< HEAD
    s.phase = (s.phase + dt * lerp(Math.max(v * sf / SL * (1 - vw * .85) * lerp(1, .06, s.air), settle, turnRate), v / (ANIM.walk.stride * legK), wk)) % 1;
    if (s.go !== undefined && s.go < dur - .3) { for (const t of [.34, .62]) if (s.go >= t && s.go - dt * 1.15 < t) s.n = (s.n || 0) + 1; s.phase = ANIM.start.endPhase; }
    if (s.go === undefined && mv > .3 && vw < .2 && s.air < .3 && (s.phase < p0 || (p0 < .5 && s.phase >= .5))) s.n = (s.n || 0) + 1;
    const ph = s.phase * Math.PI * 2, mid = Math.PI * sf;
    const mW = wk > .001 ? sample('walk', D[1] >= 0 ? s.phase : 1 - s.phase, true) : null, mS = stW > .001 ? sample('start', s.goT / dur) : null;
    const mR = s.reloadW > .01 && this.gunK ? sample('reload', s.reload) : null, tossU = 1 - s.toss, tossW = s.toss > 0 ? smooth(0, .14, tossU) * smooth(1, .82, tossU) : 0, mT = tossW > .001 ? sample('throw', tossU) : null;
=======
    s.phase = (s.phase + dt * Math.max(v * sf / SL * (1 - vw * .85) * lerp(1, .06, s.air), settle, turnRate)) % 1;
    if (mv > .3 && vw < .2 && s.air < .3 && (s.phase < p0 || (p0 < .5 && s.phase >= .5))) s.n = (s.n || 0) + 1;
    const ph = s.phase * Math.PI * 2, mid = Math.PI * sf;
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab

    // Turning bank & acceleration lean
    s.bank = damp(s.bank || 0, clamp(-s.wy * v * .013, -.17, .17) * (1 - pr) * (1 - vw), 6.5, dt);
    s.push = damp(s.push || 0, dt > 0 ? clamp((s.vz - (s.vz0 ?? s.vz)) / dt * .016, -.12, .16) : 0, 7.5, dt);
    s.vz0 = s.vz;

    // Uneven slope pelvis drop compensation (uses previous frame's smooth foot grounding offsets)
    const onFeet = (1 - pr) * (1 - s.air) * (1 - vw) * (1 - s.swim) * (1 - s.climb);
    const minG = Math.min(s.gl || 0, s.gr || 0), maxG = Math.max(s.gl || 0, s.gr || 0);
    const tgtPelvG = near && o.foot ? clamp(minG + Math.max(0, maxG - minG - .34) * .12, -.24, .03) * onFeet : 0;
    s.pelvG = sDamp(s, 'pelvG', tgtPelvG, .11, dt);

    // Prone terrain slope conforming
    const prSlopeP = pr > .05 && o.slope ? o.slope.p * pr : 0;
    const prSlopeR = pr > .05 && o.slope ? o.slope.r * pr : 0;
    s.prP = damp(s.prP || 0, prSlopeP, 10, dt);
    s.prR = damp(s.prR || 0, prSlopeR, 10, dt);
    const usePrSlope = Math.abs(s.prP) > .003 || Math.abs(s.prR) > .003;
    if (usePrSlope) _qSlope.setFromEuler(_eSlope.set(s.prP, 0, s.prR, 'YXZ'));

    // Parkour move weights (speed, kong, step, mantle)
    const vType = s.vaultType || 'speed';
    const isKong = vType === 'kong', isSpeed = vType === 'speed', isStep = vType === 'step', isMantle = vType === 'mantle';
    const vH = clamp(s.vaultH || .75, .35, 2.1);
    const vPush = Math.sin(vp * Math.PI);
    const vGrab = isMantle ? smooth(0, .24, vp) * smooth(.86, .52, vp) : 0;
    const vClimbUp = isMantle ? smooth(.32, .88, vp) : 0;
    // Pelvis height with stand/crouch/prone drop-arc, parkour lift, land compression, and slope compensation
    const bob = Math.cos(ph * 2 - lerp(.6, mid * 2, run)) * lerp(.014 + .008 * Math.min(v, 2), .042 + .010 * sprint, run) * mv * (1 - low * .4) * onGnd;
    const br = Math.sin(s.breath * 1.5) * .006 * (1 + sprint * .9);
    const Hp = this.J[BI.pelvis].y;
    const landDip = s.land * .145 * (1 - pr) * (1 - s.swim);
    const vLift = vw * (isKong ? vPush * .22 : isSpeed ? vPush * .17 : isStep ? vPush * .09 : lerp(-.14, .10, vClimbUp) + vGrab * .04);
    // Swimming state: idle upright tread vs horizontal forward freestyle crawl
    const swW = s.swim;
    const swMv = smooth(.18, 1.35, v);
    const swPh = (s.swPh = (s.swPh || 0) + dt * lerp(2.7, 5.8, swMv) * (swW > .02 ? 1 : .25));
    const swRoll = Math.sin(swPh) * .17 * swMv * swW;
    const swBob = Math.sin(swPh * 2) * lerp(.026, .034, swMv) * swW;

    let py = lerp(Hp - .032 - .022 * mv - .040 * run - .022 * sprint, .62, Math.max(crS * .92, s.kneel)) - bob + s.air * .04 - landDip + s.pelvG;
    // Drop pelvis smoothly before torso pitches full prone so chest & thighs sit flush on the ground
    const prDrop = smooth(0, .62, s.prone);
    const prPitchW = smooth(.16, 1, s.prone);
    py = lerp(py, .19, prDrop) + vLift;
    py = lerp(py, lerp(1.00, 1.13, swMv) + swBob, swW);
<<<<<<< HEAD
    if (mW) py = lerp(py, Hp - .045 + mW[0] * legK - landDip + s.pelvG, wk);
    if (mS) py = lerp(py, Hp - .030 + mS[0] * legK + s.pelvG, stW);
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab

    const vLean = vw * (isKong ? (.92 * vPush + .25 * smooth(.0, .35, vp) * (1 - smooth(.7, 1, vp))) : isSpeed ? .56 * vPush : isStep ? .30 * vPush : .64 * vGrab + .32 * (1 - smooth(.78, 1, vp)) * vp);
    const vRoll = vw * (isSpeed ? -.34 * vPush : isKong ? 0 : isStep ? -.07 * vPush : .05 * Math.sin(vp * Math.PI * 2));
    const vYaw = vw * (isSpeed ? -.28 * vPush : isKong ? 0 : isStep ? -.08 * vPush : 0);
    const vPx = vw * (isSpeed ? -.16 * vPush : 0);
    const vPz = vw * (isKong ? .14 * vPush : isSpeed ? .09 * vPush : isMantle ? -.08 * vGrab + .08 * vClimbUp : .05 * vPush);
    const strike = Math.pow(.5 + .5 * Math.cos(ph * 2 - .5), 3) * mv * onGnd * (1 - low * .5);
    const lean = (.05 + .14 * run + .11 * sprint + .010 * v) * mv * (s.vz >= 0 ? 1 : lerp(1, -.3, sat(-s.vz / .8))) + s.push * (1 - pr) * airG + s.air * mv * .14 + strike * lerp(.008, .026, run) + low * .50 * (1 - s.kneel * .8) - s.climb * .1 + s.land * .16 + vLean;
    const side = Math.cos(ph - mid) * lerp(1.7, 1.25, run);
    // Keep male soldier hips compact & grounded; lock pelvis completely level/centered while airborne
<<<<<<< HEAD
    const px = lerp(side * lerp(.022, .010, run) * mv * onGnd * (1 - low * .5) + vPx, mW ? mW[1] * legK : 0, wk);

    this.Q[0].identity(); this.b[0].quaternion.identity(); this.P[0].set(0, 0, 0);
    const tw = -Math.cos(ph) * (.065 + .055 * run + .040 * sprint) * (1 - wk) * (1 - stW) * mv * (1 - pr * .75) * (1 - vw) * airG * (1 - swW * .8);
=======
    const px = side * lerp(.022, .010, run) * mv * onGnd * (1 - low * .5) + vPx;

    this.Q[0].identity(); this.b[0].quaternion.identity(); this.P[0].set(0, 0, 0);
    const tw = -Math.cos(ph) * (.065 + .055 * run + .040 * sprint) * mv * (1 - pr * .75) * (1 - vw) * airG * (1 - swW * .8);
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    const aimY = lerp(0, this.gunK && GUN[this.gunK].one ? -.12 : -.48, aimW) * (1 - pr * .8);
    const body = prPitchW * (Math.PI / 2 - .12);
    const swimP = swW * lerp(.30, 1.14, swMv);

    this.b[BI.pelvis].position.set(px, py, lerp(0, -.19 * low, 1 - prDrop) + prDrop * -.22 + vPz);
    this.P[BI.pelvis].copy(this.b[BI.pelvis].position);
<<<<<<< HEAD
    const hipRoll = side * lerp(.034, .022, run) * (1 - wk) * (1 - stW) * mv * onGnd * (1 - low * .5) + s.bank * (1 - s.air * .7) + vRoll + swRoll * .65;
    const pq = E(body + swimP + lean * .45 + s.hit * .1, tw + aimY * .30 + s.yaw * .35 + vYaw, hipRoll, new Q());
    if (usePrSlope) pq.premultiply(_qSlope);
    if (mW) pq.premultiply(mq(mW, 10, wk));
    if (mS) pq.premultiply(mq(mS, 10, stW));
=======
    const hipRoll = side * lerp(.034, .022, run) * mv * onGnd * (1 - low * .5) + s.bank * (1 - s.air * .7) + vRoll + swRoll * .65;
    const pq = E(body + swimP + lean * .45 + s.hit * .1, tw + aimY * .30 + s.yaw * .35 + vYaw, hipRoll, new Q());
    if (usePrSlope) pq.premultiply(_qSlope);
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    this.put('pelvis', pq);

    const crv = prPitchW * -.34 + swW * lerp(-.06, -.22, swMv), pit = s.pitch * aimW * (1 - pr);
    for (const [n, a] of [['spine_01', .3], ['spine_02', .6], ['spine_03', 1]]) {
      this.fk(n);
      const ty = lerp(tw, -tw * 1.45, a) + aimY * lerp(.30, 1, a) + s.yaw * lerp(.35, 1, a) + vYaw * .55 * a;
      const spRoll = s.bank * (1 - s.air * .5) - side * lerp(.008, .004, run) * mv * a * onGnd + vRoll * .65 * a + swRoll * (1 + a * .45);
      const sq = E(body + swimP + lean * lerp(.45, 1, a) + crv * a * 1.6 - pit * .55 * a + br * 2.1 * a - s.hit * .35 * a, ty, spRoll, _qA);
      if (usePrSlope) sq.premultiply(_qSlope);
<<<<<<< HEAD
      if (mW) sq.premultiply(mq(mW, 14, wk * a));
      if (mS) sq.premultiply(mq(mS, 14, stW * a));
      if (mR) sq.premultiply(mq(mR, 10, s.reloadW * a * .8));
      if (mT) sq.premultiply(mq(mT, 6, tossW * a));
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
      this.put(n, sq);
    }
    this.fk('neck_01');
    const hy = s.yaw * 1.15 * (1 - aimW * .2) + (o.look || 0);
    const vNeckP = vw * (isKong ? -.48 * vPush : isSpeed ? -.28 * vPush : isMantle ? -.32 * vGrab : -.14 * vPush);
    const nq = E(lean * .3 + prPitchW * .40 + swW * lerp(.08, .36, swMv) - s.pitch * .5 * (1 - swW * .65) + vNeckP, hy * .6 + aimY * .3, -vRoll * .3 - swRoll * .5, _qA);
    if (usePrSlope) nq.premultiply(_qSlope);
    this.put('neck_01', nq);
    this.fk('head');
    const hq = E(prPitchW * .08 + swW * lerp(-.08, -.16, swMv) - s.pitch * .9 * (1 - swW * .65) + s.bound * .35 + aimW * .05 + low * -.02 + vNeckP * .85 + (o.nod || 0), hy, -aimW * (this.gunK && !GUN[this.gunK].one ? .10 : 0) - vRoll * .25 - swRoll * .35, _qA);
    if (usePrSlope) hq.premultiply(_qSlope);
<<<<<<< HEAD
    if (mR) hq.premultiply(mq(mR, 14, s.reloadW * .6 * (1 - pr)));
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    this.put('head', hq);
    if (this.hatPivot && this.hatBase) {
      const twoG = this.gunK && !GUN[this.gunK].one;
      const bobLag = Math.sin(ph * 2 - .8) * mv * (1 - vw) * (1 - pr) * (1 - swW);
      const tgtHatP = clamp(.05 + low * .032 - prPitchW * .068 - swW * .030 + bobLag * (.010 + .022 * sprint) - s.rec * .028 + s.land * .042 - vPush * .028 * vw, -.035, .115);
      const tgtHatR = clamp(-aimW * (twoG ? .046 : .014) - s.bank * .18 - side * .014 * mv * (1 - pr) - swRoll * .18, -.07, .07);
      const tgtHatY = clamp(-bobLag * (.002 + .003 * sprint) + s.land * -.004 + prPitchW * .002, -.004, .004);
      const tgtHatZ = clamp(-aimW * .006 - prPitchW * .004 - swW * .003, -.009, .003);
      sDamp(s, 'hatP', tgtHatP, .11, dt);
      sDamp(s, 'hatR', tgtHatR, .12, dt);
      sDamp(s, 'hatY', tgtHatY, .09, dt);
      sDamp(s, 'hatZ', tgtHatZ, .12, dt);
      this.hatPivot.rotation.set(clamp(s.hatP, -.04, .12), 0, clamp(s.hatR, -.075, .075));
      this.hatPivot.position.set(this.hatBase.x, this.hatBase.y + clamp(s.hatY, -.004, .004), this.hatBase.z + clamp(s.hatZ, -.009, .003));
    }

    // Legs with uneven-terrain normal alignment & mud sink/clearance
    let maxMud = 0;
    for (const [sd, sg, off] of [['l', 1, 0], ['r', -1, .5]]) {
      const q = (s.phase + off) % 1;
      const hs = lerp(.28, .06, run), pk = lerp(.62, .98 + .14 * sprint, run);
      let f, lift = 0, pt, plantW = 0, swingArc = 0;
      if (q < sf) {
        const t = q / sf;
        f = .5 - t;
        pt = -hs * (1 - smooth(0, .24, t)) + pk * smooth(lerp(.56, .40, run), 1.10, t);
        plantW = smooth(0, .14, t) * smooth(1, .84, t);
      } else {
        const t = (q - sf) / (1 - sf), t2 = t * t, t3 = t2 * t, m = -Math.min(1.35, (1 - sf) / sf);
        f = -.5 * (2 * t3 - 3 * t2 + 1) + m * (t3 - 2 * t2 + t) + .5 * (3 * t2 - 2 * t3) + m * (t3 - t2);
        swingArc = (1 - Math.cos(Math.PI * 2 * Math.pow(t, .72))) * .5;
        lift = swingArc * lerp(.075 + .024 * v, .185 + .028 * v + .055 * sprint, run);
        const k0 = pk * smooth(lerp(.56, .40, run), 1.10, 1);
        pt = lerp(k0, -hs, smooth(.05, .92, t)) + Math.sin(Math.PI * Math.min(1, t * 1.5)) * (.16 + .42 * run);
      }
<<<<<<< HEAD
      const spin = clamp(s.wy * .44 * f, -.5, .5) * s.turn * (1 - wk);
=======
      const spin = clamp(s.wy * .44 * f, -.5, .5) * s.turn;
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
      f = f * SL * mv - .085 * run * mv;
      lift = lift * mv + swingArc * .06 * s.turn * (1 - mv);
      pt *= mv * lerp(.3, 1, sat(D[1] * .5 + .5));
      const hu = Math.max(0, pt);
      const st = lerp(.102, .145, aimW * (1 - mv)) + low * .05 + s.land * .045;
      _fT.set(
        sg * st + D[0] * f,
        .078 * Math.cos(hu) + .125 * Math.sin(hu) + lift + Math.max(0, -pt) * .05,
        D[1] * f + .125 * (1 - Math.cos(hu)) + .078 * Math.sin(hu) + (sg > 0 ? .12 : -.13) * aimW * (1 - mv)
      );
<<<<<<< HEAD
      for (const [m, w] of [[mW, wk], [mS, stW]]) if (m) {
        const b = sg > 0 ? 2 : 6;
        _fT.lerp(_vS.set(m[b] * legK, .078 + m[b + 1] * legK, m[b + 2] * legK), w);
        pt = lerp(pt, m[b + 3], w);
      }
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
      if (Math.abs(spin) > .001) { const cs = Math.cos(spin), sn = Math.sin(spin), X = _fT.x, Z = _fT.z; _fT.x = X * cs + Z * sn; _fT.z = Z * cs - X * sn; }
      if (low > .01) {
        _fT.z += low * (1 - mv) * (sg > 0 ? .22 : -.30);
        if (sg < 0) { _fT.y += low * (1 - mv) * .04; pt = Math.max(pt, low * (1 - mv) * 1.15); }
      }
      if (s.kneel > .01) { _fT.lerp(_vS.set(sg * .13, .06, -.40), s.kneel); pt = lerp(pt, 1.35, s.kneel); }
      if (s.air > .01) {
        // Athletic forward leap silhouette (lead knee up forward, trail leg extended back)
        const ay = sg > 0 ? lerp(.22, .38, mv) : lerp(.16, .24, mv);
        const az = sg > 0 ? lerp(.12, .34, mv) : lerp(-.14, -.34, mv);
        _fT.lerp(_vS.set(sg * .125, ay, az), s.air);
        pt = lerp(pt, sg > 0 ? .22 : .55 * mv, s.air);
      }
      if (vw > .01) {
        const lead = sg > 0;
        let vy, vz, vx, vpT;
        if (isKong) {
          // Two-hand kong vault: explosive rear push, knees tuck high under chest between hands, kick forward for landing
          const tuck = smooth(.12, .48, vp) * smooth(.92, .62, vp);
          const shoot = smooth(.52, .94, vp);
          vy = lerp(.22, .66, tuck) - shoot * .22 + (lead ? .02 : -.02);
          vz = lerp(-.42, .06, tuck) + shoot * .38 + (lead ? .05 : -.03);
          vx = sg * (.14 + .06 * tuck);
          vpT = lerp(.95, -.15, shoot) * vPush + tuck * .35;
        } else if (isSpeed) {
          // One-hand speed vault: lead leg drives over, trail leg sweeps wide laterally over the obstacle
          vy = lead ? lerp(.28, .64, vPush) : lerp(.20, .54, smooth(.10, .52, vp) * smooth(1, .64, vp));
          vz = lead ? lerp(.24, .44, smooth(0, .50, vp)) - smooth(.56, 1, vp) * .16 : lerp(-.36, .30, smooth(.24, .95, vp));
          vx = lead ? .18 : -.26 - .12 * vPush;
          vpT = lead ? .55 * vPush : .88 * (1 - smooth(.62, 1, vp));
        } else if (isStep) {
          // Step-up / hurdle over low log or onto crate/dock
          vy = lead ? lerp(.18, .54, smooth(0, .42, vp) * smooth(1, .65, vp)) : lerp(.08, .44, smooth(.28, .70, vp) * smooth(1, .84, vp));
          vz = lead ? lerp(.16, .34, smooth(0, .55, vp)) : lerp(-.28, .22, smooth(.30, .95, vp));
          vx = sg * .13;
          vpT = lead ? .25 * vPush : .65 * (1 - smooth(.72, 1, vp));
        } else {
          // Mantle ledge climb-up: left knee drives onto ledge, right leg follows & pushes body upright
          const kneePlant = smooth(.26, .62, vp) * smooth(1, .80, vp);
          vy = lead ? lerp(.20, .62, kneePlant) : lerp(.10, .42, smooth(.44, .82, vp) * smooth(1, .88, vp));
          vz = lead ? lerp(.12, .26, kneePlant) : lerp(-.26, .10, smooth(.45, .95, vp));
          vx = sg * .14;
          vpT = lead ? .30 * (1 - vClimbUp * .6) : .85 * (1 - smooth(.72, 1, vp));
        }
        _fT.lerp(_vS.set(vx, vy, vz), vw);
        pt = lerp(pt, vpT, vw);
      }
      if (swW > .01) {
        const legPh = swPh * lerp(1, 2, swMv) + off * Math.PI * 2;
        const kick = Math.sin(legPh);
        // Idle eggbeater/tread bent kick vs streamlined freestyle flutter kick
        const treadX = sg * (.16 + .05 * Math.cos(legPh));
        const treadY = py - .62 + .10 * kick;
        const treadZ = -.26 + .12 * Math.cos(legPh);
        const flutX = sg * .125;
        const flutY = py - .14 + kick * .17;
        const flutZ = -.80;
        _fT.lerp(_vS.set(lerp(treadX, flutX, swMv), lerp(treadY, flutY, swMv), lerp(treadZ, flutZ, swMv)), swW);
        pt = lerp(pt, lerp(.25, -.68 - kick * .20, swMv), swW);
      }
      if (s.climb > .01) _fT.lerp(_vS.set(sg * .13, .25 + .22 * (Math.sin((o.climbP || 0) * 6 + off * 6.28) + 1), .28), s.climb);
      if (prDrop > .01) {
        // Sleek military prone: thighs and boots close together straight behind hips (zero frog splay)
        const cr = Math.max(0, Math.sin(ph + off * 6.28)) * mv;
        _vS.set(sg * (.082 + .018 * cr), .085 + .022 * cr, -1.165 + .115 * cr);
        if (usePrSlope) _vS.applyQuaternion(_qSlope);
        _fT.lerp(_vS, prDrop);
      }

      // Terrain & mud foot grounding IK
      let gTgt = 0, pTgt = 0, rTgt = 0, mTgt = 0;
      if (o.foot && near && onFeet > .02) {
        const raw = o.foot(_fT, sd, _fOut);
        if (typeof raw === 'number') {
          gTgt = clamp(raw, -.24, .32) * onFeet;
        } else if (raw) {
          gTgt = clamp(raw.y, -.26, .34) * onFeet;
          pTgt = clamp(raw.p, -.48, .48) * onFeet;
          rTgt = clamp(raw.r, -.30, .30) * onFeet;
          mTgt = clamp(raw.mud || 0, 0, 1) * onFeet;
        }
      }
      const gKey = 'g' + sd, pKey = 'fp' + sd, rKey = 'fr' + sd, mKey = 'mud' + sd;
      const gRate = (q < sf ? 22 : 16);
      s[gKey] = damp(s[gKey] || 0, gTgt, gRate, dt);
      s[pKey] = damp(s[pKey] || 0, pTgt, 18, dt);
      s[rKey] = damp(s[rKey] || 0, rTgt, 16, dt);
      s[mKey] = damp(s[mKey] || 0, mTgt, 10, dt);
      const localMud = s[mKey];
      maxMud = Math.max(maxMud, localMud);

      // Blend full ground height during stance, keep 45% terrain tracking during swing so boots clear uphill banks
      const wPlant = lerp(1, plantW, mv);
      const mudSink = localMud * lerp(.022, .058, wPlant) * onFeet;
      const mudPullLift = localMud * swingArc * mv * .055 * onFeet;
      _fT.y += s[gKey] * lerp(.48, 1, wPlant) - mudSink + mudPullLift;

      // Extra slight toe drag when pulling boot out of thick mud
      const mudDragPt = localMud * swingArc * mv * .16 * onFeet;
      const slopeAlign = lerp(.22, 1, wPlant) * onFeet;
      const footPitch = pt + s[pKey] * slopeAlign + mudDragPt;
      const footRoll = s[rKey] * slopeAlign;

      // Point knee poles straight DOWN into the ground when prone (zero outward frog bow, even during crouch->prone blend)
      const pX = lerp(
        sg * (.10 + low * .07 * (1 - prDrop) + s.land * .14 + vw * (isKong ? .22 : isSpeed ? (sg > 0 ? .18 : .42) : isMantle ? .26 : .14)),
        sg * .018,
        prDrop
      );
      const pY = lerp(s.swim * -.8, -1, prDrop);
      const pZ = lerp(1, -.08, prDrop);
      _pole.set(pX, pY, pZ).normalize();
      const L = this.lens[sd];
      this.limb('thigh_' + sd, 'calf_' + sd, 'foot_' + sd, L[2], L[3], _fT, _pole, FWD, 1);
      // In prone, keep boots tucked close and aligned straight behind ankles (never splayed sideways)
      const fQ = E(footPitch, sg * .13 + spin, footRoll, _qA);
      if (prPitchW > .01) {
        _qB.setFromEuler(_eu.set(-.42, sg * .08, sg * .04, 'YXZ'));
        if (usePrSlope) _qB.premultiply(_qSlope);
        fQ.slerp(_qB, prPitchW);
      }
      if (swW > .01) {
        _qB.setFromEuler(_eu.set(lerp(.15, -.72 - Math.sin(swPh * 2 + off * Math.PI * 2) * .18, swMv), sg * .08, 0, 'YXZ'));
        fQ.slerp(_qB, swW);
      }
      this.put('foot_' + sd, fQ);
      this.fk('ball_' + sd);
      // Keep ball/toes flat along terrain slope during plant, flex up slightly at push-off
      const ballPitch = Math.max(-.12, Math.min(pt * .32, .34)) + s[pKey] * slopeAlign * .2;
      const bQ = E(ballPitch, sg * .13 + spin, footRoll * .5, _qA);
      if (prPitchW > .01) {
        _qB.setFromEuler(_eu.set(-.22, sg * .06, sg * .03, 'YXZ'));
        if (usePrSlope) _qB.premultiply(_qSlope);
        bQ.slerp(_qB, prPitchW);
      }
      if (swW > .01) {
        _qB.setFromEuler(_eu.set(lerp(.05, -.42, swMv), sg * .06, 0, 'YXZ'));
        bQ.slerp(_qB, swW);
      }
      this.put('ball_' + sd, bQ);
    }
    s.mud = damp(s.mud || 0, maxMud, 6, dt);

    // Weapon transform in root space (buttstock seated cleanly in front of right shoulder pocket — never inside chest/stomach)
    const twoGClav = this.gunK && !GUN[this.gunK].one ? (1 - s.swim) * (1 - s.climb) * (1 - vw) * (1 - pr) * (1 - s.bound) : 0;
    this.fk('clavicle_l'); this.put('clavicle_l', twoGClav > .01 ? q1.copy(this.Q[BI.spine_03]).multiply(E(0, -.26 * twoGClav, 0, _qA)) : this.Q[BI.spine_03]);
    this.fk('clavicle_r'); this.put('clavicle_r', this.Q[BI.spine_03]);
    const shR = this.fk('upperarm_r').clone();
    const W = this.gunK && GUN[this.gunK], aq = E(-s.pitch, s.yaw, 0, new Q()), gp = new V3(), gq = new Q();
    if (W) {
      const two = !W.one, sway = Math.sin(s.breath * 1.1) * (.004 + sprint * .003);
      const eye = _vS.copy(this.P[BI.head]).add(a1.set(0, .075, .07).applyQuaternion(this.Q[BI.head]));
      if (two) {
        // Place grip forward of shoulder pocket (stock extends -0.34m back, keeps buttplate at shoulder and left hand within reach)
        gp.copy(shR).add(a1.set(.025, sway, .385 - s.rec * .04).applyQuaternion(aq));
        const minChestY = this.P[BI.spine_03].y + .155;
        gp.y = Math.max(minChestY, lerp(gp.y, eye.y - .11 + sway, .45));
      } else {
        gp.copy(eye).add(a1.set(-.03, -.09 + sway, .365 - s.rec * .05).applyQuaternion(aq));
      }
      gq.copy(aq).multiply(E(-s.rec * (two ? .045 : .22), 0, 0, _qA));
      if (this.gunK === 'knife') { gp.copy(shR).add(a1.set(.05, -.2, .34)); gq.copy(E(-.3, .5, 0, _qA)); }

      const ch = this.P[BI.spine_03];
      // Clear, forward tactical low-ready carry so T-56 & mag stay in front of vest pouches and both hands reach cleanly
      const c = two ? a2.set(-.115 + sprint * .02, .035 - low * .01 - sprint * .015, .28 - sprint * .015) : a2.set(-.125, -.08, .30);
      const rq = two ? E(.36 - run * .16 + sprint * .20, .62 + sprint * .16 + tw * .35, .10 + sprint * .10, _qB) : E(.52, .18, 0, _qB);
      if (this.gunK === 'knife') c.set(-.25, -.12 + Math.sin(ph) * .03 * mv, .2 + Math.cos(ph) * .1 * mv);
      const pump = this.pump = W.one && this.gunK !== 'knife' ? smooth(.25, .9, run) * (1 - aimW) * (1 - s.reloadW) * (1 - vw) * (1 - pr) * (1 - low) * airG : 0;
      if (two) rq.multiply(E(Math.cos(ph * 2 - 1.2) * lerp(.018, .045, run) * mv * airG, Math.cos(ph - .7) * lerp(.035, .085, run) * mv * airG, Math.sin(ph - .4) * lerp(.02, .06, run) * mv * airG, q1));
      if (two) { c.y -= low * .03; c.z -= low * .04; } else if (this.gunK !== 'knife') c.z -= low * .05;
      if (pump > .001) { const w = Math.cos(ph - .2); c.lerp(_vP.set(-.12, -.13 + .015 * w, .23 + .025 * w), pump); rq.slerp(E(.42 - w * .06, .65, .15, q1), pump); }
      c.x += Math.cos(ph - .5) * lerp(.014, .026, run) * mv * airG;
      c.y -= Math.cos(ph * 2 - lerp(.6, mid * 2, run) - .7) * lerp(.008, .018, run) * mv * airG - br;
      const cp = c.applyQuaternion(E(lean * .65, tw * -.5, 0, _qA)).add(ch);
      // Slight lift arc when raising between hip-carry and shouldered ADS
      const aimArc = Math.sin(aimW * Math.PI) * .032;
      gp.lerp(cp, 1 - aimW);
      gp.y += aimArc - s.land * .045;
      gq.slerp(rq, 1 - aimW);

      if (prPitchW > .01) {
        a1.set(.02, -.02, .38);
        if (usePrSlope) a1.applyQuaternion(_qSlope);
        const pp = _vN.copy(shR).add(a1);
        pp.y = Math.max(.22, pp.y);
        gp.lerp(pp, prPitchW);
        const pqG = E(-s.pitch * .65, s.yaw, 0, _qA);
        if (usePrSlope) pqG.premultiply(_qSlope);
        gq.slerp(pqG, prPitchW);
      }
      if (vw > .01) {
        // Tuck weapon securely against right side/chest during kong, speed vault, step, or mantle
        const wxOff = isKong ? -.14 : isMantle ? -.12 : -.10;
        const wyOff = isKong ? -.18 : isMantle ? -.22 : -.14;
        const wzOff = isKong ? .16 : isMantle ? .12 : .22;
        gp.lerp(_vN.copy(shR).add(_vP.set(wxOff, wyOff, wzOff)), vw * (isStep ? .65 : .94));
        gq.slerp(E(isKong ? .72 : isMantle ? .88 : .45, isKong ? .42 : .55, isKong ? .35 : .25, _qA), vw * (isStep ? .65 : .94));
      }
<<<<<<< HEAD
      if (mR) { // the rifle follows the clip's trigger hand
        const w = s.reloadW * (1 - vw);
        gp.add(a1.set(mR[0], mR[1], mR[2]).applyQuaternion(aq).multiplyScalar(w));
        if (W.one) gp.add(a1.set(0, -.07, -.09).multiplyScalar(w * Math.sin(Math.PI * s.reload)).applyQuaternion(aq));
        gq.multiply(mq(mR, 3, w * (W.one ? .6 : 1)));
=======
      if (s.reloadW > .01) {
        const t = Math.sin(s.reload * Math.PI) * s.reloadW;
        gp.y -= t * .07;
        gq.multiply(E(-.35 * t, .25 * t, .45 * t, _qA));
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
      }
      if (s.swap > .01) {
        const sw = Math.sin(s.swap * Math.PI);
        gp.y -= sw * .20;
        gp.z -= sw * .08;
        gq.multiply(E(.65 * sw, -.25 * sw, .22 * sw, _qA));
      }
      if (s.swim > .1) gp.lerp(a1.set(-.2, 1.1, -.1), s.swim);
      if (s.climb > .1) gp.lerp(a1.set(-.1, 1.2, -.22), s.climb);
      if (s.swing > 0) {
        const t = 1 - s.swing, w = Math.sin(sat(t * 1.4) * Math.PI);
        gp.lerp(_vN.copy(shR).add(_vP.set(.22 - .5 * (1 - t), .02, .5)), w);
        gq.slerp(E(.1, 1.2 - 1.6 * t, 1.2, _qA), w * .9);
      }
    }
    const kg = 1 - Math.exp(-(aimW > .5 ? 24 : 18) * dt);
    this.gp.lerp(gp, this._i ? kg : 1);
    this.gq.slerp(gq, this._i ? kg : 1);
    this._i = 1;
    if (this.gun) {
      this.gun.position.copy(this.gp);
      this.gun.quaternion.copy(this.gq);
      this.gun.visible = !((s.healW || 0) > .3 || s.swim > .5 || s.climb > .5);
    }

    // Arms (with smooth vault hand-plant, reload, sprint pump, toss, freestyle swim stroke, and prone crawl)
    const free = (sd, sg, off, out) => {
      const sw = Math.cos(ph + off - .25) * mv * airG;
      out.set(sg * (.26 + .02 * run), .88 + lerp(0, .18, run) + Math.max(0, sw) * (.05 + .04 * sprint), .06 + sw * (.18 + .13 * run + .04 * sprint));
      out.y += py - (Hp - .032);
      if (s.climb > .01) out.lerp(_vS.set(sg * .2, 1.35 + .25 * Math.sin((o.climbP || 0) * 6 + off), .36), s.climb);
      if (swW > .01) {
        const sh = this.fk('upperarm_' + sd);
        const aPh = swPh + off;
        const cA = Math.cos(aPh), sA = Math.sin(aPh);
        // Idle sculling figure-8 vs alternating overhead freestyle crawl stroke
        const scullX = sg * (.26 + .16 * (cA * .5 + .5));
        const scullY = -.14 + .05 * Math.sin(aPh * 2);
        const scullZ = .26 + .10 * sA;
        const pull = Math.max(0, -sA), recov = Math.max(0, sA);
        const crawX = sg * (lerp(.12, .29, recov) + pull * .07);
        const crawY = lerp(-.34 * pull, .20 * recov, recov) + cA * .05;
        const crawZ = cA * .44 + recov * .06;
        _vS.set(sh.x + lerp(scullX, crawX, swMv), sh.y + lerp(scullY, crawY, swMv), sh.z + lerp(scullZ, crawZ, swMv));
        out.lerp(_vS, swW);
      }
      if (prDrop > .01) { _vS.set(sg * .19, .09, .58 + .15 * Math.sin(ph + off) * mv); if (usePrSlope) _vS.applyQuaternion(_qSlope); out.lerp(_vS, prDrop); }
      if (s.kneel > .01 && s.bound < .5) out.lerp(_vS.set(sg * .14, .62, .22), s.kneel);
      if (s.bound > .01) out.lerp(_vS.set(sg * .045, py + .02, -.20), s.bound);
      return out;
    };
    const handT = _handT, hd = _hd, hp = _hp, pole = _pole;
    for (const [sd, sg] of [['r', -1], ['l', 1]]) {
      const h = this['hr' + sd], L = this.lens[sd];
      const onGun = W && s.swim < .5 && s.climb < .5 && (sd === 'r' || W.fore);
      if (onGun) {
        const wq = this.gq;
        if (sd === 'r') {
          if (this.gunK === 'knife') handT.set(-.012, -.032, -.028).applyQuaternion(wq).add(this.gp);
          else handT.set(-.022, -.024, -.086).applyQuaternion(wq).add(this.gp);
          hd.set(.10, -.10, 1).applyQuaternion(wq);
          hp.set(1, .05, 0).applyQuaternion(wq);
        } else {
          const f = _vS.copy(W.fore);
<<<<<<< HEAD
          if (mR) { // support hand leaves the fore-end, fetches a magazine and seats it
            f.addScaledVector(a1.set(mR[7], mR[8], mR[9]), s.reloadW * (W.one ? .35 : 1));
            const m = ANIM.reload.f[Math.round(ANIM.reload.mag * (ANIM.reload.f.length - 1))], near = Math.exp(-(((s.reload - ANIM.reload.mag) / .13) ** 2)) * s.reloadW;
            f.addScaledVector(a1.copy(W.mag).sub(W.fore).addScaledVector(a2.set(m[7], m[8], m[9]), W.one ? -.35 : -1), near);
=======
          if (s.reloadW > .01) {
            const t = s.reload, w = smooth(0, .2, t) * smooth(1, .8, t) * s.reloadW;
            f.lerp(t > .32 && t < .58 ? a1.set(.16, -.36, -.18) : W.mag, w);
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
          }
          if (W.one) {
            handT.copy(f).add(a1.set(.05, -.025, -.075)).applyQuaternion(wq).add(this.gp);
            hd.set(-.35, .0, 1).applyQuaternion(wq);
            hp.set(-1, .2, -.2).applyQuaternion(wq);
          } else {
            handT.copy(f).add(a1.set(.048, -.072, -.055)).applyQuaternion(wq).add(this.gp);
            hd.set(-.40, .60, .70).applyQuaternion(wq);
            hp.set(-.55, .80, -.22).applyQuaternion(wq);
          }
        }
        pole.set(sg * lerp(.55, .8, aimW), lerp(-1, .15, pr), -.15);
        const pu = W && W.one ? this.pump || 0 : 0;
        if (pu > .001) {
          if (sd === 'l') { const ch = this.P[BI.spine_03], w = Math.cos(ph) * mv; handT.lerp(a1.set(ch.x + .21, ch.y - .24 + .04 * w, ch.z + .10 + .10 * w), pu); hd.lerp(a1.set(-.2, .1, 1), pu); hp.lerp(a1.set(-1, 0, 0), pu); }
          pole.lerp(a1.set(sg * .22, -1, -.35), pu);
        }
        s.healW = damp(s.healW || 0, o.heal ? 1 : 0, 5, dt);
        if (o.heal) s.healP = o.heal;
        if (s.healW > .001) {
          const ch = this.P[BI.spine_03], p = s.healP || 0, w = p < .75 ? p * Math.PI * 12 : 0, dig = smooth(.15, 0, p), tie = Math.sin(Math.PI * smooth(.72, .88, p));
          if (sd === 'l') { handT.lerp(a1.set(ch.x - .02, ch.y + .10, ch.z + .36), s.healW); hd.lerp(a1.set(-1, .15, .3), s.healW); hp.lerp(a1.set(0, 0, -1), s.healW); }
          else { handT.lerp(a1.set(ch.x - .02 + Math.cos(w) * .07 - dig * .18 - tie * .14, ch.y + .13 + Math.sin(w) * .08 - dig * .35, ch.z + .35), s.healW); hd.lerp(a1.set(.8, -.2, .5), s.healW); hp.lerp(a1.set(0, -1, 0), s.healW); }
          pole.lerp(a1.set(sg * .45, -1, -.2), s.healW);
        }
        // Parkour arm plants: two-hand kong, one-hand speed vault, high ledge mantle, or step balance
        if (vw > .01) {
          if (isKong && (sd === 'l' || sd === 'r')) {
            const pK = smooth(.06, .28, vp) * smooth(.82, .50, vp) * vw;
            handT.lerp(a1.set(sd === 'l' ? .21 : -.21, .76 - .16 * vPush, .42 - .12 * vp), pK);
            hd.lerp(a1.set(0, -.42, .90), pK);
            hp.lerp(a1.set(0, -1, 0), pK);
            pole.lerp(a1.set(sd === 'l' ? .72 : -.72, .28, -.48), pK);
          } else if (isSpeed && sd === 'l') {
            const plantV = smooth(.08, .30, vp) * smooth(.88, .56, vp) * vw;
            handT.lerp(a1.set(.18, .72 - .12 * vPush, .30 - .14 * vp), plantV);
            hd.lerp(a1.set(0, -.35, .95), plantV);
            hp.lerp(a1.set(0, -1, 0), plantV);
            pole.lerp(a1.set(.85, .35, -.4), plantV);
          } else if (isMantle && (sd === 'l' || sd === 'r')) {
            const mK = smooth(.04, .22, vp) * smooth(.92, .64, vp) * vw;
            const grabY = lerp(clamp(vH * .76, .95, 1.52), .78, vClimbUp);
            handT.lerp(a1.set(sd === 'l' ? .24 : -.24, grabY, lerp(.36, .16, vClimbUp)), mK);
            hd.lerp(a1.set(0, lerp(.18, -.55, vClimbUp), .88), mK);
            hp.lerp(a1.set(0, -1, -.1), mK);
            pole.lerp(a1.set(sd === 'l' ? .62 : -.62, -.12, -.62), mK);
          } else if (isStep && sd === 'l') {
            const sK = vPush * vw * .75;
            handT.lerp(a1.set(.26, .96 + .10 * vPush, .24), sK);
            pole.lerp(a1.set(.68, -.1, -.5), sK);
          }
        }
        // one-handed run: both elbows stay tucked and swing front-to-back, never out to the sides
        if (W.one && this.pump > .001) {
          const w = this.pump;
          if (sd === 'l') { const k = -Math.cos(ph - .2); handT.lerp(a1.set(.21, py + .06 + .12 * Math.max(0, k), .08 + k * (.22 + .05 * sprint)), w); hd.lerp(a1.set(0, -.5, .87), w); hp.lerp(a1.set(-1, 0, 0), w); pole.lerp(a1.set(.12, -.3, -1), w); }
          else pole.lerp(a1.set(-.15, -.35, -1), w);
        }
<<<<<<< HEAD
=======
        if (s.toss > 0 && sd === 'l') {
          const t = 1 - s.toss, w = Math.sin(sat(t * 1.05) * Math.PI);
          handT.lerp(a1.set(.28, 1.62 - .3 * smooth(.45, .9, t), lerp(-.3, .62, smooth(.25, .6, t))), w);
        }
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
        if (s.use > .01 && sd === 'l') {
          handT.lerp(a1.set(.10 + Math.sin(G.time * 7) * .035, py + .18 + Math.sin(G.time * 5) * .03, .52), s.use);
          hp.lerp(a1.set(-1, 0, 0), s.use);
        }
      } else {
        const aOff = sd === 'r' ? 0 : Math.PI;
        free(sd, sg, aOff, handT);
        hd.set(0, -1, .25 + run + sprint * .4);
        hp.set(-sg, 0, 0);
        if (vw > .01) {
          if (isKong && (sd === 'l' || sd === 'r')) {
            const pK = smooth(.06, .28, vp) * smooth(.82, .50, vp) * vw;
            handT.lerp(a1.set(sd === 'l' ? .21 : -.21, .76 - .16 * vPush, .42 - .12 * vp), pK);
            hd.lerp(a1.set(0, -.42, .90), pK);
            hp.lerp(a1.set(0, -1, 0), pK);
          } else if (isSpeed && sd === 'l') {
            const plantV = smooth(.08, .30, vp) * smooth(.88, .56, vp) * vw;
            handT.lerp(a1.set(.18, .72 - .12 * vPush, .30 - .14 * vp), plantV);
            hd.lerp(a1.set(0, -.35, .95), plantV);
            hp.lerp(a1.set(0, -1, 0), plantV);
          } else if (isMantle && (sd === 'l' || sd === 'r')) {
            const mK = smooth(.04, .22, vp) * smooth(.92, .64, vp) * vw;
            const grabY = lerp(clamp(vH * .76, .95, 1.52), .78, vClimbUp);
            handT.lerp(a1.set(sd === 'l' ? .24 : -.24, grabY, lerp(.36, .16, vClimbUp)), mK);
            hd.lerp(a1.set(0, lerp(.18, -.55, vClimbUp), .88), mK);
            hp.lerp(a1.set(0, -1, -.1), mK);
          }
        }
        if (s.bound > .3) { hd.set(-sg * .6, -.6, -.1); hp.set(0, .1, -1); }
        if (prDrop > .5 || s.climb > .4) { hd.set(0, s.climb > .4 ? 1 : .05, 1); hp.set(0, -1, .2); }
        if (swW > .4) {
          const recov = Math.max(0, Math.sin(swPh + aOff)) * swMv;
          hd.set(sg * .12, lerp(-.25, .15, recov), 1);
          hp.set(-sg * .2 * (1 - swMv), -1, -.35 * (1 - recov) * swMv);
        }
        pole.set(sg * (.35 + pr * .85 + swW * .48), -.2 + pr * .45 - s.climb + swW * lerp(-.15, .55 * Math.max(0, Math.sin(swPh + aOff)), swMv), -1 + swW * .35);
      }
<<<<<<< HEAD
      if (mT && sd === 'l') { // grenade throw (mirrored clip) with the free hand
        const sh = this.fk('upperarm_l'), R = L[0] + L[1];
        handT.lerp(a1.set(mT[0], mT[1], mT[2]).multiplyScalar(R).add(sh), tossW);
        pole.lerp(a1.set(mT[3] - mT[0] * .5, mT[4] - mT[1] * .5, mT[5] - mT[2] * .5).normalize(), tossW);
        hd.normalize().lerp(a1.set(mT[0] - mT[3], mT[1] - mT[4], mT[2] - mT[5]).normalize(), tossW);
      }
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
      this.limb('upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd, L[0], L[1], handT, pole, ARM_POLE);
      hd.normalize();
      this.put('hand_' + sd, mapQ(h.d, h.palm, hd, hp, _qA));
    }
    if (this.gunK === 'knife') { /* off hand stays relaxed */ }
  }
  muzzle(out) { const W = GUN[this.gunK] || { muz: .3 }; return this.root.localToWorld(out.set(0, .06, W.muz).applyQuaternion(this.gq).add(this.gp)); }
  bonePos(n, out) { return this.root.localToWorld(out.copy(this.P[BI[n]])); }
<<<<<<< HEAD
  // ---------------- death fall: knees buckle, the body topples away from the hit, then settles on the ground
  ragdoll(imp, at, o = {}) {
    const root = this.root, y0 = root.position.y, ry = root.rotation.y, sc = root.scale.x, lying = this.st.prone > .6;
    const d = new V3(imp.x, 0, imp.z); if (d.lengthSq() < .01) d.set(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(o.quiet || Math.random() < .5 ? 1 : -1); d.normalize();
    const lz = d.x * Math.sin(ry) + d.z * Math.cos(ry), lx = d.x * Math.cos(ry) - d.z * Math.sin(ry);
    let fwd = lying || lz >= 0 ? 1 : -1, dist = lying ? 0 : o.blast ? 1.1 : .4;
    const yawAdd = lying ? 0 : clamp(Math.atan2(lx * fwd, Math.abs(lz)), -.9, .9), yaw = ry + yawAdd;
    const world = z => new V3(root.position.x + Math.sin(yaw) * z * sc, y0, root.position.z + Math.cos(yaw) * z * sc);
    if (!lying) { const p = world(fwd * (dist + .8)), q = p.clone(); pushOut(p, .2, y0 + .2, y0 + .6); if (p.distanceTo(q) > .12) { fwd = -fwd; dist *= .4; } } // don't fall into a wall
    const ground = z => { const p = world(z); return (floorAt(p.x, p.z, y0 + .45, .3, 0) - y0) / sc; };
    const gP = ground(fwd * dist), lim = g => g - gP > .45 ? gP : Math.max(g, gP - .6);
    const P0 = this.b[BI.pelvis].position.clone(), foot = {}, hand = {};
    for (const s of ['l', 'r']) { foot[s] = this.P[BI['foot_' + s]].clone(); hand[s] = this.P[BI['hand_' + s]].clone().sub(this.P[BI['upperarm_' + s]]); }
    const drop = gP < -.6, T = Math.max(o.blast ? 1.15 : 1.0, drop ? Math.sqrt((P0.y - gP) / 4.9) + .2 : 0);
    this.fall = { T, ry, yawAdd, fwd, dist, lying, drop, blast: !!o.blast, gP, gH: lim(ground(fwd * (dist + .65))), gF: lim(ground(fwd * (dist - .75))), P0, foot, hand, from: this.b.map(b => b.quaternion.clone()),
      side: Math.random() < .5 ? -1 : 1, roll: (Math.random() - .5) * .3, knee: .55 + Math.random() * .2 };
    this.rd = { t: 0, p: [world(0).setY(y0 + P0.y * sc)] };
    this.drop = this.gun ? { v: new V3(d.x * .8, .8, d.z * .8), w: this.gun } : null; if (this.gun) G.scene.attach(this.gun);
  }
  rag(dt) {
    const r = this.rd, F = this.fall; if (!r || r.t > 5) return; r.t += dt;
    if (this.drop) { const g = this.drop.w, v = this.drop.v; v.y -= 9.8 * dt; g.position.addScaledVector(v, dt); g.rotation.z = damp(g.rotation.z, Math.PI / 2, 7, dt); g.rotation.x = damp(g.rotation.x, 0, 7, dt); const y = floorAt(g.position.x, g.position.z, g.position.y + .3) + .03; if (g.position.y < y) { g.position.y = y; v.set(0, 0, 0); if (r.t > 1) this.drop = null; } }
    if (r.t > F.T + .4 && F.posed) return; F.posed = r.t > F.T;
    const u = sat(r.t / F.T), { fwd, lying, gP, P0, side } = F, hump = (a, b) => Math.sin(Math.PI * sat((u - a) / (b - a)));
    const buckle = smooth(0, .36, u), f = sat((u - .16) / .72) ** 2, bounce = hump(.88, 1) * .035, roll = F.roll * f;
    this.root.rotation.y = F.ry + F.yawAdd * smooth(0, .7, u);
    // pelvis
    const pz = lerp(P0.z, fwd * F.dist, smooth(0, .9, u));
    let py = lerp(lerp(P0.y, lying ? P0.y : Math.min(P0.y, .64), buckle), gP + .14, f) + bounce + (F.blast ? hump(0, .65) * .3 : 0);
    if (F.drop) py = Math.max(gP + .14, P0.y - 4.9 * r.t * r.t);
    this.b[BI.pelvis].position.set(P0.x * (1 - f), py, pz); this.P[BI.pelvis].copy(this.b[BI.pelvis].position);
    const slope = clamp(Math.atan2(F.gH - gP, .65), -.55, .55), end = fwd * (Math.PI / 2 - .09 - slope);
    const th = lerp(lying ? end : 0, end, f) + (lying ? 0 : fwd * .3 * hump(0, .45));
    this.Q[0].identity(); this.b[0].quaternion.identity(); this.P[0].set(0, 0, 0);
    this.put('pelvis', E(th, 0, roll, new Q()));
    for (const n of ['spine_01', 'spine_02', 'spine_03']) { this.fk(n); this.put(n, E(th, side * .06 * f, roll, _qA)); }
    const whip = -fwd * .45 * hump(.05, .9);
    this.fk('neck_01'); this.put('neck_01', E(th + whip * .5, 0, roll, _qA));
    this.fk('head'); this.put('head', E(th + whip, 0, roll, _qA).multiply(E(0, side * .9 * smooth(.6, 1, u), 0, _qB)));
    // legs: feet stay planted while the knees give, then slide out
    const go = smooth(.3, .92, u), gF = F.gF + .085;
    for (const [s, sg] of [['l', 1], ['r', -1]]) {
      const bent = (sg === side ? F.knee : .84), a = F.foot[s];
      _vS.set(sg * (sg === side ? .2 : .13), gF, lying ? a.z : fwd * F.dist - fwd * bent);
      const t = _fT.copy(a).lerp(_vS, go); if (fwd < 0) t.y += hump(.4, .95) * .06;
      _pole.set(sg * .2, 0, 1).lerp(_vP.set(sg * .35, fwd < 0 ? 1 : -1, .15), f).normalize();
      const L = this.lens[s]; this.limb('thigh_' + s, 'calf_' + s, 'foot_' + s, L[2], L[3], t, _pole, FWD, 1);
      this.put('foot_' + s, E((fwd < 0 ? -.85 : 1.2) * f, sg * .35 * f, 0, _qA)); this.fk('ball_' + s); this.put('ball_' + s, _qA);
    }
    // arms: fling out for balance, then drop to the ground
    for (const [s, sg] of [['l', 1], ['r', -1]]) {
      this.fk('clavicle_' + s); this.put('clavicle_' + s, this.Q[BI.spine_03]);
      const S = this.fk('upperarm_' + s).clone(), near = sg === side;
      const rest = _handT.set(S.x + sg * (near ? .22 : .42), Math.max(gP + .06, F.gH * .5), S.z + fwd * (near ? .24 : -.12));
      const fling = _hd.set(S.x + sg * .45, S.y + .08, S.z - fwd * .22), t = _hp.copy(F.hand[s]).add(S).lerp(fling, smooth(0, .3, u)).lerp(rest, smooth(.35, .93, u));
      _pole.set(sg, .15, -.3).normalize();
      const L = this.lens[s]; this.limb('upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, L[0], L[1], t, _pole, ARM_POLE);
      this.put('hand_' + s, this.Q[BI['lowerarm_' + s]]);
    }
    const blend = smooth(0, .2, u); if (blend < 1) for (let i = 1; i < this.b.length; i++) this.b[i].quaternion.slerpQuaternions(F.from[i], _mq.copy(this.b[i].quaternion), blend);
    r.p[0].set(this.root.position.x + Math.sin(this.root.rotation.y) * pz, this.root.position.y + py * this.root.scale.x, this.root.position.z + Math.cos(this.root.rotation.y) * pz);
    this.mesh.boundingSphere.center.copy(this.b[BI.pelvis].position);
  }
=======
  // ---------------- verlet ragdoll
  ragdoll(imp, at) { const n = ['pelvis', 'neck_01', 'head', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'], p = n.map(b => this.bonePos(b, new V3())); p[2].add(new V3(0, .1, 0)); const yaw = this.root.rotation.y, v = new V3(this.st.vx, 0, this.st.vz).applyAxisAngle(YUP, yaw); const pv = p.map((q, i) => { const w = at !== undefined ? Math.exp(-((q.y - at) ** 2) * 6) : .6; return q.clone().addScaledVector(v, -.016).addScaledVector(imp, -.016 * (.35 + w)); }); const S = [], L = (a, b, k = 1) => S.push([a, b, p[a].distanceTo(p[b]), k]); [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [0, 3], [0, 4], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14], [2, 3, .4], [2, 4, .4]].forEach(a => L(...a)); this.rd = { p, pv, S, t: 0, dr: [], rest: 0 }; this.drop = this.gun ? { v: new V3(imp.x * .2, 1, imp.z * .2), w: this.gun, r: Math.random() * 3 } : null; if (this.gun) { G.scene.attach(this.gun); } }
  rag(dt) { const r = this.rd; if (!r || r.t > 5) return; r.t += dt; const h = Math.min(dt, .033), n = 2; for (let u = 0; u < n; u++) { const d2 = (h / n) ** 2 * -11; for (let i = 0; i < 15; i++) { const p = r.p[i], q = r.pv[i], vx = (p.x - q.x) * .985, vy = (p.y - q.y) * .985, vz = (p.z - q.z) * .985; q.copy(p); p.x += vx; p.y += vy + d2; p.z += vz; } for (let it = 0; it < 7; it++) { for (const [a, b, L, k] of r.S) { const A = r.p[a], B = r.p[b]; a1.subVectors(B, A); const d = a1.length() || 1e-4, f = (d - L) / d * .5 * k; A.addScaledVector(a1, f); B.addScaledVector(a1, -f); } for (const [a, b, m] of [[13, 14, .16], [11, 12, .17], [7, 0, .22], [8, 0, .22], [13, 0, .5], [14, 0, .5], [11, 1, .42], [12, 1, .42], [5, 6, .3]]) { a1.subVectors(r.p[b], r.p[a]); const d = a1.length() || 1e-4; if (d < m) { const f = (d - m) / d * .5; r.p[a].addScaledVector(a1, f); r.p[b].addScaledVector(a1, -f); } } if (it === 3 || it === 6) for (let i = 0; i < 15; i++) { const p = r.p[i], R = i < 3 || i === 9 || i === 10 ? .12 : i === 3 || i === 4 ? .11 : .055, g = floorAt(p.x, p.z, p.y + .1, .3, 0) + R; if (p.y < g) { p.y = g; const q = r.pv[i]; q.x = lerp(q.x, p.x, .42); q.z = lerp(q.z, p.z, .42); q.y = p.y; } } } } if (r.t < 1.6 && !this.noPush) for (const i of [0, 1, 2]) pushOut(r.p[i], .12, r.p[i].y - .05, r.p[i].y + .05);
    if (this.drop) { const g = this.drop.w, v = this.drop.v; v.y -= 9.8 * dt; g.position.addScaledVector(v, dt); g.rotation.z = damp(g.rotation.z, Math.PI / 2, 5, dt); g.rotation.x = damp(g.rotation.x, 0, 5, dt); const y = floorAt(g.position.x, g.position.z, g.position.y + .3) + .03; if (g.position.y < y) { g.position.y = y; v.set(0, 0, 0); if (r.t > 1) this.drop = null; } }
    // map particles back to bones, in root space
    const w = r.p.map(p => this.root.worldToLocal(a1.copy(p)).clone()), up = new V3().subVectors(w[1], w[0]), sh = new V3().subVectors(w[3], w[4]), hp = new V3().subVectors(w[9], w[10]), J = n => this.J[BI[n]], rs = (a, b) => new V3().subVectors(J(b), J(a)); this.b[BI.pelvis].position.copy(w[0]); this.P[BI.pelvis].copy(w[0]); const rU = rs('pelvis', 'neck_01'), X = new V3(1, 0, 0), qp = mapQ(rU, X, up, hp, new Q()), qc = mapQ(rU, X, up, sh, new Q()); this.put('pelvis', qp); for (const [n, t] of [['spine_01', .3], ['spine_02', .65], ['spine_03', 1]]) { this.fk(n); this.put(n, new Q().slerpQuaternions(qp, qc, t)); } this.fk('neck_01'); const hd = new V3().subVectors(w[2], w[1]); this.put('neck_01', mapQ(new V3(0, .2, .04), X, hd, sh, new Q())); this.fk('head'); this.put('head', this.Q[BI.neck_01]); const f = new V3().crossVectors(sh, up).normalize(); // chest forward
    for (const [s, a, b, c, d, e, g] of [['l', 3, 5, 7, 9, 11, 13], ['r', 4, 6, 8, 10, 12, 14]]) { this.fk('clavicle_' + s); this.put('clavicle_' + s, qc); const L = this.lens[s]; const S = this.fk('upperarm_' + s).clone(), T = w[c].clone(); let pl = new V3().subVectors(w[b], w[a].clone().add(w[c]).multiplyScalar(.5)); if (pl.lengthSq() < 1e-4) pl = f.clone().negate(); this.limb('upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, L[0], L[1], T.add(S).sub(w[a]), pl, new V3(0, -.35, -1)); this.put('hand_' + s, this.Q[BI['lowerarm_' + s]]); const S2 = this.fk('thigh_' + s).clone(); let p2 = new V3().subVectors(w[e], w[d].clone().add(w[g]).multiplyScalar(.5)); if (p2.lengthSq() < 9e-4 || p2.dot(f) < 0) p2.addScaledVector(f, .4); this.limb('thigh_' + s, 'calf_' + s, 'foot_' + s, L[2], L[3], w[g].clone().add(S2).sub(w[d]), p2, FWD); this.put('foot_' + s, this.Q[BI['calf_' + s]]); } this.mesh.boundingSphere.center.copy(w[0]); }
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
  dispose() { this.root.removeFromParent(); this.gun?.removeFromParent(); this.mesh.skeleton.dispose(); }
}
export const BIX = BI;
export { BI };
