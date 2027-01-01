// Sri Lankan mugger crocodiles (Crocodylus palustris): composite procedural 3D model, lagoon patrol, stalk/charge/bite AI & combat.
import * as THREE from 'three';
import { G, V3, clamp, lerp, sat, height, emit, angDiff, SITES, LAGOON } from './core.js';
import { FX } from './fx.js';
import { sound } from './audio.js';

export const crocs = G.crocs = [];

let sharedMats = null;
function mats() {
  if (sharedMats) return sharedMats;
  sharedMats = {
    hide: new THREE.MeshStandardMaterial({ color: 0x3b4228, roughness: .46, metalness: .06 }),
    ridge: new THREE.MeshStandardMaterial({ color: 0x262c1a, roughness: .62, metalness: .04 }),
    belly: new THREE.MeshStandardMaterial({ color: 0x7a7452, roughness: .72, metalness: .02 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x5c2c28, roughness: .55, metalness: .05 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xe6dec2, roughness: .32, metalness: .05 }),
    eye: new THREE.MeshStandardMaterial({ color: 0xd4a428, emissive: 0x553b05, emissiveIntensity: .6, roughness: .18, metalness: .25 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x090a08, roughness: .1, metalness: .2 }),
  };
  return sharedMats;
}

function buildCrocMesh(scale = 1) {
  const M = mats();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Broad low torso (primary silhouette)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.72, .34, 1.55), M.hide);
  torso.position.set(0, .02, 0);
  torso.scale.set(1.08, .92, 1);
  torso.castShadow = torso.receiveShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(.64, .16, 1.46), M.belly);
  belly.position.set(0, -.12, 0);
  body.add(belly);

  // Rounded back carapace + osteoderm armor scute rows (secondary/accent reads)
  const back = new THREE.Mesh(new THREE.BoxGeometry(.58, .14, 1.42), M.ridge);
  back.position.set(0, .17, -.02);
  body.add(back);
  for (let i = 0; i < 6; i++) {
    const z = -.58 + i * .23;
    for (const s of [-.17, 0, .17]) {
      const scute = new THREE.Mesh(new THREE.ConeGeometry(.055, .10, 4), M.ridge);
      scute.position.set(s, .25, z);
      scute.rotation.x = -.18;
      body.add(scute);
    }
  }

  // Muscular neck
  const neck = new THREE.Mesh(new THREE.BoxGeometry(.58, .27, .48), M.hide);
  neck.position.set(0, .04, .92);
  neck.castShadow = true;
  body.add(neck);

  // Head pivot
  const head = new THREE.Group();
  head.position.set(0, .08, 1.12);
  body.add(head);

  // Upper skull & broad mugger snout
  const skull = new THREE.Mesh(new THREE.BoxGeometry(.52, .20, .54), M.hide);
  skull.position.set(0, .04, .18);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(.36, .13, .66), M.hide);
  snout.position.set(0, .005, .64);
  snout.castShadow = true;
  head.add(snout);

  const tip = new THREE.Mesh(new THREE.BoxGeometry(.30, .12, .18), M.ridge);
  tip.position.set(0, .035, .92);
  head.add(tip);

  // Nostrils
  for (const s of [-.08, .08]) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(.055, .04, .06), M.pupil);
    n.position.set(s, .09, .91);
    head.add(n);
  }

  // Raised brow ridges + amber eyes with vertical slit pupils
  for (const s of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.11, .09, .18), M.ridge);
    brow.position.set(s * .17, .145, .14);
    head.add(brow);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), M.eye);
    eye.position.set(s * .20, .135, .15);
    head.add(eye);
    const pup = new THREE.Mesh(new THREE.BoxGeometry(.018, .06, .02), M.pupil);
    pup.position.set(s * .238, .135, .165);
    head.add(pup);
  }

  // Upper jaw teeth
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const th = new THREE.Mesh(new THREE.ConeGeometry(.018, .065, 5), M.tooth);
      th.rotation.x = Math.PI;
      th.position.set(s * lerp(.18, .12, i / 3), -.075, .38 + i * .16);
      head.add(th);
    }
  }

  // Articulated lower jaw (snaps open on charge, slams shut on bite)
  const jaw = new THREE.Group();
  jaw.position.set(0, -.05, .04);
  head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(.34, .085, .86), M.belly);
  jawMesh.position.set(0, -.04, .48);
  jaw.add(jawMesh);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(.24, .04, .68), M.mouth);
  tongue.position.set(0, .01, .46);
  jaw.add(tongue);
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const th = new THREE.Mesh(new THREE.ConeGeometry(.016, .06, 5), M.tooth);
      th.position.set(s * lerp(.15, .10, i / 3), .03, .34 + i * .16);
      jaw.add(th);
    }
  }

  // Articulated 3-segment muscular tail with vertical dorsal ridge
  const tailSegs = [];
  let parent = body;
  const tDims = [[.48, .26, .85, -.82], [.32, .22, .85, -.82], [.16, .18, .92, -.82]];
  for (let i = 0; i < tDims.length; i++) {
    const [w, h, l, off] = tDims[i];
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? .01 : 0, i === 0 ? -.72 : off + .08);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), i === 2 ? M.ridge : M.hide);
    seg.position.set(0, 0, -l * .46);
    seg.castShadow = true;
    g.add(seg);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.05, .14 + i * .03, l * .88), M.ridge);
    fin.position.set(0, h * .55, -l * .45);
    g.add(fin);
    parent.add(g);
    tailSegs.push(g);
    parent = g;
  }

  // 4 splayed legs with webbed feet
  const legs = [];
  const legPos = [
    [-.40, -.04, .52, 1],
    [.40, -.04, .52, -1],
    [-.42, -.04, -.46, 1],
    [.42, -.04, -.46, -1],
  ];
  for (const [lx, ly, lz, sgn] of legPos) {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(.28, .12, .16), M.hide);
    limb.position.set(-sgn * .12, -.05, 0);
    limb.rotation.z = sgn * .38;
    lg.add(limb);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.18, .05, .24), M.ridge);
    foot.position.set(-sgn * .22, -.12, .05);
    lg.add(foot);
    body.add(lg);
    legs.push({ g: lg, sgn, front: lz > 0 });
  }

  root.scale.setScalar(scale);
  return { root, body, head, jaw, tailSegs, legs };
}

