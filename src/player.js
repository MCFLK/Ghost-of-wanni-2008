import { BI as BONES } from './rig.js';
const HEAD = BONES.head;
import { boom } from './extras.js';
// Player: input, movement (stance, vault, ladder, swim), camera, weapons, throwables, interaction and takedowns.
<<<<<<< HEAD
import * as THREE from 'three'; import { G, V3, clamp, lerp, sat, smooth, damp, angDiff, height, floorAt, ceilAt, pushOut, raycast, los, near, emit, on, roadD, mudAt, HALF } from './core.js'; import { Soldier, GUN, sampleFoot, sampleSlope, TOSS_RELEASE } from './rig.js'; import { FX } from './fx.js'; import { sound } from './audio.js'; import { ladders } from './structures.js'; import { inGrass, uPl } from './world.js'; import { hitEnemy, hurtEnemy, blast } from './ai.js'; import { hitCroc, hurtCroc } from './crocs.js';
=======
import * as THREE from 'three'; import { G, V3, clamp, lerp, sat, smooth, damp, angDiff, height, floorAt, ceilAt, pushOut, raycast, los, near, emit, on, roadD, mudAt, HALF } from './core.js'; import { Soldier, GUN, sampleFoot, sampleSlope } from './rig.js'; import { FX } from './fx.js'; import { sound } from './audio.js'; import { ladders } from './structures.js'; import { inGrass, uPl } from './world.js'; import { hitEnemy, hurtEnemy, blast } from './ai.js'; import { hitCroc, hurtCroc } from './crocs.js';
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
export const WPN = { knife: { n: 'Combat Knife', si: 'පිහිය', mag: 0 }, pistol: { n: 'Silenced Pistol', si: 'නිහඬ පිස්තෝලය', mag: 12, max: 72, dmg: 38, rate: .2, spread: .010, rec: .011, noise: 13, rl: 1.5, snd: 'pistol' }, rifle: { n: 'T-56 Rifle', si: 'ටී-56 රයිෆලය', mag: 30, max: 210, dmg: 34, rate: .098, spread: .016, rec: .0125, noise: 170, rl: 2.1, snd: 'rifle', auto: 1 }, sniper: { n: 'Marksman Rifle', si: 'ස්නයිපර් රයිෆලය', mag: 10, max: 40, dmg: 130, rate: .75, spread: .05, rec: .045, noise: 230, rl: 2.4, snd: 'sniper', scope: 1 } };
export const ORDER = ['knife', 'pistol', 'rifle', 'sniper'];
export const inp = { k: {}, fire: false, ads: false, dx: 0, dy: 0, jx: 0, jz: 0, press: {}, sprint: false, touch: false };
// critically damped spring: eases in as well as out, so starts, stops and turns have weight
const spring = (o, k, tgt, T, dt) => { const vk = k + 'V', w = 2 / T, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), c = o[k] - tgt, t = ((o[vk] || 0) + w * c) * dt; o[vk] = ((o[vk] || 0) - w * t) * e; return o[k] = tgt + (c + t) * e; };
const mvS = { x: 0, z: 0, sp: 0 };
const press = n => { const v = inp.press[n]; inp.press[n] = false; return v; }, dir = new V3(), v1 = new V3(), v2 = new V3();
export const P = G.player = { pos: new V3(), vel: new V3(), yaw: 0, pitch: 0, stance: 0, hp: 100, armor: 0, stam: 100, own: { knife: 1, pistol: 1 }, mag: { pistol: 12, rifle: 0, sniper: 0 }, res: { pistol: 48, rifle: 0, sniper: 0 }, cur: 'pistol', frag: 0, smoke: 0, thr: 'frag', ground: true, ads: 0, cd: 0, rl: 0, grass: false, vis: 1, noiseR: 0, depth: 0, dead: false, lastHit: -9, hold: 0, step: 0, stats: { kills: 0, sneaks: 0, heads: 0, shots: 0 } };
export function initPlayer() { P.sol = new Soldier('player'); G.scene.add(P.sol.root); P.sol.hold('pistol'); }
export const camDir = (o = dir) => o.set(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch));
export function tp(x, z, yaw = P.yaw, y) { P.pos.set(x, y ?? floorAt(x, z, height(x, z) + 1), z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = 0; P.climb = null; P.vault = null; P.camD = null; P.bodyV = 0; P.body = yaw; mvS.x = mvS.z = mvS.xV = mvS.zV = 0; P.sol.root.position.copy(P.pos); }
export function equip(k) { if (!P.own[k] || P.rl) return; if (P.cur === k) { if (P.sol && P.sol.gunK !== k) P.sol.hold(k); return; } P.cur = k; P.sol.hold(k); P.cd = .3; sound('swap'); }
export const give = (k, res) => { P.own[k] = 1; if (WPN[k].mag) { if (!P.mag[k]) P.mag[k] = WPN[k].mag; P.res[k] = Math.min(WPN[k].max, P.res[k] + res); } };
<<<<<<< HEAD
export function hurt(d, from, kind) { if (P.dead || G.mode !== 'play' || G.god) return; const ab = Math.min(P.armor, d * .6); P.armor -= ab; P.hp -= d - ab; P.lastHit = G.time; P.sol.st.hit = 1; FX.shake = Math.max(FX.shake, .3); sound('hurt'); emit('hurt', from, d); if (P.hp <= 0) { P.hp = 0; P.dead = true; const imp = from ? v1.subVectors(P.pos, from).setY(0).normalize().multiplyScalar(3).clone().setY(1) : new V3(0, 1, 0); P.sol.ragdoll(imp, P.pos.y + 1.2, { blast: kind === 'blast' }); sound('down'); emit('died', kind); } }
=======
export function hurt(d, from, kind) { if (P.dead || G.mode !== 'play' || G.god) return; const ab = Math.min(P.armor, d * .6); P.armor -= ab; P.hp -= d - ab; P.lastHit = G.time; P.sol.st.hit = 1; FX.shake = Math.max(FX.shake, .3); sound('hurt'); emit('hurt', from, d); if (P.hp <= 0) { P.hp = 0; P.dead = true; const imp = from ? v1.subVectors(P.pos, from).setY(0).normalize().multiplyScalar(3).clone().setY(1) : new V3(0, 1, 0); P.sol.ragdoll(imp, P.pos.y + 1.2); sound('down'); emit('died', kind); } }
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
G.biteHurt = hurt;
export function revive() { P.dead = false; P.hp = 100; P.sol.dispose(); initPlayer(); P.sol.hold(P.cur); P.stance = 0; P.rl = 0; }
// ---------------------------------------------------------------- firing
function fire(w) { const k = P.cur; if (P.mag[k] <= 0) { P.cd = .25; sound('dry'); reload(); return; } P.mag[k]--; P.cd = w.rate; P.stats.shots++; P.shotT = G.time; const s = P.sol, a = camDir().clone(), scoped = w.scope && P.ads > .8, sp = (w.spread * (scoped ? .015 : lerp(1.5, .32, P.ads)) + (P.bloom || 0)) * (1 + Math.min(1.5, Math.hypot(P.vel.x, P.vel.z) * .16)) * [1, .8, .6][P.stance]; a.x += (Math.random() - .5) * 2 * sp; a.y += (Math.random() - .5) * 2 * sp; a.z += (Math.random() - .5) * 2 * sp; a.normalize(); P.bloom = Math.min(.03, (P.bloom || 0) + w.spread * .16);
  const o = G.cam.position.clone(), pre = Math.max(0, v1.subVectors(P.eye, o).dot(a)); o.addScaledVector(a, pre); const w0 = raycast(o, a, 600), e0 = hitEnemy(o, a, w0 ? w0.t : 600), c0 = hitCroc(o, a, e0 ? e0.t : w0 ? w0.t : 600); const aim = o.clone().addScaledVector(a, c0 ? c0.t : e0 ? e0.t : w0 ? w0.t : 600); const mz = s.muzzle(new V3()), eye = scoped ? o : P.eye.clone(), d = aim.clone().sub(eye), L = d.length() || 1; d.divideScalar(L); const wh = raycast(eye, d, L + 1), eh = hitEnemy(eye, d, wh ? wh.t : L + 2), ch = hitCroc(eye, d, eh ? eh.t : wh ? wh.t : L + 2), end = eye.clone().addScaledVector(d, ch ? ch.t : eh ? eh.t : wh ? wh.t : L);
  FX.muzzle(mz, d, k === 'pistol'); FX.tracer(mz, end, 0); sound(w.snd, k === 'pistol' ? mz : null); if (w.mag) boom(k); s.st.rec = 1; P.pitch += w.rec * (.7 + Math.random() * .5) * [1, .75, .5][P.stance]; P.yaw += (Math.random() - .5) * w.rec * .8;
  if (ch) { const fall = clamp(1.15 - ch.t / 300, .5, 1); hurtCroc(ch.c, w.dmg * fall * (ch.head ? 2.2 : 1), P.pos); FX.impact(end, d.clone().negate(), 'flesh'); sound('hit'); emit('hitmark', ch.head, ch.c.dead); } else if (eh) { const head = eh.part === 'head', fall = clamp(1.15 - eh.t / 300, .5, 1); hurtEnemy(eh.e, w.dmg * fall * (head ? 3.6 : eh.part === 'leg' ? .6 : 1), { from: P.pos, dir: d, head, by: 'player', quiet: w.noise < 30, at: end.y }); FX.impact(end, d.clone().negate(), 'flesh'); sound('hit'); emit('hitmark', head, eh.e.dead); } else if (wh) { const n = wh.b ? d.clone().negate() : new V3(0, 1, 0), wat = !wh.b && end.y < 0; if (wat) end.addScaledVector(d, -end.y / Math.min(-.02, d.y)); FX.impact(end, n, wat ? 'water' : wh.b?.mat || 'dirt'); if (wh.b?.mat === 'metal') sound('ric', end); emit('shotAt', end, w.dmg, wh.b); emit('noise', end, w.noise < 30 ? 6 : 18, 'hit'); } emit('bulletLine', eye, end, P.pos, w.noise < 30); emit('noise', P.pos, FX.roof ? w.noise * .6 : w.noise, 'gun'); if (!P.mag[k]) reload(); }
export function reload() { const w = WPN[P.cur]; if (!w.mag || P.rl || P.mag[P.cur] >= w.mag || !P.res[P.cur]) return; P.rl = w.rl; sound('reload'); }
function melee() { P.cd = .62; P.sol.st.swing = 1; sound('swing', P.pos); let b = null, bd = 2.3; for (const e of G.enemies) { if (e.dead) continue; v1.subVectors(e.pos, P.pos); const d = v1.length(); if (d < bd && v1.normalize().dot(v2.set(Math.sin(P.yaw), 0, Math.cos(P.yaw))) > .5) { b = e; bd = d; } } if (b) { const unaware = b.state === 'PATROL' || b.state === 'INVESTIGATE'; setTimeout(() => { if (b.dead) return; sound('stab', b.pos); hurtEnemy(b, unaware ? 400 : 60, { from: P.pos, dir: v1.subVectors(b.pos, P.pos).normalize().clone(), by: 'player', quiet: true, at: b.pos.y + 1.2 }); FX.impact(b.sol.bonePos('spine_03', new V3()), new V3(0, .4, 0), 'flesh'); }, 190); emit('noise', P.pos, 5, 'melee'); return; } let bc = null, bcd = 2.75; for (const c of G.crocs || []) { if (c.dead) continue; v1.subVectors(c.pos, P.pos).setY(0); const d = v1.length(); if (d < bcd && v1.normalize().dot(v2.set(Math.sin(P.yaw), 0, Math.cos(P.yaw))) > .35) { bc = c; bcd = d; } } if (bc) { setTimeout(() => { if (bc.dead) return; sound('stab', bc.pos); hurtCroc(bc, 75, P.pos); FX.impact(bc.pos.clone().setY(0.1), new V3(0, .4, 0), 'flesh'); }, 190); emit('noise', P.pos, 5, 'melee'); } }
<<<<<<< HEAD
export const nades = G.nades = []; function toss() { const t = P.thr; if (P[t] <= 0) { const o = t === 'frag' ? 'smoke' : 'frag'; if (P[o] > 0) P.thr = o; else { sound('dry'); emit('toast', 'No throwables left', 'විසි කරන දේ ඉවරයි'); } return; } P[t]--; P.cd = TOSS_RELEASE + .35; P.sol.st.toss = 1; sound('pin'); P.tossT = TOSS_RELEASE; }
function launch() { const a = camDir(new V3()); const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshStandardMaterial({ color: P.thr === 'frag' ? 0x26301c : 0x777a78, roughness: .5, metalness: .4 })); m.scale.y = 1.35; m.castShadow = true; m.position.copy(P.eye).addScaledVector(a, .4); G.scene.add(m); nades.push({ m, v: a.multiplyScalar(17).add(new V3(0, 3.6, 0)).addScaledVector(P.vel, .5), t: P.thr === 'frag' ? 3 : 1.6, k: P.thr, me: 1 }); }
export function addNade(pos, vel, k = 'frag', t = 3.2, from = null) { /* from: thrower, the grenade appears when the arm releases it */ const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2a2a20 })); m.position.copy(pos); G.scene.add(m); m.visible = !from; nades.push({ m, v: vel, t, k, from, wait: from ? TOSS_RELEASE : 0 }); }
function upNades(dt) { for (let i = nades.length - 1; i >= 0; i--) { const n = nades[i], p = n.m.position; if (n.wait > 0) { if (n.from.dead) { G.scene.remove(n.m); nades.splice(i, 1); continue; } if ((n.wait -= dt) > 0) continue; n.m.visible = true; } n.t -= dt; n.v.y -= 11 * dt; const L = n.v.length() * dt; if (L > 1e-4) { v1.copy(n.v).normalize(); const h = raycast(p, v1, L + .05, { terrain: false }); if (h) { p.addScaledVector(v1, Math.max(0, h.t - .06)); n.v.multiplyScalar(-.28); sound('click', p); } else p.addScaledVector(n.v, dt); } const g = floorAt(p.x, p.z, p.y + .2, .1, 0) + .06; if (p.y < g) { p.y = g; if (Math.abs(n.v.y) > 1.5) sound(g < 0 ? 'wade' : 'mud', p, .8); n.v.y *= -.3; n.v.x *= .55; n.v.z *= .55; } n.m.rotation.x += n.v.length() * dt * 3; if (n.t < 0) { G.scene.remove(n.m); nades.splice(i, 1); if (n.k === 'frag') blast(p.clone(), 7.5, 190, n.me ? 'player' : 'enemy'); else FX.smokeNade(p.clone()); } } }
=======
export const nades = G.nades = []; function toss() { const t = P.thr; if (P[t] <= 0) { const o = t === 'frag' ? 'smoke' : 'frag'; if (P[o] > 0) P.thr = o; else { sound('dry'); emit('toast', 'No throwables left', 'විසි කරන දේ ඉවරයි'); } return; } P[t]--; P.cd = .7; P.sol.st.toss = 1; sound('pin'); P.tossT = .24; }
function launch() { const a = camDir(new V3()); const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshStandardMaterial({ color: P.thr === 'frag' ? 0x26301c : 0x777a78, roughness: .5, metalness: .4 })); m.scale.y = 1.35; m.castShadow = true; m.position.copy(P.eye).addScaledVector(a, .4); G.scene.add(m); nades.push({ m, v: a.multiplyScalar(17).add(new V3(0, 3.6, 0)).addScaledVector(P.vel, .5), t: P.thr === 'frag' ? 3 : 1.6, k: P.thr, me: 1 }); }
export function addNade(pos, vel, k = 'frag', t = 3.2) { const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2a2a20 })); m.position.copy(pos); G.scene.add(m); nades.push({ m, v: vel, t, k }); }
function upNades(dt) { for (let i = nades.length - 1; i >= 0; i--) { const n = nades[i], p = n.m.position; n.t -= dt; n.v.y -= 11 * dt; const L = n.v.length() * dt; if (L > 1e-4) { v1.copy(n.v).normalize(); const h = raycast(p, v1, L + .05, { terrain: false }); if (h) { p.addScaledVector(v1, Math.max(0, h.t - .06)); n.v.multiplyScalar(-.28); sound('click', p); } else p.addScaledVector(n.v, dt); } const g = floorAt(p.x, p.z, p.y + .2, .1, 0) + .06; if (p.y < g) { p.y = g; if (Math.abs(n.v.y) > 1.5) sound(g < 0 ? 'wade' : 'mud', p, .8); n.v.y *= -.3; n.v.x *= .55; n.v.z *= .55; } n.m.rotation.x += n.v.length() * dt * 3; if (n.t < 0) { G.scene.remove(n.m); nades.splice(i, 1); if (n.k === 'frag') blast(p.clone(), 7.5, 190, n.me ? 'player' : 'enemy'); else FX.smokeNade(p.clone()); } } }
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
// ---------------------------------------------------------------- context action
export function context() { let best = null, bd = 1e9; if (!P.takedown) for (const e of G.enemies) { if (e.dead || e.boss || e.sol.root.visible === false) continue; const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (d > 2.1 || Math.abs(e.pos.y - P.pos.y) > 1.2) continue; const aware = e.state === 'COMBAT' || e.state === 'ALERT', behind = v1.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)).dot(v2.subVectors(P.pos, e.pos).setY(0).normalize()) < .25; if (aware && !behind) continue; if (v2.negate().dot(v1.set(Math.sin(P.yaw), 0, Math.cos(P.yaw))) < .1) continue; if (d < bd) { bd = d; best = { td: e, label: 'Silent takedown', si: 'නිහඬව මරන්න' }; } } if (best) return best; for (const i of G.interact) { if (i.on && !i.on()) continue; const d = v1.subVectors(i.pos, v2.copy(P.pos).setY(P.pos.y + .9)).length(); if (d < (i.r || 2.2) && d < bd) { bd = d; best = i; } } return best; }
function takedown(e) { P.takedown = { e, t: 0, a: Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z) }; e.grab = true; P.stats.sneaks++; P.ctx = null; P.sol.hold('knife'); P.stance = 0; }
const HEAL = 3.4, CUES = [[.15, 'wrap'], [1.05, 'wrap'], [1.75, 'wrap'], [2.55, 'dry'], [2.95, 'exhale']];
function stepModes(dt, free, sprint, swim) {
  const K = inp.k;
  if (free && K.KeyV && !P.vHeld) {
    if (K.ShiftLeft || K.ShiftRight) { P.fpAds = !P.fpAds; try { localStorage.setItem('fpAds', P.fpAds ? 1 : 0); } catch {} }
    else P.fp = !P.fp;
  }
  P.vHeld = K.KeyV;
  P.healCd = Math.max(0, (P.healCd || 0) - dt);
  if (P.healT != null) {
    const stop = !free || P.lastHit > P.healFrom || inp.fire || inp.ads || sprint || K.Space || swim || P.vault || P.climb || P.takedown || P.dead || P.cur !== P.healGun;
    if (stop) { P.healT = null; P.healCd = 1; }
    else {
      const a = P.healT; P.healT += dt;
      for (const [t, n] of CUES) if (a < t && P.healT >= t) sound(n, P.pos);
      if (P.healT >= HEAL) { P.hp = 100; P.healT = null; P.healCd = 10; }
    }
  } else if (free && K.KeyH && !P.hHeld && P.hp < 100 && !P.healCd && !swim && !P.vault && !P.climb && !P.takedown) {
    P.healT = 0; P.healFrom = G.time; P.healGun = P.cur; P.rl = 0;
  }
  P.hHeld = K.KeyH;
  P.heal = P.healT == null ? 0 : P.healT / HEAL;
}
function stepTakedown(dt) {
  const T = P.takedown, e = T.e, s = P.sol, st = s.st;
  P.healT = null; P.heal = 0;
  if (P.fp) P.yaw += angDiff(P.yaw, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z)) * (1 - Math.exp(-10 * dt));
  P.vel.set(0, 0, 0); inp.fire = false; inp.press = {};
  const end = () => { e.grab = false; P.takedown = null; s.hold(P.cur); };
  if (e.dead) return end();
  if (T.stop > 0) { T.stop -= dt; return; }
  T.t += dt;
  if (T.r0 === undefined) { T.r0 = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z); P.rl = 0; P.vault = null; }
  // arc around to the flank, stopping at walls
  const k = smooth(0, .5, T.t), a = T.a + angDiff(T.a, e.yaw + Math.PI - .45) * k, r = lerp(T.r0, clamp(T.r0, .55, .7), k);
  const x = e.pos.x + Math.sin(a) * r, z = e.pos.z + Math.cos(a) * r;
  const from = v1.set(P.pos.x, P.pos.y + .9, P.pos.z), dir = v2.set(x - P.pos.x, 0, z - P.pos.z), L = dir.length();
  if (T.t < .65 && L > .001 && !raycast(from, dir.divideScalar(L), L + .25, { terrain: false, thin: true })) { P.pos.x = x; P.pos.z = z; P.pos.y = floorAt(x, z, P.pos.y + .3); }
  const face = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
  P.body = (P.body || 0) + angDiff(P.body || 0, face) * (1 - Math.exp(-12 * dt));
  const beats = [.68, .96, 1.24];
  T.n = T.n || 0;
  if (T.n < 3 && T.t >= beats[T.n]) {
    st.swing = 1; st.hit = .35; e.sol.st.hit = .6 + T.n * .3; T.stop = .07; FX.shake = Math.max(FX.shake, .35 + T.n * .15);
    sound('stab', e.pos); FX.impact(e.sol.bonePos('neck_01', new V3()), new V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)), 'flesh'); T.n++;
  }
  if (T.t > 1.55) {
    const f = new V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)); end();
    hurtEnemy(e, 9999, { from: P.pos, dir: new V3(f.x * .3, -.1, f.z * .3), by: 'player', quiet: true, silent: true, at: e.pos.y + 1.4 });
    sound('thud', e.pos); emit('noise', P.pos, 3.5, 'body');
  }
}
// ---------------------------------------------------------------- update
export function updatePlayer(dt) {
  const s = P.sol, st = s.st; if (P.dead) { s.rag(dt); upNades(dt); camera(dt); return; } const free = G.mode === 'play'; if (!free) { inp.fire = false; inp.press = {}; }
  const sens = lerp(1, WPN[P.cur].scope ? .16 : .55, P.ads) * (G.q.sens || 1); P.yaw -= inp.dx * .0022 * sens; P.pitch = clamp(P.pitch - inp.dy * .0020 * sens, -1.35, 1.3); inp.dx = inp.dy = 0;
  if (P.takedown) { stepTakedown(Math.min(dt, 1 / 30)); pose(dt, 0, 0, 0); camera(dt); return; }
  // movement intent
  const K = inp.k; let mx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + inp.jx, mz = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) + inp.jz; if (!free) mx = mz = 0; let ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = -fz, rz = fx, wx = fx * mz + rx * mx, wz = fz * mz + rz * mx, w = WPN[P.cur]; P.depth = Math.max(0, -P.pos.y); const swim = height(P.pos.x, P.pos.z) < -1.28 && P.pos.y < -.9; const wantAds = free && inp.ads && w.mag && !P.rl && !swim && !P.climb; P.ads = damp(P.ads, wantAds ? 1 : 0, 13, dt); const sprint = free && (K.ShiftLeft || K.ShiftRight || inp.sprint) && mz > .3 && !P.winded && !inp.ads && !inp.fire && !P.rl && !swim;
  stepModes(dt, free, sprint, swim);
  if (free) { if (press('stance')) P.stance = P.stance === 1 ? 0 : 1; if (press('prone')) P.stance = P.stance === 2 ? 1 : 2; if (sprint && P.stance && ceilAt(P.pos.x, P.pos.z, P.pos.y + 1) > P.pos.y + 1.8) P.stance = 0; if (press('walk')) inp.walk = !inp.walk; if (sprint) inp.walk = false; for (let i = 0; i < 4; i++) if (press('w' + i)) equip(ORDER[i]); const cy = inp.press.cyc; if (cy) { inp.press.cyc = 0; const l = ORDER.filter(o => P.own[o]), i = l.indexOf(P.cur); equip(l[(i + cy + l.length) % l.length]); } if (press('reload')) reload(); if (press('thr')) { P.thr = P.thr === 'frag' ? 'smoke' : 'frag'; sound('ui'); } if (press('nade') && P.cd <= 0 && !swim && !P.climb) toss(); }
