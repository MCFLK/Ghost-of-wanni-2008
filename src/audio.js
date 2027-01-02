// Procedural Web Audio: weather, weapons, muddy/running footsteps, crashes, fire, breathing, Base radio & bundled Sinhala VO.
import { G, on, clamp, lerp, sat, V3 } from './core.js';

let c, out, voG, voRadio, noiseB, rainG, rainF, hissG, windG, nightG, droneG, waterG, fireG, breathG, breathF, radioG, radioF, verb;
let musicG, musicWetG, padG, padF, padOscs = [], musT = 0, musStep = 0, musChord = 0, musIntensity = 0, musFluteCd = 2.5, musWasCombat = false;
let pulseT = 0, fr = 4, fireTickT = .6, breathPh = 0, exert = 0;
let radioActive = false, radioEndT = 0, radioTimer = null, radioPulseT = 0;
let voTimer = null, voSrc = null, voSeq = 0, voSpeaking = false, voDuck = 1, voEndCb = null;
const voBufs = new Map(), voLoads = new Map(), voFail = new Map(), voQueue = [];
let voQueueBusy = false, voQueueTimer = null;
const vol = { v: .8 };
export const A = { on: false };

function wakeBuffer() {
  if (!c) return;
  try {
    const b = c.createBuffer(1, 1, c.sampleRate);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(c.destination);
    s.start(0);
  } catch { }
}

export function resumeAudio() {
  if (!c) return;
  if (c.state === 'suspended' || c.state === 'interrupted') {
    c.resume().then(wakeBuffer).catch(() => { });
  }
}

export function initAudio() {
  if (c) { resumeAudio(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { c = new AC(); } catch { return; }
  A.on = true;
  resumeAudio();
  wakeBuffer();

  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4.5; comp.knee.value = 12;
  out = c.createGain(); out.gain.value = vol.v;
  out.connect(comp); comp.connect(c.destination);

  // Dedicated voice bus so Sinhala dialogue stays clear and loud over storm/rotor FX
  voG = c.createGain();
  voG.gain.value = 1.4;
  voG.connect(out);

  // Tactical radio voice filter chain for Base transmissions (band-limited 310Hz–3.1kHz with slight mid boost)
  const rHp = c.createBiquadFilter(); rHp.type = 'highpass'; rHp.frequency.value = 310; rHp.Q.value = .7;
  const rPk = c.createBiquadFilter(); rPk.type = 'peaking'; rPk.frequency.value = 1650; rPk.Q.value = 1.2; rPk.gain.value = 4.5;
  const rLp = c.createBiquadFilter(); rLp.type = 'lowpass'; rLp.frequency.value = 3100; rLp.Q.value = .8;
  rHp.connect(rPk); rPk.connect(rLp); rLp.connect(voG);
  voRadio = rHp;

  // Shared white noise buffer (4s)
  noiseB = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
  const d = noiseB.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // Jungle slapback / distance reverb impulse
  const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
  for (let k = 0; k < 2; k++) {
    const q = ir.getChannelData(k);
    for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2) * (i < 900 ? .2 : 1);
  }
  verb = c.createConvolver(); verb.buffer = ir;
  const vg = c.createGain(); vg.gain.value = .5;
  verb.connect(vg); vg.connect(out);

  const loop = (type, f, q) => {
    const s = c.createBufferSource();
    s.buffer = noiseB; s.loop = true; s.playbackRate.value = .8 + Math.random() * .3;
    const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(b); b.connect(g); g.connect(out);
    s.start(0, Math.random() * 3);
    return [g, b];
  };

  [rainG, rainF] = loop('lowpass', 1500, .3);
  [hissG] = loop('highpass', 3800, .3);
  [windG, A.wf] = loop('bandpass', 260, .8);
  [waterG] = loop('bandpass', 520, .9);
  [fireG] = loop('bandpass', 920, .75);
  [breathG, breathF] = loop('bandpass', 520, 1.35);
  [radioG, radioF] = loop('bandpass', 1680, 1.85);

  nightG = c.createGain(); nightG.gain.value = 0; nightG.connect(out);
  for (const [f, m] of [[4300, 17], [5150, 23], [3650, 11]]) {
    const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    o.frequency.value = f; g.gain.value = .008;
    l.type = 'square'; l.frequency.value = m; lg.gain.value = .008;
    l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(nightG);
    o.start(); l.start();
  }

  droneG = c.createGain(); droneG.gain.value = 0;
  const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 210;
  df.connect(droneG); droneG.connect(out); A.df = df;
  for (const f of [41.2, 41.5, 61.7, 82.1]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const g = c.createGain(); g.gain.value = .16;
    o.connect(g); g.connect(df); o.start();
  }

  // Adaptive soundtrack bus (warm dry + jungle reverb send, ducks smoothly under Sinhala VO)
  musicG = c.createGain(); musicG.gain.value = 0;
  musicG.connect(out);
  musicWetG = c.createGain(); musicWetG.gain.value = .42;
  musicG.connect(musicWetG); musicWetG.connect(verb);

  padG = c.createGain(); padG.gain.value = 0;
  padF = c.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 340; padF.Q.value = 1.2;
  padF.connect(padG); padG.connect(musicG);
  padOscs = [];
  for (const [f, type, lv, dtune] of [[73.42, 'sawtooth', .20, -4], [110.0, 'triangle', .18, 3], [146.83, 'sawtooth', .12, 6]]) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = dtune;
    g.gain.value = lv;
    o.connect(g); g.connect(padF); o.start();
    padOscs.push(o);
  }
  // Subtle analog pitch drift LFO so the pad breathes organically
  const pLfo = c.createOscillator(), pLg = c.createGain();
  pLfo.frequency.value = .11; pLg.gain.value = 26;
  pLfo.connect(pLg); pLg.connect(padF.frequency); pLfo.start();

  // Gently preload only the first 3 intro lines serially so we never trigger Cloud Run/proxy rate limits
  preloadVO(['c1a', 'c1b', 'c1c']);
}

export const setVol = v => {
  const n = Number.isFinite(v) ? clamp(v, 0, 1) : .8;
  vol.v = n;
  if (out) out.gain.value = n;
  if (VO.cur) { try { VO.cur.volume = n; } catch { } }
};

const ear = new V3();