function findWaterSpot(cx, cz, rMin, rMax, seed) {
  for (let i = 0; i < 40; i++) {
    const a = (seed * 2.399 + i * .71) % (Math.PI * 2);
    const r = lerp(rMin, rMax, ((i * 37 + seed * 13) % 100) / 100);
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (height(x, z) < -0.28) return { x, z };
  }
  return null;
}

export function initCrocs() {
  for (const c of crocs) c.root.removeFromParent();
  crocs.length = 0;

  // Seeded placement in Nandikadal lagoon & nearby shallow approaches (verified height < -0.28)
  const anchors = [
    [SITES.finale.x + 56, SITES.finale.z + 18, 12, 42],
    [SITES.finale.x + 92, SITES.finale.z - 52, 18, 55],
    [SITES.finale.x + 115, SITES.finale.z + 96, 18, 60],
    [SITES.finale.x + 165, SITES.finale.z - 18, 22, 70],
    [LAGOON.x - 160, LAGOON.z + 190, 25, 110],
    [LAGOON.x - 180, LAGOON.z - 220, 25, 110],
    [LAGOON.x - 80, LAGOON.z + 340, 25, 120],
    [LAGOON.x - 90, LAGOON.z - 360, 25, 120],
    [LAGOON.x + 40, LAGOON.z + 60, 30, 130],
    [LAGOON.x + 20, LAGOON.z - 110, 30, 130],
    [980, 660, 10, 70], // flooded paddy basin near Bunker Complex
    [1010, 710, 10, 65],
  ];

  anchors.forEach(([ax, az, r0, r1], idx) => {
    const pt = findWaterSpot(ax, az, r0, r1, idx + 1);
    if (!pt) return;
    const scale = .92 + (idx % 4) * .11;
    const m = buildCrocMesh(scale);
    const yaw = (idx * 1.7) % (Math.PI * 2);
    m.root.position.set(pt.x, -0.06, pt.z);
    m.root.rotation.y = yaw;
    G.scene.add(m.root);
    crocs.push({
      ...m,
      pos: m.root.position,
      home: new V3(pt.x, -0.06, pt.z),
      yaw,
      scale,
      hp: 110 + (idx % 3) * 25,
      max: 110 + (idx % 3) * 25,
      dead: false,
      deathT: 0,
      state: 'PATROL',
      phase: idx * 1.3,
      jawOpen: 0,
      jawTgt: 0,
      biteCd: 0,
      biteAnim: 0,
      ripT: .4 + (idx % 5) * .18,
      wpAng: idx * .9,
      hitFlash: 0,
      radius: .95 * scale,
      aggroT: 0,
    });
  });
}

