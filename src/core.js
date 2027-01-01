// Shared state, math, noise, map layout, streamed heightfield, colliders and navigation.
import * as THREE from 'three';
export const V3 = THREE.Vector3;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sat = v => clamp(v, 0, 1);
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function fbm(x, y, o) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; }

export const G = { time: 0, dt: 0, mode: 'menu', q: null, scene: null, cam: null, player: null, enemies: [], bodies: [], smokes: [], interact: [], alert: 0, env: null, save: null, uni: { uTime: { value: 0 }, uWind: { value: 1 }, uWet: { value: 1 }, uCam: { value: new V3() }, uFlash: { value: 0 }, uMist: { value: .5 }, uSunDir: { value: new V3(0, 1, 0) }, uSunGlow: { value: new THREE.Color(0) } } };
const subs = {}; export const on = (e, f) => (subs[e] ||= []).push(f), emit = (e, ...a) => subs[e]?.forEach(f => f(...a));

// ---------------------------------------------------------------- map layout (x east, z south, 7 x 7 km)
export const HALF = 3500, CH = 250, NC = 28;
export const LAGOON = { x: 3080, z: 80 };
export const SITES = {
  crash: { x: -2700, z: 1700, r: 26, n: 'Crash Site', si: 'අනතුරු බිම' }, cache: { x: -2330, z: 1410, r: 20, n: 'Hidden Cache', si: 'සැඟවුණු ගබඩාව' },
  outpost: { x: -1650, z: 1020, r: 62, n: 'Abandoned Outpost', si: 'අතහැර දැමූ කඳවුර' },
  relay1: { x: -1500, z: -390, r: 26, n: 'Relay Alpha', si: 'සන්නිවේදන කුළුණ 1' }, relay2: { x: -450, z: 840, r: 26, n: 'Relay Bravo', si: 'සන්නිවේදන කුළුණ 2' }, relay3: { x: -350, z: -1290, r: 26, n: 'Relay Charlie', si: 'සන්නිවේදන කුළුණ 3' },
  cpA: { x: -1950, z: 118, r: 24, n: 'Checkpoint Palu', si: 'පලු මුරපොළ' }, cpB: { x: -700, z: -418, r: 24, n: 'Checkpoint Weera', si: 'වීර මුරපොළ' }, cpC: { x: 350, z: 1232, r: 24, n: 'Checkpoint Tank Bund', si: 'වැව් බැම්ම මුරපොළ' }, cpD: { x: 1350, z: -718, r: 24, n: 'Checkpoint Palmyrah', si: 'තල් මුරපොළ' },
  ambush: { x: 420, z: -262, r: 8, n: 'Ambush Point', si: 'සැඟවී පහරදෙන තැන' }, crossing: { x: 1165, z: 650, r: 62, n: 'Bunker Complex', si: 'බංකර් සංකීර්ණය' },
  mangrove: { x: 1840, z: 175, r: 20, n: 'Mangrove Edge', si: 'කඩොලාන මායිම' }, mortar1: { x: 2060, z: -190, r: 13, n: 'Mortar 1' }, mortar2: { x: 2130, z: 120, r: 13, n: 'Mortar 2' }, mortar3: { x: 2070, z: 440, r: 13, n: 'Mortar 3' },
  lastline: { x: 2360, z: 100, r: 60, n: 'Final Bunker Line', si: 'අවසන් බංකර් වළල්ල' }, finale: { x: 2690, z: 110, r: 60, n: 'Nandikadal Lagoon', si: 'නන්දිකඩාල් කලපුව' },
};
const RD = [
  [[-3490, 1300], [-2900, 1330], [-2400, 1250], [-1960, 1180], [-1650, 1085], [-1330, 820], [-1000, 480], [-820, -60], [-700, -392], [-300, -470], [60, -420], [420, -250], [700, -90], [960, 210], [1165, 560], [1330, 380], [1560, 200], [1840, 150], [2140, 90], [2330, 100]],
  [[-1650, 1085], [-1830, 700], [-1950, 145], [-1760, -170], [-1500, -362], [-1080, -440], [-700, -392]], [[-700, -392], [-560, -800], [-350, -1262], [-60, -1560], [220, -1720], [640, -1320], [1100, -960], [1350, -690], [1420, -300], [1560, 200]],
  [[1165, 740], [900, 1060], [350, 1205], [-120, 1080], [-450, 868], [-1000, 480]], [[420, -250], [900, -470], [1350, -690]],
];
export const ROADS = RD.map(p => new THREE.CatmullRomCurve3(p.map(a => new V3(a[0], 0, a[1])), false, 'centripetal').getSpacedPoints(Math.ceil(p.reduce((s, a, i) => i ? s + Math.hypot(a[0] - p[i - 1][0], a[1] - p[i - 1][1]) : 0, 0) / 6)));
const rg = new Map(), RC = 32; ROADS.forEach((r, ri) => r.forEach((p, i) => { if (!i) return; const a = r[i - 1], k = [a.x, a.z, p.x, p.z, ri]; const x0 = Math.floor(Math.min(a.x, p.x) / RC) - 1, x1 = Math.floor(Math.max(a.x, p.x) / RC) + 1, z0 = Math.floor(Math.min(a.z, p.z) / RC) - 1, z1 = Math.floor(Math.max(a.z, p.z) / RC) + 1; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const q = x * 1000 + z; (rg.get(q) || rg.set(q, []).get(q)).push(k); } }));
export const segD = (x, z, a, b, c, d) => { const u = c - a, v = d - b, t = sat(((x - a) * u + (z - b) * v) / (u * u + v * v || 1)); return Math.hypot(x - a - u * t, z - b - v * t); };
export function roadD(x, z) { const l = rg.get(Math.floor(x / RC) * 1000 + Math.floor(z / RC)); let m = 30; if (l) for (const s of l) m = Math.min(m, segD(x, z, s[0], s[1], s[2], s[3])); return m; }
// Mission 1 trail through the tall grass
export const TRAIL = [[-2700, 1700], [-2655, 1640], [-2600, 1612], [-2545, 1560], [-2500, 1505], [-2430, 1480], [-2380, 1430], [-2338, 1414]];
export const trailD = (x, z) => { if (x < -2760 || x > -2280 || z < 1350 || z > 1760) return 99; let m = 99; for (let i = 1; i < TRAIL.length; i++) m = Math.min(m, segD(x, z, ...TRAIL[i - 1], ...TRAIL[i])); return m; };
export const TRENCHES = [ // x0,z0,x1,z1
  [1112, 610, 1112, 690], [1112, 650, 1132, 650], [1200, 604, 1226, 640], [2318, 40, 2318, 90], [2318, 110, 2318, 166], [2318, 70, 2342, 70], [2318, 136, 2342, 136], [2652, 78, 2664, 104], [2652, 142, 2664, 118],
];
const trenchD = (x, z) => { let m = 9; for (const t of TRENCHES) if (Math.abs(x - t[0]) < 40 && Math.abs(z - t[1]) < 100) m = Math.min(m, segD(x, z, ...t)); return m; };
export const PADDY = { x0: 880, x1: 1088, z0: 540, z1: 790 };
export const inPaddy = (x, z) => Math.min(smooth(PADDY.x0 - 24, PADDY.x0, x), smooth(PADDY.x1 + 14, PADDY.x1, x), smooth(PADDY.z0 - 24, PADDY.z0, z), smooth(PADDY.z1 + 24, PADDY.z1, z));
export const lagoonD = (x, z) => Math.hypot((x - LAGOON.x) * 1.15, (z - LAGOON.z) * .62) + (fbm(x * .006, z * .006, 3) - .5) * 260;
export function baseH(x, z) {
  let h = 5.4 + (fbm(x * .0016 + 5, z * .0016 + 3, 4) - .5) * 25 + (fbm(x * .012, z * .012, 3) - .5) * 4.4;
  h = Math.max(h, -1.5 + h * .18);
  const L = lagoonD(x, z); if (L < 950) { const e = smooth(950, 560, L); h = lerp(h, .9 + (fbm(x * .02, z * .02, 2) - .5) * 1.8, e); h = lerp(h, -.75 - 1.2 * smooth(480, 300, L) + (noise(x * .03, z * .03) - .5) * .5, smooth(620, 470, L)); }
  return h;
}
for (const k in SITES) { const s = SITES[k]; s.key = k; s.y = Math.max(k === 'finale' ? .75 : 1.5, Math.min(baseH(s.x, s.z), k === 'finale' ? .75 : 9)); if (k === 'lastline' || k.startsWith('mortar')) s.y = clamp(s.y, 1.2, 2.2); s.pos = new V3(s.x, s.y, s.z); }
const siteL = Object.values(SITES);
export function rawH(x, z) {
  let h = baseH(x, z); const p = inPaddy(x, z);
  if (p > 0) { const u = Math.abs(((x - PADDY.x0) % 40 + 40) % 40 - 20), v = Math.abs(((z - PADDY.z0) % 50 + 50) % 50 - 25); h = lerp(h, lerp(-.42, .85, Math.max(smooth(3.4, 1.6, u), smooth(3.4, 1.6, v))), p); }
  const r = roadD(x, z); if (r < 11) h = lerp(h, Math.max(h, .55), smooth(11, 5, r)) - .16 * smooth(5, 2, r) + .1 * smooth(1.3, .2, Math.abs(r - .2)) * smooth(3, 1, r);
  for (const s of siteL) { const d = Math.abs(x - s.x) + Math.abs(z - s.z); if (d < (s.r + 26) * 1.5) h = lerp(h, s.y, smooth(s.r + 24, s.r, Math.hypot(x - s.x, z - s.z))); }
  const t = trenchD(x, z); if (t < 3) h -= 1.55 * smooth(2.2, 1.05, t);
  return h;
}
export function grassK(x, z) { // tall stealth grass density 0..1
  const r = roadD(x, z); if (r < 5) return 0;
  let g = smooth(.47, .56, fbm(x * .013 + 40, z * .013 + 11, 3));
  const t = trailD(x, z); if (t < 34) g = Math.max(g, smooth(34, 22, t)); if (t < 2.4) g *= smooth(1.1, 2.4, t);
  for (const s of siteL) { const d = Math.hypot(x - s.x, z - s.z); if (d < s.r + 30) { g = Math.max(g, .95 * smooth(s.r + 30, s.r + 20, d)); if (d < s.r + 5) g *= smooth(s.r - 3, s.r + 5, d); } }
  return g * smooth(5, 8, r);
}
// ---------------------------------------------------------------- 2 m height cells per 250 m chunk, generated lazily and cached
const N = 125, S = CH / N, W = N + 3, cells = new Map(); export const HN = N, HS = S, HW = W;
// time-sliced version used by streaming, so a new chunk never stalls a frame
export function* cellGridSlow(cx, cz) { const k = cx * 100 + cz; if (cells.has(k)) return cells.get(k); const g = new Float32Array(W * W), x0 = cx * CH - HALF - S, z0 = cz * CH - HALF - S; for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) g[j * W + i] = rawH(x0 + i * S, z0 + j * S); if (j % 4 === 3) { yield; if (cells.has(k)) return cells.get(k); } } cells.set(k, g); if (cells.size > 260) cells.delete(cells.keys().next().value); return g; }
export function cellGrid(cx, cz) {
  const k = cx * 100 + cz; let g = cells.get(k); if (g) return g; g = new Float32Array(W * W); const x0 = cx * CH - HALF - S, z0 = cz * CH - HALF - S;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) g[j * W + i] = rawH(x0 + i * S, z0 + j * S); cells.set(k, g); if (cells.size > 260) cells.delete(cells.keys().next().value); return g;
}
export function height(x, z) {
  x = clamp(x, -HALF, HALF - .01) + HALF; z = clamp(z, -HALF, HALF - .01) + HALF; const cx = x / CH | 0, cz = z / CH | 0, g = cellGrid(cx, cz);
  const u = (x - cx * CH) / S + 1, v = (z - cz * CH) / S + 1, i = u | 0, j = v | 0, a = u - i, b = v - j, p = j * W + i, h00 = g[p], h10 = g[p + 1], h01 = g[p + W], h11 = g[p + W + 1];
  return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
export function normalAt(x, z, o = new V3()) { return o.set(height(x - 1, z) - height(x + 1, z), 2, height(x, z - 1) - height(x, z + 1)).normalize(); }
export function mudAt(x, z) {
  const rain = G.env?.rain ?? .45;
  const rd = roadD(x, z);
  const road = smooth(5.8, 1.4, rd) * lerp(.5, 1, rain);
  const pad = inPaddy(x, z) * lerp(.62, 1, rain);
  const h = height(x, z);
  const shore = smooth(.45, -.15, h) * smooth(-1.35, -.4, h) * .78;
  const dampFloor = lerp(.08, .36, rain);
  return clamp(Math.max(road, pad, shore, dampFloor), 0, 1);
}

// ---------------------------------------------------------------- colliders: yaw-oriented boxes + round trunks in a 16 m hash
const HC = 16, grid = new Map(); let stamp = 0;
const cellsOf = (x, z, r, f) => { for (let i = Math.floor((x - r) / HC); i <= Math.floor((x + r) / HC); i++) for (let j = Math.floor((z - r) / HC); j <= Math.floor((z + r) / HC); j++) f(i * 4096 + j); };
export function addBox(x, z, hx, hz, y0, y1, yaw = 0, o = {}) { const b = { x, z, hx, hz, y0, y1, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(hx, hz), st: 0, ...o }; cellsOf(x, z, b.r, k => (grid.get(k) || grid.set(k, new Set()).get(k)).add(b)); return b; }
export function removeCol(b) { cellsOf(b.x, b.z, b.r, k => grid.get(k)?.delete(b)); }
export function near(x, z, r, f) { stamp++; const s = stamp; cellsOf(x, z, r, k => { const l = grid.get(k); if (l) for (const b of l) if (b.st !== s) { b.st = s; if (Math.abs(b.x - x) < b.r + r && Math.abs(b.z - z) < b.r + r) f(b); } }); }
export function pushOut(p, r, y0, y1) { // circle vs world; mutates p, returns true if it touched
  let hit = false; near(p.x, p.z, r, b => { if (y1 < b.y0 || y0 > b.y1) return; const dx = p.x - b.x, dz = p.z - b.z;
    if (b.round) { const d = Math.hypot(dx, dz), m = b.hx + r; if (d < m) { const k = m / (d || 1e-3); p.x = b.x + dx * k; p.z = b.z + dz * k; hit = true; } return; }
    const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c, qu = clamp(u, -b.hx, b.hx), qv = clamp(v, -b.hz, b.hz); let nu = u, nv = v; const ou = u - qu, ov = v - qv, d2 = ou * ou + ov * ov;
    if (d2 >= r * r) return; if (d2 > 1e-8) { const d = Math.sqrt(d2), k = r / d; nu = qu + ou * k; nv = qv + ov * k; } else if (b.hx - Math.abs(u) < b.hz - Math.abs(v)) nu = Math.sign(u || 1) * (b.hx + r); else nv = Math.sign(v || 1) * (b.hz + r);
    p.x = b.x + nu * b.c + nv * b.s; p.z = b.z - nu * b.s + nv * b.c; hit = true; }); return hit;
}
export function floorAt(x, z, y, step = .55, r = .18) { let h = height(x, z); near(x, z, r, b => { if (b.round || b.y1 > y + step || b.y1 < h) return; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) <= b.hx + r && Math.abs(dx * b.s + dz * b.c) <= b.hz + r) h = b.y1; }); return h; }
export function ceilAt(x, z, y) { let c = 1e9; near(x, z, .3, b => { if (b.round || b.y0 < y) return; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) <= b.hx + .25 && Math.abs(dx * b.s + dz * b.c) <= b.hz + .25) c = Math.min(c, b.y0); }); return c; }
function rayBox(b, ox, oy, oz, dx, dy, dz, max) {
  const x = ox - b.x, z = oz - b.z;
  if (b.round) { const A = dx * dx + dz * dz; if (A < 1e-9) return -1; const B = x * dx + z * dz, C = x * x + z * z - b.hx * b.hx, D = B * B - A * C; if (D < 0) return -1; const t = (-B - Math.sqrt(D)) / A; if (t < 0 || t > max) return -1; const y = oy + dy * t; return y > b.y0 && y < b.y1 ? t : -1; }
  const u = x * b.c - z * b.s, v = x * b.s + z * b.c, du = dx * b.c - dz * b.s, dv = dx * b.s + dz * b.c; let t0 = 0, t1 = max;
  const ax = (o, d, lo, hi) => { if (Math.abs(d) < 1e-9) return o >= lo && o <= hi; let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; return t0 <= t1; };
  return ax(u, du, -b.hx, b.hx) && ax(v, dv, -b.hz, b.hz) && ax(oy, dy, b.y0, b.y1) ? t0 : -1;
}
export function raycast(o, d, max, { terrain = true, skip = null, thin = true, cam = false } = {}) { // first world hit {t, b|null}
  let best = max, box = null, hit = false; stamp++; const s = stamp, L = Math.hypot(d.x, d.z), step = HC * .5, n = Math.ceil(max * L / step) + 1;
  for (let i = 0; i <= n; i++) { const t = Math.min(max, i * step / (L || 1)); if (t > best + step * 2) break; const l1 = Math.floor((o.x + d.x * t) / HC), l2 = Math.floor((o.z + d.z * t) / HC);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const l = grid.get((l1 + a) * 4096 + l2 + c); if (l) for (const b of l) if (b.st !== s) { b.st = s; if (b === skip || (!thin && b.thin) || (b.ghost && !cam)) continue; const q = rayBox(b, o.x, o.y, o.z, d.x, d.y, d.z, best); if (q >= 0 && q < best) { best = q; box = b; hit = true; } } } if (L < 1e-4) break; }
  if (terrain) { let prev = 0; const m = best; for (let t = 1; ; t += clamp(t * .03, 1, 4)) { const u = Math.min(t, m), y = o.y + d.y * u; if (y < height(o.x + d.x * u, o.z + d.z * u)) { let a = prev, b = u; for (let k = 0; k < 7; k++) { const c = (a + b) / 2; if (o.y + d.y * c < height(o.x + d.x * c, o.z + d.z * c)) b = c; else a = c; } best = b; box = null; hit = true; break; } prev = u; if (u >= m) break; } }
  return hit ? { t: best, b: box } : null;
}
const tv = new V3(); export function los(a, b, opt) { tv.subVectors(b, a); const d = tv.length(); if (d < .01) return true; tv.divideScalar(d); for (const s of G.smokes) { const t = clamp(tv.dot(new V3().subVectors(s.pos, a)), 0, d); if (new V3().copy(a).addScaledVector(tv, t).distanceTo(s.pos) < s.r) return false; } return !raycast(a, tv, d, opt); }

