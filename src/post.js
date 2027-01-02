// HDR pipeline: ambient occlusion, shadowed volumetric fog, emissive bloom, camera motion blur, ACES tone map and per-weather colour grading.
import * as THREE from 'three'; import { G, V3, clamp, lerp, sat } from './core.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'; let q, sc, cam, A, ao1, ao2, bl = [], mAO, mBlur, mDown, mUp, mOut, mVol, mVB, vo1, vo2, W = 0, H = 0; export const grade = { fade: { value: 0 }, sat: { value: 1 }, hurt: { value: 0 }, scope: { value: 0 }, blur: { value: 0 }, ao: { value: 1 } };
export function initPost() { sc = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q); const M = (f, u, tm) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: !!tm }), U = n => Object.fromEntries(n.map(k => [k, { value: null }]));
  const LD = 'uniform float nr,fr; float lin(float d){ return nr*fr/(fr-d*(fr-nr)); }';
  mAO = M(`varying vec2 vUv; uniform sampler2D tD; uniform vec2 px,pj; uniform float nS; ${LD}
vec3 P(vec2 u){ float z=lin(texture2D(tD,clamp(u,vec2(.001),vec2(.999))).x); return vec3((u*2.-1.)*pj*z,-z); }
float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float aoPass(vec2 uv,vec3 p,vec3 n,float rad,float a,float nrm){
  float z=-p.z, s=clamp(rad/z/pj.y*.5,px.y*2.5,.24), o=0., bias=.015+.008*z;
  for(int i=0;i<18;i++){
    if(float(i)>=nS) break;
    float t=(float(i)+.5)/nS;
    float b=a+float(i)*2.39996323;
    vec2 su=uv+vec2(cos(b)*pj.y/pj.x,sin(b))*s*t;
    vec3 v=P(su)-p;
    float d2=dot(v,v);
    float dist=sqrt(d2+.0001);
    float nd=max(dot(v/dist,n)-bias/(1.+dist*.5),0.);
    float fall=smoothstep(rad*rad*1.85,rad*rad*.06,d2);
    o+=nd*fall/(1.+d2*.45);
  }
  return o/max(nS,1.)*nrm;
}
void main(){
  vec3 p=P(vUv); float z=-p.z;
  if(z>185.){ gl_FragColor=vec4(1.); return; }
  vec3 r=P(vUv+vec2(px.x,0.)),l=P(vUv-vec2(px.x,0.)),u=P(vUv+vec2(0.,px.y)),d=P(vUv-vec2(0.,px.y));
  vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l;
  vec3 dy=abs(u.z-p.z)<abs(p.z-d.z)?u-p:p-d;
  vec3 n=normalize(cross(dx,dy));
  float a=h(gl_FragCoord.xy)*6.283185;
  float contact=aoPass(vUv,p,n,.34,a,2.6);
  float macro=aoPass(vUv,p,n,1.45,a+1.047,2.35);
  float occ=clamp(1.-(contact*.58+macro*.52),0.,1.);
  occ=pow(occ,1.18);
  gl_FragColor=vec4(occ,occ,occ,1.);
}`, { ...U(['tD']), px: { value: new THREE.Vector2() }, pj: { value: new THREE.Vector2() }, nr: { value: .1 }, fr: { value: 1 }, nS: { value: 12 } });
  mBlur = M(`varying vec2 vUv; uniform sampler2D t,tD; uniform vec2 px; ${LD}
void main(){
  float z=lin(texture2D(tD,vUv).x), s=0., w=0.;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){
    vec2 o=vec2(float(x),float(y));
    vec2 u=clamp(vUv+o*px*1.15,vec2(.001),vec2(.999));
    float dz=abs(lin(texture2D(tD,u).x)-z);
    float sp=exp(-dot(o,o)*.28);
    float dp=exp(-dz*5.2/(1.+z*.07));
    float k=sp*dp;
    s+=texture2D(t,u).r*k; w+=k;
  }
  gl_FragColor=vec4(vec3(s/max(w,.001)),1.);
}`, { ...U(['t', 'tD']), px: { value: new THREE.Vector2() }, nr: mAO.uniforms.nr, fr: mAO.uniforms.fr });
  mDown = M('varying vec2 vUv; uniform sampler2D t,tD; uniform vec2 px; uniform float th,ex; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(30.)); if(th>.5){ float b=max(c.r,max(c.g,c.b))*ex, k=clamp(b-1.5,0.,2.2); k=k*k/8.8; c*=max(k,b-2.6)/max(b,1e-4); c*=texture2D(tD,vUv+o*px).x>.9999?.22:1.; c/=1.+max(c.r,max(c.g,c.b))*.035; } return c; } void main(){ gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625,1.); }', { ...U(['t', 'tD']), px: { value: new THREE.Vector2() }, th: { value: 0 }, ex: { value: 1 } });
  mUp = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture2D(t,vUv+vec2(x,y)*px*1.4).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(c/16.*.9,1.); }', { ...U(['t']), px: { value: new THREE.Vector2() } }); mUp.blending = THREE.AdditiveBlending; mUp.transparent = true;
  // ray-marched fog: ground-hugging noise density, sun shafts from the shadow map, and glow around nearby lamps
  mVol = M(`varying vec2 vUv; uniform sampler2D tD,tS; uniform mat4 sM; uniform vec3 cp,sd,sc,am; uniform mat3 cw; uniform vec2 pj; uniform float dens,gy,time,wind,hasS,far; uniform vec4 lp[3]; uniform vec3 lc[3]; ${LD}
#include <packing>
float h1(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  float z=lin(texture2D(tD,vUv).x); vec3 v=vec3((vUv*2.-1.)*pj,-1.); float vl=length(v); vec3 rd=normalize(cw*v); float D=min(z*vl,far);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float mu=dot(rd,sd), g=.62, ph=(1.-g*g)/pow(max(1.+g*g-2.*g*mu,1e-3),1.5)*.25+.10; vec3 L=vec3(0.); float T=1., pt=0.;
  for(int i=0;i<${G.q.fog || 12};i++){
    float a=(float(i)+j)/float(${G.q.fog || 12}), t=D*a*(.35+.65*a), ds=t-pt; pt=t; vec3 p=cp+rd*t;
    float n=n3(p*vec3(.10,.22,.10)+vec3(time*wind*.10,0.,time*wind*.05))*.65+n3(p*.31+vec3(time*wind*.16,time*.03,0.))*.35;
    float d=dens*(exp(-max(p.y-gy,0.)*.20)*(.25+1.7*smoothstep(.25,.75,n))+.16);
    float s=.8; if(hasS>.5){ vec4 q=sM*vec4(p,1.); vec3 c=q.xyz/q.w; vec2 e=abs(c.xy-.5); float in_=1.-smoothstep(.42,.5,max(e.x,e.y)); if(in_>0.) s=mix(.8,step(c.z-.002,unpackRGBAToDepth(texture2D(tS,c.xy))),in_); }
    float st=exp(-d*ds); L+=T*(1.-st)*(sc*ph*s+am); T*=st;
  }
  for(int i=0;i<3;i++){ if(lp[i].w<=0.) continue; vec3 q=cp-lp[i].xyz; float b=dot(rd,q),c=dot(q,q),s=inversesqrt(max(c-b*b,.02)); L+=lc[i]*(atan((D+b)*s)-atan(b*s))*s*smoothstep(lp[i].w*2.4,lp[i].w*.5,sqrt(max(c-b*b,0.)))*(dens*.55+.0016); }
  gl_FragColor=vec4(L,T); }`, { ...U(['tD', 'tS']), sM: { value: new THREE.Matrix4() }, cp: { value: new V3() }, sd: G.uni.uSunDir, sc: { value: new THREE.Color() }, am: { value: new THREE.Color() }, cw: { value: new THREE.Matrix3() }, pj: mAO.uniforms.pj, nr: mAO.uniforms.nr, fr: mAO.uniforms.fr, dens: { value: 0 }, gy: { value: 0 }, time: { value: 0 }, wind: { value: 1 }, hasS: { value: 0 }, far: { value: 75 }, lp: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, lc: { value: [0, 1, 2].map(() => new V3()) } });
  mVB = M(`varying vec2 vUv; uniform sampler2D t,tD; uniform vec2 px; ${LD}
void main(){ float z=lin(texture2D(tD,vUv).x),w=0.; vec4 s=vec4(0.); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 u=vUv+vec2(x,y)*px; float k=exp(-abs(lin(texture2D(tD,u).x)-z)*3./(1.+z*.12))+.002; s+=texture2D(t,u)*k; w+=k; } gl_FragColor=s/w; }`, { ...U(['t', 'tD']), px: { value: new THREE.Vector2() }, nr: mAO.uniforms.nr, fr: mAO.uniforms.fr });
  mOut = M(`varying vec2 vUv; uniform sampler2D tV; uniform vec2 vs; uniform float useV,mb,vig; uniform mat4 pv; uniform vec3 cp,pp,lift,gain,shT,hiT; uniform vec2 con; uniform sampler2D t,tA,tB,tD; uniform float time,useAO,ao,bloom,fade,sat,hurt,scope,asp,blur; uniform vec2 pj; uniform mat3 cw; uniform vec3 sd,sg; ${LD} float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
#include <common>
bool me(vec3 w){ vec3 d=w-pp; return dot(d.xz,d.xz)<.62&&d.y>-.25&&d.y<2.15; }
void main(){ vec2 uv=vUv; vec2 c=uv-.5; float r2=dot(c,c); float z=lin(texture2D(tD,uv).x); vec3 col=vec3(texture2D(t,uv-c*r2*.006).r,texture2D(t,uv).g,texture2D(t,uv+c*r2*.006).b); if(blur>.01){ vec3 s=vec3(0); for(int i=0;i<16;i++){ float a=float(i)*2.4,r=sqrt(float(i)/16.)*.035*blur; s+=texture2D(t,uv+vec2(cos(a)/asp,sin(a))*r).rgb; } col=mix(col,s/16.,min(1.,blur*3.)); }
 // camera motion blur from depth reprojection; the player is held sharp
 if(mb>.001){ vec3 w=cp+cw*vec3((uv*2.-1.)*pj*z,-z); if(!me(w)){ vec4 q=pv*vec4(w,1.); vec2 ve=(uv-(q.xy/q.w*.5+.5))*mb; float l=length(ve*vec2(asp,1.)); if(l>.0007&&q.w>0.){ ve*=min(1.,.045/l); float j=h(gl_FragCoord.xy)-.5; vec3 s=col; float n=1.; for(int i=0;i<${G.q.mbN || 8};i++){ float k=(float(i)+.5+j)/float(${G.q.mbN || 8})-.5; vec2 u=clamp(uv+ve*k,vec2(.001),vec2(.999)); float y=lin(texture2D(tD,u).x); if(me(cp+cw*vec3((u*2.-1.)*pj*y,-y))) continue; s+=texture2D(t,u).rgb; n+=1.; } col=s/n; } } }
 if(useAO>.5){
   float aV=mix(texture2D(tA,uv).r,1.,smoothstep(75.,185.,z));
   aV=mix(1.,aV,clamp(ao,0.,1.5));
   vec3 aoTint=mix(vec3(.70,.77,.84),vec3(1.),aV);
   col*=mix(aoTint,vec3(aV),.55);
 }
 vec3 rd=normalize(cw*vec3((uv*2.-1.)*pj,-1.)); float m=max(dot(rd,sd),0.); col+=sg*(pow(m,5.)*.8+pow(m,28.)*1.6)*(1.-exp(-z*.0045))*(1.-useV*.6); if(useV>.5){ vec2 g=uv*vs-.5,b=floor(g),f=g-b; vec4 V=vec4(0.); float sw=0.; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 o=vec2(float(x),float(y)),u=(b+o+.5)/vs,m2=mix(1.-f,f,o); float k=m2.x*m2.y*(exp(-abs(lin(texture2D(tD,u).x)-z)*2.5/(1.+z*.10))+.004); V+=texture2D(tV,u)*k; sw+=k; } V/=max(sw,1e-5); col=col*V.a+V.rgb; } col+=texture2D(tB,uv).rgb*bloom;
 gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
 vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.2126,.7152,.0722)); 
 // lift / gain, filmic contrast about a pivot, split tone, then saturation that protects already vivid colours
 g=max(g*gain+lift*(1.-g),0.); g=mix(g,con.y*pow(max(g/con.y,1e-4),vec3(con.x)),step(1e-4,g)); l=dot(g,vec3(.2126,.7152,.0722)); g*=mix(shT,hiT,smoothstep(.03,.62,l)); float mxc=max(g.r,max(g.g,g.b)),mnc=min(g.r,min(g.g,g.b)),st=mxc>0.?(mxc-mnc)/mxc:0.; g=max(mix(vec3(l),g,sat*(1.+.16*(1.-st))),0.); g*=1.-r2*vig; g=mix(g,vec3(l*.5+.02,0.,0.),hurt*smoothstep(.08,.42,r2)); if(scope>.5){ vec2 q=c*vec2(asp,1.); float d=length(q); float lw=1.1/900.; float cr=step(min(abs(q.x),abs(q.y)),lw)*step(d,.44); float dots=0.; for(int i=1;i<6;i++){ float k=float(i)*.05; dots=max(dots,step(abs(q.y+k),lw)*step(abs(q.x),.012)); dots=max(dots,step(abs(abs(q.x)-k),lw)*step(abs(q.y),.008)); } g=mix(g,vec3(.01),max(cr,dots)*step(.004,d)); g=mix(g,vec3(.6,.03,.02),smoothstep(.0035,.0018,d)); g*=smoothstep(.452,.436,d)*(1.-smoothstep(.3,.45,d)*.6); } g*=1.-fade; gl_FragColor=vec4(g,1.);
#include <colorspace_fragment>
 gl_FragColor.rgb+=(h(gl_FragCoord.xy+fract(time)*91.)-.5)*.022*(1.-fade); }`, { ...U(['t', 'tA', 'tB', 'tD']), time: { value: 0 }, useAO: { value: 1 }, bloom: { value: .11 }, tV: { value: null }, vs: { value: new THREE.Vector2(1, 1) }, useV: { value: 0 }, mb: { value: 0 }, vig: { value: .85 }, pv: { value: new THREE.Matrix4() }, cp: { value: new V3() }, pp: { value: new V3() }, lift: { value: new V3() }, gain: { value: new V3(1, 1, 1) }, shT: { value: new V3(1, 1, 1) }, hiT: { value: new V3(1, 1, 1) }, con: { value: new THREE.Vector2(1, .2) }, asp: { value: 1 }, pj: mAO.uniforms.pj, cw: { value: new THREE.Matrix3() }, sd: G.uni.uSunDir, sg: G.uni.uSunGlow, nr: mAO.uniforms.nr, fr: mAO.uniforms.fr, ...grade, sat: { value: 1 } }, true); }