const _d = new V3(), _hit = new V3();

// Raycast hit check for weapons/melee against live crocodiles
export function hitCroc(o, d, maxT) {
  let best = null, bt = maxT;
  for (const c of crocs) {
    if (c.dead || !c.root.visible) continue;
    // Test bounding center slightly ahead/behind snout along yaw
    _d.copy(c.pos).sub(o);
    _d.y += .08;
    const t = _d.dot(d);
    if (t < 0 || t > bt) continue;
    _hit.copy(o).addScaledVector(d, t);
    const dx = _hit.x - c.pos.x, dz = _hit.z - c.pos.z, dy = _hit.y - (c.pos.y + .06);
    const r = 1.45 * c.scale;
    if (dx * dx + dz * dz < r * r && Math.abs(dy) < .65 * c.scale) {
      bt = t;
      best = { c, t, head: Math.hypot(_hit.x - (c.pos.x + Math.sin(c.yaw) * 1.35 * c.scale), _hit.z - (c.pos.z + Math.cos(c.yaw) * 1.35 * c.scale)) < .55 * c.scale };
    }
  }
  return best;
}

export function hurtCroc(c, dmg, from) {
  if (!c || c.dead) return;
  c.hp -= dmg;
  c.hitFlash = .25;
  c.aggroT = 14;
  c.state = 'CHARGE';
  FX.splash(c.pos.clone().setY(0), .9);
  if (c.hp <= 0) {
    c.dead = true;
    c.hp = 0;
    c.deathT = 0;
    c.state = 'DEAD';
    sound('wade', c.pos, 1.1, .6);
    FX.splash(c.pos.clone().setY(0), 1.6);
    emit('toast', 'Crocodile neutralized', 'කිඹුලා ඉවරයි');
  }
}

