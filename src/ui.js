import { route } from './route.js';
import { cycleGolden } from './world.js';
// HUD, minimap, tactical map with fast travel, menus, subtitles and touch controls.
import { G, V3, clamp, lerp, sat, SITES, ROADS, HALF, PADDY, baseH, lagoonD, grassK, on, height, damp, angDiff , emit } from './core.js'; import { P, inp, WPN, ORDER } from './player.js'; import { C, UI, MISSIONS, POSTS, INTEL, travel, skipCut, respawn, begin, load, save, state } from './missions.js'; import { sound, setVol, initAudio, resumeAudio } from './audio.js';
const $ = id => document.getElementById(id), show = (e, v) => { e = typeof e === 'string' ? $(e) : e; if (e) e.classList.toggle('on', !!v); }, esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
let nz = 0, spike = 0, spikeT = 0; const noiseK = r => 1 - Math.exp(-r / 24); let fadeV = 0, fadeT = 0, fadeCb = null, map, mm, mapOpen = false, hitT = 0, hurtA = [], tipT = 0, last = {}; const set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } }, wid = (id, v) => { v = Math.round(v); if (last['w' + id] !== v) { last['w' + id] = v; $(id).style.width = v + '%'; } };
UI.sub = l => { if (l) { $('subwho').textContent = `${l.who[0]} · ${l.who[1]}`; $('subsi').textContent = l.si; $('suben').textContent = l.en; } show('subs', l); };
UI.fade = (v, cb) => { fadeT = v; if (cb) fadeCb = cb; }; UI.cut = v => { document.body.classList.toggle('cut', v); show('skip', v); if (v) { show('title', false); show('tip', false); } };
UI.title = (m, i) => { $('tact').textContent = ['', 'ACT I — BEHIND THE LINE', 'ACT II — BREAKING THE LINE', 'ACT III — NANDIKADAL'][m.act]; $('tsi').textContent = m.si; $('ten').textContent = `Mission ${i + 1}: ${m.n}`; show('title', true); setTimeout(() => show('title', false), 5200); };
UI.obj = o => { $('objsi').textContent = o.si; $('objen').textContent = o.t; const e = $('obj'); e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); };
UI.fail = (en, si) => { G.mode = 'dead'; $('deadsi').textContent = si; $('deaden').textContent = en; show('dead', true); release(); };
UI.credits = () => show('credits', true); UI.ending = () => { const s = P.stats; $('endstats').innerHTML = [['Enemies defeated', s.kills], ['Silent takedowns', s.sneaks], ['Headshots', s.heads], ['Checkpoints cleared', Object.keys(C.side.cp).length + '/4'], ['Bounties', Object.keys(C.side.off).length + '/3'], ['Intel', Object.keys(C.side.intel).length + '/' + INTEL.length]].map(a => `<div><span>${a[0]}</span><b>${a[1]}</b></div>`).join(''); show('credits', false); show('end', true); G.paused = true; release(); };
on('toast', (en, si) => { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = `<b>${esc(si || '')}</b><span>${esc(en)}</span>`; $('toasts').append(d); setTimeout(() => d.remove(), 5200); }); on('tip', t => { if (!t) return; $('tip').textContent = inp.touch ? t.replace(/Press C to crouch/g, 'Tap LOW to crouch').replace(/\bPress E\b/g, 'Tap USE').replace(/\bE from behind/g, 'USE from behind').replace('Grenades (G)', 'Grenades (THROW)') : t; show('tip', true); tipT = 9; }); on('hitmark', (h, k) => { hitT = .16; $('hit').className = 'on' + (k ? ' kill' : h ? ' head' : ''); });
on('noise', (p, r) => { if (G.mode === 'play' && p.distanceTo(P.pos) < 3) { const k = noiseK(r); if (k >= spike || G.time > spikeT) spike = k; spikeT = G.time + .22; } }); on('hurt', (from, d) => { if (from) hurtA.push({ p: from.clone(), t: 1.4 }); }); on('died', () => { setTimeout(() => { if (P.dead) UI.fail('Killed in action', 'සටනේදී මියගියා'); }, 2300); }); on('ram', () => { P.vel.x += (Math.random() - .5) * 8; });
export const lockable = () => !inp.touch && G.mode === 'play' && !G.paused && !mapOpen; export function grab() { if (lockable()) try { const r = $('c').requestPointerLock(); r?.catch?.(() => { }); } catch { } } export function release() { if (document.pointerLockElement) document.exitPointerLock(); inp.k = {}; inp.fire = inp.ads = false; }
// ---------------------------------------------------------------- tactical map
export function drawMapBase() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), I = x.createImageData(N, N), s = 7000 / N, H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    const wz = j * s - HALF;
    for (let i = 0; i < N; i++) H[j * N + i] = baseH(i * s - HALF, wz);
  }
  const D = I.data;
  for (let j = 0; j < N; j++) {
    const wz = j * s - HALF, jp = Math.max(0, j - 1), jn = Math.min(N - 1, j + 1);
    const inPz = wz > PADDY.z0 && wz < PADDY.z1;
    for (let i = 0; i < N; i++) {
      const wx = i * s - HALF, idx = j * N + i, h = H[idx], k = idx * 4;
      const ip = Math.max(0, i - 1), inx = Math.min(N - 1, i + 1);
      const gx = H[j * N + inx] - H[j * N + ip], gz = H[jn * N + i] - H[jp * N + i];
      // Crisp NW directional hillshade for GTA V satellite relief
      const sh = clamp(1 + (-gx * .75 - gz * .75) * .22, .68, 1.32);
      let r, g, b;
      if (h < 0) {
        // Bathymetry: deep slate-blue lagoon blending to turquoise shallows
        const d = sat(-h / 2.2), shl = 1 - sat(-h / .65);
        r = lerp(52, 20, d) + shl * 16;
        g = lerp(94, 46, d) + shl * 18;
        b = lerp(108, 62, d) + shl * 12;
        if (Math.abs(h + 1.0) < .07 || h > -.10) { r += 18; g += 22; b += 18; }
      } else if (h < .68) {
        // Wet shoreline sand / lagoon bank
        const t = sat(h / .68);
        r = lerp(128, 92, t); g = lerp(120, 96, t); b = lerp(92, 68, t);
      } else {
        const q = grassK(wx, wz);
        const pad = inPz && wx > PADDY.x0 && wx < PADDY.x1;
        if (pad) {
          r = 68; g = 92; b = 78;
          if ((Math.floor(wx / 22) !== Math.floor((wx - s) / 22)) || (Math.floor(wz / 22) !== Math.floor((wz - s) / 22))) { r += 18; g += 18; b += 10; }
        } else {
          // Muted GTA V tactical olive / scrub / elevated ridge palette
          const el = sat(h / 18);
          r = lerp(56, 86, q) + el * 34;
          g = lerp(70, 94, q) + el * 26;
          b = lerp(48, 56, q) + el * 18;
        }
        // Fine topographic contour lines every 2.5m
        const c0 = Math.floor(h / 2.5);
        if (c0 !== Math.floor(H[j * N + ip] / 2.5) || c0 !== Math.floor(H[jp * N + i] / 2.5)) {
          r -= 10; g -= 9; b -= 7;
        }
      }
      D[k] = clamp(r * sh, 0, 255); D[k + 1] = clamp(g * sh, 0, 255); D[k + 2] = clamp(b * sh, 0, 255); D[k + 3] = 255;
    }
  }
  x.putImageData(I, 0, 0);
  // Subtle tactical site footprints beneath roads
  for (const k in SITES) {
    const st = SITES[k], cx = (st.x + HALF) / s, cz = (st.z + HALF) / s, rad = Math.max(4, (st.r || 35) / s);
    x.fillStyle = 'rgba(26,30,24,.34)';
    x.beginPath(); x.arc(cx, cz, rad, 0, 7); x.fill();
    x.strokeStyle = 'rgba(218,210,188,.18)'; x.lineWidth = 1;
    x.beginPath(); x.arc(cx, cz, rad, 0, 7); x.stroke();
  }
  // Dual-pass GTA V roads: dark casing + crisp tan-grey deck + fine center highlight
  x.lineJoin = 'round'; x.lineCap = 'round';
  const strokeRoads = (col, lw) => { x.strokeStyle = col; x.lineWidth = lw; for (const r of ROADS) { x.beginPath(); for (const p of r) x.lineTo((p.x + HALF) / s, (p.z + HALF) / s); x.stroke(); } };
  strokeRoads('#181d1a', 5.2);
  strokeRoads('#b8a582', 2.6);
  strokeRoads('#d8cbb0', .75);
  map = c;
}
const icons = () => { const L = []; for (const k in SITES) if (!/mortar|ambush|finale/.test(k)) L.push({ k, x: SITES[k].x, z: SITES[k].z, ft: C.unlocked.has(k), cp: k.startsWith('cp'), n: SITES[k].n, si: SITES[k].si }); return L; };
let way = [], wayT = 0, wayKey = '';
function drawMini() {
  const c = $('mini'), x = c.getContext('2d'), W = c.width, r = W / 2;
  const inWater = P.depth > .05 || height(P.pos.x, P.pos.z) < 0;
  const R = inWater ? 124 : 108, k = r / R, s = 1024 / 7000, rot = P.yaw - Math.PI;
  c.classList.toggle('hit', G.time - P.lastHit < .45);

  x.save(); x.clearRect(0, 0, W, W);
  x.beginPath(); x.arc(r, r, r - 2, 0, 7); x.clip();
  x.fillStyle = '#15252d'; x.fillRect(0, 0, W, W);

  // Rotated satellite terrain layer
  x.save(); x.translate(r, r); x.rotate(rot); x.imageSmoothingEnabled = true;
  const px = (P.pos.x + HALF) * s, pz = (P.pos.z + HALF) * s, d = R * 1.5 * s;
  x.drawImage(map, px - d, pz - d, d * 2, d * 2, -R * 1.5 * k, -R * 1.5 * k, R * 3 * k, R * 3 * k);

  // Tactical world blips (dark-outlined GTA V style)
  const blip = (p, fn, clampE, maxR = r - 18) => {
    let a = (p.x - P.pos.x) * k, b = (p.z - P.pos.z) * k;
    const l = Math.hypot(a, b);
    if (l > maxR) { if (!clampE) return; a *= maxR / l; b *= maxR / l; }
    x.save(); x.translate(a, b); x.rotate(-rot); fn(); x.restore();
  };

  // Yellow GPS route to the current objective (recomputed twice a second)
  const goal = C.obj?.mk?.()?.[0];
  if (goal) {
    const key = `${Math.round(goal.x / 8)},${Math.round(goal.z / 8)}`;
    if (key !== wayKey || Math.abs(G.now - wayT) > .5) { way = route(P.pos, goal); wayT = G.now; wayKey = key; }
    x.lineJoin = x.lineCap = 'round';
    for (const [col, lw] of [['#141003', 7], ['#ffd21f', 3.8]]) {
      x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(0, 0);
      for (const p of way.slice(1)) x.lineTo((p.x - P.pos.x) * k, (p.z - P.pos.z) * k);
      x.stroke();
    }
  }

  // Crocodiles in lagoon / paddy (orange-red outlined warning diamonds)
  for (const cr of G.crocs || []) {
    if (cr.dead) continue;
    const D = Math.hypot(cr.pos.x - P.pos.x, cr.pos.z - P.pos.z);
    if (D > R * 1.05) continue;
    const chg = cr.state === 'CHARGE';
    blip(cr.pos, () => {
      const sz = chg ? 6.8 + Math.sin(G.now * 14) * 1.4 : 5.4;
      x.fillStyle = chg ? '#ff341e' : '#ff8c2e'; x.strokeStyle = '#090b0a'; x.lineWidth = 2.4;
      x.beginPath(); x.moveTo(0, -sz); x.lineTo(sz, 0); x.lineTo(0, sz); x.lineTo(-sz, 0); x.closePath();
      x.fill(); x.stroke();
    });
  }

  // Side intel markers (cyan squares)
  for (const i of G.interact) if (i.tag === 'side' && (!i.on || i.on())) {
    blip(i.pos, () => {
      x.fillStyle = '#56ccf2'; x.strokeStyle = '#071117'; x.lineWidth = 2.2;
      x.fillRect(-4.8, -4.8, 9.6, 9.6); x.strokeRect(-4.8, -4.8, 9.6, 9.6);
    });
  }

  // Enemy markers (grey idle, amber caution, red alert + pulse, crimson boss diamond)
  for (const e of G.enemies) if (!e.dead) {
    const D = e.pos.distanceTo(P.pos);
    if (D < 48 || e.state !== 'PATROL' || e.boss) {
      const host = e.state === 'COMBAT' || e.state === 'ALERT', idle = e.state === 'PATROL';
      blip(e.pos, () => {
        if (e.boss) {
          x.fillStyle = '#ff3828'; x.strokeStyle = '#0a0b0a'; x.lineWidth = 2.8;
          x.beginPath(); x.moveTo(0, -9); x.lineTo(8, 0); x.lineTo(0, 9); x.lineTo(-8, 0); x.closePath();
          x.fill(); x.stroke();
        } else {
          if (host) {
            const p = 6.5 + (G.now * 16) % 9;
            x.strokeStyle = `rgba(255,70,55,${clamp(1 - (p - 6.5) / 9, 0, .65)})`; x.lineWidth = 1.8;
            x.beginPath(); x.arc(0, 0, p, 0, 7); x.stroke();
          }
          x.fillStyle = host ? '#ff4433' : idle ? '#e2ddd0' : '#ffcf48';
          x.strokeStyle = '#090b0a'; x.lineWidth = 2.4;
          x.beginPath(); x.arc(0, 0, host ? 5.6 : 4.6, 0, 7); x.fill(); x.stroke();
        }
      });
    }
  }

  // Objective marker (amber pulsing halo diamond clamped to radar rim)
  for (const m of C.obj?.mk?.() || []) {
    blip(m, () => {
      const p = 8 + Math.sin(G.now * 5.2) * 2.2;
      x.strokeStyle = 'rgba(241,177,60,.82)'; x.lineWidth = 2.2;
      x.beginPath(); x.arc(0, 0, p, 0, 7); x.stroke();
      x.fillStyle = '#f1b13c'; x.strokeStyle = '#120e05'; x.lineWidth = 2.2;
      x.beginPath(); x.moveTo(0, -6.5); x.lineTo(6.5, 0); x.lineTo(0, 6.5); x.lineTo(-6.5, 0); x.closePath();
      x.fill(); x.stroke();
    }, true);
  }
  x.restore();

  // Player FOV vision wedge pointing straight up
  const fovG = x.createRadialGradient(r, r, 6, r, r, r * .76);
  fovG.addColorStop(0, 'rgba(255,255,255,.22)');
  fovG.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = fovG;
  x.beginPath(); x.moveTo(r, r); x.arc(r, r, r * .76, -Math.PI / 2 - .50, -Math.PI / 2 + .50); x.closePath(); x.fill();

  // Subtle range rings (50m & outer tick marks)
  x.strokeStyle = 'rgba(242,236,220,.14)'; x.lineWidth = 1.2;
  x.beginPath(); x.arc(r, r, 50 * k, 0, 7); x.stroke();
  x.strokeStyle = 'rgba(242,236,220,.10)';
  x.beginPath(); x.moveTo(r - 12, r); x.lineTo(r + 12, r); x.moveTo(r, r - 12); x.lineTo(r, r + 12); x.stroke();

  // Crisp inner radial bezel vignette
  const vig = x.createRadialGradient(r, r, r * .62, r, r, r);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.55)');
  x.fillStyle = vig; x.fillRect(0, 0, W, W);

  // 8-point compass ticks around outer rim
  x.strokeStyle = 'rgba(242,236,220,.34)'; x.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = rot + i * Math.PI / 4, r0 = i % 2 ? r - 7 : r - 11;
    x.beginPath(); x.moveTo(r + Math.sin(a) * r0, r - Math.cos(a) * r0); x.lineTo(r + Math.sin(a) * (r - 2), r - Math.cos(a) * (r - 2)); x.stroke();
  }

  // Crisp GTA V player chevron arrow (white with dark border)
  x.save(); x.translate(r, r);
  x.fillStyle = '#fff'; x.strokeStyle = '#090b0a'; x.lineWidth = 3.2; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(0, -13); x.lineTo(9.5, 9); x.lineTo(0, 4.2); x.lineTo(-9.5, 9); x.closePath();
  x.stroke(); x.fill();
  x.restore();

  // North badge pill riding top rim
  const nx = r + Math.sin(rot) * (r - 18), ny = r - Math.cos(rot) * (r - 18);
  x.fillStyle = '#0e1312'; x.strokeStyle = 'rgba(242,236,220,.72)'; x.lineWidth = 2;
  x.beginPath(); x.arc(nx, ny, 12.5, 0, 7); x.fill(); x.stroke();
  x.fillStyle = '#f8f2e2'; x.font = '800 15px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('N', nx, ny + .5);

  x.restore();
}
function drawBig() { const c = $('big'), x = c.getContext('2d'), W = c.width, k = W / 7000, X = v => (v + HALF) * k; x.imageSmoothingEnabled = true; x.drawImage(map, 0, 0, W, W); x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1; for (let i = 1; i < 7; i++) { x.beginPath(); x.moveTo(i * W / 7, 0); x.lineTo(i * W / 7, W); x.moveTo(0, i * W / 7); x.lineTo(W, i * W / 7); x.stroke(); } x.textAlign = 'center'; x.fillStyle = 'rgba(160,205,215,.75)'; x.font = 'italic 600 26px system-ui'; x.fillText('Nandikadal', X(3000), X(420)); for (const m of C.obj?.mk?.() || []) { const a = X(m.x), b = X(m.z); x.strokeStyle = '#f1b13c'; x.lineWidth = 4; x.beginPath(); x.arc(a, b, 15 + 3 * Math.sin(G.now * 4), 0, 7); x.stroke(); x.fillStyle = '#f1b13c'; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); } for (const p of POSTS) if (p.kind === 'off' && !C.side.off[p.id] && (C.mi > 0 || C.done)) { x.fillStyle = '#ff6a4d'; x.font = '700 24px system-ui'; x.fillText('✕', X(p.pos.x), X(p.pos.z) + 8); } if (C.mi > 0 || C.done) for (const i of INTEL) if (!C.side.intel[i.id]) { x.fillStyle = '#7fd0ff'; x.beginPath(); x.arc(X(i.x), X(i.z), 5, 0, 7); x.fill(); } x.save(); x.translate(X(P.pos.x), X(P.pos.z)); x.rotate(Math.PI - P.yaw); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill(); x.restore(); }
function fillMap() { const n = $('nodes'); n.innerHTML = ''; for (const i of icons()) { const b = document.createElement('button'); b.className = 'node' + (i.ft ? ' ft' : '') + (i.cp ? ' cp' : '') + (i.k === 'lastline' || i.k === 'relay1' ? ' up' : ''); b.style.left = (i.x + HALF) / 70 + '%'; b.style.top = (i.z + HALF) / 70 + '%'; b.innerHTML = `<i></i><span>${esc(i.n)}</span>`; b.setAttribute('aria-label', i.n + (i.ft ? ', fast travel' : ', locked')); b.onclick = () => { sound('ui'); if (!i.ft) { $('mapmsg').textContent = i.cp ? `${i.n}: clear the checkpoint to unlock fast travel` : `${i.n}: not unlocked yet`; return; } const e = travel(i.k); if (e) $('mapmsg').textContent = e; else toggleMap(false); }; n.append(b); }
  $('mapmsg').textContent = 'Select an amber node to fast travel. · රන් පැහැති ස්ථානයක් තෝරන්න'; $('log').innerHTML = '<h3>මෙහෙයුම් · Campaign</h3>' + MISSIONS.map((m, i) => `<div class="mi ${i < C.mi || C.done ? 'dn' : i === C.mi ? 'cu' : ''}"><b>${i + 1}. ${esc(m.si)}</b><span>${esc(m.n)}</span>${i === C.mi && C.obj && !C.done ? `<em>${esc(C.obj.t)}</em>` : ''}</div>`).join('') + '<h3>අතිරේක · Contracts</h3>' + POSTS.filter(p => p.kind === 'cp').map(p => `<div class="mi ${C.side.cp[p.id] ? 'dn' : ''}"><span>${esc(p.n)}</span></div>`).join('') + POSTS.filter(p => p.kind === 'off').map(p => `<div class="mi ${C.side.off[p.id] ? 'dn' : ''}"><span>Bounty: ${esc(p.n)}</span></div>`).join('') + `<div class="mi"><span>Intel recovered ${Object.keys(C.side.intel).length}/${INTEL.length}</span></div>`; }
