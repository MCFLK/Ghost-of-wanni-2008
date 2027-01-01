// Pooled GPU particles, rain, lights, tracers, explosions, smoke and mist.
import * as THREE from 'three'; import { G, V3, clamp, lerp, sat, damp, height, floorAt, ceilAt, emit, on, rng } from './core.js'; import { puff, glow, flashTex } from './forge.js'; import { lamps, fires } from './structures.js';
const VS = `attribute vec4 pc; attribute vec3 ps; varying vec4 vC; varying float vR; uniform float H; void main(){ vC=pc; vR=ps.y; vec4 m=modelViewMatrix*vec4(position,1.); float d=-m.z; vC.a*=smoothstep(.25,ps.z>.5?4.:.9,d); gl_PointSize=min(ps.x*H/max(d,.1),900.); gl_Position=projectionMatrix*m; }`;
const FS = `uniform sampler2D t; varying vec4 vC; varying float vR; void main(){ vec2 u=gl_PointCoord-.5; float c=cos(vR),s=sin(vR); u=mat2(c,-s,s,c)*u; if(max(abs(u.x),abs(u.y))>.5) discard; vec4 k=texture2D(t,u+.5); gl_FragColor=vec4(vC.rgb*k.rgb,vC.a*k.a); if(gl_FragColor.a<.003) discard; }`;
class Pool { constructor(n, tex, add) { this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 3); this.d = Array.from({ length: n }, () => ({ t: 1, l: 0 })); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('pc', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('ps', new THREE.BufferAttribute(this.s, 3)); this.m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { t: { value: tex }, H: U_H }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); this.m.frustumCulled = false; this.m.renderOrder = add ? 6 : 5; G.scene.add(this.m); }
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, o = {}) { const d = this.d[this.i]; this.i = (this.i + 1) % this.n; Object.assign(d, { x, y, z, vx, vy, vz, l: life, t: 0, s0, s1, r, g, b, a, gr: o.g || 0, dr: o.d ?? 1, rot: Math.random() * 6, rv: (o.rv ?? .6) * (Math.random() - .5), fi: o.fi || .08, col: o.col, w: o.w ? 1 : 0, lit: o.lit }); }
  up(dt) { let any = false; const L = G.lum; for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (d.t >= d.l) { if (this.c[i * 4 + 3]) { this.c[i * 4 + 3] = 0; any = true; } continue; } any = true; d.t += dt; const e = Math.exp(-d.dr * dt); d.vx *= e; d.vy = d.vy * e - d.gr * dt; d.vz *= e; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.col && d.y < height(d.x, d.z)) { d.y = height(d.x, d.z) + .02; d.vy *= -.3; d.vx *= .5; d.vz *= .5; } const k = sat(d.t / d.l), q = i * 3; this.p[q] = d.x; this.p[q + 1] = d.y; this.p[q + 2] = d.z; const f = d.lit ? L : 1; this.c.set([d.r * f, d.g * f, d.b * f, d.t >= d.l ? 0 : d.a * sat(k / d.fi) * (1 - k * k)], i * 4); this.s[q] = lerp(d.s0, d.s1, Math.sqrt(k)); this.s[q + 1] = d.rot + d.rv * d.t; this.s[q + 2] = d.w; } if (any) for (const a in this.g.attributes) this.g.attributes[a].needsUpdate = true; } }