function chan(p, ref, wet = .15) {
  const g = c.createGain(); let d = 0;
  if (p) {
    d = G.cam.position.distanceTo(p);
    const pn = c.createStereoPanner();
    ear.subVectors(p, G.cam.position).normalize();
    const m = G.cam.matrixWorld.elements;
    pn.pan.value = clamp((ear.x * m[0] + ear.y * m[1] + ear.z * m[2]) * .8, -1, 1) * sat(d / 3);
    g.gain.value = 1 / (1 + (d / ref) ** 1.5);
    const f = c.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.value = clamp(18000 * Math.exp(-d / 150), 500, 18000);
    g.connect(f); f.connect(pn); pn.connect(out);
    if (wet) { const w = c.createGain(); w.gain.value = wet * (1 + d / 60); pn.connect(w); w.connect(verb); }
  } else {
    g.connect(out);
    if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(verb); }
  }
  return [g, d];
}

const N = (dst, type, f0, f1, q, a, t, at = 0, att = .002) => {
  const s = c.createBufferSource(); s.buffer = noiseB;
  const b = c.createBiquadFilter(); b.type = type; b.Q.value = q;
  const n = c.currentTime + at;
  b.frequency.setValueAtTime(Math.max(20, f0), n);
  b.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t);
  const g = c.createGain();
  g.gain.setValueAtTime(0, n);
  g.gain.linearRampToValueAtTime(Math.max(.0009, a), n + Math.min(att, t * .4));
  g.gain.exponentialRampToValueAtTime(.0008, n + t);
  s.connect(b); b.connect(g); g.connect(dst);
  s.start(n, Math.random() * 3); s.stop(n + t + .05);
};

const T = (dst, type, f0, f1, a, t, at = 0) => {
  const o = c.createOscillator(), g = c.createGain(), n = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(Math.max(15, f0), n);
  o.frequency.exponentialRampToValueAtTime(Math.max(15, f1), n + t);
  g.gain.setValueAtTime(Math.max(.0009, a), n);
  g.gain.exponentialRampToValueAtTime(.0008, n + t);
  o.connect(g); g.connect(dst);
  o.start(n); o.stop(n + t + .05);
};

const R = (a, b) => a + Math.random() * (b - a);

