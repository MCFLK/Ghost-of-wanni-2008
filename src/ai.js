// Tactical Enemy AI: PATROL -> INVESTIGATE -> ALERT -> COMBAT -> SEARCH
// Features: squad blackboard roles (suppress / flank / push), crossfire cover scoring,
// live frag-grenade evasion, near-miss bullet suppression, magazine reload cycles,
// velocity lead prediction, suppressive fire at LKP, officer radio coordination,
// tactical smoke throws, sector-fanned search sweeps, and whisker obstacle steering.
import * as THREE from 'three';
import { G, V3, clamp, lerp, sat, smooth, damp, angDiff, height, floorAt, pushOut, raycast, los, near, findPath, blocked, emit, on } from './core.js';
import { Soldier, sampleFoot } from './rig.js';
import { FX } from './fx.js';
import { sound } from './audio.js';
import { hurt, addNade } from './player.js';
import { inGrass } from './world.js';
import { lamps } from './structures.js';

const v1 = new V3(), v2 = new V3(), v3 = new V3(), R = Math.random;
let uid = 0;

const TYPE = {
  rifle:   { hp: 100,  look: ['cadre', 'cadre2'], sight: 64,  acc: 1.0,  gun: 'rifle',  mag: 30, rl: 2.0, name: 'Cadre' },
  heavy:   { hp: 210,  look: ['heavy'],           sight: 62,  acc: 1.18, gun: 'rifle',  mag: 40, rl: 2.5, name: 'Heavy', scale: 1.03 },
  sniper:  { hp: 90,   look: ['cadre2'],          sight: 155, acc: 1.55, gun: 'sniper', mag: 5,  rl: 2.7, still: 1, name: 'Sniper' },
  officer: { hp: 190,  look: ['officer'],         sight: 70,  acc: 1.28, gun: 'rifle',  mag: 30, rl: 1.85, name: 'Officer', smoke: 1 },
  crew:    { hp: 90,   look: ['cadre'],           sight: 54,  acc: .88,  gun: 'rifle',  mag: 24, rl: 2.2, name: 'Mortar crew' },
  boss:    { hp: 2400, look: ['commander'],       sight: 88,  acc: 1.38, gun: 'rifle',  mag: 45, rl: 1.75, name: 'Commander', boss: 1, scale: 1.04, smoke: 2 },
};

// Shared squad blackboard for coordinated fix-and-flank, officer calls, and shared LKP
const squads = new Map();
function getSquad(name) {
  let s = squads.get(name);
  if (!s) {
    s = { lkp: new V3(), lastSeen: -99, pVel: new V3(), lastP: null, lastPT: -99, cmdT: -99, shoutT: -99, smokeT: -99 };
    squads.set(name, s);
  }
  return s;
}
function touchSquad(e, pos, seenNow) {
  const s = getSquad(e.group);
  if (seenNow) {
    const dt = G.time - s.lastPT;
    if (s.lastP && dt > .05 && dt < 1.2) {
      v2.subVectors(pos, s.lastP).divideScalar(dt);
      s.pVel.lerp(v2, .35);
    }
    (s.lastP ||= new V3()).copy(pos);
    s.lastPT = G.time;
    s.lastSeen = G.time;
    s.lkp.copy(pos);
  } else if (G.time - s.lastSeen > 1.5) {
    s.lkp.copy(pos);
  }
  if (e.type === 'officer' || e.boss) s.cmdT = G.time + 10;
}
function assignRoles() {
  const byGroup = new Map();
  for (const e of G.enemies) {
    if (e.dead || e.still || e.boss || e.state !== 'COMBAT') {
      if (!e.still && !e.boss) e.role = null;
      continue;
    }
    let arr = byGroup.get(e.group);
    if (!arr) { arr = []; byGroup.set(e.group, arr); }
    arr.push(e);
  }
  const P = G.player;
  for (const arr of byGroup.values()) {
    if (arr.length === 1) {
      arr[0].role = arr[0].hp < arr[0].max * .45 ? 'suppress' : 'flank';
      continue;
    }
    // Sort closest healthy shooters for suppressor/pusher, agile riflemen for flanks
    arr.sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos));
    let nFlank = 0, nSupp = 0;
    const maxFlank = Math.max(1, Math.min(2, Math.floor(arr.length * .45)));
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (e.type === 'heavy') {
        e.role = i === 0 && e.hp > e.max * .5 ? 'push' : 'suppress';
        if (e.role === 'suppress') nSupp++;
      } else if (e.type === 'officer') {
        e.role = e.hp < e.max * .5 ? 'suppress' : 'push';
        if (e.role === 'suppress') nSupp++;
      } else if (e.supp > .5 || e.hp < e.max * .42) {
        e.role = 'suppress';
        nSupp++;
      } else if (nSupp === 0) {
        e.role = 'suppress';
        nSupp++;
      } else if (nFlank < maxFlank && (e.flank || i >= arr.length - maxFlank)) {
        e.role = 'flank';
        nFlank++;
      } else {
        e.role = i < 2 ? 'push' : 'suppress';
      }
    }
  }
}

export function spawn(type, x, z, o = {}) {
  const t = TYPE[type];
  const s = new Soldier(o.look || t.look[uid % t.look.length], (t.scale || 1) * (.97 + (uid * 37 % 10) * .006));
  const y = o.y ?? floorAt(x, z, height(x, z) + .5);
  s.hold(t.gun);
  s.root.visible = false;
  G.scene.add(s.root);
  const e = {
    id: uid++, type, t, sol: s, pos: new V3(x, y, z), yaw: o.yaw ?? R() * 6.28,
    hp: t.hp * (o.hpk || 1), max: t.hp * (o.hpk || 1),
    state: 'PATROL', wp: (o.wp || [[x, z]]).map(p => ({ x: p[0], z: p[1] })), wi: 0, wait: R() * 3,
    sus: 0, last: new V3(x, y, z), seen: -99, group: o.group || 'free', home: new V3(x, y, z),
    still: o.still ?? t.still, boss: t.boss, fire: .8 + R() * .6, burst: 0,
    ammo: t.mag, mag: t.mag, reloadT: 0, reloadDur: t.rl,
    vel: new V3(), path: null, tick: R() * .2, st: 0, cr: 0, aim: 0,
    flank: uid % 2 === 0, role: null, side: uid % 2 ? 1 : -1,
    supp: 0, hitN: 0, hitT: -99, evade: null, evadeCd: 0,
    smokeLeft: t.smoke || (type === 'rifle' && uid % 5 === 0 ? 1 : 0),
    nade: type === 'crew' || type === 'sniper' ? 0 : 1,
    pitch: 0, o, arena: o.arena, leash: o.leash,
  };
  e.name = o.name || t.name;
  e.icon = new THREE.Sprite(iconMat());
  e.icon.visible = false;
  e.icon.scale.setScalar(.42);
  G.scene.add(e.icon);
  G.enemies.push(e);
  return e;
}