const U_H = { value: 800 }; let smoke, fire, spark, leaves, motes, rain, rainN, rRings, rDrops, spots = [], pts = [], flashL, boomL, tr = [], fl = 0, bl = 0; const R = Math.random, rr = s => (R() - .5) * 2 * s, _rfwd = new V3(); G.lum = .5;
function initRain(n) {
  rainN = n;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const base = new Float32Array(n * 3), meta = new Float32Array(n * 4), heroA = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const hero = (i % 3) === 0;
    const bw = hero ? 19 : 48, bh = hero ? 18 : 28;
    heroA[i] = hero ? 1 : 0;
    base.set([R() * bw, R() * bh, R() * bw], i * 3);
    meta.set([R(), (hero ? .68 : .85) + R() * (hero ? .58 : .75), (hero ? .012 : .016) + R() * (hero ? .011 : .018), (hero ? .52 : .30) + R() * .48], i * 4);
  }
  g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  g.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 4));
  g.setAttribute('aHero', new THREE.InstancedBufferAttribute(heroA, 1));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: G.uni.uTime, w: G.uni.uWind, uRain: { value: 1 }, a: { value: 1 }, l: { value: 1 }, uFl: G.uni.uFlash, rf: { value: 1e4 }, gy: { value: 0 } },
    vertexShader: `attribute vec3 aBase; attribute vec4 aMeta; attribute float aHero;
uniform float uTime,w,uRain,rf,gy;
varying vec2 vUv; varying float vAl; varying float vDepth;
void main(){
  vUv=uv;
  vec3 box=mix(vec3(48.,28.,48.),vec3(19.,18.,19.),aHero);
  float g1=sin(uTime*.62+aBase.z*.08+aBase.x*.05);
  float g2=sin(uTime*1.85+aBase.x*.17-aBase.z*.11);
  float gust=1.+.34*g1+.18*g2;
  float sp=(17.5+aMeta.x*6.5)*mix(.86,1.16,clamp(uRain,0.,1.));
  vec3 vel=vec3(w*(2.5*gust+aMeta.x*.7),-sp,w*(1.15*gust+(aMeta.x-.5)*.6));
  vec3 dir=normalize(vel);
  vec3 p=aBase+vel*uTime*(.88+.24*aMeta.x);
  vec3 c=cameraPosition-vec3(box.x*.5,box.y*.42,box.z*.5);
  p=c+mod(p-c,box);
  vec3 toCam=cameraPosition-p;
  float dist=length(toCam);
  vec3 vn=dist>1e-4?toCam/dist:vec3(0.,0.,1.);
  vec3 side=cross(dir,vn);
  float sl=length(side);
  side=sl>1e-4?side/sl:vec3(1.,0.,0.);
  float len=aMeta.y*mix(.72,1.25,clamp(uRain,0.,1.));
  float wid=aMeta.z*(1.+smoothstep(7.,32.,dist)*.7);
  vec3 wp=p-dir*(uv.y*len)+side*((uv.x-.5)*wid);
  float xz=length(p.xz-cameraPosition.xz);
  float edge=smoothstep(box.x*.5,box.x*.20,xz);
  float nearF=smoothstep(.6,2.5,dist);
  float groundF=smoothstep(gy-.15,gy+.55,p.y);
  float shelter=1.;
  if(rf<900.){
    float under=step(p.y,rf+.15)*smoothstep(6.,2.2,xz);
    float above=step(rf-.2,p.y)*smoothstep(7.5,3.2,xz);
    shelter=1.-max(under*.92,above*.95);
  }
  vAl=aMeta.w*edge*nearF*groundF*shelter;
  vDepth=clamp(1.-dist/38.,0.,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: `uniform float a,l,uFl;
varying vec2 vUv; varying float vAl; varying float vDepth;
void main(){
  float cx=abs(vUv.x-.5)*2.;
  float core=exp(-cx*cx*5.5);
  float head=smoothstep(0.,.09,vUv.y)*pow(clamp(1.-vUv.y,0.,1.),1.25);
  float tip=smoothstep(.16,.02,vUv.y)*.55*core;
  float alpha=(core*head*1.05+tip)*vAl*a*mix(.48,1.,vDepth);
  if(alpha<.004) discard;
  vec3 col=vec3(.68,.76,.83)*(l+uFl*.65)+vec3(.24,.28,.32)*tip*l;
  gl_FragColor=vec4(col,clamp(alpha,0.,.88));
}`
  });
  rain = new THREE.Mesh(g, m);
  rain.frustumCulled = false; rain.renderOrder = 7; rain.layers.set(2);
  G.scene.add(rain);
}
function initRainSplashes() {
  const q = G.q.name;
  const maxR = q === 'low' ? 90 : q === 'medium' ? 150 : 220;
  const rg = new THREE.InstancedBufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3));
  rg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
  rg.setIndex([0, 2, 1, 1, 2, 3]);
  const rPos = new Float32Array(maxR * 3), rAge = new Float32Array(maxR), rSc = new Float32Array(maxR), rCol = new Float32Array(maxR * 4);
  rg.setAttribute('aPos', new THREE.InstancedBufferAttribute(rPos, 3).setUsage(THREE.DynamicDrawUsage));
  rg.setAttribute('aAge', new THREE.InstancedBufferAttribute(rAge, 1).setUsage(THREE.DynamicDrawUsage));
  rg.setAttribute('aSc', new THREE.InstancedBufferAttribute(rSc, 1).setUsage(THREE.DynamicDrawUsage));
  rg.setAttribute('aCol', new THREE.InstancedBufferAttribute(rCol, 4).setUsage(THREE.DynamicDrawUsage));
  rg.instanceCount = maxR;
  const rm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { l: { value: 1 }, uFl: G.uni.uFlash },
    vertexShader: `attribute vec3 aPos; attribute float aAge,aSc; attribute vec4 aCol;