const S = {
  // Weapons
  rifle(p) { const [d] = chan(p, 34, .35); N(d, 'lowpass', 7000, 300, .6, 1.1, .22); N(d, 'highpass', 2600, 900, .4, .5, .06); T(d, 'sine', 170, 42, .9, .16); },
  sniper(p) { const [d] = chan(p, 48, .6); N(d, 'lowpass', 9000, 180, .6, 1.3, .42); T(d, 'sine', 130, 30, 1.1, .3); N(d, 'highpass', 3000, 700, .5, .6, .09); },
  pistol(p) { const [d] = chan(p, 7, .04); N(d, 'bandpass', 2300, 700, .9, .42, .09); N(d, 'highpass', 5200, 2600, .5, .10, .05); T(d, 'sine', 210, 80, .22, .06); N(d, 'highpass', 3600, 3000, 2, .07, .03, .06); },

  // Explosions & weather
  boom(p) { const [d, r] = chan(p, 75, .6), l = p ? r / 340 : 0; N(d, 'lowpass', 3500, 45, .5, 2, 1.7, l); T(d, 'sine', 85, 20, 2, 1.1, l); N(d, 'lowpass', 500, 60, .5, .8, 3.2, l + .05, .05); },
  thunder() { const [d] = chan(null, 1, .5), l = .5 + Math.random() * 2; N(d, 'lowpass', 900, 50, .4, .75, 1.4, l, .02); for (let i = 0; i < 5; i++) N(d, 'lowpass', 230 + Math.random() * 170, 38, .5, .5 * Math.random() + .2, 2 + Math.random() * 2, l + .15 + Math.random() * 1.8, .3); },

  // Layered surface footsteps: pass run = 1 (or 0..1) for heavier running cadence & splatter
  mud(p, k = 1, run = 0) {
    const [d] = chan(p, 4.5, .02);
    const rv = clamp(run || 0, 0, 1);
    const v = R(.88, 1.14);
    T(d, 'sine', R(74, 96) + rv * 18, 34, (.22 + rv * .16) * k, .095 + rv * .02);
    N(d, 'lowpass', (390 + rv * 180) * v, 110, 1.3, (.44 + rv * .18) * k, .15 + rv * .03, 0, .005);
    N(d, 'bandpass', 580 * v, 1380 * v, 4.2, (.28 + rv * .14) * k, .095, .018, .012);
    N(d, 'bandpass', 1240 * v, 360 * v, 3.6, (.25 + rv * .16) * k, .13, .062, .018);
    const drops = rv > .4 ? 3 : k > .6 ? 2 : 1;
    for (let i = 0; i < drops; i++) {
      N(d, 'highpass', R(2200, 3800), R(1400, 2100), 1.4, R(.07, .13) * k * (1 + rv * .65), R(.035, .065), .015 + i * R(.022, .042), .002);
    }
  },
  leaf(p, k = 1, run = 0) {
    const [d] = chan(p, 4.2, .02);
    const rv = clamp(run || 0, 0, 1);
    const v = R(.88, 1.14);
    T(d, 'sine', R(72, 92) + rv * 14, 38, (.14 + rv * .12) * k, .07);
    N(d, 'lowpass', (340 + rv * 160) * v, 105, 1.0, (.26 + rv * .16) * k, .10);
    N(d, 'highpass', 2100 * v, 3900 * v, .6, (.16 + rv * .12) * k, .15 + rv * .04, .005, .01);
    if (rv > .25 || Math.random() < .35) {
      N(d, 'bandpass', R(1700, 2900), 900, 4.5, (.10 + rv * .09) * k, .032, R(.01, .05), .001);
    }
  },
  wade(p, k = 1, run = 0) {
    const [d] = chan(p, 5.5, .03);
    const rv = clamp(run || 0, 0, 1);
    const v = R(.9, 1.12);
    T(d, 'sine', R(65, 85), 34, (.20 + rv * .14) * k, .11);
    N(d, 'bandpass', 620 * v, 1850 * v, .9, (.44 + rv * .20) * k, .32 + rv * .06, 0, .035);
    N(d, 'highpass', 2500 * v, 3800 * v, .55, (.14 + rv * .12) * k, .30 + rv * .08, .06, .025);
    if (rv > .3) N(d, 'bandpass', 1400 * v, 2800 * v, 1.6, .18 * k, .22, .12, .02);
  },
  hard(p, k = 1, run = 0) {
    const [d] = chan(p, 4.5, .12);
    const rv = clamp(run || 0, 0, 1);
    const v = R(.92, 1.10);
    N(d, 'bandpass', 1320 * v, 440, 1.6, (.36 + rv * .20) * k, .058);
    T(d, 'sine', 130 * v, 56, (.24 + rv * .16) * k, .06);
    N(d, 'bandpass', 1650 * v, 620, 1.8, (.20 + rv * .16) * k, .045, rv > .4 ? .035 : .058);
  },
  gear(p, k = 1) {
    const [d] = chan(p, 3.5, 0);
    const v = R(.9, 1.12);
    N(d, 'bandpass', 1100 * v, 2100 * v, 1.4, .12 * k, .11, .01, .025);
    if (k > .45) {
      T(d, 'triangle', R(2600, 3400), R(1900, 2400), .036 * k, .035, R(.02, .06));
    }
  },
  landHeavy(p, k = 1) {
    const [d] = chan(p, 8, .08);
    const s = clamp(k, .3, 1.4);
    T(d, 'sine', 115, 32, .80 * s, .20);
    N(d, 'lowpass', 620, 85, .9, .62 * s, .26);
    N(d, 'bandpass', 1650, 520, 1.3, .26 * s, .18, .02);
    N(d, 'highpass', 2400, 1400, 1.5, .16 * s, .14, .05);
  },
  woodCrash(p, k = 1) {
    const [d] = chan(p, 10, .14);
    const s = clamp(k, .25, 1.3);
    T(d, 'triangle', R(140, 190), 58, .44 * s, .12);
    N(d, 'bandpass', 720, 240, 2.2, .48 * s, .16);
    N(d, 'bandpass', 2100, 680, 3.4, .28 * s, .09, .025);
  },
  scrape(p, k = 1) {
    const [d] = chan(p, 80, .38);
    const s = clamp(k, .25, 1.4);
    T(d, 'sawtooth', 420, 165, .14 * s, 1.65);
    T(d, 'sawtooth', 448, 174, .11 * s, 1.65, .04);
    N(d, 'bandpass', 2400, 680, 5.5, .36 * s, 1.55, 0, .08);
    N(d, 'bandpass', 1150, 320, 3.0, .28 * s, 1.8, .12, .1);
    for (let i = 0; i < 4; i++) {
      N(d, 'highpass', R(2200, 4200), R(900, 1800), 2.5, .18 * s, R(.12, .24), i * .34 + R(0, .12), .01);
    }
  },
  crash(p, k = 1) {
    const [d, r] = chan(p, 90, .55);
    const l = p ? Math.min(.5, r / 340) : 0;
    const s = clamp(k, .2, 1.5);
    T(d, 'sine', 96, 22, 1.35 * s, 1.15, l);
    N(d, 'lowpass', 2800, 42, .55, 1.3 * s, 1.9, l, .006);
    N(d, 'bandpass', 1550, 290, 2.2, .72 * s, .85, l + .02, .008);
    T(d, 'sawtooth', 260, 68, .22 * s, .7, l + .01);
    N(d, 'highpass', 3200, 900, 1.2, .45 * s, .32, l + .03, .004);
    for (let i = 0; i < 7; i++) {
      const at = l + .12 + i * R(.14, .26);
      const decay = 1 - i * .1;
      N(d, 'bandpass', R(950, 3600), R(320, 1200), R(2.5, 6), R(.14, .32) * s * decay, R(.06, .19), at, .003);
      if (i % 2 === 0) T(d, 'triangle', R(480, 1300), R(180, 420), R(.06, .12) * s * decay, R(.05, .14), at);
    }
    N(d, 'highpass', 2800, 1400, .6, .24 * s, 2.4, l + .35, .18);
    N(d, 'lowpass', 420, 65, .7, .42 * s, 2.2, l + .25, .12);
  },

  // Combat & world interactions
  dry() { const [d] = chan(null, 1, 0); N(d, 'highpass', 2600, 2400, 3, .22, .03); },
  reload() { const [d] = chan(null, 1, .02); N(d, 'bandpass', 1500, 900, 4, .4, .06, .22); N(d, 'bandpass', 1100, 1700, 4, .45, .07, 1.0); N(d, 'highpass', 2300, 1500, 2, .4, .06, 1.42); N(d, 'highpass', 1900, 2600, 2, .4, .05, 1.54); },
  swap() { const [d] = chan(null, 1, 0); N(d, 'bandpass', 1500, 800, 2, .2, .1); },
  swing(p) { const [d] = chan(p, 5, 0); N(d, 'bandpass', 700, 2100, 1.5, .32, .16, 0, .05); },
  wrap(p) { const [d] = chan(p, 4, 0); N(d, 'bandpass', 1800, 700, 1, .22, .3); N(d, 'highpass', 2500, 3500, 1, .1, .18, .16); },
  exhale(p) { const [d] = chan(p, 4, 0); N(d, 'lowpass', 800, 250, 1, .2, .7); },
  stab(p) { const [d] = chan(p, 4, 0); N(d, 'lowpass', 900, 160, 2, .7, .13); N(d, 'bandpass', 2600, 900, 2, .25, .08, .03); },
  thud(p) { const [d] = chan(p, 6, .02); T(d, 'sine', 95, 38, .6, .16); N(d, 'lowpass', 500, 90, 1, .42, .2); },
  hurt() { const [d] = chan(null, 1, 0); T(d, 'sine', 120, 48, .7, .16); N(d, 'lowpass', 1000, 180, 1, .5, .11); },
  hit() { const [d] = chan(null, 1, 0); T(d, 'triangle', 1500, 900, .13, .05); },
  ric(p) { const [d] = chan(p, 11, .1); N(d, 'bandpass', 3400, 900, 12, .5, .2); },
  snap(p) { const [d] = chan(p, 6, 0); N(d, 'highpass', 3600, 1800, 1, .4, .045); },
  pin() { const [d] = chan(null, 1, 0); T(d, 'triangle', 2800, 2000, .13, .07); N(d, 'highpass', 3800, 3000, 2, .13, .05, .1); },
  hiss(p) { const [d] = chan(p, 11, .1); N(d, 'highpass', 2600, 1500, .5, .4, 5, 0, .2); },
  whistle(p) { const [d] = chan(p, 120, .1); T(d, 'sine', 1750, 480, .2, 1.65); },
  tube(p) { const [d] = chan(p, 80, .5); T(d, 'sine', 160, 45, 1, .24); N(d, 'lowpass', 900, 120, .8, .8, .24); },

  // UI & tactical military radio
  ui() { const [d] = chan(null, 1, 0); T(d, 'sine', 740, 920, .07, .08); },
  obj() { const [d] = chan(null, 1, .4); T(d, 'sine', 392, 392, .11, .5); T(d, 'sine', 587, 587, .10, .8, .13); },
  radio() {
    const [d] = chan(null, 1, 0);
    N(d, 'bandpass', 2000, 1550, 2.2, .16, .11);
    N(d, 'bandpass', 2650, 2650, 5, .07, .28, .08, .02);
    T(d, 'sine', 1480, 1480, .045, .045);
  },
  radioOpen() {
    const [d] = chan(null, 1, 0);
    N(d, 'bandpass', 2200, 1400, 2.4, .24, .11, 0, .004);
    N(d, 'highpass', 3200, 2200, 1.4, .12, .06, .01, .002);
    T(d, 'square', 1780, 1780, .05, .055, .02);
    T(d, 'square', 2240, 2240, .055, .065, .09);
    N(d, 'bandpass', 1800, 1950, 3.0, .10, .18, .13, .02);
  },
  radioClose() {
    const [d] = chan(null, 1, 0);
    T(d, 'square', 1520, 1520, .045, .055, 0);
    T(d, 'square', 1180, 1180, .04, .065, .065);
    N(d, 'bandpass', 2100, 950, 2.8, .20, .11, .11, .003);
    N(d, 'highpass', 3400, 2400, 2.0, .09, .045, .14, .002);
  },
  alert() { const [d] = chan(null, 1, .5); T(d, 'sawtooth', 104, 98, .2, .8); T(d, 'sawtooth', 147, 139, .15, .9); N(d, 'lowpass', 700, 80, 1, .35, .5); },
  susp() { const [d] = chan(null, 1, .4); T(d, 'triangle', 311, 294, .10, .5); },
  down() { const [d] = chan(null, 1, .5); T(d, 'sine', 196, 65, .32, 1.7); },
  gen() { },
  click(p) { const [d] = chan(p, 6, 0); N(d, 'bandpass', 2100, 1500, 5, .4, .04); N(d, 'bandpass', 1500, 1100, 4, .4, .05, .09); },
  power(p) { const [d] = chan(p, 20, .3); T(d, 'sawtooth', 110, 24, .3, 1.8); N(d, 'lowpass', 700, 60, 1, .5, 1.3); },
  rotor(p) { const [d] = chan(p, 60, .1); T(d, 'sine', 62, 38, .8, .085); N(d, 'lowpass', 520, 150, .7, .6, .08); },
  motor(p) { const [d] = chan(p, 22, .05); T(d, 'sawtooth', 52 + Math.random() * 8, 48, .22, .14); N(d, 'lowpass', 300, 180, 1, .28, .14, 0, .04); },
  beat(k) { const [d] = chan(null, 1, .05); T(d, 'sine', 62, 34, .55 * k, .15); T(d, 'sine', 54, 32, .38 * k, .14, .2); },
  frog() { const [d] = chan(null, 1, .3); const f = 260 + Math.random() * 320; for (let i = 0; i < 4; i++) T(d, 'triangle', f, f * .8, .028, .06, i * .11); },
  shout(p) { const [d] = chan(p, 18, .25); for (let i = 0; i < 2; i++) { T(d, 'sawtooth', 190 + Math.random() * 60, 130, .13, .17, i * .21); N(d, 'bandpass', 900, 600, 5, .3, .17, i * .21, .03); } },
  crackle(p, k = 1) { const [d] = chan(p, 9, .04); N(d, 'highpass', R(2600, 4800), R(1200, 2200), 2.5, R(.06, .14) * k, R(.02, .055)); },
};