export function toggleMap(v = !mapOpen) { if (v && G.mode !== 'play') return; mapOpen = v; show('map', v); G.paused = v; if (v) { release(); fillMap(); drawBig(); } else grab(); sound('ui'); }
export function pause(v) { if (v && (G.mode !== 'play' || mapOpen)) return; G.paused = v; show('pause', v); if (v) { if (!P.dead) save(true); release(); } else grab(); }
export const isMap = () => mapOpen;
// ---------------------------------------------------------------- per-frame HUD
const pv = new V3(), pool = []; let mt = 0; export function updateUI(dt) { fadeV = fadeT > fadeV ? Math.min(fadeT, fadeV + dt * 2.6) : Math.max(fadeT, fadeV - dt * 1.4); $('fade').style.opacity = fadeV; if (fadeV >= 1 && fadeCb) { const f = fadeCb; fadeCb = null; f(); } const play = G.mode === 'play'; document.body.classList.toggle('play', play); document.body.classList.toggle('scoped', !!G.scoped); if (!play) return; if (tipT > 0 && (tipT -= dt) <= 0) show('tip', false); if (hitT > 0 && (hitT -= dt) <= 0) $('hit').className = '';
  wid('hp', P.hp); wid('ar', P.armor); wid('st', P.stam); const w = WPN[P.cur]; set('wsi', w.si); set('wen', w.n); set('mag', w.mag ? P.mag[P.cur] : '—'); set('res', w.mag ? P.res[P.cur] : ''); set('nade', `${P.thr === 'frag' ? 'FRAG' : 'SMOKE'} ${P[P.thr]}`); set('nade2', `${P.thr === 'frag' ? 'smoke' : 'frag'} ${P[P.thr === 'frag' ? 'smoke' : 'frag']}`); ORDER.forEach((o, i) => { $('s' + i).className = (P.own[o] ? 'own ' : '') + (P.cur === o ? 'cur' : ''); }); set('stance', ['STAND', 'CROUCH', 'PRONE'][P.stance] + (P.grass && P.stance ? ' · IN COVER' : ''));
  const lv = G.level || 0; if (last.lv !== lv) { last.lv = lv; $('stealth').className = ['hid', 'cau', 'spo'][lv]; set('stsi', ['සැඟවී ඇත', 'පරිස්සමින්', 'දැකලා ඇත'][lv]); set('sten', ['HIDDEN', 'CAUTION', 'SPOTTED'][lv]); } wid('vis', clamp(P.vis * 75, 4, 100)); { const t = Math.max(noiseK(P.noiseR || 0), G.time < spikeT ? spike : 0); nz = damp(nz, t, t > nz ? 16 : 3.2, dt); wid('nz', nz * 100); const c = nz < .2 ? 'q' : nz < .42 ? 'm' : 'l'; if (last.nzc !== c) { last.nzc = c; $('nzb').className = c; } } if (C.obj) { const n = C.obj.n?.() || ''; set('objn', n); } else { set('objen', C.mi === 6 && !C.done ? 'It is over' : C.done ? 'Free roam: finish the remaining contracts' : 'Next mission incoming'); set('objsi', C.mi === 6 && !C.done ? 'ඉවරයි' : C.done ? 'නිදහසේ ගවේෂණය කරන්න' : 'ඊළඟ මෙහෙයුම එනවා'); set('objn', ''); last.objen = last.objsi = null; }
  const c = P.ctx; show('ctx', c); if (c) { set('ctxsi', c.si || ''); set('ctxen', c.label); $('ring').style.setProperty('--p', c.hold ? P.hold / c.hold * 360 + 'deg' : '0deg'); } const b = state().bossE; const bo = b && C.mi === 6 && !b.dead; show('boss', bo); if (bo) wid('bhp', b.hp / b.max * 100);
  const sp = clamp(((w.spread || 0) * 360 + Math.hypot(P.vel.x, P.vel.z) * 2.2 + (P.bloom || 0) * 700) * lerp(1, .3, P.ads), 2, 40); $('cross').style.setProperty('--g', sp.toFixed(1) + 'px');
  // compass
  const deg = ((180 - P.yaw * 180 / Math.PI) % 360 + 360) % 360; $('cin').style.transform = `translateX(${(-deg * 2.4 - 864).toFixed(1)}px)`; const mk = C.obj?.mk?.() || []; while (pool.length < 6) { const a = document.createElement('div'), d = document.createElement('div'); a.className = 'mk'; a.innerHTML = '<i></i><span></span>'; d.className = 'cm'; $('marks').append(a); $('compass').append(d); pool.push([a, d]); } pool.forEach(([a, d], i) => { const m = mk[i]; if (!m) { a.style.display = d.style.display = 'none'; return; } const D = Math.hypot(m.x - P.pos.x, m.z - P.pos.z), br = Math.atan2(m.x - P.pos.x, m.z - P.pos.z); let q = (P.yaw - br) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; d.style.display = ''; d.style.left = clamp(50 + q * 180 / Math.PI * 2.4 / 3.6, 2, 98) + '%'; pv.set(m.x, m.y + 1.5, m.z).project(G.cam); if (pv.z > 1 || Math.abs(pv.x) > .96 || Math.abs(pv.y) > .9 || G.scoped) a.style.display = 'none'; else { a.style.display = ''; a.style.transform = `translate(${((pv.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - pv.y * .5) * innerHeight).toFixed(1)}px)`; a.lastChild.textContent = Math.round(D) + ' m'; } });
  hurtA = hurtA.filter(h => (h.t -= dt) > 0); $('dmg').innerHTML = hurtA.slice(-4).map(h => { const a = P.yaw - Math.atan2(h.p.x - P.pos.x, h.p.z - P.pos.z); return `<i style="transform:rotate(${a.toFixed(2)}rad);opacity:${sat(h.t).toFixed(2)}"></i>`; }).join('') + G.enemies.filter(e => !e.dead && e.hl > .3).map(e => [angDiff(P.yaw, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z)), e.pos.distanceTo(P.pos), e.hl]).filter(q => Math.abs(q[0]) > Math.atan(Math.tan(G.cam.fov * Math.PI / 360) * G.cam.aspect) * .92).sort((a, b) => a[1] - b[1]).slice(0, 4).map(q => `<b style="transform:rotate(${(-q[0]).toFixed(2)}rad);opacity:${q[2].toFixed(2)}"></b>`).join(''); if ((mt -= dt) < 0) { mt = .05; drawMini(); } }