varying vec2 vUv; varying float vAge; varying vec4 vCol;
void main(){
  vUv=uv; vAge=aAge; vCol=aCol;
  float s=aAge<1.?aSc*mix(.22,1.15,sqrt(max(aAge,0.))):0.;
  vec3 wp=aPos+position*s;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: `uniform float l,uFl;
varying vec2 vUv; varying float vAge; varying vec4 vCol;
void main(){
  if(vAge>=1.||vCol.a<.005) discard;
  float r=length(vUv*2.-1.);
  float t1=abs(r-.78);
  float ring=smoothstep(.16,.02,t1);
  float inner=smoothstep(.13,.02,abs(r-.44))*.42*(1.-vAge);
  float fade=smoothstep(0.,.08,vAge)*pow(1.-vAge,1.55);
  float al=(ring+inner)*fade*vCol.a;
  if(al<.004) discard;
  vec3 col=vCol.rgb*(l*1.25+uFl*.6+.12);
  gl_FragColor=vec4(col,clamp(al,0.,.85));
}`
  });
  const rMesh = new THREE.Mesh(rg, rm); rMesh.frustumCulled = false; rMesh.renderOrder = 6; rMesh.layers.set(2); G.scene.add(rMesh);
  rRings = {
    n: maxR, i: 0, mesh: rMesh, pos: rPos, age: rAge, sc: rSc, col: rCol,
    data: Array.from({ length: maxR }, () => ({ t: 1, l: 0 })),
    add(x, y, z, scale, life, cr, cg, cb, ca) {
      const k = this.i; this.i = (k + 1) % this.n;
      const d = this.data[k]; d.t = 0; d.l = life;
      this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
      this.sc[k] = scale;
      this.col[k * 4] = cr; this.col[k * 4 + 1] = cg; this.col[k * 4 + 2] = cb; this.col[k * 4 + 3] = ca;
      this.age[k] = 0;
    },
    up(dt) {
      let dirty = false;
      for (let i = 0; i < this.n; i++) {
        const d = this.data[i];
        if (d.t >= d.l) { if (this.age[i] < 1) { this.age[i] = 1; dirty = true; } continue; }
        d.t += dt; dirty = true;
        this.age[i] = d.t >= d.l ? 1 : d.t / d.l;
      }
      if (dirty) {
        const g = this.mesh.geometry;
        g.attributes.aPos.needsUpdate = true; g.attributes.aAge.needsUpdate = true;
        g.attributes.aSc.needsUpdate = true; g.attributes.aCol.needsUpdate = true;
      }
    }
  };
  rRings.age.fill(1);
  // Ballistic splash droplets (velocity-stretched micro quads)
  const maxD = q === 'low' ? 120 : q === 'medium' ? 210 : 320;
  const dg = new THREE.InstancedBufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0]), 3));
  dg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
  dg.setIndex([0, 1, 2, 2, 1, 3]);
  const dPos = new Float32Array(maxD * 3), dVel = new Float32Array(maxD * 3), dAge = new Float32Array(maxD), dCol = new Float32Array(maxD * 4);
  dg.setAttribute('aPos', new THREE.InstancedBufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage));
  dg.setAttribute('aVel', new THREE.InstancedBufferAttribute(dVel, 3).setUsage(THREE.DynamicDrawUsage));
  dg.setAttribute('aAge', new THREE.InstancedBufferAttribute(dAge, 1).setUsage(THREE.DynamicDrawUsage));
  dg.setAttribute('aCol', new THREE.InstancedBufferAttribute(dCol, 4).setUsage(THREE.DynamicDrawUsage));
  dg.instanceCount = maxD;
  const dm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { l: { value: 1 }, uFl: G.uni.uFlash },
    vertexShader: `attribute vec3 aPos,aVel; attribute float aAge; attribute vec4 aCol;
varying vec2 vUv; varying float vAl; varying vec3 vTint;
void main(){
  vUv=uv; vTint=aCol.rgb;
  if(aAge>=1.){ vAl=0.; gl_Position=vec4(0.,0.,-2.,1.); return; }
  float sp=length(aVel);
  vec3 dir=sp>.05?aVel/sp:vec3(0.,1.,0.);
  vec3 toCam=cameraPosition-aPos;
  float td=length(toCam);
  vec3 vn=td>1e-4?toCam/td:vec3(0.,0.,1.);
  vec3 side=cross(dir,vn);
  float sl=length(side); side=sl>1e-4?side/sl:vec3(1.,0.,0.);
  float sz=mix(.016,.024,clamp(sp*.25,0.,1.))*(1.-aAge*.35);
  float len=sz*(1.3+clamp(sp*.55,0.,2.8));
  vec3 wp=aPos+side*(position.x*sz)+dir*(position.y*len);
  vAl=aCol.a*smoothstep(0.,.06,aAge)*(1.-aAge*aAge);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: `uniform float l,uFl;
