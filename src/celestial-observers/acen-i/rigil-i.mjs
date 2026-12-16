/** Rigil I is fictional. Procedures below are a bounded lunar-cratering analogy, not observations of this target. */
export const target = Object.freeze({
  id: 'acen-i', systemId: 'alpha-centauri', parentId: 'alpha-cen-ab', name: 'Rigil I',
  route: 'atlas-orbit:acen-i', classification: 'fictional',
});
export const BASIN = Object.freeze([0.43609, 0.2643, 0.86005]);
export const resolveRigilI = ({ id, systemId, parentId, route, procedural = false } = {}) =>
  !procedural && id === target.id && systemId === target.systemId && parentId === target.parentId && route === target.route ? target : null;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a,b,t) => a + (b-a)*t;
const ramp = (a,b,x) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const plus = (a,b,k=1) => [a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => { const l=Math.hypot(...a); return l>1e-10?a.map(x=>x/l):[0,0,1]; };
const B=unit(BASIN), E=unit(cross([0,1,0],B)), N=cross(B,E);
const U=unit(plus(E,N,.59)), V=unit(cross(B,U));
const gauss=(x,a)=>Math.exp(-((x/a)**2));
function hash(x,y,z) {
  let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647))|0;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(p,f) {
  const x=p[0]*f,y=p[1]*f,z=p[2]*f, i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const u=ramp(0,1,x-i),v=ramp(0,1,y-j),w=ramp(0,1,z-k);
  return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v),
    mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),u),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w);
}
// Seeded fossil craters, not a mapped latitude-longitude catalogue.
const fossils=Array.from({length:56},(_,i)=>{
  const y=2*hash(i,12,7)-1, a=2*Math.PI*hash(i,71,4), h=Math.sqrt(1-y*y);
  const axis=[Math.cos(a)*h,y,Math.sin(a)*h];
  const radius=.027+.123*(hash(i,24,91)**2.4);
  return {axis, radius, reach:1-2.25*radius*radius, freshness:.38+.58*hash(i,5,21)};
});
export function sampleRigilTerrain(direction) {
  const p=unit(direction), t0=noise(p,4.7), t1=noise(p,13.3), t2=noise(p,34.5), t3=noise(p,93);
  let h=.008*(t0-.5)+.0034*(t1-.5)+.0018*(t2-.5)+.00065*(t3-.5);
  let older=0;
  for(const c of fossils) {
    const inner=dot(p,c.axis);
    if(inner<c.reach) continue;
    const r=Math.sqrt(Math.max(0,2-2*inner))/c.radius;
    const wall=gauss(r-.98,.139), floor=1-ramp(.35,1,r);
    h+=c.radius*c.freshness*(.061*wall-.093*floor);
    older+=c.freshness*(.032*wall-.031*floor);
  }
  const forward=dot(p,B);
  let ejecta=0, floor=0, rim=0, fractures=0;
  if(forward>.12) {
    const k=Math.acos(clamp(forward,-1,1))/Math.max(.001,Math.sqrt(Math.max(0,1-forward*forward)));
    const u=k*dot(p,U), v=k*dot(p,V);
    const r=Math.hypot(u/.245,v/.195);
    const a=Math.atan2(v,u), er=r + .038*Math.sin(7*a) + .012*Math.sin(17*a)*(t1+.3);
    floor=1-ramp(.38,.96,er);
    rim=gauss(er-1,.096)*(1-.4*gauss(Math.sin(a),.47));
    const terraces=gauss(er-.80,.035)*(.3+.7*Math.abs(Math.sin(3*a+.4)));
    const centre=gauss(Math.hypot((u+.015)*.8,v-.014),.036);
    h+=(-.030*floor+.018*rim+.006*terraces+.009*centre)*(1-ramp(1.07,1.26,er));
    const dy=Math.abs(Math.sin(a)), uprange=ramp(-.91,-.29,Math.cos(a));
    const lobes=gauss(dy-.89,.225)*(.36+.64*uprange);
    const spokes=Math.pow(Math.max(0,Math.sin(14*a+5.5*t2+.36*r)),4);
    const sheet=ramp(.95,1.23,er)*(1-ramp(1.47,3.65,r));
    ejecta=sheet*lobes*(.42+.58*spokes)*(.61+.39*t2);
    const grooveLine=(width,n) => gauss(Math.sin(n*u+12*v+.90*t1),width);
    fractures=ramp(1.03,1.32,er)*(1-ramp(1.83,2.92,er))*uprange
      *gauss(v-.021,.29)*(.72*grooveLine(.23,45)+.28*grooveLine(.21,69));
    h-=.0022*fractures;
  }
  const shade=clamp(.46+.24*(t0-.5)+.20*(t1-.5)+.13*(t2-.5)+.06*(t3-.5)+older+.57*ejecta-.17*floor+.09*rim-.044*fractures);
  // Soft copper undertones against cool iron shadows and dry pale ejecta; no emission.
  const copper=clamp(.43+.34*(t0-.5)+.26*(t1-.5)-.55*ejecta);
  const albedo=[clamp(shade+.082+.032*copper),clamp(shade+.038-.021*copper),clamp(shade-.019-.056*copper)];
  return {height:h,albedo,ejecta,floor,rim,fractures};
}