export function sizePost(w, h, force) { if (w === W && h === H && !force) return; W = w; H = h; for (const r of [A, ao1, ao2, vo1, vo2, ...bl]) r?.dispose(); if (A?.depthTexture) A.depthTexture.dispose(); vo1 = vo2 = null; const HF = { type: THREE.HalfFloatType, depthBuffer: false }; A = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: G.q.msaa }); A.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const s = G.q.aoScale; ao1 = new THREE.WebGLRenderTarget(Math.max(2, w * s | 0), Math.max(2, h * s | 0), { depthBuffer: false }); ao2 = ao1.clone(); if (G.q.fog) { const k = G.q.volScale || .5, a = Math.max(2, w * k | 0), b = Math.max(2, h * k | 0); vo1 = new THREE.WebGLRenderTarget(a, b, HF); vo2 = new THREE.WebGLRenderTarget(a, b, HF); } bl = []; for (let i = 1; i <= (G.q.bloomN || 5); i++) bl.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), HF)); }
export function renderPost(r, scene, camera) { const P = (m, t) => { q.material = m; r.setRenderTarget(t); r.render(sc, cam); }; r.setRenderTarget(A); r.render(scene, camera); G.calls = r.info.render.calls; G.tris = r.info.render.triangles; const ac = r.autoClear; r.autoClear = false; const u = mAO.uniforms; u.nr.value = camera.near; u.fr.value = camera.far; const t = Math.tan(camera.fov * Math.PI / 360); u.pj.value.set(t * camera.aspect, t); const ao = G.q.ao && grade.ao.value > .01 && !G.scoped; if (ao) { u.tD.value = A.depthTexture; u.nS.value = G.q.aoSamples || (G.q.name === 'high' ? 18 : G.q.name === 'medium' ? 12 : 8); u.px.value.set(1 / ao1.width, 1 / ao1.height); P(mAO, ao1); mBlur.uniforms.t.value = ao1.texture; mBlur.uniforms.tD.value = A.depthTexture; mBlur.uniforms.px.value.copy(u.px.value); P(mBlur, ao2); }
  const o = mOut.uniforms; o.useV.value = 0; const T = G.uni;
  if (vo1 && G.q.fog && !G.scoped) { const v = mVol.uniforms, e = G.env, S = G.sun.shadow; v.tD.value = A.depthTexture; v.cp.value.copy(camera.position); v.cw.value.setFromMatrix4(camera.matrixWorld); v.hasS.value = S.map ? 1 : 0; v.tS.value = S.map?.texture || null; v.sM.value.copy(S.matrix); v.time.value = G.time; v.wind.value = e.wind; v.dens.value = clamp(e.fd * 1.7 + .0012, .002, .013); gy = lerp(gy, Math.max(0, G.player.pos.y - .4), .04); v.gy.value = gy; const k = lerp(.44, .32, e.night) * lerp(1.25, .7, e.cloud); v.sc.value.copy(G.sun.color).multiplyScalar(G.sun.intensity * k); v.am.value.copy(e.fog).multiplyScalar(.8 + T.uFlash.value * .7); (G.vl || []).forEach((l, i) => { if (i > 2) return; v.lp.value[i].set(l.position.x, l.position.y, l.position.z, l.intensity > .05 ? l.distance : 0); v.lc.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity / (1 + l.intensity * .11)); }); P(mVol, vo1); mVB.uniforms.t.value = vo1.texture; mVB.uniforms.tD.value = A.depthTexture; mVB.uniforms.px.value.set(1 / vo1.width, 1 / vo1.height); P(mVB, vo2); o.tV.value = vo2.texture; o.vs.value.set(vo2.width, vo2.height); o.useV.value = 1; }
  mDown.uniforms.ex.value = r.toneMappingExposure; mDown.uniforms.tD.value = A.depthTexture; let src = A; bl.forEach((b, i) => { mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); mDown.uniforms.th.value = i ? 0 : 1; P(mDown, b); src = b; }); for (let i = bl.length - 1; i > 0; i--) { mUp.uniforms.t.value = bl[i].texture; mUp.uniforms.px.value.set(1 / bl[i].width, 1 / bl[i].height); P(mUp, bl[i - 1]); }
  gradeStep(o); o.cp.value.copy(camera.position); o.pp.value.copy(G.player.pos); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); camera.getWorldQuaternion(cq); const cutv = !has || G.paused || G.scoped || lp.distanceTo(camera.position) > 2.5 || lq.angleTo(cq) > .6 || Math.abs(lf - camera.fov) > 8; o.mb.value = cutv || !G.q.mb ? 0 : G.q.mb * .55 * clamp((1 / 60) / Math.max(G.dt, 1 / 240), .25, 1.6); o.pv.value.copy(pvp); pvp.copy(vp); lp.copy(camera.position); lq.copy(cq); lf = camera.fov; has = true;
  o.t.value = A.texture; o.tA.value = ao2.texture; o.tB.value = bl[0].texture; o.tD.value = A.depthTexture; o.useAO.value = ao ? 1 : 0; o.time.value = G.time; o.asp.value = camera.aspect; o.cw.value.setFromMatrix4(camera.matrixWorld); P(mOut, null); r.autoClear = ac; }