export function sound(n, p, k, extra) {
  if (!A.on || !S[n] || c.state !== 'running') return;
  try {
    if (p && G.cam.position.distanceTo(p) > 700) return;
    S[n](p?.clone ? p.clone() : p, k, extra);
  } catch (e) { console.warn('sound', n, e.message); }
}
on('sound', sound);

function finishRadioBed() {
  if (!radioActive) return;
  radioActive = false;
  if (radioTimer) { clearTimeout(radioTimer); radioTimer = null; }
  if (radioG && c) radioG.gain.setTargetAtTime(0, c.currentTime, .06);
  sound('radioClose');
}

function stopRadioBed() {
  radioActive = false;
  if (voTimer) { clearTimeout(voTimer); voTimer = null; }
  if (radioTimer) { clearTimeout(radioTimer); radioTimer = null; }
  if (radioG && c) radioG.gain.setTargetAtTime(0, c.currentTime, .08);
}

function startRadioBed(dur, maxWait = false) {
  if (!A.on || !radioG) return;
  stopRadioBed();
  const d = clamp(dur || 3.2, 1.4, maxWait ? 15 : 9.5);
  radioActive = true;
  radioEndT = (c?.currentTime || 0) + d;
  sound('radioOpen');
  radioG.gain.setTargetAtTime(.042, c.currentTime, .05);
  radioTimer = setTimeout(finishRadioBed, Math.max(400, (d - (maxWait ? 0 : .18)) * 1000));
}