export function surfaceFrame(direction) {
  const p=unit(direction);
  const t=unit(cross(Math.abs(p[1])>.999?[0,0,1]:[0,1,0],p)), b=cross(p,t);
  return {p,t,b};
}
export function sampleRigilNormal(direction, step=.0025) {
  const {p,t,b}=surfaceFrame(direction);
  const slope=(axis)=>(sampleRigilTerrain(plus(p,axis,step)).height-sampleRigilTerrain(plus(p,axis,-step)).height)/(2*step);
  return unit(plus(plus(p,t,-slope(t)),b,-slope(b)));
}
export function uvDirection(u,v) {
  const a=2*Math.PI*u, lat=Math.PI*(v-.5);
  return [-Math.cos(a)*Math.cos(lat),Math.sin(lat),Math.sin(a)*Math.cos(lat)];
}
export const RIGIL_STATIONS = Object.freeze([
  { id:'atlas', name:'全貌', azimuth:27, elevation:14, center:[0,0], scale:.88, light:[-.45,.30,1] },
  { id:'ejecta', name:'两翼喷出物', azimuth:27, elevation:14, center:[0,0], scale:1.33, light:[-.23,.31,1] },
  { id:'terrace', name:'凹地与分阶坡壁', azimuth:31, elevation:18, center:[0,0], scale:2.20, light:[-.39,.34,.73] },
  { id:'raking-west', name:'掠射光 · 西侧', azimuth:27, elevation:14, center:[0,0], scale:1.43, light:[-.94,.31,.33] },
  { id:'raking-east', name:'掠射光 · 东侧', azimuth:27, elevation:14, center:[0,0], scale:1.43, light:[.80,-.10,-.14] },
  { id:'rim', name:'弧面与侧向轮廓', azimuth:82, elevation:9, center:[0,0], scale:1.28, light:[.22,.33,.88] },
  { id:'antipode', name:'背面老撞击坑', azimuth:211, elevation:-15, center:[0,0], scale:1.04, light:[-.78,.48,-.65] },
  { id:'crescent', name:'低照度弦月', azimuth:54, elevation:30, center:[0,0], scale:.90, light:[-.92,.10,.19] },
].map(s=>Object.freeze({...s,center:Object.freeze(s.center),light:Object.freeze(s.light)})));
export const rigilMath=Object.freeze({clamp,mix,dot,plus,cross,unit,hash});

const DEFAULT_TEXTURE_WIDTH=512;
let defaultCraterBytes;
function bakeRigilTextures(resolution) {
  const w=resolution,h=w/2, rgb=new Uint8Array(w*h*4), nm=new Uint8Array(rgb.length), height=new Float32Array(w*h);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const ix=j*w+i, s=sampleRigilTerrain(uvDirection((i+.5)/w,(j+.5)/h));
    height[ix]=s.height;
    for(let n=0;n<3;n++) rgb[ix*4+n]=Math.round(s.albedo[n]*255);
    rgb[ix*4+3]=255;
  }
  const row=(r,c)=>height[clamp(r,0,h-1)*w+(w+c)%w];
  for(let j=0;j<h;j++) {
    const uDenominator=4*Math.PI*Math.max(.025,Math.sin(Math.PI*(j+.5)/h));
    const vDenominator=(j===0||j===h-1)?Math.PI:2*Math.PI;
    for(let i=0;i<w;i++) {
      const p=(j*w+i)*4;
      const du=(row(j,i+1)-row(j,i-1))*w/uDenominator;
      const dv=(row(j+1,i)-row(j-1,i))*h/vDenominator;
      const n=unit([-du,-dv,1]);
      for(let k=0;k<3;k++) nm[p+k]=Math.round((.5+.5*n[k])*255);
      nm[p+3]=255;
    }
  }
  return {rgb,nm,w,h};
}

/** CPU-only, lazy and bounded: at most two immutable-by-ownership 512×256 RGBA templates. */
export function prewarmRigilOrbitTextures() {
  defaultCraterBytes??=bakeRigilTextures(DEFAULT_TEXTURE_WIDTH);
}

/** Explicitly pass the project's Three import, so the pure sampler stays testable without Three. */
export function createRigilOrbitGlobe(THREE, radius, resolution = DEFAULT_TEXTURE_WIDTH) {
  if(!Number.isFinite(radius)||radius<=0) throw new RangeError('Rigil I globe requires a positive radius');
  if (!Number.isInteger(resolution)||resolution<64||resolution>1024||resolution%2) throw new RangeError('Invalid Rigil I texture width');
  const useTemplate=resolution===DEFAULT_TEXTURE_WIDTH;
  if(useTemplate)prewarmRigilOrbitTextures();
  const {rgb,nm,w,h}=useTemplate?defaultCraterBytes:bakeRigilTextures(resolution);
  const make=(buffer,space)=>{
    // Never lend a template to a texture: mounted stages own mutable upload bytes independently.
    const tex=new THREE.DataTexture(useTemplate?buffer.slice():buffer,w,h,THREE.RGBAFormat);
    tex.colorSpace=space; tex.wrapS=THREE.RepeatWrapping; tex.flipY=false;
    tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps=true; tex.needsUpdate=true;
    return tex;
  };
  const map=make(rgb,THREE.SRGBColorSpace), normalMap=make(nm,THREE.NoColorSpace);
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,96,48),
    new THREE.MeshStandardMaterial({map,normalMap,roughness:.91,metalness:0}));
  mesh.name='acen-i-rigil-impact-observer';
  mesh.userData.rigilIObservation=target;
  let disposed=false, texturesDisposed=false;
  const disposeTextures=()=>{
    if(texturesDisposed)return; texturesDisposed=true; map.dispose(); normalMap.dispose();
  };
  // Grand-orbit normally owns disposal (and can defer material retire while linking).
  mesh.material.addEventListener('dispose',disposeTextures);
  const dispose=()=>{
    if(disposed)return; disposed=true; mesh.material.dispose(); mesh.geometry.dispose();
  };
  return {mesh,dispose,stations:RIGIL_STATIONS};
}