// ---------------------------------------------------------------- colour grading: one look per weather preset, blended over time
let gy = 0, has = false, lf = 0; const vp = new THREE.Matrix4(), pvp = new THREE.Matrix4(), lp = new V3(), lq = new THREE.Quaternion(), cq = new THREE.Quaternion();
const Lk = (lift, gain, sh, hi, c, s, v) => ({ lift, gain, sh, hi, c, s, v }); // contrast about .2, saturation, vignette
export const LOOKS = {
  golden: Lk([.010, .005, .004], [1.10, 1.01, .90], [.92, .97, 1.12], [1.14, 1.02, .82], 1.08, 1.12, .78),
  storm: Lk([.004, .008, .012], [1.03, 1.05, 1.08], [.92, 1.0, 1.10], [1.03, 1.01, .96], 1.06, .98, .80), overcast: Lk([.003, .004, .005], [1.03, 1.03, 1.01], [.95, 1.0, 1.05], [1.05, 1.01, .95], 1.07, 1.05, .72),
  night: Lk([.002, .005, .012], [1.02, 1.05, 1.12], [.86, .98, 1.18], [1.08, 1.0, .90], 1.08, 1.0, .85), dusk: Lk([.008, .003, .010], [1.08, 1.0, .95], [.94, .95, 1.12], [1.12, 1.0, .85], 1.07, 1.08, .85),
  fog: Lk([.007, .010, .011], [1.02, 1.03, 1.03], [.95, 1.01, 1.05], [1.02, 1.01, .98], 1.05, .92, .75), finale: Lk([.002, .007, .012], [1.0, 1.04, 1.08], [.88, .99, 1.13], [1.08, 1.0, .90], 1.12, .92, .95),
  dawn: Lk([.009, .005, .006], [1.07, 1.01, .94], [.97, .97, 1.08], [1.10, 1.01, .87], 1.05, 1.10, .70), clear: Lk([.003, .004, .004], [1.04, 1.02, .98], [.95, 1.0, 1.06], [1.06, 1.01, .93], 1.08, 1.10, .62) };