let IC;
const iconMat = () => {
  IC ||= ['?', '!'].map((t, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.font = '800 50px system-ui,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.7)';
    x.strokeText(t, 32, 34);
    x.fillStyle = i ? '#ff5a44' : '#ffd25e';
    x.fillText(t, 32, 34);
    const q = new THREE.CanvasTexture(c);
    q.colorSpace = THREE.SRGBColorSpace;
    return q;
  });
  return new THREE.SpriteMaterial({ map: IC[0], transparent: true, depthTest: false, fog: false, sizeAttenuation: true, toneMapped: false });
};

export const group = n => G.enemies.filter(e => e.group === n);
export const alive = n => G.enemies.reduce((s, e) => s + (e.group === n && !e.dead ? 1 : 0), 0);
export function clearGroup(n) {
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (n === '*' || e.group === n || (typeof n === 'function' && n(e))) {
      e.sol.dispose();
      G.scene.remove(e.icon);
      e.icon.material.dispose();
      G.enemies.splice(i, 1);
    }
  }
  if (n === '*') squads.clear();
  else if (typeof n === 'string' && !G.enemies.some(e => e.group === n)) squads.delete(n);
}

// ---------------------------------------------------------------- damage
const segS = (o, d, a, b, r, max) => {
  const u = v1.subVectors(b, a), w = v2.subVectors(o, a), A = 1, B = d.dot(u), C = u.dot(u) || 1e-6, D = d.dot(w), E = u.dot(w), den = A * C - B * B;
  let s = den > 1e-6 ? clamp((E * A - B * D) / den, 0, 1) : 0, t = Math.max(0, B * s - D);
  s = clamp((B * t + E) / C, 0, 1); t = Math.max(0, B * s - D);
  const px = o.x + d.x * t - a.x - u.x * s, py = o.y + d.y * t - a.y - u.y * s, pz = o.z + d.z * t - a.z - u.z * s, q = px * px + py * py + pz * pz;
  return q < r * r && t < max ? Math.max(0, t - Math.sqrt(r * r - q)) : -1;
};

const b1 = new V3(), b2 = new V3(), b3 = new V3();
export function hitEnemy(o, d, max) {
  let best = null, bt = max;
  for (const e of G.enemies) {
    if (e.dead || !e.sol.root.visible) continue;
    v3.subVectors(e.pos, o);
    const al = v3.dot(d);
    if (al < -2 || al > bt + 2 || v3.lengthSq() - al * al > 6) continue;
    const s = e.sol;
    s.bonePos('head', b1); b1.y += .05; b3.copy(b1).y += .09;
    let t = segS(o, d, b1, b3, .115, bt);
    if (t >= 0) { bt = t; best = { e, t, part: 'head' }; continue; }
    s.bonePos('pelvis', b1); s.bonePos('neck_01', b2);
    t = segS(o, d, b1, b2, .215, bt);
    if (t >= 0) { bt = t; best = { e, t, part: 'body' }; }
    for (const k of ['l', 'r']) {
      s.bonePos('thigh_' + k, b1); s.bonePos('foot_' + k, b2);
      t = segS(o, d, b1, b2, .10, bt);
      if (t >= 0 && t < bt) { bt = t; best = { e, t, part: 'leg' }; }
    }
  }
  return best;
}

export function hurtEnemy(e, dmg, o = {}) {
  if (e.dead || e.immune || (e.shield || 0) > G.time) return;
  const calm = e.state === 'PATROL' || e.state === 'INVESTIGATE' || e.state === 'SEARCH';
  if (calm && !e.boss && o.by === 'player') dmg *= 2;
  if (e.boss && o.head) dmg *= .55;
  e.hp -= dmg;
  e.sol.st.hit = 1;
  e.flinch = .22;
  if (G.time - e.hitT < 3.2) e.hitN = (e.hitN || 0) + 1;
  else e.hitN = 1;
  e.hitT = G.time;
  e.supp = Math.min(1, (e.supp || 0) + .55);

  if (e.hp > 0) {
    if (o.from) {
      e.last.copy(o.from);
      touchSquad(e, o.from, false);
    }
    if (e.state !== 'COMBAT') {
      e.seen = G.time - 1;
      e.delay = calm ? .32 + R() * .32 : 0;
      go(e, 'COMBAT');
      radio(e, e.type === 'officer' ? 72 : 48);
    } else if (e.hitN >= 2 && !e.still && !e.boss) {
      // Force immediate reposition when pinned/taking repeated hits in current spot
      e.gt = 0;
      e.cover = null;
      e.hitN = 0;
    }
    if (e.boss) emit('boss', e);
    return;
  }

  e.dead = true; e.hp = 0; e.icon.visible = false;
<<<<<<< HEAD
  e.sol.ragdoll(o.dir ? o.dir : new V3(), o.at, { blast: !!o.blast, quiet: !!(o.quiet || o.silent) });
=======
  const imp = (o.dir ? o.dir.clone().multiplyScalar(o.blast ? 8 : 2.6) : new V3()).add(new V3(0, o.blast ? 5 : .4, 0));
  e.sol.ragdoll(imp, o.at);
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
  e.deadT = G.time;
  G.bodies.push(e);
  if (o.by === 'player') { G.player.stats.kills++; if (o.head) G.player.stats.heads++; }
  if (!o.silent) { sound('thud', e.pos); emit('noise', e.pos, o.quiet ? 7 : 14, 'body'); }
  emit('killed', e, o);
}

export function blast(p, r, dmg, by) {
  FX.explode(p, r);
  for (const e of G.enemies) {
    if (e.dead) continue;
    const c = v3.copy(e.pos); c.y += .9;
    const d = c.distanceTo(p);
    if (d > r) continue;
    const o = p.clone(); o.y += .35;
    const k = los(o, c, { terrain: false }) ? 1 : .28;
    hurtEnemy(e, dmg * (1 - d / r) ** .7 * k * (by === 'enemy' ? .5 : 1), {
      from: by === 'player' ? G.player.pos : null,
      dir: c.clone().sub(p).normalize(),
      blast: 1, by,
    });
  }
  const P = G.player, c = v3.copy(P.pos); c.y += .8;
  const d = c.distanceTo(p);
  if (d < r) {
    const o = p.clone(); o.y += .35;
    hurt(dmg * .52 * (1 - d / r) * (los(o, c, { terrain: false }) ? 1 : .22), p, 'blast');
  }
  emit('blast', p, r, by);
  emit('noise', p, 240, 'boom');
}