export function updateAudio(dt, inside) {
  if (!A.on) return;
  const e = G.env, t = c.currentTime, s = (g, v, tc = .6) => g.gain.setTargetAtTime(v, t, tc), r = e.rain;
  // Smoothly duck storm & ambient loops while Sinhala voice-over is speaking so lines stay crystal clear
  voDuck = lerp(voDuck, voSpeaking ? .48 : 1, 1 - Math.exp(-(voSpeaking ? 8 : 3.2) * dt));

  s(rainG, r * (inside ? .28 : .18) * voDuck);
  rainF.frequency.setTargetAtTime(inside ? 700 : 1500 + r * 900, t, .3);
  s(hissG, r * (inside ? .010 : .045) * voDuck);
  s(windG, (.032 * e.wind + .014 * Math.sin(G.time * .4)) * voDuck);
  A.wf.frequency.setTargetAtTime(230 + 90 * Math.sin(G.time * .27) + 60 * e.wind, t, .8);
  s(nightG, (e.night * .75 + .14) * (1 - r * .65) * (G.alert > 1.5 ? .3 : 1) * voDuck);
  s(waterG, G.nearWater ? .038 * voDuck : 0);

  const nf = clamp(G.nearFire || 0, 0, 1);
  s(fireG, nf * .085 * voDuck, .25);
  if (nf > .12 && (fireTickT -= dt) < 0) {
    fireTickT = lerp(.45, .09, nf) * R(.6, 1.5);
    sound('crackle', G.firePos || null, nf * voDuck);
  }

  const playing = G.mode === 'play' && !G.paused;
  const pl = G.player;
  let targetExert = 0;
  if (playing && pl && !pl.dead) {
    const hv = Math.hypot(pl.vel.x, pl.vel.z);
    const runK = sat((hv - 3.8) / 2.8);
    const fatigue = sat((78 - (pl.stam ?? 100)) / 65);
    targetExert = clamp(runK * .8 + fatigue * .55, 0, 1);
  }
  exert = lerp(exert, targetExert, 1 - Math.exp(-(targetExert > exert ? 2.2 : .8) * dt));
  if (exert > .08 && c.state === 'running') {
    const rate = lerp(.65, 1.35, exert);
    breathPh += dt * rate;
    const wave = Math.sin(breathPh * Math.PI * 2);
    const env = Math.max(0, Math.abs(wave) - .22) / .78;
    s(breathG, env * exert * .036 * voDuck, .06);
    breathF.frequency.setTargetAtTime(wave > 0 ? lerp(520, 740, exert) : lerp(340, 460, exert), t, .08);
  } else {
    s(breathG, 0, .18);
  }

  if (radioActive && c.state === 'running') {
    if (t >= radioEndT + .4) {
      finishRadioBed();
    } else if ((radioPulseT -= dt) < 0) {
      radioPulseT = R(.06, .16);
      const storm = .018 + r * .016;
      const lvl = clamp(storm + R(-.007, .012), .008, .046);
      radioG.gain.setTargetAtTime(lvl, t, .04);
      radioF.frequency.setTargetAtTime(R(1450, 2100), t, .05);
    }
  }

  s(droneG, (G.mode === 'play' ? [.012, .035, .085][Math.min(2, Math.round(G.alert))] : G.mode === 'cut' ? .05 : .028) * voDuck);
  A.df.frequency.setTargetAtTime(170 + G.alert * 210, t, .8);
  updateMusic(dt, t, voDuck, playing);
  pulseT -= dt;
  if (playing && G.alert > .4 && pulseT < 0) { pulseT = lerp(1.15, .5, sat(G.alert / 2)); sound('beat', null, .25 + G.alert * .3); }
  if ((fr -= dt) < 0) { fr = 2 + Math.random() * 7; if (G.alert < 1 && e.sI < 3) sound('frog'); }
}

// ---- Adaptive procedural soundtrack (D Phrygian/Bhairav-tinged cinematic stealth & Sri Lankan drum pulse)
const M_CHORDS = [
  [73.42, 110.00, 146.83], // Dm
  [58.27, 116.54, 146.83], // Bb
  [98.00, 116.54, 146.83], // Gm
  [69.30, 110.00, 164.81], // A / C# tension
];
const M_BASS = [73.42, 77.78, 87.31, 73.42, 98.00, 87.31, 77.78, 73.42];
const M_FLUTE = [293.66, 311.13, 349.23, 392.00, 440.00, 466.16, 523.25, 587.33];
const M_FLUTE_PHRASES = [
  [4, 2, 1, 0],
  [0, 1, 4, 3, 2],
  [4, 5, 4, 2, 0],
  [7, 5, 4, 1, 0],
];

function mPluck(f, amp = .12, dur = 1.9, delay = 0) {
  if (!musicG || !c) return;
  const n = c.currentTime + delay;
  const o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(f, n);
  o.detune.value = R(-3.5, 3.5);
  fl.type = 'lowpass';
  fl.frequency.setValueAtTime(Math.min(2600, f * 5.2), n);
  fl.frequency.exponentialRampToValueAtTime(Math.max(180, f * 1.3), n + dur);
  g.gain.setValueAtTime(.0008, n);
  g.gain.linearRampToValueAtTime(amp, n + .018);
  g.gain.exponentialRampToValueAtTime(.0006, n + dur);
  o.connect(fl); fl.connect(g); g.connect(musicG);
  o.start(n); o.stop(n + dur + .06);
}

function mFlute(f, amp = .09, dur = 2.6, delay = 0) {
  if (!musicG || !c) return;
  const n = c.currentTime + delay;
  // Breathy bansuri-style lead: warm sine slightly scooped into pitch + delicate vibrato + soft air transient
  const o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f * .972, n);
  o.frequency.exponentialRampToValueAtTime(f, n + Math.min(.22, dur * .18));
  vib.frequency.value = 4.9;
  vg.gain.setValueAtTime(0, n);
  vg.gain.linearRampToValueAtTime(f * .009, n + Math.min(.55, dur * .35));
  vib.connect(vg); vg.connect(o.frequency);
  g.gain.setValueAtTime(.0006, n);
  g.gain.linearRampToValueAtTime(amp, n + Math.min(.28, dur * .22));
  g.gain.setValueAtTime(amp * .86, n + dur * .62);
  g.gain.exponentialRampToValueAtTime(.0005, n + dur);
  o.connect(g); g.connect(musicG);
  o.start(n); vib.start(n);
  o.stop(n + dur + .08); vib.stop(n + dur + .08);
  // Subtle breath hiss
  if (noiseB) N(musicG, 'bandpass', f * 1.15, f * .95, 4.5, amp * .30, Math.min(dur * .55, .9), delay, .08);
}

function mDrum(kind, amp = .25, delay = 0) {
  if (!musicG || !c) return;
  const n = c.currentTime + delay;
  if (kind === 'low') {
    // Deep warm Geta Bera / taiko-style thump
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(R(96, 108), n);
    o.frequency.exponentialRampToValueAtTime(42, n + .24);
    g.gain.setValueAtTime(.0008, n);
    g.gain.linearRampToValueAtTime(amp, n + .008);
    g.gain.exponentialRampToValueAtTime(.0006, n + .42);
    o.connect(g); g.connect(musicG);
    o.start(n); o.stop(n + .46);
    if (noiseB) N(musicG, 'lowpass', 420, 95, 1.1, amp * .38, .12, delay, .004);
  } else if (kind === 'rim') {
    // Crisp wooden shell / bera accent tap
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(R(250, 290), n);
    o.frequency.exponentialRampToValueAtTime(145, n + .065);
    g.gain.setValueAtTime(.0008, n);
    g.gain.linearRampToValueAtTime(amp * .65, n + .004);
    g.gain.exponentialRampToValueAtTime(.0006, n + .095);
    o.connect(g); g.connect(musicG);
    o.start(n); o.stop(n + .12);
    if (noiseB) N(musicG, 'bandpass', 1850, 950, 3.0, amp * .32, .055, delay, .002);
  } else if (kind === 'shake' && noiseB) {
    N(musicG, 'highpass', 5200, 3600, .9, amp * .14, .048, delay, .006);
  }
}