varying vec2 vUv; varying float vAl; varying vec3 vTint;
void main(){
  float r=length(vUv*2.-1.);
  float k=pow(clamp(1.-r,0.,1.),1.8)*vAl;
  if(k<.005) discard;
  gl_FragColor=vec4(vTint*(l*1.3+uFl*.65+.1),clamp(k,0.,.88));
}`
  });
  const dMesh = new THREE.Mesh(dg, dm); dMesh.frustumCulled = false; dMesh.renderOrder = 7; dMesh.layers.set(2); G.scene.add(dMesh);
  rDrops = {
    n: maxD, i: 0, mesh: dMesh, pos: dPos, vel: dVel, age: dAge, col: dCol,
    data: Array.from({ length: maxD }, () => ({ t: 1, l: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })),
    add(x, y, z, vx, vy, vz, life, cr, cg, cb, ca) {
      const k = this.i; this.i = (k + 1) % this.n;
      const d = this.data[k]; d.t = 0; d.l = life; d.x = x; d.y = y; d.z = z; d.vx = vx; d.vy = vy; d.vz = vz;
      this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
      this.vel[k * 3] = vx; this.vel[k * 3 + 1] = vy; this.vel[k * 3 + 2] = vz;
      this.col[k * 4] = cr; this.col[k * 4 + 1] = cg; this.col[k * 4 + 2] = cb; this.col[k * 4 + 3] = ca;
      this.age[k] = 0;
    },
    up(dt) {
      let dirty = false;
      for (let i = 0; i < this.n; i++) {
        const d = this.data[i];
        if (d.t >= d.l) { if (this.age[i] < 1) { this.age[i] = 1; dirty = true; } continue; }
        d.t += dt; dirty = true;
        d.vy -= 10.5 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        this.pos[i * 3] = d.x; this.pos[i * 3 + 1] = d.y; this.pos[i * 3 + 2] = d.z;
        this.vel[i * 3] = d.vx; this.vel[i * 3 + 1] = d.vy; this.vel[i * 3 + 2] = d.vz;
        this.age[i] = d.t >= d.l ? 1 : d.t / d.l;
      }
      if (dirty) {
        const g = this.mesh.geometry;
        g.attributes.aPos.needsUpdate = true; g.attributes.aVel.needsUpdate = true;
        g.attributes.aAge.needsUpdate = true; g.attributes.aCol.needsUpdate = true;
      }
    }
  };
  rDrops.age.fill(1);
}
function leafTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.beginPath(); x.moveTo(0, -24); x.bezierCurveTo(18, -14, 16, 12, 0, 24); x.bezierCurveTo(-16, 12, -18, -14, 0, -24); x.closePath(); const g = x.createLinearGradient(-12, -20, 12, 20); g.addColorStop(0, '#c8d6a0'); g.addColorStop(.55, '#8fa35e'); g.addColorStop(1, '#586938'); x.fillStyle = g; x.fill(); x.strokeStyle = 'rgba(40,52,24,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -22); x.lineTo(0, 22); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function initFx() { const P = puff(), g = glow(); smoke = new Pool(900, P, false); fire = new Pool(500, P, true); spark = new Pool(600, g, true); leaves = new Pool(140, leafTex(), false); FX.flash = new Pool(40, flashTex(), true); FX.pools = [smoke, fire, spark, leaves, FX.flash]; smoke.m.layers.set(2); leaves.m.layers.set(2);
  // Ambient GPU jungle dust motes (warm sunlit pollen by day, blinking emerald-gold fireflies at night)
  const mN = G.q.name === 'low' ? 140 : G.q.name === 'medium' ? 240 : 360;
  const mPos = new Float32Array(mN * 3), mSeed = new Float32Array(mN * 3);
  for (let i = 0; i < mN; i++) {
    mPos.set([R() * 34, R() * 14, R() * 34], i * 3);
    mSeed.set([R() * 6.283, .55 + R() * 1.1, R()], i * 3);
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mg.setAttribute('aS', new THREE.BufferAttribute(mSeed, 3));
  motes = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: G.uni.uTime, w: G.uni.uWind, H: U_H, night: { value: 0 }, vis: { value: 1 }, gy: { value: 0 } },
    vertexShader: `attribute vec3 aS; uniform float uTime,w,H,night,gy; varying float vA; varying float vN;
