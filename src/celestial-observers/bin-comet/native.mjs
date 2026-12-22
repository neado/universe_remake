import * as T from 'three';
const id='bin-comet',system='cygnus-binary',route='deep-approach:'+id,owners=new WeakSet();
const v=(x,y,z)=>new T.Vector3(x,y,z),blue=v(142,2,-212),red=v(-186,44,-322);
const end='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const pits=[[.57,.55,.61,.26,.19],[-.65,.30,.70,.31,.13],[-.42,.72,-.55,.19,.13],[.86,.40,-.25,.17,.08],[-.89,-.25,.38,.18,.11],[.22,-.62,.75,.15,.11],[-.58,.42,.65,.11,.06]];
const exp=Math.exp,sin=Math.sin,cos=Math.cos;
function radial(x,y,z){
 const neck=1-.47*exp(-((x-.175)**2)/.042);
 const slab=sin(10*x+7*y-8*z)+.38*sin(23*y+14*z+6*x);
 let k=1+.11*sin(3.9*z+2.1*x)*cos(4.7*y-2.2*x)+.036*slab+.027*sin(20*x+7*y)*cos(17*z+11*y)+.014*sin(37*x-8*y)*cos(26*z+14*y);
 for(const [a,b,c,w,d] of pits){
   let h=((x-a)**2+(y-b)**2+(z-c)**2)/(w*w);
   if(h<3.6)k+=.045*exp(-7.5*(h-.73)**2)-d*exp(-2.8*h);
 }
 return [1.6*x*k,(.77*y*neck*(1-.20*x)+.15*x+.10*x*x)*k,(.88*z*neck*(1-.13*x)+.17*x-.095*x*x)*k];
}
export function relief(x,y,z){return v(...radial(x,y,z));}
const coreWidth=160,coreHeight=100;
function makeCore(){
 const g=new T.SphereGeometry(1,coreWidth,coreHeight),p=g.attributes.position,c=new Float32Array(p.count*3),a=new T.Vector3();
 for(let i=0;i<p.count;i++){
  a.fromBufferAttribute(p,i);let {x,y,z}=a;const q=radial(x,y,z);p.setXYZ(i,...q);
  const bed=sin(44*(.43*x+y+.28*z)+4.5*sin(5*z+2*x)+3.6*cos(7*x-7*y)),weather=.44+.24*sin(7*x+9*z)*cos(6*y-3*z)+.17*sin(24*x+6*z)*cos(18*y-9*z)+.13*sin(42*z+22*y)*cos(29*x+16*y);
  const dust=.33+.55*weather+.071*Math.max(0,bed)+.14*cos(36*z+17*x+sin(8*y)),frost=Math.max(0,weather-.69)*.24;
  // Exposed terraces contain colder material. Dark floors keep vents readable.
  let shadow=1;
  for(const [a,b,c,w] of pits){let h=((x-a)**2+(y-b)**2+(z-c)**2)/(w*w);if(h<2.7)shadow*=.20+.80*(1-exp(-2.6*h));}
  const f=Math.pow(Math.max(.1,dust),1.2)*shadow;c.set([.188*f+frost,.17*f+frost,.164*f+.004*weather+frost],i*3);
 }
 g.setAttribute('color',new T.BufferAttribute(c,3));g.computeVertexNormals();return g;
}
const vents=[
 {o:v(.57,.55,.61).normalize(),dir:v(.75,.52,.35).normalize(),L:6.6,W:1.45},
 {o:v(-.65,.30,.70).normalize(),dir:v(-.52,.68,.47).normalize(),L:3.6,W:.86},
 {o:v(-.42,.72,-.55).normalize(),dir:v(-.13,.94,-.22).normalize(),L:2.7,W:.48}];