function mOst(f, amp = .16, dur = .22) {
  if (!musicG || !c) return;
  const n = c.currentTime;
  const o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f, n);
  fl.type = 'lowpass';
  fl.frequency.setValueAtTime(380, n);
  fl.frequency.exponentialRampToValueAtTime(115, n + dur);
  g.gain.setValueAtTime(.0008, n);
  g.gain.linearRampToValueAtTime(amp, n + .012);
  g.gain.exponentialRampToValueAtTime(.0006, n + dur);
  o.connect(fl); fl.connect(g); g.connect(musicG);
  o.start(n); o.stop(n + dur + .05);
}

function mStab(chord, amp = .18, dur = 1.6) {
  if (!musicG || !c) return;
  const n = c.currentTime;
  const fl = c.createBiquadFilter(), g = c.createGain();
  fl.type = 'lowpass';
  fl.frequency.setValueAtTime(980, n);
  fl.frequency.exponentialRampToValueAtTime(190, n + dur);
  g.gain.setValueAtTime(.0008, n);
  g.gain.linearRampToValueAtTime(amp, n + .06);
  g.gain.exponentialRampToValueAtTime(.0006, n + dur);
  fl.connect(g); g.connect(musicG);
  for (const f of chord) {
    const o = c.createOscillator();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, n);
    o.detune.value = R(-7, 7);
    o.connect(fl); o.start(n); o.stop(n + dur + .08);
  }
}

function updateMusic(dt, t, duck, playing) {
  if (!musicG || !padG || c.state !== 'running') return;
  const dead = G.mode === 'dead' || G.player?.dead;
  const paused = !!G.paused;
  const menu = G.mode === 'menu';
  const cut = G.mode === 'cut';

  // Detect nearby stalking/charging crocodile threat to subtly heighten suspense
  let crocDanger = 0;
  if (playing && G.crocs?.length && G.player) {
    for (const cr of G.crocs) {
      if (cr.dead) continue;
      if (cr.state === 'CHARGE') { crocDanger = 1; break; }
      if (cr.state === 'STALK') crocDanger = Math.max(crocDanger, .55);
    }
  }
  const bossOn = !!(G.enemies?.some(e => e.boss && !e.dead && e.state === 'COMBAT'));
  const tgtInt = dead ? 0 : menu ? .22 : cut ? .48 : bossOn ? 1 : clamp((G.alert || 0) / 1.8 + crocDanger * .45, 0, 1);
  musIntensity = lerp(musIntensity, tgtInt, 1 - Math.exp(-(tgtInt > musIntensity ? 1.8 : .65) * dt));

  const masterLvl = dead ? .05 : paused ? .09 : menu ? .28 : cut ? .30 : lerp(.23, .34, musIntensity);
  musicG.gain.setTargetAtTime(masterLvl * duck, t, dead ? 1.2 : .55);

  const padLvl = dead ? .22 : lerp(.38, .62, musIntensity);
  padG.gain.setTargetAtTime(padLvl, t, .9);
  padF.frequency.setTargetAtTime(dead ? 170 : lerp(260, 740, musIntensity), t, .8);

  if (paused || dead) return;

  // Dramatic hit when combat begins
  const inCombat = playing && musIntensity > .62;
  if (inCombat && !musWasCombat) {
    mStab(M_CHORDS[musChord], .22, 1.8);
    mDrum('low', .34, 0);
  }
  musWasCombat = inCombat;

  // Adaptive step tempo (66 BPM calm stealth/menu -> 118 BPM combat/boss)
  const bpm = menu ? 64 : cut ? 76 : lerp(68, 118, musIntensity);
  const stepDur = 60 / bpm / 2; // 8th-note steps
  musT -= dt;
  if (musT > 0) return;
  musT = stepDur;

  const st = musStep % 32;
  const barStep = st % 8;
  musStep++;

  // Shift harmonic pad progression every 32 eighth-notes (4 bars)
  if (st === 0) {
    musChord = (musChord + 1) % M_CHORDS.length;
    const ch = M_CHORDS[musChord];
    for (let i = 0; i < padOscs.length; i++) padOscs[i].frequency.setTargetAtTime(ch[i], t, 1.1);
  }
  const ch = M_CHORDS[musChord];

  // Stealth & menu: hypnotic tanpura/sitar-like fifth plucks + mournful flute phrases
  if (musIntensity < .55) {
    if (st === 0 || st === 16) mPluck(ch[0] * 2, .11, 2.8);
    if (st === 6 || st === 22) mPluck(ch[1] * 2, .08, 2.1);
    if (st === 12 || st === 28) mPluck(ch[2] * (st === 28 ? 1.5 : 1), .065, 2.2);
    if (musIntensity > .22 && (barStep === 0 || barStep === 5)) mDrum('low', .10 + musIntensity * .12);
    musFluteCd -= stepDur;
    if (musFluteCd <= 0 && (barStep === 0 || barStep === 4) && Math.random() < (menu ? .55 : .42)) {
      const phrase = M_FLUTE_PHRASES[(Math.random() * M_FLUTE_PHRASES.length) | 0];
      phrase.forEach((ni, idx) => mFlute(M_FLUTE[ni], .075 - idx * .006, 1.7 + Math.random() * .7, idx * stepDur * 2.1));
      musFluteCd = R(9, 16);
    }
  }

  // Caution & crocodile stalking: brooding heartbeat sub-bass ostinato + sparse percussion
  if (musIntensity >= .35 && musIntensity < .72) {
    if (barStep === 0 || barStep === 3 || barStep === 6) mOst(M_BASS[(st >> 1) % M_BASS.length], .11 + musIntensity * .08, stepDur * 1.15);
    if (barStep === 0 || barStep === 5) mDrum('low', .18 + musIntensity * .10);
    if (barStep === 2 || barStep === 6) mDrum('shake', .18);
  }

  // Combat & boss: driving Sri Lankan war-drum syncopation + bass ostinato + tension stabs
  if (musIntensity >= .62) {
    const bassNote = M_BASS[barStep % M_BASS.length] * (bossOn && barStep === 4 ? 1.5 : 1);
    mOst(bassNote, .15 + musIntensity * .08, stepDur * .92);
    if (barStep === 0 || barStep === 3 || barStep === 6) mDrum('low', .28 + (barStep === 0 ? .08 : 0));
    if (barStep === 2 || barStep === 4 || barStep === 7) mDrum('rim', .22 + (barStep === 4 ? .06 : 0));
    if (barStep % 2 === 1) mDrum('shake', .26);
    if (st === 0 || st === 16) mStab(ch, bossOn ? .19 : .14, 1.35);
    if (st === 24 && Math.random() < .65) mFlute(M_FLUTE[musChord % 2 ? 5 : 4], .06, 1.8);
  }
}