let ck = null; function gradeStep(o) { const L = LOOKS[G.envName] || LOOKS.overcast, k = ck ? 1 - Math.exp(-.5 * (G.dt || .016)) : 1; ck ||= { c: 1, s: 1, v: .8 }; for (const [u, a] of [['lift', L.lift], ['gain', L.gain], ['shT', L.sh], ['hiT', L.hi]]) { const q = o[u].value; q.set(lerp(q.x, a[0], k), lerp(q.y, a[1], k), lerp(q.z, a[2], k)); } o.con.value.set(ck.c = lerp(ck.c, L.c, k), .2); o.vig.value = ck.v = lerp(ck.v, L.v, k); ck.s = lerp(ck.s, L.s, k); o.sat.value = grade.sat.value * ck.s; }
// compile every program in parallel before the first frame, where the driver allows it
export async function warmPost(r, scene, camera) { const s = new THREE.Scene(), g = q.geometry, add = m => s.add(new THREE.Mesh(g, m)); for (const m of [mAO, mBlur, mDown, mUp, ...(G.q.fog ? [mVol, mVB] : [])]) add(m); r.setRenderTarget(A); const a = [r.compileAsync(scene, camera), r.compileAsync(s, cam)]; r.setRenderTarget(null); const o = new THREE.Scene(); o.add(new THREE.Mesh(g, mOut)); a.push(r.compileAsync(o, cam)); await Promise.race([Promise.all(a), new Promise(k => setTimeout(k, 45000))]); }
export const postInfo = () => ({ vol: !!mOut?.uniforms.useV.value, mb: mOut?.uniforms.mb.value, bloom: bl.length });