// ---------------------------------------------------------------- senses & suppression
export function visibility() {
  const P = G.player, e = G.env;
  let v = [1, .60, .30][P.stance];
  if (P.grass && P.stance) v *= P.stance === 2 ? .15 : .25;
  const s = Math.hypot(P.vel.x, P.vel.z);
  v *= s > 4.5 ? 1.32 : s < .3 ? .80 : 1;
  let lit = 0;
  for (const l of lamps) if (l.on) {
    const d = l.pos.distanceTo(P.pos);
    if (d < l.dist * .8) {
      if (l.dir) {
        v1.subVectors(P.pos, l.pos).normalize();
        if (v1.dot(l.dir) < .72) continue;
        lit = Math.max(lit, 1);
      } else if (l.int > 4) lit = Math.max(lit, .55 * (1 - d / l.dist / .8));
    }
  }
  P.lit = lit;
  const dark = lerp(1, .42 + .75 * lit, e.night);
  if (G.time - (P.shotT ?? -9) < .35 && P.cur !== 'pistol' && P.cur !== 'knife') v = Math.max(v, 1.25);
  return P.vis = v * dark * lerp(1, .72, e.rain) * clamp(1.12 - e.fd * 42, .5, 1);
}

// Near-miss bullet suppression: shots whizzing close make enemies duck, flinch, and whip around
on('bulletLine', (a, b, from, quiet) => {
  if (G.mode !== 'play') return;
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const ab2 = abx * abx + aby * aby + abz * abz;
  if (ab2 < .01) return;
  for (const e of G.enemies) {
    if (e.dead || e.grab) continue;
    const cx = e.pos.x, cy = e.pos.y + 1.15, cz = e.pos.z;
    const t = clamp(((cx - a.x) * abx + (cy - a.y) * aby + (cz - a.z) * abz) / ab2, 0, 1);
    const dx = cx - (a.x + abx * t), dy = cy - (a.y + aby * t), dz = cz - (a.z + abz * t);
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 7.8) continue;
    const strength = clamp(1 - Math.sqrt(d2) / 2.8, .15, 1);
    e.supp = Math.min(1, (e.supp || 0) + strength * (quiet ? .4 : .65));
    e.flinch = Math.max(e.flinch || 0, .1 + strength * .16);
    if (e.state === 'PATROL' || e.state === 'INVESTIGATE') {
      e.last.copy(from);
      e.sus = Math.max(e.sus, quiet ? .55 : .75);
      go(e, 'INVESTIGATE');
    } else if (e.state === 'SEARCH') {
      e.last.copy(from);
      go(e, 'ALERT');
    } else if (e.state === 'COMBAT' && !e.boss && strength > .55 && e.cover && R() < .45) {
      e.peek = 0; // duck behind cover momentarily
    }
  }
});

on('noise', (p, r, kind) => {
  if (G.mode !== 'play') return;
  r *= kind === 'gun' || kind === 'boom' ? 1 : lerp(1, .75, G.env.rain);
  for (const e of G.enemies) {
    if (e.dead || e.grab) continue;
    const d = e.pos.distanceTo(p);
    if (d > r) continue;
    const nearK = 1 - d / r;
    if (e.state === 'COMBAT') {
      if (G.time - e.seen > 1.8) { e.last.copy(p); touchSquad(e, p, false); }
      continue;
    }
    const loud = kind === 'gun' && r > 60;
    if ((loud && d < 105) || (kind === 'boom' && d < 72)) {
      e.last.copy(p).add(v1.set((R() - .5) * d * .22, 0, (R() - .5) * d * .22));
      touchSquad(e, e.last, false);
      if (e.state !== 'SEARCH') {
        go(e, 'SEARCH');
        e.sus = Math.max(e.sus, d < 50 ? .75 : .5);
        e.seen = G.time - 2.5;
        if (d < 50) radio(e, e.type === 'officer' ? 68 : 44);
      }
    } else {
      e.last.copy(p).add(v1.set((R() - .5) * d * .2, 0, (R() - .5) * d * .2));
      e.sus = Math.max(e.sus, .34 + nearK * .35);
      if (e.state === 'PATROL') go(e, 'INVESTIGATE');
      else if (e.state === 'INVESTIGATE') { e.path = null; e.st = 0; }
    }
  }
});

export function radio(e, r) {
  const s = getSquad(e.group);
  const boost = e.type === 'officer' || e.boss ? 1.45 : 1;
  const rg = r * boost;
  let called = 0;
  for (const o of G.enemies) {
    if (o === e || o.dead || o.grab || o.state === 'COMBAT') continue;
    const sameGroup = o.group === e.group;
    if (o.pos.distanceTo(e.pos) < (sameGroup ? rg * 1.25 : rg)) {
      o.last.copy(e.last);
      o.seen = G.time - 1.2;
      o.delay = .25 + R() * .75;
      go(o, 'COMBAT');
      called++;
    }
  }
  if (called > 0 && G.time - s.shoutT > 4.5 && e.pos.distanceTo(G.player.pos) < 85) {
    s.shoutT = G.time;
    sound('shout', e.pos);
  }
}

const headOf = P => v3.set(P.pos.x, P.pos.y + [1.45, .95, .35][P.stance], P.pos.z);

function look(e) {
  const P = G.player;
  if (P.dead) return 0;
  const d = e.pos.distanceTo(P.pos);
  const hot = e.state === 'COMBAT' || e.state === 'ALERT';
  let rg = e.t.sight * P.vis * (hot ? 1.65 : e.state === 'PATROL' ? 1 : 1.25);
  if (d < 2.8) rg = Math.max(rg, 3.2);
  if (d > rg) return 0;
  const a = Math.abs(angDiff(e.yaw + e.sol.st.yaw * .5, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z)));
  const cone = hot ? 1.85 : e.state === 'PATROL' ? lerp(1.05, .76, G.env.night * .6 + G.env.rain * .4) : 1.25;
  if (a > cone && d > 1.8) return 0;
  const eye = v1.set(e.pos.x, e.pos.y + (e.cr > .5 && !e.peek ? 1.0 : 1.6), e.pos.z).clone();
  const h = headOf(P).clone();
  if (!los(eye, h)) {
    h.y -= .5;
    if (P.stance === 2 || !los(eye, h)) return 0;
  }
  return clamp(1.18 - d / rg, .14, 1) * (a < .55 ? 1.3 : .82);
}

// ---------------------------------------------------------------- state machine
export function go(e, s) {
  if (e.state === s) return;
  const p = e.state;
  e.prev = p; e.state = s; e.st = 0; e.path = null; e.goal = null; e.cover = null; e.peek = 0;
  if (s === 'ALERT') {
    sound('alert');
    e.sus = Math.max(e.sus, .85);
  }
  if (s === 'INVESTIGATE' && G.mode === 'play' && e.pos.distanceTo(G.player.pos) < 60) sound('susp');
  if (s === 'COMBAT') {
    e.sus = 1;
    const sq = getSquad(e.group);
    if (G.time - sq.shoutT > 3.2 && R() < .72) { sq.shoutT = G.time; sound('shout', e.pos); }
  }
  if (s === 'PATROL') { e.sus = 0; e.supp = 0; e.hitN = 0; e.role = null; }
  emit('ai', e, p, s);
}

