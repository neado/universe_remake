// Native mesh depth verification; not a renderer for producing evidence images.
import {readFileSync,writeFileSync} from 'node:fs';import * as T from 'three';import assert from 'node:assert/strict';
import {createNativeEffect,route,system} from '../../../src/celestial-observers/arr-ice/native.mjs';
import {rafts,trace} from '../../../src/celestial-observers/arr-ice/terrain.mjs';
import {survey} from '../../../src/celestial-observers/arr-ice/survey.mjs';
const R=14,w=1280,h=800,body=new T.Group(),orb=new T.Mesh(new T.SphereGeometry(R),new T.MeshBasicMaterial());body.add(orb);
body.userData.planetBody=orb;body.userData.sunDir=new T.Vector3(-1,.1,.3).normalize();
const fx=createNativeEffect({body,id:'arr-ice',radius:R,systemId:system,route}),mesh=body.children.at(-1),geom=mesh.geometry,attr=geom.attributes.position;
const input=JSON.parse(readFileSync(process.argv[2],'utf8')),trial=input.trial??input;
const poses=new Map(trial.frames.map(f=>[f.phase,f.before.camera]));
const fov=poses.get(86)[7];assert([...poses.values()].every(v=>v[7]===fov));

const plates=mesh.children.find(x=>x.name==='arr-ice:imbricated-toe'),stats=[];
for(const phase of [.08,.32,.59,.70,.78,.86]){
 const s=survey(T,body,R,phase),cam=new T.PerspectiveCamera(fov,w/h,.10,1e5);
 cam.position.copy(s.camWorld);cam.up.copy(s.camUpWorld);cam.lookAt(s.lookWorld);cam.updateMatrixWorld();
 const actual=poses.get(Math.round(100*phase));if(actual)assert(cam.quaternion.angleTo(new T.Quaternion(...actual.slice(3,7)).normalize())<.00002);
 const chipNumber=new Int16Array(w*h).fill(-1);
 const depth=Array.from({length:5},()=>new Float64Array(w*h).fill(2));
 for(const object of [mesh,plates]){
 const geom=object.geometry,attr=geom.attributes.position;
 const m=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse),xs=new Float32Array(attr.count),ys=xs.slice(),zs=xs.slice(),ws=xs.slice(),P=new T.Vector4();
 for(let i=0;i<attr.count;i++){P.set(attr.getX(i),attr.getY(i),attr.getZ(i),1).applyMatrix4(m);xs[i]=(P.x/P.w+1)*w/2;ys[i]=(1-P.y/P.w)*h/2;zs[i]=P.z/P.w;ws[i]=P.w;}
 const ind=geom.index?.array??Array.from({length:attr.count},(_,i)=>i);
 for(let j=0;j<ind.length;j+=3){const a=ind[j],b=ind[j+1],c=ind[j+2];if(ws[a]<=0||ws[b]<=0||ws[c]<=0)continue;
  const ax=xs[a],ay=ys[a],bx=xs[b],by=ys[b],cx=xs[c],cy=ys[c],lx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hx=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),
   ly=Math.max(0,Math.floor(Math.min(ay,by,cy))),hy=Math.min(h-1,Math.ceil(Math.max(ay,by,cy))),den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(lx>hx||ly>hy||den>=-1e-6)continue;const group=object===mesh?4:plates.userData.groupAtTriangle[j/3],buf=depth[group];
  const chip=group===3?Math.floor((j/3-plates.userData.groupAtTriangle.indexOf(3))/13):-1;
  for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){const a1=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,b1=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,c1=1-a1-b1;
   if(Math.min(a1,b1,c1)<0)continue;const z=a1*zs[a]+b1*zs[b]+c1*zs[c],idx=w*y+x;if(z<buf[idx]){buf[idx]=z;if(group===3)chipNumber[idx]=chip;}}}

 }
 const edgeFragments={existing:0,edgeA:0,edgeB:0},visible=[0,0,0,0],overlap={},landmarks={};let bounds=[1280,800,0,0];
 const world=(x,y,z)=>new T.Vector3((x+.5)*2/w-1,1-(y+.5)*2/h,z).unproject(cam);
 const samples=[[],[],[],[]];for(let y=12;y<735;y++)for(let x=10;x<1270;x++){
  if(x>=920&&y<250)continue;const off=y*w+x,order=[0,1,2,3,4].sort((a,b)=>depth[a][off]-depth[b][off]),[fg,bg]=order;
  if(fg===4||depth[fg][off]>1)continue;
  if(fg===3){const n=chipNumber[off];edgeFragments[n<82?"existing":n%2?"edgeA":"edgeB"]++;}
  visible[fg]++;samples[fg].push([x,y]);bounds=[Math.min(x,bounds[0]),Math.min(y,bounds[1]),Math.max(x,bounds[2]),Math.max(y,bounds[3])];
  if(bg===4||depth[bg][off]>1)continue;
  const a=world(x,y,depth[fg][off]),b=world(x,y,depth[bg][off]),d=a.distanceTo(b);if(d<.012)continue;
  const key=fg+' over '+bg;overlap[key]=(overlap[key]??0)+1;
  if(!landmarks[key]||landmarks[key].separation<d)landmarks[key]={pixel:[x,y],separation:d,nearWorld:a.toArray(),farWorld:b.toArray()};}
 // Geometry selects near-contact sample pairs; no screenshot colors are consulted.
 if(process.argv[3] && [.59,.86].includes(phase)){
   const pairs=[],bg=(i)=>depth[4][i]<=Math.min(depth[0][i],depth[1][i],depth[2][i],depth[3][i]);
   for(let y=12;y<731;y++)for(let x=12;x<1266;x++){
     if(x>=915&&y<252)continue;
     const i=y*w+x;if(bg(i))continue;const z=Math.min(depth[0][i],depth[1][i],depth[2][i]);
     if(depth[3][i]<z||depth[4][i]>=1||world(x,y,z).distanceTo(world(x,y,depth[4][i]))>.16)continue;
     const nb=[[x+3,y],[x-3,y],[x,y+3],[x,y-3]].find(([a,b])=>bg(b*w+a)&&depth[4][b*w+a]<1);
     if(nb)pairs.push([x,y,...nb]);
   }
   writeFileSync(process.argv[3]+'/contact-'+Math.round(phase*100)+'.json',JSON.stringify({width:w,height:h,method:'native front-facing mesh depths: ray gap <=0.16 game units, exposed bed 3 px away; exclude HUD and talus',pairs}));
 }
 const labels=samples.map(points=>{if(!points.length)return null;const mid=points.reduce((a,p)=>[a[0]+p[0]/points.length,a[1]+p[1]/points.length],[0,0]);
 return points.reduce((a,p)=>Math.hypot(p[0]-mid[0],p[1]-mid[1])<Math.hypot(a[0]-mid[0],a[1]-mid[1])?p:a);});
 stats.push({phase,visible,edgeFragments,overlap,landmarks,bounds,labels});
}
console.log(JSON.stringify({actualHeldFOV:fov,groups:['lower plate','middle plate','cap plate','talus','host'],method:'Supplement only: projected native front-facing triangles, independent depth tests including original bed, one ray per interior pixel. Exclude HUD and bottom banner. Require >0.012 game units separation for overlap.',stats},null,2));
assert(stats.filter(x=>x.phase>=.59).every(s=>s.visible.every(x=>x>100)&&s.overlap['2 over 1']>100&&s.overlap['1 over 0']>100));fx.dispose();