void main(){
  float t=uTime;
  vec3 box=vec3(34.,14.,34.);
  vec3 p=position+vec3(sin(t*.38*aS.y+aS.x)*1.8+w*t*.55,sin(t*.52*aS.y+aS.x*1.7)*.9+t*.12*(aS.z-.3),cos(t*.34*aS.y+aS.x*1.3)*1.8+w*t*.22);
  vec3 c=vec3(cameraPosition.x-17.,max(gy,cameraPosition.y-4.),cameraPosition.z-17.);
  p=c+mod(p-c,box);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float d=-mv.z;
  float edge=smoothstep(17.,9.,length(p.xz-cameraPosition.xz))*smoothstep(.8,2.8,d);
  float pulse=.55+.45*sin(t*(1.4+aS.z*2.2)+aS.x*3.);
  float ff=smoothstep(.45,.95,sin(t*(.85+aS.z*1.6)+aS.x*5.))*smoothstep(.6,.0,aS.z-.25);
  vA=edge*mix(pulse,ff,night);
  vN=night;
  float sz=mix(.065+.055*aS.z,.10+.09*aS.z,night);
  gl_PointSize=clamp(sz*H/max(d,.2),1.5,24.);
  gl_Position=projectionMatrix*mv;
}`,
    fragmentShader: `uniform float vis; varying float vA,vN;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  float k=pow(clamp(1.-r,0.,1.),2.2);
  vec3 dayCol=vec3(1.15,1.02,.76)*.46;
  vec3 ffCol=vec3(1.5,1.85,.42)*1.15;
  gl_FragColor=vec4(mix(dayCol,ffCol,vN)*k,k*vA*vis);
  if(gl_FragColor.a<.004) discard;
}`
  }));
  motes.layers.set(2); motes.frustumCulled = false; motes.renderOrder = 6; G.scene.add(motes);
  initRain(G.q.rain); initRainSplashes();
  for (let i = 0; i < 2; i++) { const s = new THREE.SpotLight(0xffffff, 0, 50, .62, .55, 1.6); if (i === 0 && G.q.name !== 'low') { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = 1.4; s.shadow.bias = -.0015; s.shadow.normalBias = .04; s.shadow.radius = 2.4; s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; } G.scene.add(s, s.target); spots.push(s); } for (let i = 0; i < 3; i++) { const p = new THREE.PointLight(0xffffff, 0, 12, 1.8); G.scene.add(p); pts.push(p); } G.vl = pts; flashL = new THREE.PointLight(0xffc27a, 0, 16, 1.8); boomL = new THREE.PointLight(0xff9040, 0, 60, 1.6); G.scene.add(flashL, boomL);
  const tg = new THREE.CylinderGeometry(.012, .012, 1, 4); tg.rotateX(Math.PI / 2); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; G.scene.add(m); tr.push({ m, t: 0 }); }
  const cg = new THREE.ConeGeometry(1, 1, 28, 1, true); cg.translate(0, -.5, 0); FX.cone = l => { const m = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: l.color } }, vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*(normal*vec3(4.,1.,4.))); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform float k; uniform vec3 c; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float d=-vP.y; float e=pow(abs(dot(normalize(vN),normalize(vV))),2.); gl_FragColor=vec4(c,e*pow(clamp(1.-d,0.,1.),1.7)*.20*k); }' })); const L = 22; m.scale.set(L * .5, L, L * .5); m.position.copy(l.pos); m.quaternion.setFromUnitVectors(new V3(0, -1, 0), l.dir); m.renderOrder = 4; G.scene.add(m); return m; }; }
// glowing lens / bulb for every switchable lamp, bright enough to drive the bloom
let bg1, bg2; export const FX = {
  bulb(l) { bg1 ||= new THREE.SphereGeometry(.055, 10, 8); bg2 ||= new THREE.CircleGeometry(.21, 18); const m = new THREE.Mesh(l.dir ? bg2 : bg1, new THREE.MeshBasicMaterial({ color: l.color.clone().multiplyScalar(l.dir ? 26 : 12), side: THREE.DoubleSide })); m.position.copy(l.pos); if (l.dir) { m.position.addScaledVector(l.dir, -.06); m.lookAt(l.pos.clone().add(l.dir)); } G.scene.add(m); return m; },
  shake: 0,
  muzzle(p, dir, sup) { const s = sup ? .22 : .75; if (!sup) { FX.flash.add(p.x + dir.x * .1, p.y + dir.y * .1, p.z + dir.z * .1, 0, 0, 0, .055, s, s * 1.3, 6, 3.6, 1.4, 1, { fi: .001 }); flashL.position.copy(p); fl = 1; } for (let i = 0; i < (sup ? 2 : 4); i++) smoke.add(p.x, p.y, p.z, dir.x * 3 * R() + rr(.3), rr(.3) + .3, dir.z * 3 * R() + rr(.3), .5 + R() * .5, .1, .7, .55, .55, .53, .16, { d: 4, lit: 1 }); },
  tracer(a, b, c) { const t = tr.reduce((x, y) => x.t < y.t ? x : y); const d = a.distanceTo(b); t.a = a.clone(); t.b = b.clone(); t.d = d; t.s = 0; t.t = 1; t.v = 420; t.m.material.color.setRGB(...(c ? [1.2, 5, 1.4] : [6, 3.4, 1.2])); },
  impact(p, n, mat) { const w = mat === 'water', F = mat === 'flesh', M = mat === 'metal'; const c = w ? [.75, .82, .85] : F ? [.24, .02, .02] : mat === 'wood' ? [.35, .25, .16] : mat === 'stone' ? [.55, .53, .5] : [.22, .16, .10]; for (let i = 0; i < 7; i++) smoke.add(p.x, p.y, p.z, n.x * (1 + R() * 2) + rr(.9), n.y * (1 + R() * 2.4) + rr(.9) + .5, n.z * (1 + R() * 2) + rr(.9), .35 + R() * .45, .06, F ? .35 : .65, ...c, F ? .75 : .5, { g: w || F ? 6 : 1.5, d: 3, lit: 1 }); if (M || mat === 'stone') for (let i = 0; i < 8; i++) spark.add(p.x, p.y, p.z, n.x * 4 + rr(4), n.y * 4 + rr(4), n.z * 4 + rr(4), .2 + R() * .3, .05, .02, 5, 3, 1, 1, { g: 9, d: 1 }); },
  splash(p, k = 1) { for (let i = 0; i < 9 * k; i++) smoke.add(p.x + rr(.2), Math.max(.03, p.y), p.z + rr(.2), rr(1.3 * k), 1.2 + R() * 2.2 * k, rr(1.3 * k), .5, .06, .28 * k, .7, .78, .8, .55, { g: 8, d: .8, lit: 1 }); },
  explode(p, r = 7) { const g = height(p.x, p.z); boomL.position.copy(p).y += 1.5; bl = 1; const wet = g < -.1; for (let i = 0; i < 34; i++) { const a = R() * 6.28, u = R(), v = 3 + R() * 10; fire.add(p.x, p.y + .3, p.z, Math.cos(a) * v * (1 - u), u * 9 + 1, Math.sin(a) * v * (1 - u), .35 + R() * .5, .8, 3.8, 3.4, 1.4, .35, .9, { d: 4 }); } for (let i = 0; i < 40; i++) { const a = R() * 6.28, v = 2 + R() * 9; smoke.add(p.x + rr(.8), p.y + .4, p.z + rr(.8), Math.cos(a) * v, 1 + R() * 8, Math.sin(a) * v, 2 + R() * 3.4, 1.4, 6.5, .10, .09, .085, .62, { d: 2.3, g: -.25, lit: 1, fi: .05 }); } for (let i = 0; i < 46; i++) { const a = R() * 6.28, v = 4 + R() * 12; smoke.add(p.x, p.y + .1, p.z, Math.cos(a) * v * .6, 5 + R() * 12, Math.sin(a) * v * .6, 1 + R() * 1.2, .15, .35, ...(wet ? [.6, .66, .68] : [.10, .07, .045]), 1, { g: 14, d: .4, col: 1, lit: 1 }); } for (let i = 0; i < 50; i++) { const a = R() * 6.28, v = 6 + R() * 16; spark.add(p.x, p.y + .3, p.z, Math.cos(a) * v, 2 + R() * 14, Math.sin(a) * v, .5 + R() * 1.1, .09, .03, 6, 2.6, .7, 1, { g: 12, d: 1, col: 1 }); } const d = G.cam.position.distanceTo(p); FX.shake = Math.max(FX.shake, clamp(1.7 - d / 38, 0, 1.4)); emit('sound', 'boom', p); },
  smokeNade(p) { const s = { pos: p.clone().add(new V3(0, 1.3, 0)), r: .5, t: 0, L: 19 }; G.smokes.push(s); emit('sound', 'hiss', p); },
  embers(p, s) { spark.add(p.x + rr(s), p.y, p.z + rr(s), rr(.6) + G.env.wind * .4, 1.2 + R() * 2.2, rr(.6), 1 + R() * 1.8, .045, .015, 5, 1.8, .4, 1, { d: .3, rv: 0 }); },
  dust(p, n = 6, c = [.3, .25, .18]) { for (let i = 0; i < n; i++) smoke.add(p.x + rr(.4), p.y + .1, p.z + rr(.4), rr(1), .6 + R(), rr(1), .8 + R(), .3, 1.4, ...c, .3, { d: 2, lit: 1 }); },
  stepKick(p, mud = 0, run = 0, hard = 0) {
    const n = Math.round((hard ? 7 : 3) * (1 + run * .7));
    for (let i = 0; i < n; i++) {
      if (mud > .45 && !hard) {
        smoke.add(p.x + rr(.16), p.y + .06, p.z + rr(.16), rr(.9 + run * .7), .9 + R() * (1.4 + run * .8), rr(.9 + run * .7), .36 + R() * .26, .045, .16, .16, .11, .07, .65 * mud, { g: 11, d: .6, lit: 1 });
      } else {
        const c = hard ? [.48, .46, .42] : [.34, .28, .20];
        smoke.add(p.x + rr(.22), p.y + .08, p.z + rr(.22), rr(.65 + run * .5), .35 + R() * .6, rr(.65 + run * .5), .45 + R() * .4, .14, .58 + run * .22, ...c, hard ? .22 : .28, { d: 2.8, g: -.08, lit: 1 });
      }
    }
    if (!hard && R() < .45 + run * .35 && leaves) {
      leaves.add(p.x + rr(.18), p.y + .08, p.z + rr(.18), rr(1.2), .9 + R() * 1.1, rr(1.2), 1.1 + R() * .7, .07, .09, .55 + R() * .25, .48 + R() * .2, .22, .9, { g: 1.8, d: 1.5, rv: 4.5, col: 1, lit: 1 });
    }
  },
  smokeP: (...a) => smoke.add(...a), fireP: (...a) => fire.add(...a), clearCones() { lamps.forEach(l => { l.cone && (l.cone.visible = false); }); },
};
let mistT = 0, dropT = 0, leafT = 0; export function updateFx(dt, cam, focus) { dt = clamp(dt || 0, 0, .05); U_H.value = innerHeight * G.pr / (2 * Math.tan(cam.fov * Math.PI / 360)); const e = G.env; G.lum = clamp((e.hI * .28 + e.sI * .16) * (1 - e.night * .82) + G.uni.uFlash.value * .6, .05, 1);
  // swirling windblown jungle leaves around camera
  if ((leafT -= dt) < 0 && leaves && ceilAt(cam.position.x, cam.position.z, cam.position.y) > 1e8) {
    const rate = clamp(.35 + e.wind * .5 + e.rain * .6, .35, 1.8);
    leafT = (.42 + R() * .45) / rate;
    const a = R() * 6.28, d = 2.5 + R() * 16, x = cam.position.x + Math.cos(a) * d, z = cam.position.z + Math.sin(a) * d, y = Math.max(height(x, z) + 2.5, cam.position.y + 1.5 + R() * 6);
    const brown = R() < .38;
    leaves.add(x, y, z, e.wind * (1.2 + R() * 1.4) + rr(.6), -.55 - R() * .65, e.wind * .5 + rr(.6), 3.6 + R() * 2.8, .085 + R() * .05, .095 + R() * .05, brown ? .68 : .52 + R() * .25, brown ? .46 : .62 + R() * .22, brown ? .24 : .26, .92, { g: .16, d: .45, rv: 3.4, col: 1, lit: 1, fi: .12 });
  }
  // update GPU ambient motes / fireflies
  if (motes) {
    const u = motes.material.uniforms;
    u.night.value = clamp(e.night * 1.35, 0, 1);
    u.vis.value = lerp(.72, .22, sat(e.rain * 1.2)) * lerp(.85, 1.1, u.night.value);
    u.gy.value = Math.max(0, height(cam.position.x, cam.position.z)) + .35;
  }
  // fires
  for (const f of fires) { const d = f.pos.distanceTo(cam.position); if (d > 220 || f.off) continue; f.a = (f.a || 0) + dt * (d < 80 ? 80 : 18) * f.s; while (f.a > 1) { f.a--; const s = f.s; fire.add(f.pos.x + rr(.45 * s), f.pos.y, f.pos.z + rr(.45 * s), rr(.4), 1.7 + R() * 2.1, rr(.4), .35 + R() * .55, .8 * s, .16 * s, 2.6, .95 + R() * .5, .2, .2, { d: .6 }); if (R() < .1) smoke.add(f.pos.x + rr(.4), f.pos.y + 1.2 * s, f.pos.z + rr(.4), e.wind * .7 + rr(.4), 2 + R() * 1.4, e.wind * .3 + rr(.4), 3 + R() * 3, .8 * s, 5 * s, .055, .05, .048, .34, { d: .25, lit: 1, w: 1 }); if (R() < .07) FX.embers(f.pos, .5 * s); } }
  // smoke grenades
  for (let i = G.smokes.length - 1; i >= 0; i--) { const s = G.smokes[i]; s.t += dt; s.r = s.t < s.L - 4 ? Math.min(5.6, s.r + dt * 3) : Math.max(0, s.r - dt * 1.4); if (s.t < s.L - 4) { s.a = (s.a || 0) + dt * 17; while (s.a > 1) { s.a--; const a = R() * 6.28, v = 1 + R() * 3; smoke.add(s.pos.x, s.pos.y - 1, s.pos.z, Math.cos(a) * v, .5 + R() * 1.6, Math.sin(a) * v, 4 + R() * 3, .8, 5.4, .78, .8, .8, .62, { d: 1.1, g: -.02, lit: 1, w: 1, rv: .3 }); } } if (s.t > s.L) G.smokes.splice(i, 1); }
  // drifting mist near water and jungle floor
  const lowF = sat(1 - (focus.y - 1) / 9) * clamp((e.fd - .0015) * 260, 0, 1.4); if ((mistT -= dt) < 0 && lowF > .05) { mistT = .16; const a = R() * 6.28, d = 9 + R() * 34, x = cam.position.x + Math.cos(a) * d, z = cam.position.z + Math.sin(a) * d, y = Math.max(0, height(x, z)) + .7 + R() * 1.2; smoke.add(x, y, z, e.wind * .35, .03, e.wind * .15, 8, 6, 11, e.fog.r * 1.6, e.fog.g * 1.6, e.fog.b * 1.6, .15 * lowF, { d: 0, fi: .3, w: 1, rv: .06 }); }
  // Grounded monsoon splash rings & bouncing micro-droplets on terrain, roofs, bunkers, and lagoon water
  if (e.rain > .06 && rRings && rDrops) {
    cam.getWorldDirection(_rfwd);
    const rate = G.q.name === 'low' ? 110 : G.q.name === 'medium' ? 190 : 280;
    dropT = Math.min(10, dropT + dt * rate * sat(e.rain));
    let spawned = 0;
    while (dropT >= 1 && spawned < 10) {
      dropT--; spawned++;
      const biasFwd = R() < .62;
      const d = (biasFwd ? 1.5 + R() * 14 : 1.8 + R() * 19);
      const a = biasFwd ? Math.atan2(_rfwd.z, _rfwd.x) + rr(1.35) : R() * 6.283;
      const x = cam.position.x + Math.cos(a) * d, z = cam.position.z + Math.sin(a) * d;
      const th = height(x, z);
      const topH = floorAt(x, z, cam.position.y + 11, 0, 0);
      const isWater = topH <= .02;
      const sy = isWater ? .028 : topH;
      if (ceilAt(x, z, sy + .35) < 1e8) continue;
      const isRoof = !isWater && topH > th + .18;
      if (isWater) {
        rRings.add(x, sy, z, .22 + R() * .20, .42 + R() * .22, .74, .82, .88, .54);
        const nd = R() < .6 ? 2 : 1;
        for (let k = 0; k < nd; k++) rDrops.add(x, sy + .02, z, rr(.55) + e.wind * .12, 1.0 + R() * 1.1, rr(.55) + e.wind * .06, .18 + R() * .10, .78, .85, .90, .58);
      } else if (isRoof) {
        rRings.add(x, sy + .022, z, .11 + R() * .11, .22 + R() * .14, .76, .82, .86, .48);
        const nd = 2 + (R() < .5 ? 1 : 0);
        for (let k = 0; k < nd; k++) rDrops.add(x, sy + .03, z, rr(.95) + e.wind * .18, 1.2 + R() * 1.4, rr(.95) + e.wind * .09, .18 + R() * .12, .76, .82, .88, .62);
      } else {
        rRings.add(x, sy + .022, z, .12 + R() * .12, .26 + R() * .14, .58, .64, .66, .34);
        if (R() < .75) rDrops.add(x, sy + .03, z, rr(.68) + e.wind * .14, .9 + R() * 1.1, rr(.68) + e.wind * .07, .16 + R() * .10, .66, .70, .72, .48);
      }
    }
  }
  const lumR = clamp(G.lum * 1.65, .14, 1.15);
  const roof = ceilAt(cam.position.x, cam.position.z, cam.position.y);
  rain.material.uniforms.a.value = clamp(e.rain * .62, 0, .62);
  rain.material.uniforms.uRain.value = sat(e.rain);
  rain.material.uniforms.l.value = lumR;
  rain.material.uniforms.rf.value = roof < 1e8 ? roof : 1e4;
  rain.material.uniforms.gy.value = Math.max(0, height(cam.position.x, cam.position.z));
  rain.geometry.instanceCount = Math.floor(rainN * sat(e.rain));
  rain.visible = e.rain > .02 && rain.geometry.instanceCount > 0;
  if (rRings) { rRings.mesh.material.uniforms.l.value = lumR; rRings.up(dt); rRings.mesh.visible = e.rain > .02; }
  if (rDrops) { rDrops.mesh.material.uniforms.l.value = lumR; rDrops.up(dt); rDrops.mesh.visible = e.rain > .02; }
  FX.roof = roof < 1e8; G.fxRoof = FX.roof; if (G.uni.uRain) G.uni.uRain.value = e.rain;
  for (const p of FX.pools) p.up(dt); fl = Math.max(0, fl - dt * 16); flashL.intensity = fl * 26; if (G.mode === 'cut' && G.key) { flashL.position.copy(cam.position); flashL.position.y += .7; flashL.intensity = G.key; flashL.color.setHex(0xc4d4ea); } else flashL.color.setHex(0xffc27a); G.key = 0; bl = Math.max(0, bl - dt * 2.6); boomL.intensity = bl * bl * 900; FX.shake = Math.max(0, FX.shake - dt * 1.9);
  for (const t of tr) { if (t.t <= 0) { t.m.visible = false; continue; } t.s += t.v * dt; if (t.s > t.d + 9) { t.t = 0; t.m.visible = false; continue; } const a = clamp(t.s - 8, 0, t.d), b = clamp(t.s, 0, t.d), m = (a + b) / 2, k = t.d || 1; t.m.position.lerpVectors(t.a, t.b, m / k); t.m.lookAt(t.b); t.m.scale.set(1, 1, Math.max(.01, b - a)); t.m.visible = b - a > .05; }
  // light pool: nearest lamps win
  const near = [], sp = []; for (const l of lamps) { const d = l.pos.distanceTo(focus); if (l.cone) { l.cone.visible = l.on && d < 260; } if (!l.on || d > (l.dir ? 90 : 60)) continue; (l.dir ? sp : near).push([d, l]); } near.sort((a, b) => a[0] - b[0]); sp.sort((a, b) => a[0] - b[0]); for (const l of lamps) { if (l.fl || l.blink || !(l.group || l.dir)) continue; const v = l.on && l.pos.distanceTo(focus) < 200; if (v && !l.bulb) l.bulb = FX.bulb(l); if (l.bulb) l.bulb.visible = v; } const day = lerp(1, .05, sat((e.sI * (1 - e.night) - .2) / 1.)); pts.forEach((p, i) => { const l = near[i]?.[1]; if (!l) { p.intensity = 0; return; } p.position.copy(l.pos); p.color.copy(l.color); p.distance = l.dist; p.intensity = l.int * (l.fl ? .75 + .35 * Math.sin(G.time * 17 + Math.sin(G.time * 7) * 3) : l.blink ? (G.time % 1.6 < .8 ? 1 : 0) : .97 + .03 * Math.sin(G.time * 50)) * (1 - sat((near[i][0] - 45) / 15)); }); spots.forEach((p, i) => { const l = sp[i]?.[1]; if (!l) { p.intensity = 0; return; } p.position.copy(l.pos); p.target.position.copy(l.pos).add(l.dir); p.color.copy(l.color); p.distance = l.dist; p.intensity = l.int * day * (1 - sat((sp[i][0] - 70) / 20)); if (p.castShadow && p.intensity > 0) p.shadow.needsUpdate = true; }); for (const l of lamps) if (l.dir) { l.cone ||= FX.cone(l); l.cone.material.uniforms.k.value = day * (.4 + e.fd * 90); } }
