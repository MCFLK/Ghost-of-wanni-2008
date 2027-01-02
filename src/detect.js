// Directional detection arcs + scope lens shading
import { G } from './core.js';
import { BI } from './rig.js';
const add = (tag, css) => { const el = document.createElement(tag); el.style.cssText = 'position:fixed;pointer-events:none;' + css; document.body.appendChild(el); return el; };
const lens = add('div', 'inset:0;z-index:1;opacity:0;transition:opacity .12s;background:radial-gradient(circle at 50% 50%,transparent 27vmin,rgba(0,0,0,.28) 38vmin,rgba(0,0,0,.72) 50vmin)');
const cv = add('canvas', 'left:50%;top:50%;width:240px;height:240px;transform:translate(-50%,-50%);z-index:5'), c = cv.getContext('2d'), seen = new Map();
cv.width = cv.height = 240;
const bar = add('div', 'left:50%;top:62%;width:180px;height:6px;margin-left:-90px;background:rgba(0,0,0,.55);z-index:5;display:none'), fill = document.createElement('div');
fill.style.height = '100%'; bar.appendChild(fill);
try { if (G.player) G.player.fpAds = localStorage.getItem('fpAds') === '1'; } catch {}
const uFP = { value: 0 };
let patched = null;
// first person: drop head pixels in the colour pass only, so head and hat still cast shadows
function view(P) {
  const s = P && P.sol; if (!s) return;
  if (patched !== s) {
    patched = s;
    const base = s.mesh.material, m = base.clone(), y = (s.J[BI.neck_01].y + .04).toFixed(3);
    m.onBeforeCompile = (sh, r) => {
      base.onBeforeCompile.call(m, sh, r); sh.uniforms.uFP = uFP;
      sh.vertexShader = 'varying float vHd;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vHd = step(${y}, position.y) * step(abs(position.x), .22);`);
      sh.fragmentShader = 'uniform float uFP; varying float vHd;\n' + sh.fragmentShader.replace('void main() {', 'void main() { if (uFP > .5 && vHd > .5) discard;');
    };
    m.customProgramCacheKey = () => base.customProgramCacheKey.call(base) + 'fp';
    s.mesh.material = m;
<<<<<<< HEAD
    if (s.hat) { // clone() does not carry custom shader code, so hand it over or the hat renders white
      const h = base.clone(); h.onBeforeCompile = (sh, r) => base.onBeforeCompile.call(h, sh, r); h.customProgramCacheKey = () => base.customProgramCacheKey.call(base); s.hat.material = h;
    }
=======
    if (s.hat) s.hat.material = s.hat.material.clone();
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
  }
  uFP.value = G.mode === 'play' && !P.dead && P.fpK > .5 ? 1 : 0;
  if (s.hat) s.hat.material.colorWrite = s.hat.material.depthWrite = !uFP.value;
}
let last = performance.now();
(function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000) || 0; last = now;
  const P = G.player, play = G.mode === 'play' && P && !P.dead;
  lens.style.opacity = play && G.scoped ? 1 : 0;
  view(P);
  const t = play && P.healT != null;
  bar.style.display = play && (t || P.healCd > 1) ? 'block' : 'none';
  if (bar.style.display === 'block') { fill.style.width = (t ? P.heal * 100 : P.healCd * 10) + '%'; fill.style.background = t ? '#7fd17f' : '#777'; }
  c.clearRect(0, 0, 240, 240);
  if (!play) { seen.clear(); return; }
  const list = [];
  for (const e of G.enemies) {
    const v = e.dead ? 0 : e.state === 'COMBAT' || e.state === 'ALERT' ? 1 : e.sus || 0;
    let m = seen.get(e);
    if (!m && v < .05) continue;
    if (!m) seen.set(e, m = { v: 0, a: 0, hot: 0 });
    m.v += (v - m.v) * Math.min(1, dt * 10);
    m.hot = v >= 1 ? m.hot + dt : 0;
    m.a += ((v >= .05 && m.hot < 2.5 ? 1 : 0) - m.a) * Math.min(1, dt * 6);
    if (m.a < .02 && v < .05) { seen.delete(e); continue; }
    list.push([e, m]);
  }
  list.sort((a, b) => b[1].v - a[1].v);
  for (const [e, m] of list.slice(0, 4).reverse()) {
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, s = Math.sin(P.yaw), k = Math.cos(P.yaw);
    const ang = Math.atan2(-dx * k + dz * s, dx * s + dz * k) - Math.PI / 2;
    const col = m.v > .97 ? '#ff2418' : `rgb(255,${Math.round(215 - 175 * m.v)},40)`;
    c.globalAlpha = m.a; c.lineCap = 'round';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,.45)';
    c.beginPath(); c.arc(120, 120, 92, ang - .3, ang + .3); c.stroke();
    c.lineWidth = 5; c.strokeStyle = col;
    const h = .3 * Math.max(.05, m.v);
    c.beginPath(); c.arc(120, 120, 92, ang - h, ang + h); c.stroke();
    c.fillStyle = col; c.beginPath();
    for (const [r, o] of [[108, 0], [98, -.07], [98, .07]]) c.lineTo(120 + Math.cos(ang + o) * r, 120 + Math.sin(ang + o) * r);
    c.fill();
  }
})(last);