// Sub-filaments sample separate spots in the *same* authored depression.
const apertures = [.102, .113, .075];
const footprint = [[-.84,-.20],[-.53,.24],[-.26,-.14],[.03,.07],[.27,.30],[.51,-.25],[.82,.15]];
const nearEnd = .48;
function axes(o) {
 const a=v(0,1,0).cross(o).normalize(); return [a,o.clone().cross(a).normalize()];
}
// Interpolate the actual deformed triangle on makeCore's SphereGeometry grid,
// not the smooth mathematical surface between its vertices.
function faceAt(o) {
 const nx=coreWidth,ny=coreHeight,tau=2*Math.PI,fx=((Math.atan2(o.z,-o.x)+tau)%tau)/tau*nx,fy=Math.acos(o.y)/Math.PI*ny;
 const ix=Math.floor(fx),iy=Math.floor(fy),x=fx-ix,y=fy-iy;
 const b=iy*(nx+1)+ix,d=b+nx+2;
 const ids=x>=y?[b+1,b,d]:[b,b+nx+1,d],coef=x>=y?[x-y,1-x,y]:[1-y,y-x,x];
 const points=ids.map(i=>{
  const phi=(i%(nx+1))/nx*tau,theta=Math.floor(i/(nx+1))/ny*Math.PI,f=Math.fround;
  return v(...radial(f(-cos(phi)*sin(theta)),f(cos(theta)),f(sin(phi)*sin(theta))).map(f));
 });
 const at=v(0,0,0);for(let i=0;i<3;i++)at.addScaledVector(points[i],coef[i]);
 const norm=new T.Triangle(...points).getNormal(v(0,0,0));return {at,norm,ids};
}
function emitter({o,dir,L,W},vi,fork) {
 const [axis,cross]=axes(o),[dx,dy]=footprint[fork],w=(fork-3)/3;
 const uv=o.clone().addScaledVector(axis,apertures[vi]*dx).addScaledVector(cross,apertures[vi]*dy).normalize();
 const {at,norm,ids}=faceAt(uv),base=relief(o.x,o.y,o.z);
 const right=v(0,1,0).cross(dir).normalize(),up=dir.clone().cross(right);
 const oldVelocity=dir.clone().multiplyScalar(L*(1+.12*w))
  .addScaledVector(right,W*(w*.40+(.52+.21*w)*sin(.82*fork)))
  .addScaledVector(up,W*.53*cos(1.3*fork));
 // Preserve the outward component of the original jet; the local pit slope sets
 // the launch tangent. The distal curtain is untouched. These are fixed grains,
 // not a time-stepped gas solver, and lamp isolation never moves them.
 const tangent=norm.clone().multiplyScalar(.71).addScaledVector(dir,.54).normalize().multiplyScalar(oldVelocity.length());
 return {at,uv,norm,ids,tangent,offset:at.clone().sub(base),steer:tangent.clone().sub(oldVelocity)};
}
let outlets;
function sources(){return outlets??=vents.map((vent,vi)=>footprint.map((_,fork)=>emitter(vent,vi,fork)));}
function weight(age) {
 if(age>=nearEnd)return 0;
 const x=age/nearEnd;return 1-x*x*x*(10+x*(6*x-15));
}
export function jetOutlet(vi,fork) {
 const {at,uv,norm,tangent,ids}=sources()[vi][fork];return {at:at.clone(),uv:uv.clone(),face:[...ids],normal:norm.clone(),tangent:tangent.clone()};
}
// Centerline shares its formula with actual emitted grains; jitter is perpendicular.
function trajectory(frame,vi,fork,age,noiseH=0,noiseJ=0,broad=false,out=[]) {
 const {dir,start,right,normal,L,W}=frame,w=(fork-3)/3,split=Math.max(0,age-.23);
 const h=age*W*(w*(.40+.76*age)+(.52+.21*w)*sin(5.1*age+.82*fork)+.78*cos(2.4*age-fork)*split+noiseH);
 const j=age*W*(.53*cos(4.1*age+1.3*fork)+.55*age*w+noiseJ);
 const dist=age*L*(1+.12*w),xx=start.x+dist*dir.x+right.x*h+normal.x*j+(vi===1?2.65:1.75)*age*age,yy=start.y+dist*dir.y+right.y*h+normal.y*j-(vi===2?1.30:2.43)*age*age,zz=start.z+dist*dir.z+right.z*h+normal.z*j-1.37*age*age;
 const s=broad?0:weight(age);out[0]=xx;out[1]=yy;out[2]=zz;
 if(s){const {offset:p,steer:d}=sources()[vi][fork];out[0]+=s*(p.x+age*d.x);out[1]+=s*(p.y+age*d.y);out[2]+=s*(p.z+age*d.z);}
 return out;
}
const frames=vents.map(({o,dir,L,W})=>{const right=v(0,1,0).cross(dir).normalize(),normal=dir.clone().cross(right),start=relief(o.x,o.y,o.z);return {start,dir,right,normal,L,W}});
export function jetCenterline(vi,fork,age) {return new T.Vector3(...trajectory(frames[vi],vi,fork,age));}
let savedDust;
export function grainBuffers(){
 if(savedDust)return savedDust;
 const N=24200,pos=new Float32Array(3*N),props=new Float32Array(3*N);let seed=0x91d16a11;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const sample=[0,0,0];let i=0;
 while(i<N){
  const broad=i>18800,halo=i>22300,vi=i%13<8?0:i%13<12?1:2;
  const age=r()**.94,fork=Math.floor(r()*7),packet=sin(age*(17.7+fork*.61)+fork*.78)+.56*cos(32*age-fork*1.7);
  if(!broad&&age>.12&&packet<-.12&&r()>.035)continue;
  const diff=(r()+r()+r()-1.5),wide=(broad?.74:.088+.082*age);
  let [xx,yy,zz]=trajectory(frames[vi],vi,fork,age,wide*diff,wide*(r()+r()-1),broad,sample);
  if(halo){const t=2*r()-1,a=6.2831853*r(),q=(.85+4*r()**1.8),v=Math.sqrt(1-t*t);xx=.35+1.29*q*v*cos(a);yy=.18+.8*q*t;zz=.12+.91*q*v*sin(a);}
  pos.set([xx,yy,zz],3*i);props.set([age,(vi===0?1:vi===1?.63:.39)*(.35+.65*r()),halo?2:broad?1:0],3*i);i++;
 }
 return savedDust={pos,props};
}
export function createNativeEffect({body,id:bodyId,systemId,route:routeId,radius}={}){
 if(bodyId!==id||systemId!==system||routeId!==route||!body?.isGroup||owners.has(body)||!(radius>0&&Number.isFinite(radius)))return null;
 const originals=body.children.filter(o=>o.isMesh&&['IcosahedronGeometry','PlaneGeometry','CylinderGeometry'].includes(o.geometry?.type));
 if(!originals.some(o=>o.geometry.type==='IcosahedronGeometry'))return null;
 const was=originals.map(o=>o.visible);originals.forEach(o=>o.visible=false);
 const group=new T.Group();group.name='Neck scarp, three vents and fractured dust curtains';group.scale.setScalar(radius*.9);body.add(group);
 const u={ao:{value:1},red:{value:v(0,0,0)},blue:{value:v(0,0,0)},scaleU:{value:radius*.9}};
 const surface=makeCore(),rock=new T.ShaderMaterial({uniforms:u,vertexColors:true,vertexShader:`
 varying vec3 col,n,p;void main(){col=color;n=mat3(modelMatrix)*normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 col,n,p;uniform vec3 red,blue;uniform float ao;
 void main(){vec3 nn=normalize(n);float B=max(0.,dot(nn,blue)),R=max(0.,dot(nn,red));
 float grit=.91+.06*sin(71.*p.x+41.*p.z)*cos(54.*p.y+29.*p.z)+.035*sin(127.*p.z+71.*p.x);
 gl_FragColor=vec4(col*grit*(vec3(.16,.20,.23)+vec3(.49,.75,1.05)*B+ao*vec3(.83,.39,.14)*R),1.);`+end});
 group.add(new T.Mesh(surface,rock));
 const {pos,props}=grainBuffers(),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('grain',new T.BufferAttribute(props,3));
 const pigment=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
 attribute vec3 grain;uniform vec3 blue,red;uniform float ao,scaleU;varying vec3 tint;varying float opacity;
 float visibility(vec3 p,vec3 l){float t=dot(-p,l);return t<=0.?1.:smoothstep(.42,.95,length(p+t*l));}
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;vec3 p=(modelMatrix*vec4(position,0.)).xyz/scaleU;
 float s=max(1.,-mv.z/scaleU),halo=step(1.5,grain.z),broad=step(.5,grain.z);
 gl_PointSize=clamp((9.+11.*grain.y+7.*broad)*(1.+.52*grain.x)/s,1.0,5.5);
 tint=vec3(.28,.51,.88)*(.28+.72*visibility(p,blue))+ao*vec3(1.05,.43,.105)*(.24+.76*visibility(p,red));
 opacity=(.049+.16*grain.y*grain.y)*(1.-.965*smoothstep(.035,.97,grain.x))*mix(1.,.38,broad)*mix(1.,.32,halo);
 }`,fragmentShader:`varying vec3 tint;varying float opacity;void main(){vec2 d=2.*gl_PointCoord-1.;float r=dot(d,d);if(r>=1.)discard;gl_FragColor=vec4(tint,opacity*(1.-r)*(1.-r));`+end});
 const pts=new T.Points(g,pigment);pts.name='Fixed grains: jets, diffuse component and halo';group.add(pts);
 let mode=0,dead=false;const world=v(0,0,0);
 function update(){if(dead)return;body.getWorldPosition(world);u.red.value.copy(red).sub(world).normalize();u.blue.value.copy(blue).sub(world).normalize();}
 function getReadout(){if(dead)return null;return {mode,redFlux:u.ao.value,blueFlux:1,grainCount:pos.length/3,vents:3,starSeparationDeg:u.blue.value.angleTo(u.red.value)*180/Math.PI,label:'虚构 · 核颈与三处活动区 · '+(mode?'隔离蓝星光':'双星合照')+' · 尘粒位置固定'};}
 function setMode(m){if(dead||![0,1].includes(m))return null;if(m!==mode){mode=m;u.ao.value=1-m;body.userData.binDustEpoch=(body.userData.binDustEpoch??0)+1;}return getReadout();}
 function dispose(){if(dead)return;dead=true;originals.forEach((o,i)=>o.visible=was[i]);group.removeFromParent();for(const a of [surface,rock,g,pigment])a.dispose();delete body.userData.binDustEpoch;owners.delete(body);}
 owners.add(body);update();return {getReadout,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode),update,dispose};
}