<<<<<<< HEAD
  if (P.stam < 1.5) P.winded = true; else if (P.stam > 24) P.winded = false; P.stam = clamp(P.stam + (sprint && ml > .2 ? -9 : ml > .2 ? 9 : 16) * dt, 0, 100); const slowW = free && (K.AltLeft || K.AltRight || inp.walk); let sp = swim ? 2.3 : [sprint ? 6.7 : slowW ? 1.65 : 3.4, 1.9, .85][P.stance] * lerp(1, .55, P.ads); if (!swim && P.depth > .15) sp *= lerp(1, .5, sat(P.depth / 1.1)); P.want = sp * ml;
=======
  if (P.stam < 1.5) P.winded = true; else if (P.stam > 24) P.winded = false; P.stam = clamp(P.stam + (sprint && ml > .2 ? -9 : ml > .2 ? 9 : 16) * dt, 0, 100); const slowW = free && (K.AltLeft || K.AltRight || inp.walk); let sp = swim ? 2.3 : [sprint ? 6.7 : slowW ? 1.65 : 3.4, 1.9, .85][P.stance] * lerp(1, .55, P.ads); if (!swim && P.depth > .15) sp *= lerp(1, .5, sat(P.depth / 1.1));
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
  // parkour vault / mantle / ladder / jump
  const jump = press('jump');
  if (P.vault) {
    const V = P.vault;
    V.t += dt / V.dur;
    const t = Math.min(1, V.t);
    const moveT = V.type === 'mantle' ? smooth(.08, .92, t) : t;
    P.pos.lerpVectors(V.a, V.b, moveT);
    if (V.type === 'mantle') {
      // Pull up vertically onto top ledge smoothly before stepping forward
      const upT = smooth(.06, .64, t);
      P.pos.y = lerp(V.a.y, V.b.y, upT) + Math.sin(upT * Math.PI) * .12;
    } else {
      P.pos.y = lerp(V.a.y, V.b.y, t) + Math.sin(t * Math.PI) * V.h;
    }
    P.body = V.yaw;
    if (!V.planted && t >= .28) {
      V.planted = 1;
      const snd = V.mat === 'metal' || V.mat === 'stone' ? 'hard' : V.cover ? 'woodCrash' : 'mud';
      sound(snd, V.handPos, V.cover ? .42 : .48, .4);
      sound('gear', V.handPos, .55);
      FX.stepKick(V.handPos, V.mat === 'dirt' ? .55 : 0, .4, V.mat !== 'dirt' ? 1 : 0);
    }
    if (t >= 1) {
      const tp = V.type;
      P.vault = null; P.vel.y = 0; P.ground = true;
      if (tp === 'kong' || tp === 'speed') {
        const carry = tp === 'speed' ? 4.4 : 3.6;
        P.vel.x = Math.sin(V.yaw) * carry * (ml > .1 ? 1 : .45);
        P.vel.z = Math.cos(V.yaw) * carry * (ml > .1 ? 1 : .45);
      }
      P.land = Math.max(P.land || 0, tp === 'mantle' ? .35 : tp === 'step' ? .28 : .52);
      const isHard = P.pos.y > height(P.pos.x, P.pos.z) + .085;
      const rk = tp === 'speed' || tp === 'kong' ? .85 : .35;
      sound(isHard ? 'hard' : 'mud', P.pos, tp === 'step' ? .48 : .72, rk);
      sound('gear', P.pos, tp === 'step' ? .45 : .78);
      FX.stepKick(P.pos, isHard ? 0 : mudAt(P.pos.x, P.pos.z), tp === 'speed' ? .9 : .7, isHard ? 1 : 0);
      emit('noise', P.pos, tp === 'mantle' ? 5 : 4, 'land');
    }
  }
  else if (P.climb) { const L = P.climb, lt = wx * L.fx + wz * L.fz, up = Math.abs(lt) > .25 ? Math.sign(lt) * ml : mz || 0; P.pos.x = damp(P.pos.x, L.x - L.fx * .36, 12, dt); P.pos.z = damp(P.pos.z, L.z - L.fz * .36, 12, dt); P.pos.y += up * 2.3 * dt; P.climbP = (P.climbP || 0) + up * dt; P.body = Math.atan2(L.fx, L.fz); if (P.pos.y > L.y1 + .05) { P.pos.set(L.x + L.fx * .95, L.y1 + .02, L.z + L.fz * .95); P.climb = null; } else if (P.pos.y < L.y0 + .02 && up < 0) P.climb = null; if (jump) { P.climb = null; P.pos.x -= L.fx * .5; P.pos.z -= L.fz * .5; } P.vel.set(0, 0, 0); P.step += Math.abs(up) * dt * 1.7; if (P.step > .5) { P.step = 0; sound('hard', P.pos, .6); } }
  else { const T = P.ground ? (ml > .1 ? (Math.hypot(P.vel.x, P.vel.z) > sp + .3 ? .30 : sprint ? .34 : .22) : .17) : .75; if (Math.abs(mvS.x - P.vel.x) > .02) { mvS.x = P.vel.x; mvS.xV = 0; } if (Math.abs(mvS.z - P.vel.z) > .02) { mvS.z = P.vel.z; mvS.zV = 0; } P.vel.x = spring(mvS, 'x', wx * sp, T, dt); P.vel.z = spring(mvS, 'z', wz * sp, T, dt); if (ml < .05 && P.ground && Math.hypot(P.vel.x, P.vel.z) < .03) { P.vel.x = P.vel.z = mvS.x = mvS.z = mvS.xV = mvS.zV = 0; } P.vel.y -= 15 * dt;
    if (jump && P.ground) {
      const triedVault = P.stance !== 2 && tryParkour(wx, wz, fx, fz, ml, sprint, sp);
      if (triedVault) {
        P.stance = 0;
        P.vel.set(0, 0, 0);
        sound('leaf', P.pos, .85, .6);
        sound('gear', P.pos, .7);
        FX.stepKick(P.pos, mudAt(P.pos.x, P.pos.z), .6, P.pos.y > height(P.pos.x, P.pos.z) + .085 ? 1 : 0);
      } else if (P.stance) {
        P.stance = 0;
      } else {
        P.vel.y = 5.1; P.ground = false; sound('leaf', P.pos, .7, .4); sound('gear', P.pos, .55);
      }
    }
    if (!P.vault) { const ox = P.pos.x, oz = P.pos.z, n = Math.ceil(Math.hypot(P.vel.x, P.vel.z) * dt / .15) || 1; for (let i = 0; i < n; i++) { P.pos.x += P.vel.x * dt / n; P.pos.z += P.vel.z * dt / n; pushOut(P.pos, P.stance === 2 ? .3 : .32, P.pos.y + .56, P.pos.y + [1.75, 1.15, .7][P.stance]); } P.pos.x = clamp(P.pos.x, -HALF + 30, HALF - 30); P.pos.z = clamp(P.pos.z, -HALF + 30, HALF - 30); if (dt > 0) { const ax = (P.pos.x - ox) / dt, az = (P.pos.z - oz) / dt; if (Math.hypot(ax, az) < Math.hypot(P.vel.x, P.vel.z)) { P.vel.x = ax; P.vel.z = az; } }
      P.pos.y += P.vel.y * dt; let g = floorAt(P.pos.x, P.pos.z, P.pos.y, .56, .2); if (g < -1.3) { const f = -1.33 + Math.sin(G.time * 1.7) * .03; if (P.pos.y < f + .05) { P.pos.y = damp(P.pos.y, f, 7, dt); P.vel.y = Math.max(P.vel.y, 0); g = -1e3; } } if (P.pos.y <= g || (P.ground && P.pos.y - g < .45 && P.vel.y <= 0)) { if (!P.ground) { if (P.vel.y < -2.2) { const lk = clamp((-P.vel.y - 2) / 9, .22, 1); P.land = Math.max(P.land || 0, lk); FX.stepKick(P.pos, mudAt(P.pos.x, P.pos.z), lk, P.pos.y > height(P.pos.x, P.pos.z) + .085 ? 1 : 0); if (P.vel.y < -4.2) sound('landHeavy', P.pos, clamp((-P.vel.y - 3) / 7, .4, 1.2)); } if (P.vel.y < -6) { sound('thud', P.pos); emit('noise', P.pos, 9, 'land'); if (P.vel.y < -11.5) hurt((-P.vel.y - 11) * 9, null, 'fall'); } } P.pos.y = P.ground ? damp(P.pos.y, g, P.pos.y < g ? 22 : 30, dt) : g; if (P.pos.y < g - .3) P.pos.y = g - .3; P.vel.y = -.5; P.ground = true; } else P.ground = swim; if (swim) P.stance = 0; }
    if (ml > .2) for (const L of ladders) { const dx = L.x - P.pos.x, dz = L.z - P.pos.z; if (dx * dx + dz * dz > 1) continue; const t = (wx * L.fx + wz * L.fz); if (P.pos.y < L.y0 + 1 && t > .55 && dx * L.fx + dz * L.fz > -.05) { P.climb = L; P.stance = 0; } else if (Math.abs(P.pos.y - L.y1) < .5 && t < -.55 && dx * dx + dz * dz < .9) { P.climb = L; P.pos.y = L.y1 - .15; } } }
  // body heading, footsteps
  const hv = Math.hypot(P.vel.x, P.vel.z), armed = P.ads > .3 || inp.fire || G.time - (P.shotT ?? -9) < 1.4; if (P.body === undefined) P.body = P.yaw; if (!P.climb) { const tgt = armed ? P.yaw : hv > .5 ? Math.atan2(P.vel.x, P.vel.z) : Math.abs(angDiff(P.body, P.yaw)) > 1.25 ? P.yaw : P.body; const e = { a: -angDiff(P.body, tgt), aV: P.bodyV || 0 }, a0 = e.a; spring(e, 'a', 0, armed ? .13 : hv > .5 ? .20 : .30, dt); P.bodyV = clamp(e.aV, -11, 11); P.body += clamp(e.a - a0, -11 * dt, 11 * dt); }
  P.grass = inGrass(P.pos.x, P.pos.z); G.nearWater = P.depth > .02;
  const loud = [hv > 4.5 ? 15 : hv < 2 ? 3.6 : 6.5, 2.4, 1][P.stance] * (P.depth > .1 ? 1.4 : 1) * lerp(1, .6, G.env.rain); P.noiseR = hv > .4 && P.ground ? loud : 0; if (swim && !P.climb) { P.swimRip = (P.swimRip || 0) - dt; if (P.swimRip <= 0) { P.swimRip = hv > .6 ? .34 : .95; FX.splash(v1.copy(P.pos).setY(0), hv > .6 ? .42 : .18); if (hv > .6) sound('wade', P.pos, .62, .45); } } if (P.ground && hv > .3 && !P.climb) { P.step += hv * dt; const L = P.stance ? .85 : hv > 4.5 ? 1.45 : .82; if (P.stance === 2 || P.depth > .06 ? P.step > L : P.sol.st.n !== P.sn && P.step > .3) { P.sn = P.sol.st.n; P.step = 0; const k = [hv > 4.5 ? 1.1 : .68, .32, .18][P.stance]; const rk = sat((hv - 3.6) / 2.6); const g = height(P.pos.x, P.pos.z), m = mudAt(P.pos.x, P.pos.z), hard = P.pos.y > g + .1; if (P.depth > .06) { sound('wade', P.pos, k * 1.25, rk); FX.splash(v1.copy(P.pos).setY(0), .5 + k * .5); } else if (hard) { sound('hard', P.pos, k, rk); if (hv > 3.6) FX.stepKick(P.pos, 0, sat((hv - 3) / 3.5), 1); } else if (roadD(P.pos.x, P.pos.z) < 5 || m > .42) { sound('mud', P.pos, k * lerp(.95, 1.35, m), rk); if (hv > 4.2 || m > .75) FX.splash(P.pos, .28 + m * .18); FX.stepKick(P.pos, m, sat((hv - 2.5) / 4), 0); } else { sound(P.grass ? 'leaf' : 'mud', P.pos, k * (P.grass ? 1 : .9 + m * .3), rk); FX.stepKick(P.pos, m, sat((hv - 2.5) / 4), 0); } if (hv > 1.8) sound('gear', P.pos, lerp(.25, .85, rk) * (P.stance ? .4 : 1)); emit('noise', P.pos, loud, 'step'); } }
  // actions
  P.cd = Math.max(0, P.cd - dt); P.bloom = damp(P.bloom || 0, 0, 7, dt); if (P.tossT > 0 && (P.tossT -= dt) <= 0) launch(); if (P.rl) { P.rl -= dt; if (P.rl <= 0) { P.rl = 0; const n = Math.min(w.mag - P.mag[P.cur], P.res[P.cur]); P.mag[P.cur] += n; P.res[P.cur] -= n; } } const can = free && P.cd <= 0 && !P.rl && !swim && !P.climb && !P.vault && !(P.hold > .05); if (can && inp.fire && (w.auto || !P.latch)) { P.latch = true; if (w.mag) fire(w); else melee(); } if (!inp.fire) P.latch = false;
  const c = P.ctx = free ? context() : null, e = K.KeyE || inp.use; if (c && e && !P.useLock) { if (c.td) { takedown(c.td); P.useLock = true; } else if (c.hold) { P.hold += dt; if (P.hold > c.hold) { P.hold = 0; P.useLock = true; c.act(); } } else { P.useLock = true; c.act(); } } else P.hold = 0; if (!e) P.useLock = false;
  if (G.time - P.lastHit > 6 && P.hp < 100) P.hp = Math.min(100, P.hp + 6 * dt); upNades(dt); pose(dt, mx, mz, hv, armed || inp.fire, sprint); camera(dt);
}
// Smart parkour detector: probes low, mid, and high obstacle faces for kong vault, speed vault, step-up hurdle, or ledge mantle
function tryParkour(wx, wz, fx, fz, ml, sprint, sp) {
  const d = v1.set(ml > .1 ? wx : fx, 0, ml > .1 ? wz : fz).clone();
  if (d.lengthSq() < 1e-4) d.set(fx, 0, fz);
  d.normalize();
  const maxD = sprint ? 1.95 : 1.55;
  let lo = null;
  for (const hOff of [.42, .78, 1.12]) {
    const hit = raycast(v2.copy(P.pos).setY(P.pos.y + hOff), d, maxD, { terrain: false });
    if (hit && hit.b && !hit.b.round && !hit.b.tree && !hit.b.ghost) {
      if (!lo || hit.t < lo.t) lo = hit;
    }
  }
  if (!lo) return false;
  const topY = lo.b.y1, relH = topY - P.pos.y;
  if (relH < .34 || relH > 2.15) return false;
  // Reject if a solid roof/overhead blocks the vault path
  if (ceilAt(P.pos.x + d.x * (lo.t + .4), P.pos.z + d.z * (lo.t + .4), topY + .15) < topY + 1.0) return false;
  const yaw = Math.atan2(d.x, d.z);
  const handPos = P.pos.clone().addScaledVector(d, lo.t + .12).setY(topY);
  const mat = lo.b.mat || 'dirt';
  // Try vaulting OVER thin obstacles (start log, sandbags, crates, boats, low barriers)
  if (relH <= 1.38) {
    for (const extra of [1.25, 1.65, 2.0]) {
      const b = P.pos.clone().addScaledVector(d, lo.t + extra);
      const land = floorAt(b.x, b.z, topY + .35, .3, .1);
      if (land < P.pos.y + 1.2 && land > P.pos.y - 3.5 && land < topY - .22) {
        b.y = land;
        const tst = b.clone();
        pushOut(tst, .28, b.y + .5, b.y + 1.6);
        if (tst.distanceTo(b) < .55) {
          let type = 'kong', dur = sprint ? .42 : .50;
          if (relH < .58 && !sprint) { type = 'step'; dur = .42; }
          else if (relH > .92 || (sprint && Math.abs(angDiff(P.yaw, yaw)) > .25) || (relH > .78 && sprint)) { type = 'speed'; dur = sprint ? .40 : .46; }
          const h = Math.max(.32, topY - (P.pos.y + land) / 2 + (type === 'kong' ? .06 : .0));
          P.vault = { a: P.pos.clone(), b: tst, h, t: 0, dur, type, yaw, handPos, mat, relH, cover: !!lo.b.cover };
          return true;
        }
      }
    }
  }
  // Otherwise try MANTLE / STEP-UP onto top of crates, truck beds, bunker tops, docks, or walls
  if (relH >= .42 && relH <= 2.15) {
    const topSpot = P.pos.clone().addScaledVector(d, lo.t + .58);
    const land = floorAt(topSpot.x, topSpot.z, topY + .45, .3, .1);
    if (Math.abs(land - topY) < .38 && ceilAt(topSpot.x, topSpot.z, land + .2) > land + 1.2) {
      topSpot.y = land;
      const tst = topSpot.clone();
      pushOut(tst, .26, land + .5, land + 1.6);
      if (tst.distanceTo(topSpot) < .45) {
        const type = relH < .85 ? 'step' : 'mantle';
        const dur = type === 'step' ? .40 : lerp(.52, .68, sat((relH - .85) / 1.2));
        P.vault = { a: P.pos.clone(), b: tst, h: Math.max(.2, relH * .35), t: 0, dur, type, yaw, handPos, mat, relH, cover: !!lo.b.cover };
        return true;
      }
    }
  }
  return false;
}
const pSlope = { p: 0, r: 0 };
const footAdj = (T, sd, out) => sampleFoot(P.pos.x, P.pos.y, P.pos.z, P.body || 0, T, sd === 'l' ? .13 : -.13, out);
function pose(dt, mx, mz, hv, armed, sprint = false) {
  if (P.fp && !P.takedown && !P.vault && !P.climb) P.body = P.yaw;
  const s = P.sol, sw = height(P.pos.x, P.pos.z) < -1.28 && P.pos.y < -.9 ? 1 : 0;
  const c = Math.cos(P.body || 0), n = Math.sin(P.body || 0), vx = P.vel.x * c - P.vel.z * n, vz = P.vel.x * n + P.vel.z * c;
  s.root.position.copy(P.pos); s.root.rotation.y = P.body || 0;
  // Continuous aim blend (eliminates hard pop between hip, ADS, and sprint)
  const rawAim = Math.max(P.ads, armed ? .92 : 0);
  const aim = P.vault ? rawAim * .2 : P.rl ? Math.min(rawAim, .35) : rawAim;
  const land = P.land || 0; P.land = 0;
  const slope = P.stance === 2 && !sw ? sampleSlope(P.pos.x, P.pos.z, P.body || 0, pSlope) : null;
  s.pose(dt, {
    crouch: P.stance === 1 ? 1 : 0,
    prone: P.stance === 2 ? 1 : 0,
    aim: P.heal ? 0 : P.fp && armed && !sprint ? Math.max(aim, .85) : aim,
    heal: P.heal || 0,
    sprint: sprint && hv > 3.2 && !P.stance && !P.vault ? 1 : 0,
    vault: P.vault ? 1 : 0,
    vaultP: P.vault ? clamp(P.vault.t, 0, 1) : 0,
    vaultType: P.vault ? P.vault.type : '',
    vaultH: P.vault ? P.vault.relH : .75,
    land,
<<<<<<< HEAD
    want: P.takedown || P.climb || P.vault ? 0 : P.want,
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    pitch: P.pitch,
    yaw: clamp(angDiff(P.body || 0, P.yaw), -1.1, 1.1) * lerp(.55, 1, P.ads),
    vx: P.takedown || P.climb ? 0 : vx,
    vz: P.takedown || P.climb ? 0 : vz,
    air: P.ground || P.climb || P.vault ? 0 : 1,
    swim: sw,
    climb: P.climb ? 1 : 0,
    climbP: P.climbP || 0,
    use: P.hold > .05 ? 1 : 0,
    reload: P.rl ? 1 - P.rl / WPN[P.cur].rl : 0,
    slope,
    foot: P.ground && !sw && !P.climb && !P.vault ? footAdj : null
  });
  uPl.value.copy(P.pos);
}
const piv = new V3(), want = new V3(); P.eye = new V3();
export function camera(dt) { if (G.mode === 'cut' || G.freeCam) return; const cam = G.cam, w = WPN[P.cur], scope = w.scope && P.ads > .82 && !P.dead; if (P.dead) { P.sol.bonePos('spine_02', piv); piv.y += .4; } else { const eh = lerp([1.56, 1.02, .42][P.stance], 1.35, P.climb ? 1 : 0) - (P.sol.st.land || 0) * .14 + (P.sol.st.pelvG || 0) * .45; P.eh = damp(P.eh ?? eh, eh, 10, dt); piv.set(P.pos.x, P.pos.y + P.eh, P.pos.z); P.py = P.py === undefined || Math.abs(P.py - piv.y) > 2 ? piv.y : damp(P.py, piv.y, 18, dt); piv.y = P.py; if (P.depth > 1.1) piv.y = Math.max(piv.y, .42); } P.eye.copy(piv);
  const d = camDir(), sh = P.dead ? 0 : lerp(.56, .46, P.ads), rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw), D = P.dead ? 4.2 : lerp(P.stance === 2 ? 2.4 : 2.75, 1.12, P.ads); if (scope) { cam.position.copy(piv).addScaledVector(d, .15); } else { want.set(piv.x + rx * sh, piv.y + .12, piv.z + rz * sh); v1.subVectors(want, piv); let L = v1.length(); if (L > .01) { v1.divideScalar(L); const h = raycast(piv, v1, L + .15, { terrain: false, thin: true }); if (h) want.copy(piv).addScaledVector(v1, Math.max(0, h.t - .15)); } v1.copy(d).negate(); const h = raycast(want, v1, D + .25, { cam: true }); let t = h ? Math.max(.25, h.t - .22) : D; P.camD = P.camD == null ? t : t < P.camD ? damp(P.camD, t, 30, dt) : damp(P.camD, t, 6, dt); cam.position.copy(want).addScaledVector(v1, P.camD); const g = height(cam.position.x, cam.position.z) + .22; if (cam.position.y < g) cam.position.y = g; if (cam.position.y < .16 && cam.position.y > -.6) cam.position.y = .16; }
  P.fpK = damp(P.fpK || 0, !P.dead && (P.fp || (P.fpAds && P.ads > .5)) ? 1 : 0, 14, G.dt || 1 / 60);
  if (P.fpK > .001 && !scope) { const h = P.sol.P[HEAD], y = P.body || 0, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); cam.position.lerp(v2.set(P.pos.x + h.x * Math.cos(y) + h.z * Math.sin(y) + fx * .13, P.pos.y + h.y + .08, P.pos.z - h.x * Math.sin(y) + h.z * Math.cos(y) + fz * .13), P.fpK); }
  const near = P.fpK > .5 ? .04 : .1; cam.near = near;
  P.sol.root.visible = !scope && !(P.camD < .5 && !P.dead && P.fpK < .5); G.scoped = scope; const f = scope ? 11 : lerp(lerp(66, 72, sat((Math.hypot(P.vel.x, P.vel.z) - 4.5) / 2)), 44, P.ads); cam.fov = scope ? f : damp(cam.fov < 20 ? 40 : cam.fov, f, 14, dt); cam.updateProjectionMatrix(); v1.copy(cam.position).add(d); cam.up.set(0, 1, 0); cam.lookAt(v1); if (P.heal) cam.rotateX(-.3 * P.fpK * Math.sin(Math.PI * P.heal) ** .3); if (!scope && !P.dead) { const st = P.sol.st, hv = Math.hypot(P.vel.x, P.vel.z), w = P.bobW = damp(P.bobW || 0, P.ground && !P.vault && !P.climb && P.stance < 2 ? smooth(.5, 6.5, hv) * lerp(1, .25, P.ads) : 0, 6, dt), ph = st.phase * Math.PI * 2, bt = G.time * 1.45, br = (1 - w) * .0016 * (1 + (100 - P.stam) * .02); if (G.q.bob !== 0) { cam.rotateX(Math.cos(ph * 2 - .6) * .0046 * w + Math.sin(bt) * br); cam.rotateY(Math.cos(ph) * .0040 * w); P.camR = damp(P.camR || 0, clamp((st.bank || 0) * .16, -.03, .03), 5, dt); cam.rotateZ(Math.cos(ph) * .0034 * w + P.camR); } } if (P.vault) { const vp = Math.sin(clamp(P.vault.t, 0, 1) * Math.PI); if (P.vault.type === 'speed') cam.rotateZ(-vp * .068); else if (P.vault.type === 'kong') cam.rotateX(-vp * .055); else if (P.vault.type === 'mantle') cam.rotateX(vp * .042); } if (FX.shake > 0) { const q = FX.shake * FX.shake * .035, t = G.time * 38; cam.rotateX(Math.sin(t * 1.1) * q); cam.rotateY(Math.sin(t * .9 + 2) * q); cam.rotateZ(Math.sin(t * .7 + 4) * q); } if (scope) { const t = G.time - (P.shotT ?? -9); if (t < .8) cam.rotateX(.014 * Math.sin(Math.min(t * 20, Math.PI / 2)) * Math.exp(-t * 7)); cam.rotateX(Math.sin(G.time * 1.1) * .0011 * [1.6, .8, .3][P.stance]); cam.rotateY(Math.sin(G.time * .8) * .0013 * [1.6, .8, .3][P.stance]); } }