// ---- Bundled Sinhala voice-over clips (all 47 dialogue lines)
const VO_FILES = {
  c1a: 'assets/aistudio/c1a_65570af5.mp3',
  c1b: 'assets/aistudio/c1b_d8730438.mp3',
  c1c: 'assets/aistudio/c1c_5cef6229.mp3',
  c1d: 'assets/aistudio/c1d_0eb951dd.mp3',
  c1e: 'assets/aistudio/c1e_7652c2d4.mp3',
  m1a: 'assets/aistudio/m1a_57f78027.mp3',
  m1b: 'assets/aistudio/m1b_371cabd5.mp3',
  m1c: 'assets/aistudio/m1c_580c5278.mp3',
  m1d: 'assets/aistudio/m1d_0e5338e1.mp3',
  m1e: 'assets/aistudio/m1e_92686b00.mp3',
  m2a: 'assets/aistudio/m2a_bd24625d.mp3',
  m2b: 'assets/aistudio/m2b_8c313dc1.mp3',
  m2c: 'assets/aistudio/m2c_59d8a66a.mp3',
  m2d: 'assets/aistudio/m2d_a0fe9fb1.mp3',
  m2e: 'assets/aistudio/m2e_f7ae8cb3.mp3',
  m3a: 'assets/aistudio/m3a_4bd7a0a7.mp3',
  m3b: 'assets/aistudio/m3b_99b56f6d.mp3',
  m3c: 'assets/aistudio/m3c_036985b8.mp3',
  m3d: 'assets/aistudio/m3d_5a533f81.mp3',
  m4a: 'assets/aistudio/m4a_6210e7c0.mp3',
  m4b: 'assets/aistudio/m4b_19605bf5.mp3',
  m4c: 'assets/aistudio/m4c_a08f062e.mp3',
  m4d: 'assets/aistudio/m4d_3a568df6.mp3',
  m4e: 'assets/aistudio/m4e_08bd4b1f.mp3',
  m5a: 'assets/aistudio/m5a_d7caa552.mp3',
  m5b: 'assets/aistudio/m5b_85861805.mp3',
  m5c: 'assets/aistudio/m5c_b1bfb453.mp3',
  m5d: 'assets/aistudio/m5d_20ef2fc1.mp3',
  m5e: 'assets/aistudio/m5e_2f06f33a.mp3',
  m5f: 'assets/aistudio/m5f_e62b2bd7.mp3',
  m6a: 'assets/aistudio/m6a_48afa87a.mp3',
  m6b: 'assets/aistudio/m6b_1b784c1e.mp3',
  m6c: 'assets/aistudio/m6c_0ba4ed0d.mp3',
  m6d: 'assets/aistudio/m6d_96369187.mp3',
  m7a: 'assets/aistudio/m7a_93fecc26.mp3',
  m7b: 'assets/aistudio/m7b_a83c5a51.mp3',
  m7c: 'assets/aistudio/m7c_32052eea.mp3',
  m7p1: 'assets/aistudio/m7p1_9fefcc70.mp3',
  m7p2: 'assets/aistudio/m7p2_a63e5d25.mp3',
  e1: 'assets/aistudio/e1_023340ec.mp3',
  e2: 'assets/aistudio/e2_aa1de192.mp3',
  e3: 'assets/aistudio/e3_811a7971.mp3',
  e4: 'assets/aistudio/e4_1c3d89aa.mp3',
  e5: 'assets/aistudio/e5_5ba898fd.mp3',
  d1: 'assets/aistudio/d1_90830502.mp3',
  cp: 'assets/aistudio/cp_bf506d13.mp3',
  of: 'assets/aistudio/of_0b212f17.mp3',
};

function decodeBuf(ab) {
  return new Promise((res, rej) => {
    try {
      const p = c.decodeAudioData(ab.slice(0), res, rej);
      if (p && typeof p.then === 'function') p.then(res, rej);
    } catch (e) { rej(e); }
  });
}

function loadVO(id, url) {
  if (!c || !url) return Promise.resolve(null);
  if (voBufs.has(id)) return Promise.resolve(voBufs.get(id));
  if (voLoads.has(id)) return voLoads.get(id);
  const f = voFail.get(id);
  if (f && Date.now() < f.until) return Promise.resolve(null);
  // the clips sit in public/ when index.html is opened straight from the project folder
  const p = fetch(url, { cache: 'force-cache' }).then(r => r.status === 404 && !/^(https?:|public\/)/.test(url) ? fetch('public/' + url, { cache: 'force-cache' }).then(q => { if (q.ok) VO.map[id] = 'public/' + url; return q; }) : r)
    .then(r => {
      if (!r.ok) {
        const err = new Error('HTTP ' + r.status);
        err.status = r.status;
        throw err;
      }
      return r.arrayBuffer();
    })
    .then(ab => decodeBuf(ab))
    .then(buf => { voBufs.set(id, buf); voLoads.delete(id); voFail.delete(id); return buf; })
    .catch(err => {
      voLoads.delete(id);
      const status = err?.status || 0;
      voFail.set(id, { status, until: Date.now() + (status === 429 ? 30000 : 12000) });
      if (status !== 429) console.warn('VO decode failed', id, url, err?.message || err);
      else console.warn('VO rate-limited, cooling down', id);
      return null;
    });
  voLoads.set(id, p);
  return p;
}