// ---------------------------------------------------------------- navigation: straight line first, bounded A* on a 1 m grid when blocked
export const blocked = (x, z, y) => { let b = false; near(x, z, .42, c => { if (b || c.y1 < y + .55 || c.y0 > y + 1.6) return; const dx = x - c.x, dz = z - c.z; if (c.round) b = Math.hypot(dx, dz) < c.hx + .42; else b = Math.abs(dx * c.c - dz * c.s) < c.hx + .4 && Math.abs(dx * c.s + dz * c.c) < c.hz + .4; }); return b; };
export function clearWalk(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .6); for (let i = 1; i < n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); if (blocked(x, z, height(x, z))) return false; } return true; }
export function findPath(a, b) {
  const far = Math.hypot(b.x - a.x, b.z - a.z); if (far > 60) { let x, z, k = 56; do { x = a.x + (b.x - a.x) / far * k; z = a.z + (b.z - a.z) / far * k; k -= 3; } while (k > 20 && blocked(x, z, height(x, z))); b = { x, z }; } if (clearWalk(a, b)) return [b]; const m = 14, x0 = Math.floor(Math.min(a.x, b.x)) - m, z0 = Math.floor(Math.min(a.z, b.z)) - m, w = Math.ceil(Math.abs(a.x - b.x)) + 2 * m, h = Math.ceil(Math.abs(a.z - b.z)) + 2 * m;
  const g = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), bl = new Int8Array(w * h), id = (x, z) => clamp(Math.round(z - z0), 0, h - 1) * w + clamp(Math.round(x - x0), 0, w - 1), s = id(a.x, a.z), e = id(b.x, b.z), ex = e % w, ez = e / w | 0;
  const heap = [[0, s]]; g[s] = 0; let it = 0, end = -1, bh = 1e9; const push = q => { let i = heap.push(q) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  while (heap.length && it++ < 5000) { const [, c] = pop(), x = c % w, z = c / w | 0, hd = Math.hypot(x - ex, z - ez); if (hd < bh) { bh = hd; end = c; } if (c === e) break;
    for (let k = 0; k < 8; k++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dz = [0, 0, 1, -1, 1, -1, 1, -1][k], nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue; const n = nz * w + nx; if (!bl[n]) bl[n] = n !== e && blocked(nx + x0, nz + z0, height(nx + x0, nz + z0)) ? 1 : 2; if (bl[n] === 1) continue; const q = g[c] + (k > 3 ? 1.414 : 1); if (q < g[n]) { g[n] = q; from[n] = c; push([q + Math.hypot(nx - ex, nz - ez), n]); } } }
  const path = []; for (let c = end; c >= 0 && c !== s; c = from[c]) path.push({ x: c % w + x0, z: (c / w | 0) + z0 }); path.reverse(); const out = []; let cur = a; for (let i = 0; i < path.length; i++) if (i === path.length - 1 || !clearWalk(cur, path[i + 1])) { out.push(path[i]); cur = path[i]; } if (end === e) out.push(b); return out;
}