export function updateCrocs(dt) {
  const pl = G.player;
  if (!pl || !crocs.length) return;

  const px = pl.pos.x, pz = pl.pos.z, pInWater = pl.pos.y < .15 || height(px, pz) < .05;
  const playing = G.mode === 'play' && !pl.dead && !G.paused;

  for (const c of crocs) {
    const dx = px - c.pos.x, dz = pz - c.pos.z;
    const dist = Math.hypot(dx, dz);
    c.root.visible = dist < 190;
    if (!c.root.visible) continue;

    if (c.dead) {
      c.deathT += dt;
      // Dramatic death roll flipping belly-up and slowly sinking beneath the surface
      c.body.rotation.z = lerp(c.body.rotation.z, Math.PI, 1 - Math.exp(-3.2 * dt));
      c.jaw.rotation.x = lerp(c.jaw.rotation.x, .24, 1 - Math.exp(-4 * dt));
      c.pos.y = lerp(c.pos.y, -0.58, 1 - Math.exp(-.45 * dt));
      if (c.deathT > 26) c.root.visible = false;
      continue;
    }

    c.biteCd = Math.max(0, c.biteCd - dt);
    c.biteAnim = Math.max(0, c.biteAnim - dt * 3.8);
    c.aggroT = Math.max(0, c.aggroT - dt);
    c.hitFlash = Math.max(0, c.hitFlash - dt);

    // State transitions
    let speed = 1.25;
    let tgtYaw = c.yaw;
    let tgtY = -0.07;

    if (playing && dist < (pInWater ? 42 : 24) && (pInWater || height(px, pz) < .65 || c.aggroT > 0)) {
      if (dist < 14.5) {
        c.state = 'CHARGE';
      } else {
        c.state = 'STALK';
      }
    } else if (c.aggroT <= 0) {
      c.state = 'PATROL';
    }

    if (c.state === 'PATROL') {
      c.wpAng += dt * .14;
      const tx = c.home.x + Math.cos(c.wpAng) * 16;
      const tz = c.home.z + Math.sin(c.wpAng * .8) * 14;
      tgtYaw = Math.atan2(tx - c.pos.x, tz - c.pos.z);
      speed = 1.15;
      tgtY = -0.08 + Math.sin(c.phase * .9) * .018;
      c.jawTgt = 0;
    } else if (c.state === 'STALK') {
      tgtYaw = Math.atan2(dx, dz);
      speed = 2.15;
      tgtY = -0.10; // low, menacing ambush glide
      c.jawTgt = .08;
    } else if (c.state === 'CHARGE') {
      tgtYaw = Math.atan2(dx, dz);
      speed = dist > 3.2 ? 4.35 : 2.2;
      tgtY = -0.03; // snout & back surge up at waterline
      c.jawTgt = c.biteAnim > .2 ? 0 : .62;

      // Bite attack!
      if (playing && dist < 2.65 * c.scale && Math.abs(pl.pos.y - c.pos.y) < 1.8 && c.biteCd <= 0) {
        c.biteCd = 1.65;
        c.biteAnim = 1;
        c.jawTgt = 0;
        // Lunge slightly forward
        c.pos.x += Math.sin(c.yaw) * .42;
        c.pos.z += Math.cos(c.yaw) * .42;
        FX.splash(new V3((c.pos.x + px) * .5, 0, (c.pos.z + pz) * .5), 1.45);
        sound('wade', c.pos, 1.25, .85);
        sound('stab', c.pos, 1.1);
        sound('thud', c.pos, .9);
        FX.shake = Math.max(FX.shake || 0, .55);
        if (G.biteHurt) {
          G.biteHurt(Math.round(20 * (G.q?.diff || 1)), c.pos, 'croc');
        }
        emit('toast', 'Crocodile bite! Get out of the water!', 'කිඹුලා කෑවා! වතුරෙන් ගොඩට යන්න!');
      }
    }

    // Turn smoothly and step only into water (avoid crawling onto high dry land)
    const turnRate = c.state === 'CHARGE' ? 4.2 : c.state === 'STALK' ? 2.5 : 1.2;
    c.yaw += angDiff(c.yaw, tgtYaw) * (1 - Math.exp(-turnRate * dt));
    const nx = c.pos.x + Math.sin(c.yaw) * speed * dt;
    const nz = c.pos.z + Math.cos(c.yaw) * speed * dt;
    const groundH = height(nx, nz);
    const maxLand = c.state === 'CHARGE' ? .12 : -0.18;
    if (groundH < maxLand) {
      c.pos.x = nx;
      c.pos.z = nz;
    } else {
      // Steer gently back toward deep home water
      c.yaw += angDiff(c.yaw, Math.atan2(c.home.x - c.pos.x, c.home.z - c.pos.z)) * (1 - Math.exp(-4.5 * dt));
    }

    c.pos.y = lerp(c.pos.y, tgtY, 1 - Math.exp(-5 * dt));
    c.root.rotation.y = c.yaw;

    // Articulated tail swimming wave + body sway + jaw snap
    c.phase += dt * (1.8 + speed * 1.15);
    const amp = lerp(.14, .34, sat(speed / 4.2));
    c.body.rotation.y = Math.sin(c.phase) * amp * .28;
    c.body.rotation.x = c.biteAnim > 0 ? -Math.sin(c.biteAnim * Math.PI) * .16 : 0;
    c.head.rotation.y = -Math.sin(c.phase) * amp * .22;
    for (let i = 0; i < c.tailSegs.length; i++) {
      c.tailSegs[i].rotation.y = Math.sin(c.phase - (i + 1) * .72) * amp * (1 + i * .22);
    }
    const jawEase = c.biteAnim > .5 ? 24 : 7;
    c.jawOpen = lerp(c.jawOpen, c.jawTgt, 1 - Math.exp(-jawEase * dt));
    c.jaw.rotation.x = c.jawOpen;

    // Subtle paddling leg motion
    for (const lg of c.legs) {
      const off = lg.front ? 0 : Math.PI;
      lg.g.rotation.y = Math.sin(c.phase + off) * .28 * lg.sgn;
    }

    // Water wake ripples
    if ((c.ripT -= dt) < 0 && dist < 85) {
      c.ripT = c.state === 'CHARGE' ? .14 : .42;
      FX.splash(new V3(c.pos.x + Math.sin(c.yaw) * .8, 0, c.pos.z + Math.cos(c.yaw) * .8), c.state === 'CHARGE' ? .48 : .18);
    }
  }
}