function pumpVOQueue() {
  if (voQueueBusy || !c || !voQueue.length) return;
  const id = voQueue.shift();
  const u = VO.map[id];
  if (!u || voBufs.has(id)) { pumpVOQueue(); return; }
  voQueueBusy = true;
  loadVO(id, u).finally(() => {
    voQueueBusy = false;
    if (voQueue.length) {
      if (voQueueTimer) clearTimeout(voQueueTimer);
      voQueueTimer = setTimeout(() => { voQueueTimer = null; pumpVOQueue(); }, 320);
    }
  });
}

export function preloadVO(ids) {
  if (!c) return;
  for (const id of ids) {
    if (!voBufs.has(id) && !voLoads.has(id) && !voQueue.includes(id) && VO.map[id]) {
      voQueue.push(id);
    }
  }
  pumpVOQueue();
}

// ---- Primary Web Audio VO playback (immune to rAF HTMLAudioElement autoplay blocks in iframes) with HTMLAudio/TTS fallback
export const VO = window.GHOSTS_VO = {
  map: { ...VO_FILES }, base: 'vo/', files: false, cur: null,
  register(id, url) { VO.map[id] = url; voBufs.delete(id); },
  isPlaying() { return voSpeaking; },
  getDuration(id) { return voBufs.get(id)?.duration || 0; },
  stop() {
    voSeq++;
    voSpeaking = false;
    voEndCb = null;
    if (voTimer) { clearTimeout(voTimer); voTimer = null; }
    stopRadioBed();
    if (voSrc) {
      try { voSrc.onended = null; voSrc.stop(0); voSrc.disconnect(); } catch { }
      voSrc = null;
    }
    try { VO.cur?.pause(); if (VO.cur) VO.cur.currentTime = 0; speechSynthesis?.cancel(); } catch { }
    VO.cur = null;
  },
  play(id, si, meta = {}) {
    VO.stop();
    const seq = voSeq;
    const isBase = !!meta?.base;
    const url = VO.map[id] || (VO.files ? VO.base + id + '.mp3' : null);
    voEndCb = typeof meta?.onEnd === 'function' ? meta.onEnd : null;
    const onDur = typeof meta?.onDur === 'function' ? meta.onDur : null;

    // Ensure Web Audio context exists & wakes up
    if (!c) initAudio();
    else resumeAudio();

    voSpeaking = true;
    if (isBase) {
      startRadioBed(url ? Math.max(meta.dur || 3.4, 8) : (meta.dur || 3.4), !!url);
    } else if (meta?.radio) {
      sound('radio');
    }

    const done = () => {
      if (voSeq !== seq) return;
      voSpeaking = false;
      if (isBase) finishRadioBed();
      const cb = voEndCb;
      voEndCb = null;
      if (cb) cb();
    };

    const tts = () => {
      if (voSeq !== seq) return;
      const d = clamp(meta.dur || 3.4, 1.4, 9.5);
      onDur?.(d);
      if (isBase && radioActive) {
        radioEndT = (c?.currentTime || 0) + d;
        if (radioTimer) clearTimeout(radioTimer);
        radioTimer = setTimeout(finishRadioBed, Math.max(400, (d - .18) * 1000));
      }
      try {
        const v = speechSynthesis?.getVoices().find(v => /^si/i.test(v.lang));
        if (v) {
          const u = new SpeechSynthesisUtterance(si);
          u.voice = v; u.lang = v.lang; u.rate = .95; u.volume = vol.v;
          u.onend = done;
          u.onerror = done;
          speechSynthesis.speak(u);
          // Safety guard in case speechSynthesis never fires onend inside iframes
          setTimeout(done, (d + 2) * 1000);
        } else {
          setTimeout(done, d * 1000);
        }
      } catch { setTimeout(done, d * 1000); }
    };

    const playHtmlFallback = () => {
      if (voSeq !== seq || !url) { tts(); return; }
      const a = new Audio(VO.map[id] || url);
      a.preload = 'auto';
      a.volume = vol.v;
      VO.cur = a;
      a.onloadedmetadata = () => {
        if (voSeq !== seq || VO.cur !== a || !Number.isFinite(a.duration)) return;
        onDur?.(a.duration + (isBase ? .2 : 0));
        if (isBase) {
          const d = clamp(a.duration + .25, 1, 14);
          radioEndT = (c?.currentTime || 0) + d;
          if (radioTimer) clearTimeout(radioTimer);
          radioTimer = setTimeout(finishRadioBed, Math.max(400, d * 1000));
        }
      };
      a.onended = () => { if (VO.cur === a) VO.cur = null; done(); };
      a.onerror = () => {
        if (VO.cur !== a) return;
        VO.cur = null;
        if (VO.map[id] && !/^(https?:|public\/)/.test(VO.map[id])) { VO.map[id] = 'public/' + VO.map[id]; playHtmlFallback(); return; }
        console.warn('VO html audio error', id, url);
        tts();
      };
      a.play().catch(err => {
        if (VO.cur !== a) return;
        VO.cur = null;
        console.warn('VO html play blocked', id, err?.message || err);
        tts();
      });
    };

    const playBuffer = buf => {
      if (voSeq !== seq || !c) return;
      if (!buf) {
        // Avoid doubling requests against the server if the clip was just rate-limited (429)
        if (voFail.get(id)?.status === 429) { tts(); return; }
        playHtmlFallback();
        return;
      }
      const startNow = () => {
        if (voSeq !== seq || !c) return;
        resumeAudio();
        const src = c.createBufferSource();
        src.buffer = buf;
        src.connect(isBase && voRadio ? voRadio : voG);
        voSrc = src;
        onDur?.(buf.duration);
        if (isBase && radioActive) {
          const d = clamp(buf.duration + .2, .8, 14);
          radioEndT = c.currentTime + d;
          if (radioTimer) clearTimeout(radioTimer);
          radioTimer = setTimeout(finishRadioBed, Math.max(400, d * 1000));
        }
        src.onended = () => {
          if (voSrc === src) voSrc = null;
          done();
        };
        try { src.start(0); } catch (e) { voSrc = null; playHtmlFallback(); }
      };
      if (isBase && A.on && c.state === 'running') {
        onDur?.(buf.duration + .2);
        voTimer = setTimeout(() => { voTimer = null; startNow(); }, 180);
      } else {
        startNow();
      }
    };

    if (url) {
      if (c) loadVO(id, url).then(playBuffer);
      else playHtmlFallback();
    } else {
      tts();
    }
  }
};