function nearDangerNade(x, z, r = 8.2) {
  const list = G.nades;
  if (!list || !list.length) return false;
  for (const n of list) {
<<<<<<< HEAD
    if (n.k !== 'frag' || n.wait > 0) continue;
=======
    if (n.k !== 'frag') continue;
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    const dx = x - n.m.position.x, dz = z - n.m.position.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

// Check for live frag grenade right near enemy and trigger radial sprint evasion
function checkGrenadeEvade(e) {
  const list = G.nades;
  if (!list || !list.length || e.still || e.evadeCd > 0) return false;
  for (const n of list) {
<<<<<<< HEAD
    if (n.k !== 'frag' || n.wait > 0) continue;
=======
    if (n.k !== 'frag') continue;
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    const p = n.m.position;
    const dx = e.pos.x - p.x, dz = e.pos.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 8.5 && Math.abs(e.pos.y - p.y) < 3.5) {
      const a = d > .2 ? Math.atan2(dx, dz) + (R() - .5) * .6 : R() * 6.28;
      const gx = e.pos.x + Math.sin(a) * 10, gz = e.pos.z + Math.cos(a) * 10;
      e.evade = { x: gx, z: gz, t: 1.9 };
      e.evadeCd = 2.6;
      e.cover = null; e.goal = null; e.path = null;
      if (e.state !== 'COMBAT') go(e, 'ALERT');
      const sq = getSquad(e.group);
      if (G.time - sq.shoutT > 1.8) { sq.shoutT = G.time; sound('shout', e.pos); }
      return true;
    }
  }
  return false;
}

function pickCover(e, from, preferFlank = false) {
  let best = null, bs = 1e9;
  const fAng = Math.atan2(e.pos.x - from.x, e.pos.z - from.z);
  near(e.pos.x, e.pos.z, 21, b => {
    const hgt = b.y1 - Math.max(b.y0, e.pos.y);
    if (hgt < .7 || b.y0 > e.pos.y + .5 || b.ghost || (b.round && b.hx < .24) || Math.abs(b.y0 - e.pos.y) > 2.5) return;
    const dx = b.x - from.x, dz = b.z - from.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    const u = Math.abs(ux * b.c - uz * b.s), w = Math.abs(ux * b.s + uz * b.c);
    const ext = b.round ? b.hx : Math.min(b.hx / (u + 1e-3), b.hz / (w + 1e-3));
    const x = b.x + ux * (ext + .65), z = b.z + uz * (ext + .65);
    const D = Math.hypot(x - from.x, z - from.z);
    if (D < 6.5 || (e.leash && Math.hypot(x - e.home.x, z - e.home.z) > e.leash)) return;
    if (nearDangerNade(x, z, 8.2)) return;
    if (blocked(x, z, height(x, z))) return;

    const myDist = Math.hypot(x - e.pos.x, z - e.pos.z);
    const idealD = e.role === 'push' ? 14 : e.role === 'flank' ? 18 : 26;
    let c = myDist * .85 + Math.abs(D - idealD) * .42 + (hgt > 1.7 ? 2.5 : 0) + R() * 2.4;

    // Reward low crouch cover slightly when suppressing, tall cover when badly hurt
    if (e.hp < e.max * .45 && hgt >= 1.55) c -= 3.5;

    // Reward crossfire spread relative to other squadmates
    for (const o of G.enemies) {
      if (o === e || o.dead || o.group !== e.group) continue;
      if (o.cover) {
        const od = Math.hypot(o.cover.x - x, o.cover.z - z);
        if (od < 2.8) c += 36;
        else if (od < 5.5) c += 9;
        // Crossfire angular bonus
        const oAng = Math.atan2(o.cover.x - from.x, o.cover.z - from.z);
        const sAng = Math.atan2(x - from.x, z - from.z);
        const sep = Math.abs(angDiff(oAng, sAng));
        if (sep > .55 && sep < 1.9) c -= 4.5;
      }
    }

    // Flankers prefer spots shifted sideways relative to current line
    if (preferFlank) {
      const sAng = Math.atan2(x - from.x, z - from.z);
      const turn = angDiff(fAng, sAng) * e.side;
      if (turn > .35 && turn < 1.8) c -= 7;
    }

    if (c < bs) { bs = c; best = { x, z, h: hgt }; }
  });
  return best;
}

function moveTo(e, g, sp, dt) {
  if (e.still) { e.want = 0; return true; }
  const d = Math.hypot(g.x - e.pos.x, g.z - e.pos.z);
  if (d < .6) { e.want = 0; return true; }
  if (!e.path || !e.pg || Math.hypot(e.pg.x - g.x, e.pg.z - g.z) > 2.6 || e.stuck > .85) {
    if ((e.pt || 0) <= G.time) {
      e.pt = G.time + .45 + R() * .35;
      e.path = findPath(e.pos, { x: g.x, z: g.z });
      e.pg = { x: g.x, z: g.z };
      e.stuck = 0;
    }
  }
  let p = e.path?.[0] || g;
  if (e.path && Math.hypot(p.x - e.pos.x, p.z - e.pos.z) < .55) {
    e.path.shift();
    if (!e.path.length) {
      e.path = null;
      if (d > 18) { e.pt = 0; return false; }
      e.want = 0;
      return true;
    }
    p = e.path[0];
  }
  let dx = p.x - e.pos.x, dz = p.z - e.pos.z;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l; dz /= l;

  // Local whisker avoidance so enemies slide smoothly around trees, crates, and corners
  if ((e.stuck || 0) > .22) {
    const side = e.side || (e.id % 2 ? 1 : -1);
    const sx = -dz * side, sz = dx * side;
    if (!blocked(e.pos.x + sx * 1.1, e.pos.z + sz * 1.1, e.pos.y)) {
      dx = dx * .35 + sx * .94;
      dz = dz * .35 + sz * .94;
      const nl = Math.hypot(dx, dz) || 1;
      dx /= nl; dz /= nl;
    } else {
      e.side = -side;
    }
  }
  e.dirx = dx; e.dirz = dz;
  e.want = sp;
  return false;
}

function shoot(e, dt, suppressLkp = false) {
  const P = G.player;
  const sq = getSquad(e.group);
  const sn = e.t.gun === 'sniper';

  // Magazine reload cycle
  if (e.reloadT > 0) {
    e.reloadT -= dt;
    e.sol.st.reload = 1 - clamp(e.reloadT / e.reloadDur, 0, 1);
    if (e.reloadT <= 0) {
      e.reloadT = 0;
      e.ammo = e.mag;
      e.sol.st.reload = 0;
      e.fire = .25 + R() * .2;
    }
    return;
  }

  e.fire -= dt;
  if (e.fire > 0 || e.flinch > 0 || (e.delay || 0) > 0) return;

  if (e.ammo <= 0) {
    e.reloadT = e.reloadDur;
    e.burst = 0;
    if (e.pos.distanceTo(P.pos) < 35) sound('click', e.pos, .6);
    return;
  }

  const tgtBase = suppressLkp ? sq.lkp : headOf(P);
  const d = e.pos.distanceTo(tgtBase);
  const officerBuff = G.time < sq.cmdT ? 1.14 : 1;

  if (e.burst <= 0) {
    if (sn) e.burst = 1;
    else if (e.boss) e.burst = 5 + (R() * 4 | 0);
    else if (suppressLkp || e.role === 'suppress') e.burst = 4 + (R() * 4 | 0);
    else if (d < 16) e.burst = 4 + (R() * 3 | 0);
    else if (d < 38) e.burst = 3 + (R() * 2 | 0);
    else e.burst = 2 + (R() * 2 | 0);
  }
  e.burst--;
  e.ammo--;

  const cadence = sn ? (2.3 + R() * 1.2) : (e.boss ? .48 : e.role === 'suppress' ? .62 : .72) + R() * .95 + d * .007;
  e.fire = e.burst > 0 ? (suppressLkp ? .13 : .105) : cadence / (officerBuff > 1 ? 1.12 : 1);
  e.sol.st.rec = 1;

  const mz = e.sol.muzzle(new V3());
  const tgt = tgtBase.clone();
  if (!suppressLkp) {
    tgt.y -= .15;
    // Slight velocity lead prediction for skilled shooters (officers, snipers, boss)
    if (sn || e.type === 'officer' || e.boss) {
      const leadT = clamp(d / (sn ? 260 : 180), 0, .42);
      tgt.x += P.vel.x * leadT * .65;
      tgt.z += P.vel.z * leadT * .65;
    }
  } else {
    tgt.y = Math.max(tgt.y, floorAt(tgt.x, tgt.z, tgt.y) + .85);
  }

  const settle = sat((G.time - (e.vis0 || G.time)) / (sn ? 1.2 : 1.4));
  const suppPen = lerp(1, .52, e.supp || 0);
  let c = 0;
  if (!suppressLkp) {
    c = clamp(.64 - d / 108, .06, .62) * e.t.acc * officerBuff * suppPen * lerp(.35, 1, settle) *
      [1, .70, .46][P.stance] * (Math.hypot(P.vel.x, P.vel.z) > 4.5 ? .54 : 1) *
      (P.grass && P.stance ? .68 : 1) * lerp(1, .8, G.env.rain) * (G.q.diff || 1);
    if (sn) c = clamp(.76 - d / 400, .2, .72) * suppPen * settle * (Math.hypot(P.vel.x, P.vel.z) > 4.5 ? .48 : 1);
  }

  const clear = !suppressLkp && los(mz, tgt);
  const hit = clear && R() < c;
  if (!hit) {
    const m = suppressLkp ? (.65 + d * .045) : (d * .032 + .32 + (e.supp || 0) * .8);
    const a = R() * 6.28;
    tgt.x += Math.cos(a) * m;
    tgt.y += (R() - .32) * m;
    tgt.z += Math.sin(a) * m;
  }

  const dr = tgt.clone().sub(mz).normalize();
  FX.muzzle(mz, dr);
  sound(sn ? 'sniper' : 'rifle', mz);
  const w = hit ? null : raycast(mz, dr, 260);
  const end = hit ? tgt : mz.clone().addScaledVector(dr, w ? w.t : 260);
  FX.tracer(mz, end, 0);

  if (hit) hurt(sn ? 38 : e.boss ? 10 : 8 + R() * 4, e.pos, 'shot');
  else {
    if (w) FX.impact(end, dr.clone().negate(), end.y < 0 ? 'water' : w.b?.mat || 'dirt');
    if (end.distanceTo(P.pos) < 9.5 || d < 60) sound('snap', v1.copy(P.pos).addScaledVector(dr, -2));
  }
  e.shotT = G.time;
}

const face = (e, x, z, k, dt) => {
  e.yaw += angDiff(e.yaw, Math.atan2(x - e.pos.x, z - e.pos.z)) * (1 - Math.exp(-k * dt));
};

function think(e, dt) {
  const P = G.player;
  const sq = getSquad(e.group);
  e.st += dt;
  e.want = 0;
  let cr = 0, aim = 0, faceM = true;
  e.delay = Math.max(0, (e.delay || 0) - dt);
  e.flinch = Math.max(0, (e.flinch || 0) - dt);
  e.evadeCd = Math.max(0, (e.evadeCd || 0) - dt);
  e.supp = Math.max(0, (e.supp || 0) - dt * .26);

  // Periodic vision & fallen-body scan
  e.tick -= dt;
  if (e.tick < 0) {
    e.tick = .11 + R() * .05;
    e.see = look(e);
    if (e.see) {
      if (!e.vis0) e.vis0 = G.time;
      touchSquad(e, P.pos, true);
    } else if (G.time - e.seen > 1) e.vis0 = 0;

    if ((e.state === 'PATROL' || e.state === 'INVESTIGATE') && !e.see) {
      for (const b of G.bodies) {
        if (!e.known?.has(b.id) && G.time - b.deadT < 260 && b.pos.distanceTo(e.pos) < 19 &&
            Math.abs(angDiff(e.yaw, Math.atan2(b.pos.x - e.pos.x, b.pos.z - e.pos.z))) < 1.05 &&
            los(v1.copy(e.pos).setY(e.pos.y + 1.6).clone(), v2.copy(b.pos).setY(b.pos.y + .5).clone())) {
          (e.known ||= new Set()).add(b.id);
          e.last.copy(b.pos);
          touchSquad(e, b.pos, false);
          go(e, 'SEARCH');
          for (const o of G.enemies) if (o !== e && !o.dead && o.pos.distanceTo(e.pos) < 32) {
            (o.known ||= new Set()).add(b.id);
            if (o.state === 'PATROL') { o.last.copy(b.pos); go(o, 'SEARCH'); }
          }
          break;
        }
      }
    }
  }

  // Top-priority: dive/sprint away from incoming live frag grenades
  if (!e.evade) checkGrenadeEvade(e);
  if (e.evade) {
    e.evade.t -= dt;
    cr = 0; aim = 0;
    const done = moveTo(e, e.evade, 5.1, dt);
    if (done || e.evade.t <= 0) {
      e.evade = null;
      e.gt = 0;
      e.cover = null;
    }
  }

  const S = e.state;
  if (e.see) {
    const gain = e.see * dt * (S === 'PATROL' ? .9 : S === 'INVESTIGATE' ? 1.3 : 2.5) * (e.pos.distanceTo(P.pos) < 7.5 ? 3.2 : 1);
    e.sus = Math.min(1, e.sus + Math.min(gain * .55, dt * 1.6));
    e.last.copy(P.pos);
  } else if (S === 'PATROL' || S === 'INVESTIGATE') {
    e.sus = Math.max(0, e.sus - dt * .12);
  }

  if (e.evade) {
    // keep running out of blast radius this tick
  } else if (S === 'PATROL') {
    const w = e.wp[e.wi];
    if (e.wait > 0) {
      e.wait -= dt;
      if (e.wp.length < 2 || e.still) {
        e.lookT = (e.lookT || 0) - dt;
        if (e.lookT < 0) { e.lookT = 2.6 + R() * 3.8; e.ly = (e.o.yaw ?? e.yaw) + (R() - .5) * (e.o.arc ?? 1.8); }
      } else if (e.ly === undefined || (e.lookT = (e.lookT || 0) - dt) < 0) {
        e.lookT = 1.6; e.ly = e.yaw + (R() - .5) * 1.6;
      }
      e.yaw += angDiff(e.yaw, e.ly ?? e.yaw) * (1 - Math.exp(-1.8 * dt));
      if (e.wait <= 0 && (e.wp.length < 2 || e.still)) e.wait = 4.5;
    } else if (moveTo(e, w, 1.25, dt)) {
      e.wi = (e.wi + 1) % e.wp.length;
      e.wait = e.wp.length > 1 ? 2 + R() * 3.2 : 5.5;
      e.ly = undefined;
    }
    if (e.sus > .36) go(e, 'INVESTIGATE');
  } else if (S === 'INVESTIGATE') {
    aim = .5;
    if (e.st < .75) {
      face(e, e.last.x, e.last.z, 5.5, dt);
      faceM = false;
    } else if (e.still || moveTo(e, e.last, 1.75, dt)) {
      e.idle = (e.idle || 0) + dt;
      e.yaw += Math.sin(G.time * .95 + e.id) * dt * .95;
      if (e.idle > 4.6) { e.idle = 0; go(e, 'PATROL'); }
    } else if (e.supp > .25) {
      cr = 1;
    }
    if (e.st > 26) go(e, 'PATROL');
    if (e.sus >= 1) go(e, 'ALERT');
  } else if (S === 'ALERT') {
    aim = 1;
    cr = e.supp > .45 ? 1 : 0;
    face(e, e.last.x, e.last.z, 12, dt);
    faceM = false;
    if (e.st > .48) {
      if (!e.see && e.st > 1.35) go(e, 'SEARCH');
      else if (e.see) {
        e.seen = G.time;
        touchSquad(e, P.pos, true);
        go(e, 'COMBAT');
        radio(e, e.type === 'officer' ? 72 : 50);
      }
    }
  } else if (S === 'COMBAT') {
    const t = e.see ? P.pos : (G.time - sq.lastSeen < 5 ? sq.lkp : e.last);
    const d = e.pos.distanceTo(t);
    if (e.see) e.seen = G.time;
    const lost = G.time - e.seen;
    aim = e.reloadT > 0 ? .25 : 1;
    if (e.boss) boss(e, dt);

    // Low-HP or officer tactical smoke concealment
    if (e.smokeLeft > 0 && !e.boss && G.time - sq.smokeT > 16 && (e.hp < e.max * .5 || (e.type === 'officer' && lost > 2.2)) && d > 10 && d < 42) {
      e.smokeLeft--;
      sq.smokeT = G.time;
      e.sol.st.toss = 1;
      const mid = v1.lerpVectors(e.pos, t, .38);
      FX.smokeNade(mid.clone().setY(height(mid.x, mid.z)));
      sound('shout', e.pos);
    }

    if (!e.still) {
      if (!e.goal || (e.gt -= dt) < 0) {
        e.gt = e.role === 'flank' ? 3.2 + R() * 2.5 : 3.8 + R() * 3.5;
        e.cover = null;
        if (e.role === 'flank' && !e.boss && lost < 8.5 && R() < .72) {
          const c = pickCover(e, t, true);
          if (c && c.h >= .7 && Math.hypot(c.x - e.pos.x, c.z - e.pos.z) > 4.5) {
            e.cover = c; e.goal = c; e.gk = 'flank';
          } else {
            const a = Math.atan2(e.pos.x - t.x, e.pos.z - t.z) + e.side * (.95 + R() * .55);
            const q = clamp(d * .72, 8.5, 22);
            e.goal = { x: t.x + Math.sin(a) * q, z: t.z + Math.cos(a) * q };
            e.gk = 'flank';
          }
        } else if (e.role === 'push' && !e.boss && d > 11 && R() < .68) {
          const c = pickCover(e, t, false);
          if (c && Math.hypot(c.x - t.x, c.z - t.z) < d + 2) {
            e.cover = c; e.goal = c; e.gk = 'cover';
          } else {
            const a = Math.atan2(e.pos.x - t.x, e.pos.z - t.z) + e.side * .35;
            const q = Math.max(9, d - 9);
            e.goal = { x: t.x + Math.sin(a) * q, z: t.z + Math.cos(a) * q };
            e.gk = 'push';
          }
        } else {
          const c = pickCover(e, t, false);
          if (c) { e.cover = c; e.goal = c; e.gk = 'cover'; }
          else {
            const a = R() * 6.28, q = 4 + R() * 6, ad = d > 38 ? 9 : 0;
            e.goal = { x: e.pos.x + Math.cos(a) * q + (t.x - e.pos.x) / (d || 1) * ad, z: e.pos.z + Math.sin(a) * q + (t.z - e.pos.z) / (d || 1) * ad };
            e.gk = 'move';
          }
        }
        if (e.leash && Math.hypot(e.goal.x - e.home.x, e.goal.z - e.home.z) > e.leash) {
          e.goal = { x: lerp(e.home.x, e.goal.x, .5), z: lerp(e.home.z, e.goal.z, .5) };
        }
        if (blocked(e.goal.x, e.goal.z, height(e.goal.x, e.goal.z)) || nearDangerNade(e.goal.x, e.goal.z, 8)) {
          e.goal = { x: e.pos.x, z: e.pos.z };
        }
      }

      const moveSp = e.reloadT > 0 ? 3.2 : e.gk === 'flank' ? 4.55 : e.gk === 'push' ? 3.9 : 3.7;
      const at = moveTo(e, e.goal, moveSp, dt);
      if (at && e.cover) {
        if (e.reloadT > 0 || e.supp > .68) {
          // Stay tucked in cover while reloading or under heavy fire
          e.peek = 0;
          cr = 1;
        } else {
          const cycle = (G.time * .58 + e.id * .37) % 1;
          e.peek = cycle > .40;
          cr = e.cover.h < 1.45 ? (e.peek ? 0 : 1) : (e.hp < e.max * .4 ? 1 : 0);
          if (e.cover.h >= 1.45 && e.peek) {
            const a = Math.atan2(t.x - e.pos.x, t.z - e.pos.z) + e.side * 1.57;
            const gx = e.cover.x + Math.sin(a) * .92, gz = e.cover.z + Math.cos(a) * .92;
            const ddx = gx - e.pos.x, ddz = gz - e.pos.z, dl = Math.hypot(ddx, ddz);
            if (dl > .18 && !blocked(gx, gz, e.pos.y)) {
              e.dirx = ddx / dl; e.dirz = ddz / dl; e.want = 1.35;
            }
          }
        }
      } else if (at) {
        e.peek = e.reloadT <= 0;
        cr = e.reloadT > 0 || e.supp > .5 || e.id % 2 ? 1 : 0;
      } else {
        e.peek = e.reloadT <= 0;
        if (e.reloadT > 0) cr = 1;
      }

      // Throw frag grenades to flush player out of cover when LOS is broken
      if (lost > 2.2 && e.nade > 0 && !e.boss && d > 9.5 && d < 28 && R() < dt * .16) {
        e.nade--;
        e.sol.st.toss = 1;
        const h = v1.subVectors(t, e.pos), T = 1.32;
<<<<<<< HEAD
        addNade(e.pos.clone().add(new V3(0, 1.7, 0)), new V3(h.x / T, h.y / T + 5.5 * T, h.z / T), 'frag', 3.2, e);
=======
        addNade(e.pos.clone().add(new V3(0, 1.7, 0)), new V3(h.x / T, h.y / T + 5.5 * T, h.z / T));
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
        sound('shout', e.pos);
      }
    } else if (e.reloadT > 0) {
      cr = 1;
    }

    // Combat aim, single-tick reload & suppressive fire at LKP
    if (e.reloadT > 0) {
      shoot(e, dt, false);
      if (e.see || lost < 1.2) { face(e, t.x, t.z, 8, dt); faceM = false; }
    } else if (e.see || lost < 1.2) {
      face(e, t.x, t.z, 10, dt);
      faceM = false;
      if (!cr || e.peek) {
        if (e.see) shoot(e, dt, false);
        else if (lost < 2.2 && (e.role === 'suppress' || e.boss) && e.ammo > 4) shoot(e, dt, true);
      }
    } else if (lost < 3.6 && (e.role === 'suppress' || e.type === 'heavy' || e.boss) && e.ammo > 6) {
      face(e, sq.lkp.x, sq.lkp.z, 7, dt);
      faceM = false;
      if (!cr || e.peek) shoot(e, dt, true);
    } else if (e.want < .1) {
      face(e, t.x, t.z, 6, dt);
      faceM = false;
    }

    if (lost > 10.5) go(e, 'SEARCH');
  } else if (S === 'SEARCH') {
    aim = .6;
    cr = e.supp > .45 ? 1 : 0;
    if (e.still) {
      face(e, e.last.x, e.last.z, 2.2, dt);
      faceM = false;
      if (e.st > 16) go(e, 'PATROL');
    } else {
      if (!e.goal) {
        // Fan out cleanly into separate compass sectors around LKP so squad doesn't clump
        const sec = ((e.id % 6) / 6) * 6.283 + (R() - .5) * .45;
        const rad = 3 + R() * 8;
        const gx = e.last.x + Math.cos(sec) * rad, gz = e.last.z + Math.sin(sec) * rad;
        e.goal = blocked(gx, gz, height(gx, gz)) ? { x: e.last.x, z: e.last.z } : { x: gx, z: gz };
      }
      if (moveTo(e, e.goal, 2.65, dt)) {
        e.idle = (e.idle || 0) + dt;
        e.yaw += Math.sin(G.time * 1.25 + e.id * 2) * dt * 1.25;
        if (e.idle > 1.7) {
          e.idle = 0;
          const sec = ((e.id + ((e.st * .5) | 0)) % 6) / 6 * 6.283 + (R() - .5) * .7;
          const q = 5 + R() * 13;
          const gx = e.last.x + Math.cos(sec) * q, gz = e.last.z + Math.sin(sec) * q;
          e.goal = blocked(gx, gz, height(gx, gz)) ? null : { x: gx, z: gz };
        }
      }
      if (e.st > 25) go(e, 'PATROL');
    }
    if (e.sus >= 1 && e.see) {
      e.seen = G.time;
      touchSquad(e, P.pos, true);
      go(e, 'COMBAT');
      radio(e, e.type === 'officer' ? 68 : 44);
    } else if (!e.see) {
      e.sus = Math.max(.4, e.sus - dt * .09);
    }
  }

  // Locomotion & smooth crowd separation
  const wade = clamp(1 + Math.min(0, e.pos.y + .1) * .5, .5, 1);
  const sp = e.want * (e.flinch > 0 ? .38 : 1) * wade;
  e.vel.x = damp(e.vel.x, sp ? e.dirx * sp : 0, 9, dt);
  e.vel.z = damp(e.vel.z, sp ? e.dirz * sp : 0, 9, dt);
  const v = Math.hypot(e.vel.x, e.vel.z);
  if (v > .02) {
    const ox = e.pos.x, oz = e.pos.z;
    e.pos.x += e.vel.x * dt;
    e.pos.z += e.vel.z * dt;
    pushOut(e.pos, .32, e.pos.y + .5, e.pos.y + 1.6);
    for (const o of G.enemies) {
      if (o === e || o.dead) continue;
      const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, q = dx * dx + dz * dz;
      if (q < .81 && q > 1e-5) {
        const l = Math.sqrt(q), m = (.9 - l) * .45;
        e.pos.x += dx / l * m;
        e.pos.z += dz / l * m;
      }
    }
    const mvd = Math.hypot(e.pos.x - ox, e.pos.z - oz);
    e.stuck = mvd < v * dt * .35 && sp > .5 ? (e.stuck || 0) + dt : Math.max(0, (e.stuck || 0) - dt);
    if (faceM && v > .3) e.yaw += angDiff(e.yaw, Math.atan2(e.vel.x, e.vel.z)) * (1 - Math.exp(-7.5 * dt));
    e.step = (e.step || 0) + v * dt;
    if (e.step > .95) {
      e.step = 0;
      const dd = e.pos.distanceTo(P.pos);
      if (dd < 26) sound(e.pos.y < -.05 ? 'wade' : 'mud', e.pos, v > 2.5 ? 1 : .6);
      if (e.pos.y < -.05 && dd < 50) FX.splash(v1.copy(e.pos).setY(0), .5);
    }
  }
  if (!e.still) {
    const g = floorAt(e.pos.x, e.pos.z, e.pos.y, .6, .1);
    e.pos.y = damp(e.pos.y, g, 14, dt);
  }
  e.cr = damp(e.cr, cr, 8, dt);
  e.crT = cr;
  e.aim = aim;
}

function boss(e, dt) {
  const f = e.hp / e.max, ph = f > .66 ? 0 : f > .33 ? 1 : 2;
  if (ph !== (e.phase || 0)) {
    e.phase = ph;
    e.goal = null;
    e.shield = G.time + 2.6;
    FX.smokeNade(e.pos.clone().add(new V3(R() - .5, 0, R() - .5)));
    emit('bossPhase', e, ph);
  }
  e.ngt = (e.ngt ?? 6.5) - dt;
  const d = e.pos.distanceTo(G.player.pos);
  if (e.ngt < 0 && d > 9 && d < 36) {
    e.ngt = 8.5 - ph * 1.8 + R() * 2.5;
    e.sol.st.toss = 1;
    for (let i = 0; i <= (ph > 1 ? 1 : 0); i++) {
      const h = v1.subVectors(G.player.pos, e.pos), T = 1.3;
<<<<<<< HEAD
      addNade(e.pos.clone().add(new V3(0, 1.8, 0)), new V3(h.x / T + (R() - .5) * 3, h.y / T + 5.5 * T, h.z / T + (R() - .5) * 3), 'frag', 3.2, e);
=======
      addNade(e.pos.clone().add(new V3(0, 1.8, 0)), new V3(h.x / T + (R() - .5) * 3, h.y / T + 5.5 * T, h.z / T + (R() - .5) * 3));
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
    }
    sound('shout', e.pos);
  }
}

let roleT = 0;
export function updateAI(dt) {
  const P = G.player, cp = G.cam.position;
  let al = 0;
  visibility();
  if ((roleT -= dt) <= 0) { roleT = .45; assignRoles(); }

  for (const e of G.enemies) {
    const s = e.sol, d = Math.min(e.pos.distanceTo(P.pos), e.pos.distanceTo(cp));
    if (d > 330 && !e.always) { s.root.visible = false; if (s.gun) s.gun.visible = false; e.icon.visible = false; continue; }
    s.root.visible = true;
    if (e.dead) {
      if (!e.looted && G.mode === 'play' && !P.dead && G.time - e.deadT > .8 &&
          Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 1.9 && Math.abs(e.pos.y - P.pos.y) < 1.6) {
        e.looted = 1; emit('loot', e);
      }
      if (e.hl) { e.hl = 0; s.glow(0); }
      if (s.rd.t < 5) { s.rag(dt); if (s.rd.t > 1) e.pos.copy(s.rd.p[0]).setY(s.rd.p[0].y - .1); }
      if (s.gun) s.gun.visible = d < 80;
      s.setLod(d < 26 ? 0 : d < 75 ? 1 : 2);
      continue;
    }

    if (G.mode === 'play' && !e.grab && !e.puppet) think(e, dt);
    {
      const now = G.time;
      const onHl = G.mode !== 'play' || P.dead || e.grab ? 0 : (e.state === 'COMBAT' && now - e.seen < 5) || now - (e.shotT ?? -99) < 4 ? 1 : e.state === 'ALERT' ? .6 : 0;
      e.hl = damp(e.hl || 0, onHl, onHl ? 9 : 2.5, dt);
      s.glow(e.hl, 2 * Math.tan(G.cam.fov * Math.PI / 360) / innerHeight);
    }
    if (e.grab) { e.want = 0; e.vel.set(0, 0, 0); }

    s.setLod(d < (G.scoped ? 90 : 24) ? 0 : d < (G.scoped ? 330 : 78) ? 1 : 2);
    s.root.position.copy(e.pos);
    s.root.rotation.y = e.yaw;
    e.skip = ((e.skip || 0) + 1) % (d < 60 || G.scoped ? 1 : d < 140 ? 2 : 4);
    e.adt = (e.adt || 0) + dt;
    if (e.skip === 0) {
      const c = Math.cos(e.yaw), n = Math.sin(e.yaw);
      const tp = e.state === 'COMBAT' || e.state === 'ALERT'
        ? Math.atan2(P.pos.y + 1.1 - (e.pos.y + 1.4), Math.max(1, Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z)))
        : 0;
      e.pitch = damp(e.pitch, clamp(tp, -.9, .7), 9, e.adt);
      const ev = Math.hypot(e.vel.x, e.vel.z);
      s.pose(e.adt, {
        crouch: e.grab ? 0 : e.crT || 0,
        aim: e.grab ? 0 : e.aim || 0,
        sprint: ev > 3.6 && !e.crT && (e.aim || 0) < .4 ? 1 : 0,
        reload: e.reloadT > 0 ? 1 - clamp(e.reloadT / e.reloadDur, 0, 1) : 0,
        pitch: e.pitch, yaw: 0,
        vx: e.vel.x * c - e.vel.z * n,
        vz: e.vel.x * n + e.vel.z * c,
<<<<<<< HEAD
        want: e.want,
=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
        look: e.state === 'INVESTIGATE' || e.state === 'SEARCH' ? Math.sin(G.time * 1.3 + e.id) * .55 : 0,
        nod: e.grab ? -.5 : 0,
        foot: d < 34 ? (T, sd, out) => sampleFoot(e.pos.x, e.pos.y, e.pos.z, e.yaw, T, sd === 'l' ? .13 : -.13, out) : null,
      }, d < 34);
      e.adt = 0;
    }

    const lv = e.state === 'COMBAT' || e.state === 'ALERT' ? 2 : e.state === 'INVESTIGATE' || e.state === 'SEARCH' || e.sus > .12 ? 1 : 0;
    if (d < 170) al = Math.max(al, lv === 1 ? .5 + e.sus * .5 : lv);
    const ic = e.icon;
    ic.visible = (lv > 0 && d < 90 && G.mode === 'play' && !G.scoped && e.state !== 'COMBAT') || (e.state === 'COMBAT' && e.st < 1.2 && d < 90);
    if (ic.visible) {
      ic.material.map = IC[lv > 1 ? 1 : 0];
      ic.material.opacity = lv > 1 ? 1 : .35 + e.sus * .65;
      ic.position.set(e.pos.x, e.pos.y + 2.12, e.pos.z);
      const k = .26 + d * .012;
      ic.scale.setScalar(k);
    }
  }
  G.alert = al > G.alert ? al : damp(G.alert, al, .9, dt);
  G.level = al >= 2 ? 2 : al > 0 ? 1 : 0;
  while (G.bodies.length > 24) {
    const b = G.bodies.shift();
    const i = G.enemies.indexOf(b);
    if (i >= 0 && !b.keep) { b.sol.dispose(); G.scene.remove(b.icon); G.enemies.splice(i, 1); }
  }
}