export function initUI(start) {
  const cin = $('cin'), N = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }; let h = ''; for (let k = -1; k < 3; k++) for (let d = 0; d < 360; d += 15) h += `<span class="${N[d] ? 'c' : ''}">${N[d] || d}</span>`; cin.innerHTML = h;
  const s = load(); show('cont', !!s); $('cont').onclick = () => start(s); $('new').onclick = () => start(null); $('how').onclick = () => show('help', true); $('helpx').onclick = () => show('help', false); $('skip').onclick = skipCut; $('resume').onclick = () => pause(false); $('phow').onclick = () => show('help', true); $('ptry').onclick = () => { show('pause', false); G.paused = false; begin(C.mi, { tp: 1, now: true, nocut: 1 }); grab(); }; $('pquit').onclick = () => location.reload(); $('retry').onclick = () => { show('dead', false); G.mode = 'play'; respawn(); grab(); }; $('endgo').onclick = () => { show('end', false); G.paused = false; grab(); }; $('mapx').onclick = () => toggleMap(false);
  const bind = (id, k, f) => { const e = $(id); e.value = G.q[k]; e.oninput = () => { G.q[k] = +e.value || e.value; try { localStorage.setItem('gw-' + k, e.value); } catch { } f?.(+e.value); }; f?.(+e.value); }; bind('sens', 'sens'); bind('vol', 'vol', setVol); bind('diff', 'diff'); const q = $('qual'); q.value = G.q.name; q.onchange = () => { localStorage.setItem('gw-q', q.value); $('qnote').textContent = 'Applies after reload'; }; const mb = $('mblur'); mb.value = String(G.q.mbOn); if (G.q.name === 'mobile') { mb.value = '0'; mb.disabled = true; } mb.onchange = () => { localStorage.setItem('gw-mb', mb.value); $('qnote').textContent = 'Applies after reload'; };
  const unlock = () => { initAudio(); resumeAudio(); };
  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('keydown', e => { unlock(); if (e.repeat) { if (G.mode === 'play') e.preventDefault(); return; } const c = e.code; if (G.mode === 'cut' && (c === 'Escape' || c === 'Enter' || c === 'Space')) { skipCut(); return; } if (c === 'KeyM' && G.mode === 'play' && !$('pause').classList.contains('on') && !$('end').classList.contains('on')) { toggleMap(); return; } if (c === 'Escape') { if ($('help').classList.contains('on')) show('help', false); else if (mapOpen) toggleMap(false); else if (G.mode === 'play' && !$('end').classList.contains('on')) pause(!G.paused); return; } if (G.mode !== 'play' || G.paused) return; if (c === 'KeyL') { emit('toast', cycleGolden(), ''); return; } if (e.ctrlKey && c === 'KeyW') return; e.preventDefault(); inp.k[c] = true; const m = { Space: 'jump', KeyR: 'reload', KeyG: 'nade', KeyT: 'thr', KeyX: 'thr', KeyZ: 'prone', CapsLock: 'walk', Digit1: 'w0', Digit2: 'w1', Digit3: 'w2', Digit4: 'w3' }[c]; if (m) inp.press[m] = true; if (c === 'KeyC') { inp.ct = setTimeout(() => { inp.press.prone = true; inp.ct = 0; }, 330); } });
  addEventListener('keyup', e => { if (/^Alt/.test(e.code) && G.mode === 'play') e.preventDefault(); inp.k[e.code] = false; if (e.code === 'KeyC' && inp.ct) { clearTimeout(inp.ct); inp.ct = 0; inp.press.stance = true; } }); const cv = $('c'); cv.addEventListener('mousedown', e => { unlock(); if (inp.touch || G.mode !== 'play' || G.paused) return; if (!document.pointerLockElement) { grab(); return; } if (e.button === 0) inp.fire = true; if (e.button === 2) inp.ads = true; }); addEventListener('mouseup', e => { if (e.button === 0) inp.fire = false; if (e.button === 2) inp.ads = false; }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('mousemove', e => { if (document.pointerLockElement && G.mode === 'play') { inp.dx += clamp(e.movementX, -250, 250); inp.dy += clamp(e.movementY, -250, 250); } }); addEventListener('wheel', e => { if (G.mode === 'play' && !G.paused) inp.press.cyc = e.deltaY > 0 ? 1 : -1; }, { passive: true }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && !G.paused && !mapOpen && !P.dead && !G.noAutoPause) pause(true); }); addEventListener('blur', () => { inp.k = {}; inp.fire = inp.ads = inp.use = inp.sprint = false; inp.jx = inp.jz = 0; });
  // touch
  const touchOn = () => { unlock(); if (inp.touch) return; inp.touch = true; document.body.classList.add('touch'); }; if (matchMedia('(pointer:coarse)').matches) touchOn(); addEventListener('touchstart', touchOn, { passive: true }); addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && inp.touch && matchMedia('(any-pointer:fine)').matches && !matchMedia('(pointer:coarse)').matches) { inp.touch = false; document.body.classList.remove('touch'); } }, true); const full = () => { if (!inp.touch || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => { })).catch(() => { }); } catch { } }; for (const b of ['new', 'cont', 'resume']) $(b).addEventListener('click', full); const J = $('joy'), K = $('knob'); let ji = null, li = null, lx = 0, ly = 0, ox = 0, oy = 0; J.addEventListener('touchstart', e => { const t = e.changedTouches[0], r = J.getBoundingClientRect(); ji = t.identifier; ox = r.left + r.width / 2; oy = r.top + r.height / 2; jm(t); e.preventDefault(); }, { passive: false }); const jm = t => { let a = (t.clientX - ox) / 52, b = (t.clientY - oy) / 52; const l = Math.hypot(a, b); inp.sprint = inp.sprint ? l > .95 && b < -.35 : l > 1.22 && b < -.6; J.classList.toggle('run', inp.sprint); if (l > 1) { a /= l; b /= l; } inp.jx = a; inp.jz = -b; K.style.transform = `translate(${a * 42}px,${b * 42}px)`; }; cv.addEventListener('touchstart', e => { for (const t of e.changedTouches) if (li === null) { li = t.identifier; lx = t.clientX; ly = t.clientY; } e.preventDefault(); }, { passive: false }); addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (t.identifier === ji) jm(t); else if (t.identifier === li) { inp.dx += (t.clientX - lx) * 2.3; inp.dy += (t.clientY - ly) * 2.3; lx = t.clientX; ly = t.clientY; } } }, { passive: true }); const te = e => { for (const t of e.changedTouches) { if (t.identifier === ji) { ji = null; inp.jx = inp.jz = 0; inp.sprint = false; J.classList.remove('run'); K.style.transform = ''; } if (t.identifier === li) li = null; } }; addEventListener('touchend', te); addEventListener('touchcancel', te);
  const tb = (id, d, u) => { const e = $(id); e.addEventListener('touchstart', v => { v.preventDefault(); v.stopPropagation(); e.classList.add('dn'); const t = v.changedTouches[0]; if (id === 'tfire') { li = t.identifier; lx = t.clientX; ly = t.clientY; } d(); }, { passive: false }); const f = v => { v.preventDefault(); e.classList.remove('dn'); u?.(); }; e.addEventListener('touchend', f); e.addEventListener('touchcancel', f); }; tb('tfire', () => inp.fire = true, () => inp.fire = false); tb('tads', () => inp.ads = !inp.ads); tb('tcr', () => { inp.ct = setTimeout(() => { inp.press.prone = true; inp.ct = 0; }, 380); }, () => { if (inp.ct) { clearTimeout(inp.ct); inp.ct = 0; inp.press.stance = true; } }); tb('te', () => inp.use = true, () => inp.use = false); tb('tj', () => inp.press.jump = true); tb('tr', () => inp.press.reload = true); tb('tg', () => inp.press.nade = true); tb('tw', () => inp.press.cyc = 1); tb('tm', () => toggleMap()); tb('tt', () => inp.press.thr = true); tb('tp', () => pause(true)); }
