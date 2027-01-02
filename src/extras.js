// autosave, awareness arrows, waypoint, map relief, laser dot, gunshot punch
import { G, HALF, height, angDiff } from './core.js';
import { P } from './player.js';
import { C, save } from './missions.js';
const $ = id => document.getElementById(id);
const el = (css, parent = document.body, tag = 'div') => { const e = document.createElement(tag); e.style.cssText = 'position:absolute;pointer-events:none;' + css; parent.append(e); return e; };

const keep = () => { if (G.mode === 'play' && !P.dead && (C.m || C.done)) save(true); };
setInterval(keep, 4000); addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

const layer = el('inset:0;position:fixed;overflow:hidden;z-index:5');
const dot = el('left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:#ff2a2a;box-shadow:0 0 6px 2px #ff2a2a', layer);
const way = el('left:50%;top:64px;transform:translateX(-50%);color:#7fe0ff;font:600 13px system-ui;text-shadow:0 1px 3px #000', layer);
const arrows = Array.from({ length: 6 }, () => { const a = el('left:50%;top:50%;width:26px;height:34px;margin:-17px -13px', layer), shape = 'position:absolute;inset:0;clip-path:polygon(50% 0,100% 100%,50% 72%,0 100%);'; el(shape + 'background:#fff8', a); a.fill = el(shape + 'background:#ff2b1c', a); return a; });
const toEnemy = p => angDiff(P.yaw, Math.atan2(p.x - P.pos.x, p.z - P.pos.z));

let wp = null; try { wp = JSON.parse(localStorage.getItem('gw-wp')); } catch { }
const setWp = v => { wp = v; try { localStorage.setItem('gw-wp', JSON.stringify(v)); } catch { } };
let relief, pin, wired;
function wireMap() {
  wired = true; const big = $('big'), box = $('mapw');
  relief = el('mix-blend-mode:overlay;left:0;top:0', box, 'canvas'); relief.width = relief.height = 320; box.insertBefore(relief, $('nodes'));
  const x = relief.getContext('2d'), img = x.createImageData(320, 320), s = 7000 / 320;
  for (let j = 0; j < 320; j++) for (let i = 0; i < 320; i++) { const wx = i * s - HALF, wz = j * s - HALF, h = height(wx, wz), slope = height(wx - s, wz - s) - h, v = Math.max(0, Math.min(255, 128 - slope * 22 + h * 1.5)), k = (j * 320 + i) * 4; img.data.set([v, v, v, 255], k); }
  x.putImageData(img, 0, 0);
  pin = el('width:14px;height:14px;margin:-7px;border:3px solid #7fe0ff;border-radius:50%;box-shadow:0 0 6px #000;z-index:3', box);
  box.addEventListener('click', e => { if (e.target.closest('button')) return; const r = big.getBoundingClientRect(); setWp([(e.clientX - r.left) / r.width * 7000 - HALF, (e.clientY - r.top) / r.height * 7000 - HALF]); });
  box.addEventListener('contextmenu', () => setWp(null));
}
function tick() {
  requestAnimationFrame(tick);
  const map = $('map').classList.contains('on'), play = G.mode === 'play' && !G.paused && !P.dead;
  if (map) {
    if (!wired) wireMap();
    const b = $('big'); Object.assign(relief.style, { left: b.offsetLeft + 'px', top: b.offsetTop + 'px', width: b.offsetWidth + 'px', height: b.offsetHeight + 'px' });
    pin.style.display = wp ? '' : 'none'; if (wp) { pin.style.left = b.offsetLeft + (wp[0] + HALF) / 7000 * b.offsetWidth + 'px'; pin.style.top = b.offsetTop + (wp[1] + HALF) / 7000 * b.offsetHeight + 'px'; }
  }
  layer.style.display = play ? '' : 'none'; if (!play) return;
  dot.style.display = G.scoped ? '' : 'none';
  way.textContent = '';
  if (wp) { const q = toEnemy({ x: wp[0], z: wp[1] }), d = Math.hypot(wp[0] - P.pos.x, wp[1] - P.pos.z); way.textContent = `◆ ${Math.round(d)} m ${Math.abs(q) < .25 ? '▲' : q > 0 ? '◀' : '▶'}`; if (d < 8) setWp(null); }
  const seen = G.enemies.filter(e => !e.dead && e.sus > .02).sort((a, b) => b.sus - a.sus);
  arrows.forEach((a, i) => { const e = seen[i]; a.style.display = e ? '' : 'none'; if (!e) return; a.style.transform = `rotate(${-toEnemy(e.pos)}rad) translateY(-120px)`; a.fill.style.clipPath = `inset(${100 - Math.min(1, e.sus) * 100}% 0 0 0)`; });
}
requestAnimationFrame(tick);

let ac, noise;
export function boom(k) {
  try {
    ac ||= new AudioContext(); ac.resume();
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const [len, f, v] = k === 'sniper' ? [.9, 900, .9] : k === 'rifle' ? [.28, 1800, .55] : [.18, 2600, .4], t = ac.currentTime, src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 3, t); lp.frequency.exponentialRampToValueAtTime(f / 6, t + len);
    g.gain.setValueAtTime(v * (+G.q.vol || 0), t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    src.connect(lp).connect(g).connect(ac.destination); src.start(t); src.stop(t + len);
  } catch { }
}
